# Duskroom · 个人主页骨架

![Duskroom 演示](docs/cover.gif)

一个纯前端的个人主页骨架：**3D 黄昏书房 + 网页桌面**。打开是一间书桌近景的小屋，点笔记本进入仿 Windows 的网页桌面，点八音盒打开唱片架。无后端、无构建，静态托管即可运行。

本仓库是**纯净版**：手记、歌单、社交链接、个人贴图等内容已全部清空，只保留可运行的架子，方便你填入自己的内容做成个人首页。

## 特性

- **3D 小屋**：three.js 实时渲染，固定视角的书桌近景；笔记本屏幕是实时投影的真实桌面，八音盒可开盖、换片、拨齿演奏。
- **网页桌面**：Windows 风格窗口管理（WinBox）、任务栏、开始菜单；移动端有独立启动器布局。
- **手记**：静态文章列表 + 独立正文页，支持「我写的 / 我收藏的」两个栏目。
- **应用目录**：`apps/catalog.js` 集中登记，桌面图标、开始菜单、任务栏共用一份数据。
- **内置开源小游戏**：2048、Cinderwatch、小黑屋（A Dark Room），均保留原作者与许可证。
- **音乐**：八音盒唱片架支持运行时导入本地 MP3；也可预制歌单。

## 快速开始

需要经由 HTTP 访问（`file://` 直开无法加载场景资源）。

**一句话部署（Windows PowerShell 7）**：复制下面这行回车，自动下载、解压、起服务、开浏览器：

```powershell
irm https://raw.githubusercontent.com/bujue3184/duskroom/main/install.ps1 | iex
```

若你的网络访问 raw.githubusercontent.com 不稳定，可改用下方手动方式。

**Windows 零依赖预览**（PowerShell 自带 HttpListener）：

```powershell
pwsh -File preview.ps1
```

然后打开 <http://127.0.0.1:8123/>。可用 `-Port` 换端口。

**任意静态服务器**：

```bash
npx serve .
# 或
python -m http.server 8123
```

部署到 Cloudflare Pages / GitHub Pages / 任意静态托管均可，无需构建步骤。

## 目录结构

```
index.html          入口（房间 + 桌面 + 八音盒 UI）
apps/
  catalog.js        应用清单（图标、名称、entry、外链）
  room/             3D 小屋：场景脚本、几何、贴图、编曲器
  journal/          手记：entries.js 数据 + 正文 HTML
  wechat/ qq/ ...   各应用页面（纯净版为空白占位）
  2048/ cinderwatch/ dark-room/   内置开源游戏
os/
  home.js           桌面窗口/任务栏/移动端逻辑
  music.js          播放器
  recordings.js     预制歌单数据（纯净版为空）
  playlist.js       歌单管理（含本地导入）
  media/            头像、壁纸
  icons/            应用图标
  vendor/           第三方库与许可声明（NOTICE.txt）
preview.ps1         零依赖本地预览脚本
```

## 定制入口

| 想改什么 | 改哪里 |
|---|---|
| 应用图标 / 名称 / 链接 | `apps/catalog.js` |
| 手记文章 | `apps/journal/entries.js` 登记 + 同目录放正文 HTML |
| 预制歌单 | `os/recordings.js` + 根目录 `music/` 放音频 |
| 头像 / 壁纸 | `os/media/` |
| 房间贴图 | `apps/room/*.webp` |
| 品牌名 | 全局搜索替换 `不觉` / `bujue` / `BUJUE` |

社交类应用（微信/QQ/抖音/小红书/B站）默认指向空白本地页，把 `catalog.js` 里对应的 `entry` 换成你的主页或内容页即可；`openMode: 'tab'` 表示新标签页打开外链。

## 许可

- 本项目：MIT，见 [LICENSE](LICENSE)。
- 第三方组件（Fluent UI / Lit / Material Web / WinBox / Swarm 等）：见 [os/vendor/NOTICE.txt](os/vendor/NOTICE.txt)。
- 内置游戏各自许可：`apps/2048/LICENSE.txt`、`apps/cinderwatch/LICENSE`、`apps/dark-room/LICENSE.md`。
- 房间素材来自 [Poly Haven](https://polyhaven.com/license)（CC0）。
- 八音盒预制曲目引擎中的文本谱均为公有领域作品。

> 纯净版不含任何商业音乐文件。若自行添加音乐，请确保你拥有相应授权。