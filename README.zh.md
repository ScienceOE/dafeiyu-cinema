# 大肥鱼影院

[English](README.md) | **简体中文** | [한국어](README.ko.md) | [Русский](README.ru.md) | [Español](README.es.md)

**Agent 在忙，鱼先游一会儿。**

一个开源的 DeepSeek Harness 侧栏观影插件。点 DSH 左侧栏的「大肥鱼影院」，从八个视频／直播站点里挑一个频道，就能在 DSH 主工作区里登录、搜索和看视频。

> 当前版本 **1.5.2**，包名 **`dafeiyu-cinema`**，MIT 许可。不是 DeepSeek 官方插件，与各视频平台也没有官方关联。
>
> **个人项目**：由作者独自开发和维护，不接受外部开发、维护、Pull Request 或代为维护。GitHub Issues 和 Discussions 已关闭。你可以按 MIT 许可自行 Fork 使用，但上游不会合并外部修改。

## 支持频道

| 频道 | 首页 | 说明 |
| --- | --- | --- |
| 哔哩哔哩 | https://www.bilibili.com/ | 动画、知识、番剧 |
| 抖音 | https://www.douyin.com/ | 短视频与直播 |
| 腾讯视频 | https://v.qq.com/ | 剧集、综艺、电影 |
| 快手 | https://www.kuaishou.com/ | 短视频与直播 |
| Twitch | https://www.twitch.tv/ | 海外游戏直播 |
| Netflix（奈飞） | https://www.netflix.com/ | 影视剧集与纪录片，受地区、订阅和 DRM 限制 |
| YouTube | https://www.youtube.com/ | 创作者视频、音乐与直播 |
| TikTok | https://www.tiktok.com/ | 短视频与创作者内容 |

插件只在本机浏览器里打开各站点自己的网页，不代理、不下载、不破解视频，也不绕过 DRM、付费墙、地区限制或验证码。登录、会员、版权、清晰度和验证码均由站点决定。

> **海外站点说明**：Twitch、Netflix、YouTube、TikTok 可能受所在地区网络、账号所在区、订阅、DRM、站点对无界面浏览器的限制或页面改版影响。**能打开首页不代表一定能播放视频**；页面加载失败时会显示错误，可以稍后重试。
>
> 1.5.0 开发环境实测时，原四个站点正常到达 ready；这四个新站点分别遇到连接超时、重置或区域返回 “Not Available”，因此本次**没有确认它们的实际视频播放**。插件提供的是对应官方网页入口；是否可用取决于你的网络和账号条件。

## 功能

- **八个频道**：每个频道是独立页面标签，切换时留在后台，离开时暂停音视频。
- **五种语言**：插件界面和文档提供英语、简体中文、韩语、俄语和西班牙语；英语是仓库默认首页。界面会跟随 DSH 语言选择，韩语由本插件作为附加语言包提供。
- **Edge 优先，Chrome 回退**：Windows 优先使用系统 Microsoft Edge，找不到时用 Google Chrome；`DSH_DAFEIYU_BROWSER` 可显式覆盖。Edge 与 Chrome 使用不同资料目录，避免互相锁住或误停。
- **自适应串流**：连续画面变化或最近有输入时目标间隔约 **40 ms**，页面安静后自动回到 **75 ms**；JPEG 质量保持 **95**。每个订阅者最多保留一个待发新帧，并尊重背压。
- **串流失败可重试**：画面串流连续启动失败会显示本地化错误和「再试一次」，不会只有日志。启动重试总预算约 16 秒。
- **输入**：鼠标、右键、双击／三击、滚轮、键盘、中文输入法和粘贴都经已鉴权本机链路转发到影院浏览器。`Ctrl+Shift+Tab` 退出舞台键盘捕获。
- **登录保底约 6 天**：站点 Cookie 由私有浏览器资料与加密备份保存；切换 Edge／Chrome 后仍可恢复。操作详情见下。

## 安装

### 运行环境

- 主版本在 Windows 的 DSH Desktop `0.4.0-alpha.1` 上开发和测试，`package.json` 的 `engines.dsh` 固定为 `0.4.0-alpha.1`。
- 另提供独立的 `compat/dsh-0.3.0-rc.4` 兼容分支，适用于官方 `@deepseek-ai/dsh@0.3.0-rc.4`（当时 npm `latest` 指向的候选版本）。请按自己的 DSH 版本选择对应 Release，不要混装。
- 需要本机安装 Microsoft Edge 或 Google Chrome；没有公共 CDN、运行时 npm 依赖或安装脚本。macOS／Linux 没有逐一实机验证。

### 从 GitHub 源码安装

```powershell
git clone https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

在 DSH 的插件管理界面使用本地目录安装功能，选择包含 `package.json` 的仓库根目录，然后启用「大肥鱼影院」。也可以安装生成的 `.tgz`。不要手动编辑 profile 的 `package.json` 或 `cordis.patch.yml`。

### npm

包名为 **`dafeiyu-cinema`**。npm 的发布由作者操作；**npm 包页面列出实际可用的版本**。如果 npm 上还没有 1.5.2，请安装本 GitHub Release，或从源码运行 `npm pack`；1.5.2 的 GitHub Release 包含完整的五语说明。

升级或切换 Host 代码后，应重新加载插件并核对实际运行的浏览器。DSH 可能缓存已加载的 CommonJS 模块；本版使用版本化文件名的 Host（`host-1.5.0.cjs`）。

## 登录保留：保底约 6 天

- **备份范围是影院浏览器里的站点网络 Cookie，包括登录 Cookie 和统计、偏好等非登录 Cookie**，没有按名称或用途筛选。它们在同一份加密备份中维护到期与恢复规则。
- 新出现或轮换的 Cookie 从首次保存起获得 **6 天**保底期限。反复看到同一个值不会延长；网站重新签发 Cookie（值变化）或重新登录才重新计期。
- **网站自己设置的更长有效期会保留**；短于保底期限的本地到期会延长到保底。站点让会话在服务端失效、清除 Cookie 或主动要求重登时仍按站点规则。
- 正常停用时做最终快照；运行期间每 5 秒观察一次，但只有 Cookie 状态或期限变化时才重写加密备份。Windows 上 DPAPI 在异步子进程中执行，不阻塞 DSH Host 事件循环。
- 如果旧备份无法读取、解密或恢复，Host 保留原文件、停止覆盖并把状态标为降级，不会用空快照替换。正常启动时以备份为准，可覆盖旧引擎资料里的陈旧值；若是启动读取失败后的晚恢复，则只补缺失 Cookie，保留浏览器中较新的同名值和较长有效期，回灌成功前不写盘。

这是 Cookie 保底，不保证每个站点在任意地区、风控或账号条件下都保持登录。Web Storage、Service Worker 和 IndexedDB 不会跨引擎复制。

## 为什么是画面串流

第一版曾使用 DSH Desktop 的官方受限 `<webview>` 直接渲染，但其访客是进程内临时分区，退出 DSH 后登录丢失。为了让独立浏览器保留登录，本插件由本机 Edge／Chrome 承载网页，再传到面板：

1. Chromium 以 `Page.startScreencast` 输出 JPEG（质量 95）。Host 取最新画面并节流，通过 DSH `webServer` 的鉴权路由 `/dafeiyu-cinema/api/events` 以 SSE 发给已登录的 DSH 客户端。
2. 客户端把位图完整解码后画到 Canvas，旧帧不会和新帧混在页面上。每个订阅者最多保留一个待发新帧，慢客户端不会让 Host 无限堆积 JPEG。
3. 鼠标、滚轮、键盘、输入法文本和粘贴经已鉴权路由发回 Host，再转成 Chromium DevTools Input 事件。输入队列有界、会合并连续鼠标移动；离开频道时丢弃过期输入并保留释放事件。
4. 声音不包含在 JPEG 帧里，由后台浏览器自己处理。文字锐度、动态流畅度仍不及原生浏览器；当前不是 WebRTC／硬件视频串流。

安全渲染需要较新的浏览器和 Web API。插件没有自定义页面构建步骤，客户端直接使用原生 React `createElement`。核心回归结果见下文。

## 隐私与安全

- 插件不发送遥测、不向模型注入站点内容，也不新增模型工具、提示词或 Session 事件。
- Host 的 HTTP 路由使用 `auth: 'required'`，只有本机已鉴权的 DSH 客户端可访问。DevTools 控制端口由浏览器分配在回环地址，控制地址不交给网页或 DSH 前端。
- 渲染进程只收到画面、标题、URL、加载／历史状态及本地提示。Cookie 值只在 Host 与浏览器、加密库之间处理，不进入 React 状态、界面、项目文档或日志。
- 你主动输入的按键、输入法文本和粘贴内容会经已鉴权链路和 Host 内存转发给影院浏览器，但不写入插件日志、会话、遥测或模型上下文，也不会自动填入已保存密码。
- Windows 用当前用户的 DPAPI 加密备份；其他平台用本地随机 AES-256-GCM 密钥。备份位于 `$DSH_HOME/dafeiyu-cinema/cookie-vault.bin`，资料目录还包含浏览器自己的 Cookie 数据库。它们是本地用户级保护，不等同硬件密钥或能抵御同一系统用户下的恶意进程。
- 站点弹窗、`window.open` 的 HTTP(S) 地址留在当前频道打开；空弹窗或非 HTTP(S) 地址不会把当前频道导航走。个别依赖外部应用或下载的站点流程可能不可用。
- Host 按 Chromium 兼容版本设置标准桌面 User-Agent，不带 `Headless` 或夸大的 `Edg/` 标识；这是站点兼容标识，不保证站点长期接受。

## 文件

- `client.js`：浏览器端 React 主面板、八个频道、五语字典、Canvas、输入代理、工具栏、主题样式、鲸鱼图引用与错误提示。
- `host-1.5.0.cjs`：本机 Host 浏览器服务、Edge 优先／Chrome 回退、引擎隔离的资料目录与 PID、SSE 与命令路由、CookieVault、异步 DPAPI、自适应 40／75 ms 帧节流、串流失败状态、CDP 输入转发与清理。
- `index.js`：注册 Host `webServer` 路由与生命周期。
- `README.md`、`README.zh.md`、`README.ko.md`、`README.ru.md`、`README.es.md`：五种语言的说明，你正在看的是简体中文。
- `package.json`、`cordis.patch.yml`、`assets/deepseek-whale.png`、`icon.svg`、`locale/*.json`（五种语言的插件管理标题、描述与详情入口）、`LICENSE`。

## 验证摘要

开发与验证使用临时资料目录、自有回环测试页和**合成 Cookie**，不使用真实账号的 Cookie 或凭据。以下是人工整理的摘要，不是随包提供的完整测试套件。

- **1.5.2 多语言**：英语、简体中文、韩语、俄语和西班牙语界面字典键集一致，语言切换与插件详情文档在隔离 DSH 环境中验证；英语已设为 GitHub 仓库首页。
- **1.5.0 新增频道**：八个频道定义、五语字典和 Host 合法频道检查通过。隔离真实 Edge 打开原四个站点（哔哩哔哩、抖音、腾讯视频、快手）均到达 ready 并收到有效 `1280×760` JPEG；四个新站点在开发网络下的实测结果为：Twitch、YouTube 出现连接超时或重置；TikTok 连接被重置；Netflix 返回 “Not Available” 区域页（无标题、无视频），因此没有把新站点标记为播放已验证。
- **1.4.0 自适应串流**：真实 Edge 持续动画页由固定 75 ms 档的约 12.0 fps 提升到 20.3 fps，帧间隔 p50 83.7 ms → 49.9 ms、p95 89.2 ms → 53.4 ms。连续变化时进入 40 ms 档；停止变化后不再收到新帧且目标回到 75 ms；输入后立即回到快速档约 0.9 秒。真实客户端包在 Edge 中验证了双击／三击、滚轮、输入队列、NumpadEnter、AltGr、焦点退出和错误重试。
- **1.4.0 串流错误**：模型注入连续 5 次 `Page.startScreencast` 失败后广播 `stream-failed`；真实客户端显示本地化错误、关闭失效 SSE，点击重试可建立新流。
- **1.3.1 数据与可靠性**：登录 Cookie 保底、同值不续期、换值重新计期、到期不恢复、短长期限规则通过；模拟读取解密失败或格式损坏时原备份逐字节保留，恢复时补回旧 Cookie 并保留浏览器较新值／较长有效期。DPAPI 异步执行时事件循环仍处理定时器。真实 Edge 中 UTF-8 分块、并发打开、启动失败、自适应缩放、浏览器停顿等模型检查通过。
- **历史正式环境**：1.3.0/1.4.0 的私有发布验证过 Windows 系统 Edge、持久登录资料和原有 B站登录可见；公开仓库不包含这些实机截图、浏览器资料或账号信息。1.4.0 针对 DSH `0.4.0-alpha.1`；DSH `0.3.0-rc.4` 另有兼容分支，使用对应安装包并按该分支 README 为准。
- **已知边界**：没有等待真实六天做墙上时钟测试；长时间稳定性和压力、音频听感（当前没有音频串流，声音由后台浏览器自行处理）、不同地区网络／账号／DRM 及所有站点页面流程均未完整验收。

## 个人项目与维护

这是作者自己开发着玩的个人项目，**不接受别人的开发、维护、Pull Request、共同维护或代为维护**，也不处理功能请求。GitHub Issues、Discussions、Projects 和 Wiki 均已关闭。代码采用 MIT 许可，你可以自行 Fork 修改，但上游不会合并外部改动。

作者本地维护时会使用临时 `DSH_HOME` 与独立浏览器资料目录验证，不使用真实账号或生产 Cookie 做自动化测试；提交日志、截图、录制或测试数据前会移除个人账号、头像昵称、推荐内容、本机用户名／路径、会话 ID、令牌和其他隐私信息。

## 许可

代码采用 [MIT License](./LICENSE) 许可。站点品牌、视频内容及其服务归各权利人所有；本项目与 DeepSeek、哔哩哔哩、抖音、腾讯视频、快手、Twitch、Netflix、YouTube、TikTok 没有官方关联。
