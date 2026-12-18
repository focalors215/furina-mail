"""
Furina Mail — reading-experience fixtures (development only).

Ten messages for the "Reading" folder of fakemail.py, one per kind of mail body the
reading view has to handle: plain text, ordinary HTML with white inline backgrounds,
nested quotes, images, tables, an invoice and branded subscription mail.
Everything is local: images are generated PNGs (CID) or remote URLs that Roundcube
must keep blocked. Subjects start with the kind in brackets so tests can find them.
"""
import email.utils
import struct
import time
import zlib
from email.message import EmailMessage

ME = ("Furina", "furina@example.com")
NOW = time.time()


def png(w, h, rgb_at):
    """Tiny RGB PNG from a pixel function, standard library only."""
    raw = b"".join(b"\0" + b"".join(bytes(rgb_at(x, y)) for x in range(w)) for y in range(h))

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def photo():
    return png(480, 200, lambda x, y: (int(30 + 120 * x / 480), int(90 + 100 * y / 200), 200))


def build(frm, subject, text, html=None, hours_ago=1, related=(), flags=()):
    msg = EmailMessage()
    msg["From"] = email.utils.formataddr(frm)
    msg["To"] = email.utils.formataddr(ME)
    msg["Subject"] = subject
    date = email.utils.formatdate(NOW - hours_ago * 3600, localtime=True)
    msg["Date"] = date
    msg["Message-ID"] = email.utils.make_msgid(domain="example.com")
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
        part = msg.get_payload()[1]
        for cid, data in related:
            part.add_related(data, "image", "png", cid=f"<{cid}>")
    return msg.as_bytes(), list(flags), date


PLAIN = """林知夏，你好，

周六的写生我查了潮汐表：下午 15:10 退到最低，礁石区会露出来。
带上折叠凳和防水垫，别带太重的颜料箱。

> 上次你说想画北岸那片礁石。
>> 那我们周六去？
>>> 周六天气预报是晴，可以考虑。

路线图：https://maps.example.com/north-shore?from=pier-3
有事随时写信给我：zhixia.lin@example.com

-- 
知夏
海边写生小组 · 周六 09:00 码头集合
"""

GMAIL = """<div dir="ltr" style="background-color:#ffffff;color:#222222;font-family:Arial,Helvetica,sans-serif;font-size:small">
<div>Furina，</div><div><br></div>
<div>配色第三稿我看过了。<b>宝石蓝</b>作为主操作色很稳，香槟金只留在标记和高光上是对的。深色模式下的链接请看
<a href="https://design.example.com/furina/dark" style="color:#1155cc">这份对照稿</a>。</div><div><br></div>
<div style="background-color:rgb(255,255,255)"><span style="color:#000000">另外：</span>
<span style="color:#666666">列表选中态在深色下再亮一点会更好。</span></div><div><br></div>
<div class="gmail_signature" dir="ltr"><div dir="ltr"><font color="#888888">--<br>沈予安<br>视觉设计 · Furina Mail</font></div></div>
<br>
<div class="gmail_quote"><div dir="ltr" class="gmail_attr">Furina &lt;furina@example.com&gt; 于 2026年12月17日周四 20:14写道：<br></div>
<blockquote class="gmail_quote" style="margin:0px 0px 0px 0.8ex;border-left:1px solid rgb(204,204,204);padding-left:1ex">
<div dir="ltr">附上第三稿，请帮我看看深色模式。</div></blockquote></div></div>"""

NESTED = """<div style="background:#fff;color:#000;font-family:-apple-system,Helvetica,sans-serif">
<p>好的，那就按这个方案推进。</p>
<blockquote type="cite" style="margin:0 0 0 0;padding:0 0 0 10px;border-left:2px solid #ccc;color:#555">
<p>周三我们把灯光预设合并，周四排练。</p>
<blockquote type="cite" style="border-left:2px solid #ccc;padding-left:10px">
<p>水幕系统周四上午调试完。</p>
<blockquote type="cite" style="border-left:2px solid #ccc;padding-left:10px">
<p>请确认终场彩排的时间。</p>
<blockquote type="cite" style="border-left:2px solid #ccc;padding-left:10px"><p>最早的一条：彩排改到周五 19:30。</p></blockquote>
</blockquote></blockquote></blockquote>
<p><span style="color:#888">发自我的 iPhone</span></p></div>"""

IMAGES = """<div style="background:#ffffff;color:#1d1d1f;font:15px/1.6 Helvetica,Arial,sans-serif">
<p>Hi Furina，周六的照片。第一张是内嵌的，第二张是远程图片（应保持被拦截）：</p>
<p><img src="cid:harbor" width="480" height="200" alt="港口晨光" style="border:1px solid #ddd"></p>
<p><img src="https://tracker.example.invalid/pixel.png?id=42" width="320" height="120" alt="远程图片"></p>
<p>— Aria</p></div>"""

TABLE = """<div style="background:#fff;color:#222;font:14px/1.5 Arial,sans-serif">
<p>本周排练安排（见下表）：</p>
<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;border:1px solid #cccccc;width:100%">
<tr style="background-color:#f2f2f2"><th align="left">时间</th><th align="left">内容</th><th align="left">地点</th></tr>
<tr><td>周三 19:00</td><td>灯光预设</td><td>主舞台</td></tr>
<tr style="background-color:#fafafa"><td>周四 19:00</td><td>水幕调试</td><td>水幕机房</td></tr>
<tr><td>周五 19:30</td><td>终场彩排</td><td>主舞台</td></tr></table>
<p style="color:#6b5a3a">请准时到场。</p></div>"""

INVOICE = """<div style="background:#ffffff;color:#222;font:14px/1.6 Arial,sans-serif;max-width:640px;margin:auto">
<h2 style="margin:0 0 4px;color:#111">12 月账单</h2>
<p style="color:#777;margin:0 0 16px">账单编号 INV-2026-1217 · 到期日 2026-12-31</p>
<table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse">
<tr style="border-bottom:2px solid #333"><th align="left">项目</th><th align="right">数量</th><th align="right">金额</th></tr>
<tr style="border-bottom:1px solid #e5e5e5"><td>邮箱托管（专业版）</td><td align="right">1</td><td align="right">¥ 98.00</td></tr>
<tr style="border-bottom:1px solid #e5e5e5"><td>附加存储 50 GB</td><td align="right">1</td><td align="right">¥ 30.00</td></tr>
<tr><td colspan="2" align="right"><b>合计</b></td><td align="right"><b>¥ 128.00</b></td></tr></table>
<hr style="border:0;border-top:1px solid #ddd;margin:20px 0">
<p style="color:#888;font-size:12px">如有疑问请直接回复本邮件。<a href="https://billing.example.com/inv/1217" style="color:#0066cc">查看在线账单</a></p></div>"""

NEWSLETTER = """<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#0b3d5c" style="background-color:#0b3d5c"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="background-color:#ffffff;font-family:Georgia,serif">
<tr><td bgcolor="#0b3d5c" style="background-color:#0b3d5c;padding:28px 32px;color:#f4d98b;font-size:13px;letter-spacing:.2em">潮 汐 周 刊 · ISSUE 48</td></tr>
<tr><td><img src="cid:hero" width="600" height="200" alt="本期封面" style="display:block;width:100%"></td></tr>
<tr><td style="padding:28px 32px;color:#1d2a36"><h1 style="margin:0 0 12px;font-size:26px;color:#0b3d5c">本周精选：水幕剧场的光</h1>
<p style="line-height:1.7;margin:0 0 20px">从北岸礁石到歌剧院的水幕，我们拜访了三位用光的人。</p>
<table cellpadding="0" cellspacing="0"><tr><td bgcolor="#c8963e" style="background-color:#c8963e;border-radius:6px;padding:12px 22px">
<a href="https://news.example.com/48" style="color:#ffffff;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold">阅读全文</a></td></tr></table></td></tr>
<tr><td bgcolor="#f1e8d4" style="background-color:#f1e8d4;padding:20px 32px;color:#5a4a2a;font:12px Arial,sans-serif">你收到此邮件是因为订阅了潮汐周刊。<a href="https://news.example.com/unsub" style="color:#8a5a12">退订</a></td></tr>
</table></td></tr></table>"""

SUBSCRIPTION = """<style>
.wrap{background:#101820;color:#e8e2d0;font-family:Helvetica,Arial,sans-serif}
.card{background:#1b2733;border-radius:10px;padding:18px;margin:12px 0}
.btn{display:inline-block;background:#e0b24a;color:#101820;padding:10px 20px;border-radius:20px;text-decoration:none;font-weight:bold}
</style>
<div class="wrap" style="padding:24px"><h2 style="margin:0 0 6px;color:#e0b24a">Furina Plus · 续订提醒</h2>
<div class="card"><p style="margin:0">你的订阅将于 <b>2027-01-05</b> 续订，费用 ¥ 198.00 / 年。</p></div>
<div class="card" style="background-image:linear-gradient(135deg,#1b2733,#27415a)"><p style="margin:0">本年你已使用 38 次水幕预约。</p></div>
<p><a class="btn" href="https://plus.example.com/manage">管理订阅</a></p></div>"""

FORWARD = """<div style="background:#ffffff;color:#000000;font-family:Arial,sans-serif">
<p>转给你看看，我觉得第二点很有意思。</p><br>
<div>---------- Forwarded message ---------<br>发件人：<b>演出部</b> &lt;stage@opera.example&gt;<br>日期：2026年12月16日<br>主题：彩排时间调整<br></div><br>
<blockquote style="margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex">
<p>各位：终场彩排改至周五 19:30。</p>
<blockquote style="margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex"><p>收到，谢谢。</p></blockquote></blockquote></div>"""

READING = [
    build(("林知夏", "zhixia.lin@example.com"), "[plain] 周六写生路线与潮汐", PLAIN, hours_ago=1),
    build(("沈予安", "yuan.shen@example.com"), "[html-white] Re: 配色第三稿（带白色内联背景）", "配色第三稿我看过了。", GMAIL, 2),
    build(("陈默", "mo.chen@example.com"), "[quotes] Re: Re: Re: 终场彩排（多层引用）", "好的，那就按这个方案推进。", NESTED, 3),
    build(("Aria Chen", "aria.chen@example.com"), "[images] Photos from the harbor", "Hi Furina, photos attached inline.", IMAGES, 4,
          related=[("harbor", photo())]),
    build(("演出部", "stage@opera.example"), "[table] 本周排练安排", "见 HTML 版本。", TABLE, 5),
    build(("账单中心", "billing@example.com"), "[invoice] 12 月账单 INV-2026-1217", "合计 128.00 元。", INVOICE, 6),
    build(("潮汐周刊", "news@tides.example"), "[newsletter] 潮汐周刊 · 第 48 期", "请使用支持 HTML 的客户端查看。", NEWSLETTER, 7,
          related=[("hero", png(600, 200, lambda x, y: (200, int(120 + 60 * y / 200), 60)))]),
    build(("Furina Plus", "plus@example.com"), "[subscription] 续订提醒（样式表 + 渐变）", "你的订阅将于 2027-01-05 续订。", SUBSCRIPTION, 8),
    build(("林知夏", "zhixia.lin@example.com"), "[forward] Fwd: 彩排时间调整", "转给你看看。", FORWARD, 9),
]


# --- Legacy webmail / desktop-client replies (v1.2.1 regression set) -------------------
OUTLOOK = """<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"><meta name="Generator" content="Microsoft Word 15 (filtered medium)">
<style><!--
@font-face{font-family:"Cambria Math";panose-1:2 4 5 3 5 4 6 3 2 4;}
@font-face{font-family:Calibri;panose-1:2 15 5 2 2 2 4 3 2 4;}
p.MsoNormal, li.MsoNormal, div.MsoNormal{margin:0cm;font-size:11.0pt;font-family:"Calibri",sans-serif;color:#000000;}
a:link, span.MsoHyperlink{color:#0563C1;text-decoration:underline;}
span.EmailStyle17{font-family:"Calibri",sans-serif;color:windowtext;}
body{background-color:#ffffff;}
div.WordSection1{page:WordSection1;}
--></style></head>
<body lang="ZH-CN" link="#0563C1" vlink="#954F72" style="word-wrap:break-word"><div class="WordSection1">
<p class="MsoNormal">Furina，</p><p class="MsoNormal">&nbsp;</p>
<p class="MsoNormal">周三的方案我确认了，请参考 <a href="https://docs.example.com/plan">这份文档</a>。</p><p class="MsoNormal">&nbsp;</p>
<div><div style="border:none;border-top:solid #E1E1E1 1.0pt;padding:3.0pt 0cm 0cm 0cm">
<p class="MsoNormal"><b>发件人:</b> Furina &lt;furina@example.com&gt;<br><b>发送时间:</b> 2026年12月17日 20:14<br><b>主题:</b> 方案确认</p></div></div>
<p class="MsoNormal">&nbsp;</p><p class="MsoNormal">请确认周三的方案。</p></div></body></html>"""

_IMG = "<img src=\"cid:p%d\" width=\"%d\" height=\"%d\" alt=\"照片 %d\" style=\"margin:4px\">"

FOXMAIL = """<div><div style="font-size:14px;font-family:Verdana,Arial,Helvetica,sans-serif;color:#000000;background-color:#FFFFFF">
<div>收到，照片附在下面。</div>
<div>%s%s%s</div>
<table width="100%%" cellpadding="0" cellspacing="0" bgcolor="#F4F4F4" style="margin-top:16px"><tr><td style="padding:8px">
<table width="100%%" cellpadding="8" cellspacing="0" bgcolor="#FFFFFF" style="border:1px solid #DDDDDD"><tr><td>
<div style="color:#888888;font-size:12px">------------------&nbsp;Original&nbsp;------------------</div>
<div style="font-size:12px;background:#efefef;padding:8px"><div><b>From:</b>&nbsp;"林知夏"&lt;zhixia.lin@example.com&gt;;</div><div><b>Subject:</b>&nbsp;周六写生</div></div>
<div style="color:#333333">周六潮水三点退到最低。</div></td></tr></table></td></tr></table>
<hr style="border:none;border-top:1px solid #CCCCCC"><div style="color:#999999;font-size:12px">Foxmail 7.2</div></div></div>""" % (
    _IMG % (1, 200, 100, 1), _IMG % (2, 200, 100, 2), _IMG % (3, 200, 100, 3))

VIVO = """<div style="background-color:#ffffff !important;color:#333333 !important;font-family:Arial,sans-serif;font-size:16px;padding:6px">
<div>好的，周六见。</div><div><br></div>
<div style="background:#f7f7f7;padding:10px;border-radius:6px;color:#666666"><span style="color:#999999">发自 vivo 手机</span></div>
<div style="margin-top:12px;border-left:3px solid #cccccc;padding-left:10px;color:#777777">林知夏 写道：周六去写生吗？</div></div>"""

QQ = """<style type="text/css">
.qqbody{background-color:#ffffff;color:#222222;font-size:14px;line-height:1.7}
.qqquote{background:#f8f8f8;border-left:3px solid #cccccc;padding:8px 12px;color:#555555}
.qqfoot{color:#999999;font-size:12px}
</style>
<div class="qqbody"><div>谢谢，收到了。</div><div><br></div>
<div style="font-size:12px;font-family:Arial;background:#EFEFEF;padding:8px"><b>------------------ 原始邮件 ------------------</b><br><b>发件人：</b> "Furina"&lt;furina@example.com&gt;<br><b>主题：</b> 终场彩排</div>
<blockquote class="qqquote">终场彩排改至周五 19:30。<blockquote class="qqquote">收到。</blockquote></blockquote>
<div class="qqfoot">来自 QQ 邮箱</div></div>"""

READING += [
    build(("Outlook 用户", "outlook@example.com"), "[outlook] 答复: 方案确认（Word 样式表）", "周三的方案我确认了。", OUTLOOK, 10),
    build(("Foxmail 用户", "foxmail@example.com"), "[foxmail] Re: 周六写生（嵌套表格 + 多张照片）", "收到，照片附上。", FOXMAIL, 11,
          related=[("p1", png(200, 100, lambda x, y: (200, 90, 60))), ("p2", png(200, 100, lambda x, y: (60, 150, 200))), ("p3", png(200, 100, lambda x, y: (230, 220, 90)))]),
    build(("vivo 用户", "vivo@example.com"), "[vivo] Re: 周六写生（内联 !important）", "好的，周六见。", VIVO, 12),
    build(("QQ 用户", "qq@example.com"), "[qq] 回复：终场彩排（样式表 + 内联）", "谢谢，收到了。", QQ, 13),
]
