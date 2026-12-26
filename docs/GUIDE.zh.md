# 大肥鱼影院 — 快速指南

大肥鱼影院是 DeepSeek Harness 的个人爱好插件，不是 DeepSeek 官方插件。作者独自开发和维护，不接受外部开发、维护、Pull Request、共同维护或功能请求。你可以按 MIT 许可自行 fork 使用。

## 开始观看

1. 安装与你的 DSH 版本对应的 Release。主版本面向 DSH `0.4.0-alpha.1`；DSH `0.3.0-rc.4` 另有兼容版本，不要混装。
2. 点击 DSH 左侧栏的 **大肥鱼影院**。
3. 从八个频道里选一个，在面板内站点自己的页面上登录、搜索或浏览。每个频道有独立标签页；切换时已经打开的频道会保留。

插件只提供各站点官方页面的查看和输入转发，不代理或下载视频，不绕过付费墙、DRM 或验证码。

## 操作

- **鼠标和触控板：** 在画面上移动、单击、右键、双击／三击和滚动都会转发给站点。点击画面可以聚焦输入框。
- **键盘：** 点击画面后，打字和受支持的快捷键会发送给站点。按 `Ctrl+Shift+Tab` 退出键盘捕获；显示错误提示时也可以用这个组合键退出。
- **粘贴：** 使用普通粘贴快捷键或右键菜单。只发送纯文本，最多 2,048 个字符；不支持图片、富文本或文件。站点收到的是插入的文本，不会收到原生 `paste` 事件。
- **工具栏：** 后退、前进、主页和刷新都作用于当前频道。
- **切走与切回：** 切走时暂停正在播放的音视频元素和运行中的 WebAudio；切回时只恢复由本插件暂停的媒体和音频上下文。你原本主动暂停的内容会保持暂停。
- **出错：** 页面或串流失败时会显示错误和 **重试**。如果浏览器的控制通道失去响应，重试还会重启这个私有浏览器。

## 登录保留

插件使用自己的本地浏览器资料和加密的 CookieVault。同一个 Cookie 值从首次保存起保底约 **6 天**。站点设置的更长有效期会保留；在保底期内，如果浏览器里的到期时间更短，定期快照会把它回写到保底时间。重新登录或站点签发新的 Cookie 值会重新开始 6 天。站点仍可在服务端使会话失效或要求重新登录。

保底规则适用于插件管理的 Cookie。Web Storage、Service Workers 和 IndexedDB 不会在 Edge 与 Chrome 之间复制。Windows 上备份由当前用户的 DPAPI 加密，其他系统使用本地密钥文件；它不是硬件级密钥库。

## 使用须知

- 作者在隔离 Edge 中实测时，哔哩哔哩、抖音、腾讯视频、快手能正常加载并收到画面帧；Twitch、Netflix、YouTube、TikTok 遇到超时、连接重置或区域 “Not Available” 页面，因此这四个站点的实际视频播放**尚未确认**。是否可用取决于你的网络、账号、地区、订阅、DRM 和站点自己的浏览器检查。
- 声音由后台 Edge 或 Chrome 进程直接播放，不装在 JPEG 画面里。面板画面是实时 JPEG 屏幕串流，文字锐利度和动态流畅度低于原生浏览器。
- 获准的 HTTP(S) 链接被普通左键点击、本来会打开弹窗时——`target="_blank"`，或页面中没有同名 `iframe`、`frame`、`embed`、`object` 的命名目标——会在站点处理函数有机会取消之后于当前频道打开。站点已经阻止的点击、带修饰键的点击、下载、`_self`／`_parent`／`_top` 以及匹配已有命名框架的目标不会被接管；`window.open(HTTP(S) 地址)` 仍会立即在当前频道打开。依赖独立弹窗句柄轮询或额外窗口特性的 OAuth 流程可能无法使用。
- 插件不发送遥测，不注册模型工具，也不会把页面内容或输入放进提示词或 Session 日志。键盘和粘贴内容会像普通页面输入一样发送到所选站点，请不要在你信任的站点之外输入敏感信息。

## 更多内容

[English README](https://github.com/ScienceOE/dafeiyu-cinema/blob/main/README.md) · [完整中文说明](https://github.com/ScienceOE/dafeiyu-cinema/blob/main/README.zh.md) · [한국어 안내](https://github.com/ScienceOE/dafeiyu-cinema/blob/main/README.ko.md) · [Документация](https://github.com/ScienceOE/dafeiyu-cinema/blob/main/README.ru.md) · [Guía en español](https://github.com/ScienceOE/dafeiyu-cinema/blob/main/README.es.md)

完整说明包含全部频道、隐私细节、文件结构、验证记录和已知限制。
