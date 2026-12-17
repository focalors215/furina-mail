/* Preview sample data — fictional people and messages. */
window.FM_DATA = {
  me: { name: 'Furina', email: 'furina@example.com' },
  folders: [
    { id: 'INBOX',   name: '收件箱',       icon: 'inbox' },
    { id: 'Drafts',  name: '草稿箱',       icon: 'drafts' },
    { id: 'Sent',    name: '已发送邮件',   icon: 'sent' },
    { id: 'Archive', name: '归档',         icon: 'archive' },
    { id: 'Junk',    name: '垃圾邮件',     icon: 'junk' },
    { id: 'Trash',   name: '已删除邮件',   icon: 'trash' },
    { id: 'Theatre', name: '剧院事务',     icon: 'folder', children: [
      { id: 'Theatre/Rehearsal', name: '彩排', icon: 'folder' },
    ] },
    { id: 'Bills',   name: '账单',         icon: 'folder' },
    { id: 'Travel',  name: '旅行',         icon: 'folder' },
  ],
  messages: {
    INBOX: [
      { id: 1, from: '欧庇克莱歌剧院 · 演出部', email: 'stage@opera.example', date: '10:42', full: '2026年12月17日 星期四 10:42', subject: '《潮汐与审判》终场彩排时间调整', unread: true, flagged: true,
        attach: [{ name: '彩排日程.pdf', size: '284 KB' }], html: true,
        body: `<div style="font-family:Georgia,serif;color:#1d2433;background:#fbf8f1;padding:28px 30px;border-top:4px solid #b08d4c">
<p style="margin:0 0 4px;font:600 12px/1.4 -apple-system,sans-serif;letter-spacing:.12em;color:#8a6a2a">演出部通知</p>
<h1 style="margin:0 0 16px;font-size:24px;font-weight:600">终场彩排改至周五 19:30</h1>
<p style="margin:0 0 12px;line-height:1.7">各位演职人员：</p>
<p style="margin:0 0 12px;line-height:1.7">因舞台水幕系统需要额外调试，原定周四晚的终场彩排顺延至 <b>周五 19:30</b>。请主演于 18:45 前到达二号化妆间，乐团 19:00 调音。</p>
<table style="border-collapse:collapse;margin:16px 0;font:14px -apple-system,sans-serif">
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">化妆与服装</td><td>18:45</td></tr>
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">乐团调音</td><td>19:00</td></tr>
<tr><td style="padding:6px 16px 6px 0;color:#6b5a3a">终场彩排</td><td>19:30 – 22:00</td></tr></table>
<p style="margin:0;line-height:1.7">详细日程见附件。感谢各位的耐心。</p>
<p style="margin:20px 0 0;color:#6b5a3a">— 欧庇克莱歌剧院 演出部</p></div>` },
      { id: 2, from: '林知夏', email: 'zhixia.lin@example.com', date: '09:15', full: '2026年12月17日 星期四 09:15', subject: '周末去海边写生吗？', unread: true,
        body: '嗨，\n\n天气预报说周六放晴，潮水下午三点退得最远。我想去北岸那片礁石写生，带上那套新的水彩。\n\n你要一起吗？我可以九点来接你，顺路买咖啡。\n\n知夏' },
      { id: 3, from: '日历', email: 'calendar@example.com', date: '08:30', full: '2026年12月17日 星期四 08:30', subject: '提醒：今天 14:00 设计评审', unread: true,
        body: '设计评审 · Furina Mail 主题\n时间：今天 14:00 – 15:00\n地点：线上会议\n\n议程\n1. 登录页构图\n2. 液态玻璃参数\n3. 深色模式对比度' },
      { id: 4, from: '沈予安', email: 'yuan.shen@example.com', date: '昨天', full: '2026年12月16日 星期三 18:04', subject: 'Re: 主题配色方案第三稿', unread: true,
        attach: [{ name: '配色-v3.png', size: '1.8 MB' }, { name: '对比度测试.xlsx', size: '42 KB' }],
        body: '第三稿我看过了。宝石蓝作为主操作色很稳，香槟金只留在标记和高光上是对的，用多了会显得俗。\n\n深色模式下的次要文字我建议再提亮一点，附件里有对比度测试结果。\n\n> 2026年12月16日，Furina 写道：\n> 附上第三稿，请帮我看看深色模式。' },
      { id: 5, from: '代码仓库通知', email: 'notifications@repo.example', date: '昨天', full: '2026年12月16日 星期三 11:20', subject: '[furina-mail] 新的合并请求 #12：优化列表选中动画',
        body: '沈予安 请求将 2 个提交合并到 main。\n\n· 列表选中状态改用 transform 过渡\n· 修复键盘焦点在深色模式下不可见的问题\n\n查看合并请求以审阅更改。' },
      { id: 6, from: '账单中心', email: 'billing@example.com', date: '星期一', full: '2026年12月14日 星期一 07:00', subject: '12 月账单已生成', attach: [{ name: '账单-2026-12.pdf', size: '96 KB' }],
        body: '您好，\n\n您 12 月的账单已生成，金额 ¥ 128.00，将于 12 月 25 日自动扣款。\n\n账单详情见附件。' },
      { id: 7, from: 'Aria Chen', email: 'aria.chen@example.com', date: '星期日', full: '2026年12月13日 星期日 21:47', subject: 'Photos from the harbor', flagged: true, attach: [{ name: 'harbor-01.jpg', size: '3.2 MB' }],
        body: 'Hi Furina,\n\nHere are the photos from Saturday. The one with the fountain at dusk came out beautifully — the light on the water is exactly what you described.\n\nAria' },
      { id: 8, from: '旅行助手', email: 'trips@example.com', date: '12月12日', full: '2026年12月12日 星期六 15:12', subject: '你的行程：上海 → 巴黎',
        body: '行程已确认\n\n12月28日 23:55 上海浦东 → 12月29日 06:20 巴黎戴高乐\n座位 32A · 托运行李 1 件\n\n祝旅途愉快。' },
      { id: 9, from: '周以宁', email: 'yining.zhou@example.com', date: '12月10日', full: '2026年12月10日 星期四 20:30', subject: '读书会第十二期书单',
        body: '本期主题是「水」。\n\n1.《海浪》\n2.《老人与海》\n3.《水的密码》\n\n下周三晚上七点，老地方见。' },
      { id: 10, from: '城市图书馆', email: 'library@example.com', date: '12月8日', full: '2026年12月8日 星期二 10:05', subject: '你预约的书已到馆',
        body: '你预约的《歌剧院的幽灵》已到馆，请于 12 月 15 日前到一楼服务台领取。' },
      { id: 11, from: '物业服务', email: 'service@example.com', date: '12月6日', full: '2026年12月6日 星期日 09:00', subject: '停水通知（12 月 9 日）',
        body: '因管道检修，12 月 9 日 09:00 – 15:00 小区停水，请提前储水。给您带来不便，敬请谅解。' },
      { id: 12, from: '陈默', email: 'mo.chen@example.com', date: '12月3日', full: '2026年12月3日 星期四 16:40', subject: 'Re: 关于下个月的合作',
        body: '好的，那我们一月第二周再约。合同草稿我先发给法务看一下。\n\n陈默' },
    ],
    Drafts: [
      { id: 101, from: '林知夏', email: 'zhixia.lin@example.com', date: '昨天', full: '2026年12月16日 星期三 23:10', subject: '回复：周末去海边写生吗？', body: '好呀，九点见。记得带' },
    ],
    Sent: [
      { id: 201, from: '沈予安', email: 'yuan.shen@example.com', date: '昨天', full: '2026年12月16日 星期三 10:02', subject: '主题配色方案第三稿', body: '附上第三稿，请帮我看看深色模式。' },
      { id: 202, from: 'Aria Chen', email: 'aria.chen@example.com', date: '星期日', full: '2026年12月13日 星期日 22:15', subject: 'Re: Photos from the harbor', body: 'They are wonderful. Thank you!' },
    ],
    Archive: [
      { id: 301, from: '欧庇克莱歌剧院 · 演出部', email: 'stage@opera.example', date: '11月20日', full: '2026年11月20日', subject: '新季演出排期', body: '新季排期已公布。' },
      { id: 302, from: '周以宁', email: 'yining.zhou@example.com', date: '11月12日', full: '2026年11月12日', subject: '读书会第十一期回顾', body: '谢谢大家的分享。' },
    ],
    Junk: [
      { id: 401, from: 'Prize Desk', email: 'win@spam.example', date: '星期二', full: '2026年12月15日', subject: '恭喜！你已被选中', body: '（垃圾邮件）' },
    ],
    Trash: [
      { id: 501, from: '促销', email: 'deals@example.com', date: '12月1日', full: '2026年12月1日', subject: '冬季特卖最后一天', body: '…' },
    ],
  },
  contacts: [
    { name: 'Aria Chen', email: 'aria.chen@example.com', phone: '+1 415 555 0132', org: 'Harbor Studio' },
    { name: '陈默', email: 'mo.chen@example.com', phone: '138 0000 1203', org: '潮汐文化' },
    { name: '林知夏', email: 'zhixia.lin@example.com', phone: '139 0000 5521', org: '' },
    { name: '沈予安', email: 'yuan.shen@example.com', phone: '136 0000 7788', org: '独立设计师' },
    { name: '周以宁', email: 'yining.zhou@example.com', phone: '137 0000 3344', org: '读书会' },
    { name: '欧庇克莱歌剧院 · 演出部', email: 'stage@opera.example', phone: '', org: '欧庇克莱歌剧院' },
  ],
};
