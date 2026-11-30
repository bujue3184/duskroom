// 电脑和手机按同一顺序读取，entry 可独立替换。
// 纯净版：社交类应用默认指向空白本地页，把 entry 换成你的主页或内容即可。
window.desktopApps = [
  { id: 'journal', name: '不觉手记', iconSrc: 'os/icons/bujue.png', entry: 'apps/journal/index.html' },
  { id: 'wechat', name: '微信', iconSrc: 'os/icons/wechat.png', entry: 'apps/wechat/index.html' },
  { id: 'qq', name: 'QQ', iconSrc: 'os/icons/qq.png', entry: 'apps/qq/index.html' },
  { id: 'douyin', name: '抖音', iconSrc: 'os/icons/douyin.png', entry: 'apps/douyin/index.html' },
  { id: 'redbook', name: '小红书', iconSrc: 'os/icons/redbook.png', entry: 'apps/redbook/index.html' },
  { id: 'bilibili', name: '哔哩哔哩', iconSrc: 'os/icons/bilibili.png', entry: 'apps/bilibili/index.html' },
  { id: 'open-source', name: '开源项目', iconSrc: 'os/icons/open-source.png', folder: true },
  { id: 'cinderwatch', name: 'Cinderwatch', iconSrc: 'os/icons/cinderwatch.webp', entry: 'apps/cinderwatch/index.html', game: true, parent: 'open-source', author: 'kevintngo', source: 'https://github.com/kevintngo/cinderwatch', license: 'MIT', licensePath: 'apps/cinderwatch/LICENSE' },
  { id: 'dark-room', name: '小黑屋', iconSrc: 'os/icons/dark-room.png', entry: 'apps/dark-room/index.html?lang=zh_cn&ignorebrowser=true', game: true, parent: 'open-source', author: 'Michael Townsend · doublespeak games', source: 'https://github.com/doublespeakgames/adarkroom', license: 'MPL-2.0', licensePath: 'apps/dark-room/LICENSE.md' },
  { id: '2048', name: '2048', iconSrc: 'os/icons/2048.png', entry: 'apps/2048/index.html', game: true, parent: 'open-source', author: 'Gabriele Cirulli', source: 'https://github.com/gabrielecirulli/2048', license: 'MIT', licensePath: 'apps/2048/LICENSE.txt' },
  { id: 'hex-island', name: '六边形小岛', iconSrc: 'os/icons/hex-island.png', entry: 'https://island.bujue.chat/', openMode: 'tab' }
];