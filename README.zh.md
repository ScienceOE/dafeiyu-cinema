# 大肥鱼影院

[English](README.md) | **简体中文** | [한국어](README.ko.md) | [Русский](README.ru.md) | [Español](README.es.md)

**Agent 在忙，鱼先游一会儿。**

一个开源的 DeepSeek Harness 侧栏观影插件。点 DSH 左侧栏的「大肥鱼影院」，从八个视频／直播站点里挑一个频道，就能在 DSH 主工作区里登录、搜索和看视频。

> 包名 **`dafeiyu-cinema`** · MITNC-1.1 许可。不是 DeepSeek 官方插件，与各视频平台也没有官方关联。
>
> **先按你的 DSH 版本选构建：**
>
> | 你的 DSH | 安装这个包 | npm 标签 | GitHub Release |
> | --- | --- | --- | --- |
> | 官方 `@deepseek-ai/dsh@0.3.0-rc.5` | `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `latest` | `v1.7.2-dsh0.3.0-rc.5` |
> | DSH Desktop `0.4.1-alpha.1` 开发版构建 | `dafeiyu-cinema@1.7.4` | `next` | `v1.7.4` |
>
> **两个构建只装一个。** 直接运行 `npm install dafeiyu-cinema` 会安装 npm `latest`，那是官方 DSH `0.3.0-rc.5` 的构建。DSH Desktop `0.4.1-alpha.1` 请用 `dafeiyu-cinema@next`、`dafeiyu-cinema@1.7.4`，或 GitHub Release `v1.7.4`。
>
> **个人项目**：由作者独自开发和维护，不接受外部开发、维护、Pull Request、共同维护、代为维护或功能请求。GitHub Issues 和 Discussions 已关闭。你可以按 MITNC-1.1 许可自行 Fork 使用，但上游不会合并外部修改。
>
> **维护范围**：本项目为个人维护的开源插件，仅保证作者已验证的环境。其他系统、浏览器或网站环境下出现安装和运行问题，请自行排查、fork 修改，或交给本地 agent 协助处理。作者不提供个别环境适配、功能请求或维护支持。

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

- **八个频道**：每个频道是独立页面标签，切换时留在后台；离开时暂停正在播放的音视频元素和运行中的 WebAudio，切回时只恢复本插件暂停的媒体对象。
- **频道内存管理**：当前频道工具栏有「关闭频道」；首页显示已打开频道数量和绿点，并提供需要确认的「关闭全部频道」。关闭最后一个频道或全部频道时，会先写入最终加密 Cookie 快照，再关闭整个私有浏览器，DSH 和插件仍保持启用。没有观看者的频道约 15 分钟后自动释放（每 30 秒检查）；在此之前切回会复用原页面。关闭页面不会退出登录。
- **五种语言**：插件界面和文档提供英语、简体中文、韩语、俄语和西班牙语；英语是仓库默认首页。界面会跟随 DSH 语言选择，韩语由本插件作为附加语言包提供。
- **Edge 优先，Chrome 回退**：Windows 优先使用系统 Microsoft Edge，找不到时用 Google Chrome；`DSH_DAFEIYU_BROWSER` 可显式覆盖。Edge 与 Chrome 使用不同资料目录，避免互相锁住或误停。
- **自适应串流**：连续画面变化或最近有输入时目标间隔约 **40 ms**，页面安静后自动回到 **75 ms**；JPEG 质量保持 **95**。每个订阅者最多保留一个待发新帧，并尊重背压。
- **串流失败可重试**：画面串流连续启动失败会显示本地化错误和「再试一次」，不会只有日志。启动重试总预算约 16 秒。
- **浏览器假死恢复**：关闭或新建标签页时如果浏览器控制通道已关闭或无响应，「再试一次」会关闭这个私有浏览器、丢弃旧标签页并重新启动。
- **输入**：鼠标、右键、双击／三击、滚轮、键盘、中文输入法和粘贴都经已鉴权本机链路转发到影院浏览器。`Ctrl+Shift+Tab` 退出键盘捕获，显示错误遮罩时也有效。粘贴只支持纯文本（最多 2,048 个字符），不会触发站点原生 `paste` 事件，也不携带图片或富文本。
- **登录保底约 6 天**：站点 Cookie 由私有浏览器资料与加密备份保存；切换 Edge／Chrome 后仍可恢复。操作详情见下。

## 安装

### 运行环境

- Windows。`1.7.4` 为私有 headless 浏览器增加残留进程自愈：启动前 Host 会在本机查找命令行中 `--user-data-dir` 精确等于影院专用资料目录的残留主浏览器进程；若其控制端口仍可用就重新接管，否则先正常关闭它，再启动新实例；`browser.pid` 只在该浏览器进程确实退出后才删除。新增恢复测试使用真实 headless Edge 并在运行中删除状态文件。入口、频道与 `engines.dsh` 保持与 `1.7.3` 相同。
- 本机需要安装 Microsoft Edge 或 Google Chrome；没有公共 CDN、运行时 npm 依赖或安装脚本。macOS、Linux 等其他桌面平台未逐一实机验证。

### 从 npm 安装

| 你的 DSH | 命令 | 安装结果 |
| --- | --- | --- |
| 官方 `@deepseek-ai/dsh@0.3.0-rc.5` | `npm install dafeiyu-cinema@latest` 或 `npm install dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `1.7.2-dsh0.3.0-rc.5` |
| DSH Desktop `0.4.1-alpha.1` 开发版构建 | `npm install dafeiyu-cinema@next` 或 `npm install dafeiyu-cinema@1.7.4` | `1.7.4` |

直接运行 `npm install dafeiyu-cinema` 等同于 `@latest`：它会安装官方 DSH `0.3.0-rc.5` 的构建，**不是** DSH Desktop `0.4.1-alpha.1` 的构建。

### 从 GitHub 源码安装

按你的 DSH 版本选择对应的一组命令。

**官方 `@deepseek-ai/dsh@0.3.0-rc.5` → 包 `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5`**（Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5)；分支 `compat/dsh-0.3.0-rc.5`）：

```powershell
git clone --branch v1.7.2-dsh0.3.0-rc.5 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

生成 `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz`。

**DSH Desktop `0.4.1-alpha.1` 开发版构建 → 包 `dafeiyu-cinema@1.7.4`**（Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4)；分支 `main`）：

```powershell
git clone --branch v1.7.4 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

生成 `dafeiyu-cinema-1.7.4.tgz`。

在 DSH 插件管理中使用本地归档安装对应构建生成的 `.tgz`；也可以用本地目录安装，选择包含 `package.json` 的已检出仓库根目录，再启用「大肥鱼影院」。只安装一个构建。不要手动编辑 profile 的 `package.json` 或 `cordis.patch.yml`。

### 从 GitHub Release 安装

| 你的 DSH | 下载这个附件 |
| --- | --- |
| 官方 `@deepseek-ai/dsh@0.3.0-rc.5` | Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5) → `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz` |
| DSH Desktop `0.4.1-alpha.1` 开发版构建 | Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4) → `dafeiyu-cinema-1.7.4.tgz` |

在 DSH 插件管理中使用本地归档安装下载的 `.tgz`。

DSH `0.3.0-rc.4` 是旧版本：请使用单独的 Release `v1.6.0-dsh0.3.0-rc.4` 与分支 `compat/dsh-0.3.0-rc.4`。

升级或切换 Host 代码后，应重新加载插件并核对实际运行的浏览器。DSH 可能缓存已加载的 CommonJS 模块；本版使用版本化文件名的 Host（`host-1.7.0.cjs`）。

## 登录保留：保底约 6 天

- **备份范围是影院浏览器里的站点网络 Cookie，包括登录 Cookie 和统计、偏好等非登录 Cookie**，没有按名称或用途筛选。它们在同一份加密备份中维护到期与恢复规则。
- 新出现或轮换的 Cookie 从首次保存起获得 **6 天**保底期限。反复看到同一个值不会延长；网站重新签发 Cookie（值变化）或重新登录才重新计期。
- **网站自己设置的更长有效期会保留**；短于保底期限的本地到期会延长到保底。站点让会话在服务端失效、清除 Cookie 或主动要求重登时仍按站点规则。
- **运行中的浏览器也会回写，不只靠启动恢复。** Cookie 仍在 6 天保底期内时，每次定期快照都会检查它在浏览器里的到期时间。如果短于保底时间，Host 通过 Chromium 的 Cookie API 把保底时间写回，后续快照不会反复写已经延长过的 Cookie。极短的 Cookie 如果在两次快照之间自然过期，只要保底期还在就可从备份恢复；但在自然到期前被站点主动删除的 Cookie 不会被无限复活。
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
- 获准的 HTTP(S) 链接被普通左键点击、本来会请求新弹窗时，会在当前频道打开。这包括 `target="_blank"`，以及页面中不存在同名 `iframe`、`frame`、`embed` 或 `object` 的其他非保留命名目标。窗口捕获阶段的兼容监听器先于站点处理函数运行并抑制原生弹窗，但不停止事件传播，也不让后续站点监听器看到是 Host 取消了默认行为。它会跟踪站点的 `preventDefault()`（包括通过 `Event.prototype` 发起的调用）和旧式 `returnValue = false` 取消，并把当前频道导航推迟到下一个任务，因此站点取消后即可阻止导航。站点已经阻止的点击、带修饰键的点击、下载、`_self`／`_parent`／`_top`、匹配已有命名框架的目标和非 HTTP(S) 地址都交给浏览器处理。传给 `window.open` 的 HTTP(S) 地址仍会立即在当前频道导航（函数返回当前窗口）；依赖独立弹窗句柄轮询或额外窗口特性的 OAuth 流程可能不可用。其他路径打开的弹窗不会画到面板里。
- Host 呈现一致的桌面 Chrome 身份：User-Agent 字符串、`userAgentMetadata`／`Sec-CH-UA` 提示、`navigator.platform` 以及推导的架构、位数和版本字段互相一致，不带 `Headless` 或 Edge 专属品牌。选用 Edge 时实际运行的仍是 Edge 二进制；这是兼容性覆盖，不保证站点一定接受，也不保证每个操作系统版本细节都与原生一致。

## 文件

- `client.js`：浏览器端 React 主面板、八个频道、五语字典、Canvas、输入代理、工具栏、主题样式、鲸鱼图引用与错误提示。
- `host-1.7.0.cjs`：本机 Host 浏览器服务、Edge 优先／Chrome 回退、引擎隔离的资料目录与经校验的 PID 重连、SSE 与命令路由、带运行期到期回写的 CookieVault、异步 DPAPI、自适应 40／75 ms 帧节流、串流失败状态、CDP 输入转发、一致的浏览器身份、精确媒体／WebAudio 暂停与续播、弹窗兼容、重启恢复与清理，并支持显式关闭频道、空闲浏览器释放和按需 CDP 网络监听。
- `index.js`：注册 Host `webServer` 路由与生命周期。
- `README.md`、`README.zh.md`、`README.ko.md`、`README.ru.md`、`README.es.md`：五种语言的说明，你正在看的是简体中文。
- `docs/GUIDE*.md`：五种语言的简短用户指南，也是插件管理「概述」默认展示的文档。
- `package.json`、`cordis.patch.yml`、`assets/deepseek-whale.png`（360×640 优化后的首页插画，约 233 KB）、`icon.svg`、`locale/*.json`（五种语言的插件管理标题、描述与详情入口）、`LICENSE`。

## 验证摘要

开发与验证使用临时资料目录、自有回环测试页和**合成 Cookie**，不使用真实账号的 Cookie 或凭据。以下是人工整理的摘要，不是随包提供的完整测试套件。

- **1.7.4 残留浏览器自动恢复（2026-12-30）**：隔离测试使用真实 headless Edge，先启动影院私有浏览器，再删除 `browser.pid` 与 `DevToolsActivePort`，确认新的 Host 能按精确资料目录发现该进程、重新接管、恢复两个状态文件并确认 CDP 可用；对没有可用控制端口的残留浏览器，确认会被安全关闭并替换为新实例；正常释放会结束被接管的浏览器。另在 Windows 桌面端 DSH `0.4.1-alpha.1` 的影院面板复测：关闭孤儿浏览器后，哔哩哔哩频道正常加载，点击视频卡片能跳转到视频页；未登录 B 站的环境下视频实际播放仍未验证。
- **DSH `0.4.1-alpha.1` 兼容性（2026-12-30）**：`1.7.3` 仅更新 `engines.dsh` 为 `^0.4.1-alpha.1` 并刷新文档与安装包版本，运行逻辑与 `1.7.2` 相同。在 Windows 桌面端 DSH `0.4.1-alpha.1` 中确认插件已启用且状态为 active，Host 路由 `/dafeiyu-cinema/api` 已注册并受鉴权保护，主面板与侧栏入口均已注册且生效；本次未重新逐项验收各站点播放、输入、音频与登录保留。
- **1.7.0 内存生命周期与事件收敛**：真实 DSH Desktop `0.4.0-rc.1` 开发版构建 + Edge 验收覆盖频道打开与实时画面、关闭当前／全部频道及确认／取消、私有浏览器完整释放并回到 0 个进程、保活窗口内复用原页面、休眠后冷重开，以及从工具栏关闭最后一个频道。隔离真实 Edge 测试覆盖合成 Cookie 的最终快照与重开恢复、使用加速计时的 15 分钟空闲回收路径、显式关闭／重开／全部关闭、导航错误分类、没有启用 Runtime 事件时的 `Runtime.evaluate`，以及按需 Network 监听。在合成的后台高噪声基准中，CDP 事件减少约 97.6%，Host CPU 减少约 88%；未测到前台帧间隔有明确改善。未重新逐项验收长时间多站点压力、八站全部输入／音频回归或真实账号在服务端的会话保持。
- **DSH `0.4.0-rc.1` 开发版构建兼容性（2026-12-27）**：未修改代码或重发安装包的 `1.6.0` 已确认在作者验证的 Windows + Edge 环境中兼容 DSH Desktop `0.4.0-rc.1` 开发版构建更新。运行时检查确认插件已启用且状态为 active；真实窗口的冒烟测试打开了展示八个频道的影院首页，并打开哔哩哔哩频道，真实页面正常显示且画面实时更新。本次在 `rc.1` 上只做了这项冒烟验证，没有逐项复测其余站点、输入、音频、视频播放、登录保留或错误恢复。官方 DSH `0.3.0-rc.5` 兼容构建另行版本化、验收并发布。
- **1.5.2 多语言**：英语、简体中文、韩语、俄语和西班牙语界面字典键集一致，语言切换与插件详情文档在隔离 DSH 环境中验证；英语已设为 GitHub 仓库首页。
- **1.6.0 的 Cookie、媒体与浏览器修复**：在隔离真实 Edge 中，合成的 1 小时非 session Cookie 被延长到 6 天保底期一次，后续快照没有重复写入，重启后从 DPAPI 备份恢复了更晚的到期时间。离开频道会挂起运行中的 WebAudio，暂停正在播放的 DOM 音频及未挂载的 `new Audio()`，原本由用户暂停的媒体保持不变；切回只恢复插件暂停的对象。受信任的 `target="_blank"` 点击触发了站点监听器并在当前面板频道打开。UA、`Sec-CH-UA` 请求头与 `navigator.userAgentData` 在 Chrome 159 上互相一致且没有 Edge 品牌。给重试注入 CDP 超时后，卡死的浏览器被替换，约 3.3 秒得到 ready 的新标签页。重连进程测试确认了正常退出状态更新、命令行归属校验，以及不会向不匹配的进程发送信号。后续检查覆盖了非 ASCII 资料路径、按完整路径而非前缀判断归属、站点后注册的窗口级取消、缺少同名上下文的命名目标折叠、页面之后显式暂停／挂起会撤销自动恢复资格，以及重试后 activation 仍单调递增，使旧暂停无法停掉替换后的新标签页。
- **1.5.0 新增频道**：八个频道定义、五语字典和 Host 合法频道检查通过。隔离真实 Edge 打开原四个站点（哔哩哔哩、抖音、腾讯视频、快手）均到达 ready 并收到有效 `1280×760` JPEG；四个新站点在开发网络下的实测结果为：Twitch、YouTube 出现连接超时或重置；TikTok 连接被重置；Netflix 返回 “Not Available” 区域页（无标题、无视频），因此没有把新站点标记为播放已验证。
- **1.4.0 自适应串流**：真实 Edge 持续动画页由固定 75 ms 档的约 12.0 fps 提升到 20.3 fps，帧间隔 p50 83.7 ms → 49.9 ms、p95 89.2 ms → 53.4 ms。连续变化时进入 40 ms 档；停止变化后不再收到新帧且目标回到 75 ms；输入后立即回到快速档约 0.9 秒。真实客户端包在 Edge 中验证了双击／三击、滚轮、输入队列、NumpadEnter、AltGr、焦点退出和错误重试。
- **1.4.0 串流错误**：模型注入连续 5 次 `Page.startScreencast` 失败后广播 `stream-failed`；真实客户端显示本地化错误、关闭失效 SSE，点击重试可建立新流。
- **1.3.1 数据与可靠性**：登录 Cookie 保底、同值不续期、换值重新计期、到期不恢复、短长期限规则通过；模拟读取解密失败或格式损坏时原备份逐字节保留，恢复时补回旧 Cookie 并保留浏览器较新值／较长有效期。DPAPI 异步执行时事件循环仍处理定时器。真实 Edge 中 UTF-8 分块、并发打开、启动失败、自适应缩放、浏览器停顿等模型检查通过。
- **历史正式环境**：1.3.0/1.4.0 的私有发布验证过 Windows 系统 Edge、持久登录资料和原有 B站登录可见；公开仓库不包含这些实机截图、浏览器资料或账号信息。1.4.0 针对 DSH `0.4.0-alpha.1`；DSH `0.3.0-rc.4` 和 `0.3.0-rc.5` 各用独立兼容分支及 README。
- **已知边界**：没有等待真实六天做墙上时钟测试；长时间稳定性和压力、音频听感（当前没有音频串流，声音由后台浏览器自行处理）、不同地区网络／账号／DRM 及所有站点页面流程均未完整验收。剪贴板粘贴仅限纯文本，不会产生原生粘贴事件。依赖独立弹窗句柄或窗口特性的 OAuth 流程可能不可用。macOS／Linux 的 Chrome 身份映射只做了单元检查，没有在真实系统验证。

## 个人项目与维护

这是作者自己开发着玩的个人项目，**不接受别人的开发、维护、Pull Request、共同维护或代为维护**，也不处理功能请求。GitHub Issues、Discussions、Projects 和 Wiki 均已关闭。代码采用 MITNC-1.1 许可，你可以自行 Fork 修改，但上游不会合并外部改动。

作者本地维护时会使用临时 `DSH_HOME` 与独立浏览器资料目录验证，不使用真实账号或生产 Cookie 做自动化测试；提交日志、截图、录制或测试数据前会移除个人账号、头像昵称、推荐内容、本机用户名／路径、会话 ID、令牌和其他隐私信息。

## 许可

代码采用 [MITNC-1.1 License](./LICENSE) 许可。站点品牌、视频内容及其服务归各权利人所有；本项目与 DeepSeek、哔哩哔哩、抖音、腾讯视频、快手、Twitch、Netflix、YouTube、TikTok 没有官方关联。
