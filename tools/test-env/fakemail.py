"""
Furina Mail — local test mail server (development only).

In-memory IMAP (127.0.0.1:1143) + SMTP sink (127.0.0.1:2525) seeded with sample
messages, so a local Roundcube can be exercised without any real account.
Login: any username, password "test". Nothing is written to disk except sent
mail, which is appended to the in-memory "Sent" folder by Roundcube itself.

Run:  <venv>/bin/python -I fakemail.py
"""
import email
import email.header
import email.utils
import io
import random
import os
import sys
import time
from email.message import EmailMessage

from twisted.cred import checkers, credentials, error as cred_error, portal
from twisted.internet import defer, protocol, reactor
from twisted.mail import imap4, smtp
from zope.interface import implementer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
FLAGS = [r"\Seen", r"\Answered", r"\Flagged", r"\Deleted", r"\Draft"]


# --------------------------------------------------------------------- messages
class SearchableHeader(str):
    """Header value as sent in FETCH (raw), but searchable like a real server:
    Twisted's SEARCH passes the query as bytes and compares with str.find(),
    and RFC 2047 encoded words must be decoded before matching."""

    def _text(self):
        try:
            return str(email.header.make_header(email.header.decode_header(str(self))))
        except Exception:
            return str(self)

    def lower(self):
        out = SearchableHeader(str.lower(self))
        out._decoded = self._text().lower()
        return out

    def find(self, sub, *args):
        if isinstance(sub, bytes):
            sub = sub.decode("utf-8", "replace")
        hay = getattr(self, "_decoded", None) or self._text()
        return hay.find(sub.lower(), *args)


class HeaderMap(dict):
    """Twisted looks headers up with bytes keys in SEARCH HEADER, str keys elsewhere."""

    def get(self, key, default=""):
        if isinstance(key, bytes):
            key = key.decode("ascii", "replace")
        return dict.get(self, key.lower(), SearchableHeader(default))


class Part:
    def __init__(self, msg):
        self.msg = msg

    def _split(self):
        raw = self.msg.as_bytes()
        for sep in (b"\r\n\r\n", b"\n\n"):
            if sep in raw:
                head, body = raw.split(sep, 1)
                return head, body
        return raw, b""

    def getHeaders(self, negate, *names):
        names = {n.lower() if isinstance(n, str) else n.decode().lower() for n in names}
        out = HeaderMap()
        for k, v in self.msg.items():
            lk = k.lower()
            if not names or (lk in names) != negate:
                out[lk] = SearchableHeader(v)
        return out

    def getBodyFile(self):
        return io.BytesIO(self._split()[1].replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))

    def getSize(self):
        return len(self.msg.as_bytes())

    def isMultipart(self):
        return self.msg.is_multipart()

    def getSubPart(self, part):
        return Part(self.msg.get_payload()[part])


@implementer(imap4.IMessage)
class Message(Part):
    def __init__(self, uid, raw, flags, date):
        super().__init__(email.message_from_bytes(raw))
        self.raw = raw
        self.uid = uid
        self.flags = list(flags)
        self.date = date or email.utils.formatdate(localtime=True)

    def getUID(self):
        return self.uid

    def getFlags(self):
        return self.flags

    def getInternalDate(self):
        return self.date

    def getSize(self):
        return len(self.raw)


# --------------------------------------------------------------------- mailbox
@implementer(imap4.IMailbox, imap4.ICloseableMailbox)
class Mailbox:
    def __init__(self, name):
        self.name = name
        self.msgs = []
        self.uidnext = 1
        self.uidvalidity = random.randint(1000, 999999)
        self.listeners = []

    # info
    def getFlags(self): return FLAGS
    def getHierarchicalDelimiter(self): return "/"
    def getUIDValidity(self): return self.uidvalidity
    def getUIDNext(self): return self.uidnext
    def getUID(self, seq): return self.msgs[seq - 1].uid
    def getMessageCount(self): return len(self.msgs)
    def getRecentCount(self): return 0
    def getUnseenCount(self): return sum(1 for m in self.msgs if r"\Seen" not in m.flags)
    def isWriteable(self): return True
    def destroy(self): self.msgs = []
    def close(self): pass
    def addListener(self, l): self.listeners.append(l)
    def removeListener(self, l):
        if l in self.listeners: self.listeners.remove(l)

    def requestStatus(self, names):
        m = {"MESSAGES": self.getMessageCount(), "RECENT": 0, "UIDNEXT": self.uidnext,
             "UIDVALIDITY": self.uidvalidity, "UNSEEN": self.getUnseenCount()}
        return defer.succeed({n: m[n] for n in names if n in m})

    def addMessage(self, message, flags=(), date=None):
        raw = message.read() if hasattr(message, "read") else message
        if isinstance(raw, str):
            raw = raw.encode()
        flags = [f.decode() if isinstance(f, bytes) else f for f in flags]
        uid = self.uidnext
        self.uidnext += 1
        self.msgs.append(Message(uid, raw, flags, date))
        for l in self.listeners:
            l.newMessages(len(self.msgs), None)
        return defer.succeed(uid)

    def expunge(self):
        gone = [i + 1 for i, m in enumerate(self.msgs) if r"\Deleted" in m.flags]
        self.msgs = [m for m in self.msgs if r"\Deleted" not in m.flags]
        return list(reversed(gone))

    def _select(self, messages, uid):
        if not self.msgs:
            return []
        if uid:
            messages.last = self.msgs[-1].uid
            wanted = set(messages)
            return [(i + 1, m) for i, m in enumerate(self.msgs) if m.uid in wanted]
        messages.last = len(self.msgs)
        return [(s, self.msgs[s - 1]) for s in messages if 1 <= s <= len(self.msgs)]

    def fetch(self, messages, uid):
        return self._select(messages, uid)

    def store(self, messages, flags, mode, uid):
        flags = [f.decode() if isinstance(f, bytes) else f for f in flags]
        res = {}
        for seq, m in self._select(messages, uid):
            if mode == 0:
                m.flags = list(flags)
            elif mode == 1:
                m.flags = list(dict.fromkeys(m.flags + flags))
            else:
                m.flags = [f for f in m.flags if f not in flags]
            res[seq] = m.flags
        return res


class Account(imap4.MemoryAccount):
    """Twisted keys folders by upper-case name; keep the original name for LIST."""

    def _emptyMailbox(self, name, id):
        return Mailbox(name)

    def addMailbox(self, name, mbox=None):
        r = super().addMailbox(name, mbox)
        self.mailboxes[imap4._parseMbox(name.upper())].name = imap4._parseMbox(name)
        return r

    def listMailboxes(self, ref, wildcard):
        return [(m.name, m) for _, m in super().listMailboxes(ref, wildcard)]


# --------------------------------------------------------------------- sample data
ME = ("Furina", "furina@example.com")
NOW = time.time()


def mk(frm, subject, body, hours_ago, *, html=None, attach=(), to=ME, flags=()):
    msg = EmailMessage()
    msg["From"] = email.utils.formataddr(frm)
    msg["To"] = email.utils.formataddr(to)
    msg["Subject"] = subject
    msg["Date"] = email.utils.formatdate(NOW - hours_ago * 3600, localtime=True)
    msg["Message-ID"] = email.utils.make_msgid(domain="example.com")
    msg.set_content(body)
    if html:
        msg.add_alternative(html, subtype="html")
    for name, mime, size in attach:
        maintype, subtype = mime.split("/")
        msg.add_attachment(b"\0" * size, maintype=maintype, subtype=subtype, filename=name)
    date = email.utils.formatdate(NOW - hours_ago * 3600, localtime=True)
    return msg.as_bytes(), list(flags), date


OPERA_HTML = """<div style="font-family:Georgia,serif;color:#1d2433;background:#fbf8f1;padding:28px 30px;border-top:4px solid #b08d4c">
<p style="margin:0 0 4px;font:600 12px/1.4 sans-serif;letter-spacing:.12em;color:#8a6a2a">演出部通知</p>
<h1 style="margin:0 0 16px;font-size:24px;font-weight:600">终场彩排改至周五 19:30</h1>
<p style="line-height:1.7">各位演职人员：因舞台水幕系统需要额外调试，原定周四晚的终场彩排顺延至 <b>周五 19:30</b>。</p>
<table style="border-collapse:collapse;margin:16px 0;font:14px sans-serif">
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">化妆与服装</td><td>18:45</td></tr>
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">乐团调音</td><td>19:00</td></tr>
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">终场彩排</td><td>19:30 – 22:00</td></tr></table>
<p style="color:#6b5a3a">— 欧庇克莱歌剧院 演出部</p></div>"""

SEED = {
    "INBOX": [
        mk(("欧庇克莱歌剧院 · 演出部", "stage@opera.example"), "《潮汐与审判》终场彩排时间调整",
           "终场彩排改至周五 19:30。详细日程见附件。", 1, html=OPERA_HTML,
           attach=[("彩排日程.pdf", "application/pdf", 2048)], flags=[r"\Flagged"]),
        mk(("林知夏", "zhixia.lin@example.com"), "周末去海边写生吗？",
           "嗨，\n\n天气预报说周六放晴，潮水下午三点退得最远。我想去北岸那片礁石写生。\n\n你要一起吗？\n\n知夏", 2),
        mk(("日历", "calendar@example.com"), "提醒：今天 14:00 设计评审",
           "设计评审 · Furina Mail 主题\n时间：今天 14:00 – 15:00\n\n议程\n1. 登录页构图\n2. 液态玻璃参数\n3. 深色模式对比度", 3),
        mk(("沈予安", "yuan.shen@example.com"), "Re: 主题配色方案第三稿",
           "第三稿我看过了。宝石蓝作为主操作色很稳，香槟金只留在标记和高光上是对的。\n\n> 附上第三稿，请帮我看看深色模式。", 20,
           attach=[("配色-v3.png", "image/png", 4096)]),
        mk(("代码仓库通知", "notifications@repo.example"), "[furina-mail] 新的合并请求 #12：优化列表选中动画",
           "沈予安 请求将 2 个提交合并到 main。", 27, flags=[r"\Seen"]),
        mk(("账单中心", "billing@example.com"), "12 月账单已生成", "您 12 月的账单已生成，金额 ¥ 128.00。", 76,
           attach=[("账单-2026-12.pdf", "application/pdf", 1024)], flags=[r"\Seen"]),
        mk(("Aria Chen", "aria.chen@example.com"), "Photos from the harbor",
           "Hi Furina,\n\nHere are the photos from Saturday.\n\nAria", 100,
           attach=[("harbor-01.jpg", "image/jpeg", 8192)], flags=[r"\Seen", r"\Flagged"]),
        mk(("旅行助手", "trips@example.com"), "你的行程：上海 → 巴黎", "行程已确认。", 130, flags=[r"\Seen"]),
        mk(("周以宁", "yining.zhou@example.com"), "读书会第十二期书单", "本期主题是「水」。", 170, flags=[r"\Seen"]),
        mk(("城市图书馆", "library@example.com"), "你预约的书已到馆", "请于 12 月 15 日前领取。", 220, flags=[r"\Seen", r"\Answered"]),
        mk(("物业服务", "service@example.com"), "停水通知（12 月 9 日）", "12 月 9 日 09:00 – 15:00 停水。", 260, flags=[r"\Seen"]),
        mk(("陈默", "mo.chen@example.com"), "Re: 关于下个月的合作", "好的，那我们一月第二周再约。", 340, flags=[r"\Seen"]),
    ],
    "Drafts": [mk(ME, "回复：周末去海边写生吗？", "好呀，九点见。", 18, to=("林知夏", "zhixia.lin@example.com"), flags=[r"\Seen", r"\Draft"])],
    "Sent": [mk(ME, "主题配色方案第三稿", "附上第三稿。", 30, to=("沈予安", "yuan.shen@example.com"), flags=[r"\Seen"])],
    "Archive": [mk(("周以宁", "yining.zhou@example.com"), "读书会第十一期回顾", "谢谢大家的分享。", 800, flags=[r"\Seen"])],
    "Junk": [mk(("Prize Desk", "win@spam.example"), "恭喜！你已被选中", "（垃圾邮件示例）", 50)],
    "Trash": [mk(("促销", "deals@example.com"), "冬季特卖最后一天", "…", 400, flags=[r"\Seen"])],
    "Reading": __import__("mail_fixtures").READING,
    "剧院事务": [],
    "剧院事务/彩排": [],
    "账单": [],
}

def bulk(n, seed=1217):
    """Performance folder: n varied messages, reproducible (fixed seed)."""
    rng = random.Random(seed)
    people = [("林知夏", "zhixia"), ("沈予安", "yuan"), ("周以宁", "yining"), ("Aria Chen", "aria"),
              ("陈默", "mo"), ("那维莱特", "neuvillette"), ("Sigewinne", "sigewinne"), ("演出部", "stage")]
    topics = ["彩排安排", "灯光调试", "服装确认", "Weekly sync", "票务结算", "水幕系统检修",
              "合同修订", "Travel itinerary", "新剧本初稿", "会议纪要", "Invoice", "排练室预约"]
    out = []
    for i in range(n):
        name, local = rng.choice(people)
        subject = f"{rng.choice(topics)} #{n - i}" + ("（续）" if rng.random() < .15 else "")
        flags = []
        r = rng.random()
        if r > .2:
            flags.append(r"\Seen")
        if rng.random() < .06:
            flags.append(r"\Flagged")
        if rng.random() < .1:
            flags.append(r"\Answered")
        attach = [("附件.pdf", "application/pdf", 512)] if rng.random() < .12 else ()
        html = "<p>正文 <b>%d</b></p>" % i if rng.random() < .3 else None
        out.append(mk((name, f"{local}@example.com"), subject,
                      f"第 {i} 封测试邮件。\n\n" + "水声潺潺，帷幕将启。" * rng.randint(1, 6),
                      i * 0.75 + 1, html=html, attach=attach, flags=flags))
    return out


BULK = int(__import__("os").environ.get("FAKEMAIL_BULK", "0") or 0)
if BULK > 0:
    SEED["Bulk"] = bulk(BULK)  # ASCII name: Twisted cannot parse STATUS on some UTF-7 names

ACCOUNT = Account("furina")
for name, msgs in SEED.items():
    ACCOUNT.create(name)
    box = ACCOUNT.select(name)
    for raw, flags, date in msgs:
        box.addMessage(io.BytesIO(raw), flags, date)
    ACCOUNT.subscribe(name)


# --------------------------------------------------------------------- auth
@implementer(checkers.ICredentialsChecker)
class AnyUserPassword:
    credentialInterfaces = (credentials.IUsernamePassword,)

    def requestAvatarId(self, c):
        if c.password in (b"test", "test"):
            return defer.succeed(c.username)
        return defer.fail(cred_error.UnauthorizedLogin())


@implementer(portal.IRealm)
class Realm:
    def requestAvatar(self, avatarId, mind, *interfaces):
        if imap4.IAccount in interfaces:
            return imap4.IAccount, ACCOUNT, lambda: None
        raise NotImplementedError()


PORTAL = portal.Portal(Realm(), [AnyUserPassword()])


class IMAPFactory(protocol.Factory):
    def buildProtocol(self, addr):
        p = imap4.IMAP4Server()
        p.portal = PORTAL
        p.factory = self
        return p


# --------------------------------------------------------------------- SMTP sink
@implementer(smtp.IMessage)
class Sink:
    def __init__(self): self.lines = []
    def lineReceived(self, line): self.lines.append(line)
    def eomReceived(self):
        print(f"[smtp] accepted message, {len(self.lines)} lines")
        return defer.succeed(None)
    def connectionLost(self): self.lines = []


@implementer(smtp.IMessageDelivery)
class Delivery:
    def receivedHeader(self, helo, origin, recipients): return None
    def validateFrom(self, helo, origin): return origin
    def validateTo(self, user): return Sink


class SMTPFactory(smtp.SMTPFactory):
    def buildProtocol(self, addr):
        p = smtp.ESMTP()
        p.delivery = Delivery()
        p.factory = self
        return p


if __name__ == "__main__":
    imap_port = int(os.environ.get("FAKEMAIL_IMAP_PORT", "1143"))
    smtp_port = int(os.environ.get("FAKEMAIL_SMTP_PORT", "2525"))
    reactor.listenTCP(imap_port, IMAPFactory(), interface="127.0.0.1")
    reactor.listenTCP(smtp_port, SMTPFactory(), interface="127.0.0.1")
    print(f"fake IMAP 127.0.0.1:{imap_port}, SMTP sink 127.0.0.1:{smtp_port} (password: test)")
    reactor.run()
