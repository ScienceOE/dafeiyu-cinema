/**
 * 大肥鱼影院 — DSH client plugin.
 *
 * Only React and the Web platform are imported. Channels are rendered from an
 * authenticated, same-origin Host stream backed by a private persistent
 * browser. No DSH Client package is imported, and visited pages never receive
 * Node, a preload, DSH objects, or access to the browser control channel.
 */
window.__ModuleLoader__.load({
  id: 'dafeiyu-cinema',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dafeiyuCinema'
    const PANEL_ID = 'dafeiyu-cinema'
    const SCREEN_DPR = 1.5
    const MAX_INPUT_QUEUE = 128
    const IS_MAC = /Mac/i.test(navigator.platform || navigator.userAgent || '')
    const { useState, useEffect, useRef, useCallback } = React

    /** Each channel is hosted by the persistent local browser selected by the Host. */
    const PLATFORMS = [
      { id: 'bilibili', glyph: '哔', accent: '#B83B6B' },
      { id: 'douyin', glyph: '抖', accent: '#077480' },
      { id: 'tencent', glyph: '腾', accent: '#1C66CA' },
      { id: 'kuaishou', glyph: '快', accent: '#B94B10' },
      { id: 'twitch', glyph: 'Tw', accent: '#7D4BFF' },
      { id: 'netflix', glyph: 'N', accent: '#C8102E' },
      { id: 'youtube', glyph: '▶', accent: '#CC0000' },
      { id: 'tiktok', glyph: '♪', accent: '#111827' },
    ]

    const ZH = {
      'panel.label': '大肥鱼影院', 'brand.name': '大肥鱼影院',
      'channels.label': '选择频道',
      'hero.eyebrow': '私人放映室 · 随时开场',
      'hero.title': 'Agent 在忙，\n鱼先游一会儿。',
      'hero.description': '八个频道，一点开演。登录、搜索、播放，都在这片小天地里完成。',
      'home.pick': '选个频道，马上开演', 'home.count': '8 个频道',
      'home.note': '登录在站点自己的页面内完成。你输入的按键和粘贴内容只经本机鉴权的影院链路转发给浏览器，本插件不记录、不保存，也不发送给第三方。站点 Cookie 加密保存在这台电脑上，保底约 6 天。',
      'home.noteLoading': '正在检查本机持久化存储…登录数据将加密保存在这台电脑上，保底约 6 天。',
      'home.noteMissing': '未找到 Chrome 或 Edge。安装其中一个浏览器后重新打开影院，即可启用约 6 天的持久登录。',
      'home.noteDegraded': '浏览器配置已可持久保存，但本机的加密会话备份暂时不可用。请重试或查看插件说明。',
      'home.noteUnavailable': '连接不上本机持久浏览器服务。请重新启用大肥鱼影院或稍后重试。',
      'home.open': '进入频道',
      'platform.bilibili.name': '哔哩哔哩', 'platform.bilibili.nav': 'B站',
      'platform.douyin.name': '抖音', 'platform.douyin.nav': '抖音',
      'platform.tencent.name': '腾讯视频', 'platform.tencent.nav': '腾讯',
      'platform.kuaishou.name': '快手', 'platform.kuaishou.nav': '快手',
      'platform.twitch.name': 'Twitch', 'platform.twitch.nav': 'Twitch',
      'platform.netflix.name': 'Netflix（奈飞）', 'platform.netflix.nav': 'Netflix',
      'platform.youtube.name': 'YouTube', 'platform.youtube.nav': 'YouTube',
      'platform.tiktok.name': 'TikTok', 'platform.tiktok.nav': 'TikTok',
      'platform.bilibili.desc': '动画、知识、番剧，总有得看。',
      'platform.douyin.desc': '刷点新鲜的，快乐一下。',
      'platform.tencent.desc': '热剧、综艺、电影，慢慢看。',
      'platform.kuaishou.desc': '看看生活，听听老铁的故事。',
      'platform.twitch.desc': '全球游戏直播与聊天，一起看现场。',
      'platform.netflix.desc': '电影、剧集与纪录片，按地区和订阅提供。',
      'platform.youtube.desc': '全球创作者视频、音乐与直播。',
      'platform.tiktok.desc': '全球短视频与创作者内容。',
      'toolbar.choose': '回到选片首页', 'toolbar.back': '后退', 'toolbar.forward': '前进',
      'toolbar.reload': '刷新页面', 'toolbar.home': '回到频道首页', 'toolbar.loading': '正在加载', 'toolbar.label': '频道工具栏',
      'toolbar.close': '关闭频道',
      'home.openCount': '已打开 {count} 个频道 · 非活动频道约 15 分钟后自动释放',
      'home.closeAll': '关闭全部频道', 'home.closeAllConfirm': '确认关闭全部频道？只会释放页面内存，不会退出登录。',
      'action.cancel': '取消', 'action.confirmCloseAll': '确认关闭全部', 'action.dismiss': '关闭提示',
      'error.closeFailed': '关闭未能安全完成：未能确认登录状态已保存并安全释放页面。请稍后重试。',
      'vault.badge': '登录保底 6 天', 'vault.problem': '登录备份异常',
      'vault.title': '站点 Cookie（包括登录与非登录 Cookie）由本机私有浏览器配置和加密备份保存。从首次保存起保底约 6 天；网站重新签发 Cookie 或你重新登录时重新计期。网站自己设置更长的有效期时仍然保留。',
      'vault.problemTitle': '加密登录备份当前无法读取、恢复或写入。旧备份会被保留；请查看说明并重试。',
      'loading.connecting': '正在接通{name}…', 'loading.hint': '登录和视频都在这块幕布里加载。',
      'error.title': '这一幕暂时没接上', 'error.titleUnsupported': '还差一个本机浏览器',
      'error.unsupported': '持久登录需要在这台电脑上安装 Google Chrome 或 Microsoft Edge。安装后点「再试一次」即可。',
      'error.service': '连接不上大肥鱼影院的本机持久浏览器服务。请重新启用插件或稍后重试。',
      'error.hint': '可以稍后重试；如果只有这个频道打不开，也可能是站点暂时限制了内嵌访问。',
      'error.retry': '再试一次', 'error.external': '在浏览器中打开', 'error.crashed': '这个频道的页面意外退出了，点一下重试就能重新开演。',
      'error.failed': '页面没有成功接通（{detail}）。',
      'error.browserStart': '已找到浏览器，但后台影院浏览器启动失败。请确认浏览器可以正常运行后重试。',
      'error.streamFailed': '页面已经打开，但画面串流没有启动。可以点「再试一次」重新接通。',
      'stage.input': '与当前频道页面交互，按 Ctrl+Shift+Tab 退出键盘控制', 'stage.releaseHint': 'Ctrl+Shift+Tab 退出键盘控制',
      'errors.offline': '网络好像断开了，请重新连接后再试。',
      'errors.notFound': '找不到这个站点，请检查网络或 DNS 后重试。',
      'errors.refused': '站点拒绝了连接，请稍后再试。',
      'errors.timeout': '连接等了太久，请稍后重试。',
      'errors.certificate': '站点的安全证书未通过校验，暂时无法打开。',
      'errors.reset': '连接被意外重置，请再试一次。',
      'errors.emptyResponse': '站点没有返回内容，请稍后重试。',
      'errors.other': '页面没有加载成功（错误代码 {code}）。',
    }
    const EN = {
      'panel.label': 'Dafeiyu Cinema', 'brand.name': 'Dafeiyu Cinema',
      'channels.label': 'Choose a channel',
      'hero.eyebrow': 'A LITTLE CINEMA, JUST FOR YOU',
      'hero.title': 'Your agent’s busy.\nTake a little break.',
      'hero.description': 'Eight channels, one click away. Sign in, search, and press play without leaving your workspace.',
      'home.pick': 'Pick a channel, start the show', 'home.count': '8 channels',
      'home.note': 'Sign in on each site’s own page. Keystrokes and pastes are relayed only over the authenticated local cinema channel; this plugin does not log, store, or send that input to third parties. Site cookies are encrypted on this computer with a minimum of about 6 days.',
      'home.noteLoading': 'Checking local persistent storage… Sign-in data will be encrypted on this computer with a minimum of about 6 days.',
      'home.noteMissing': 'Chrome or Edge was not found. Install either browser, then reopen the cinema to enable persistent sign-ins for about 6 days.',
      'home.noteDegraded': 'The browser profile can persist data, but the encrypted session backup is temporarily unavailable. Try again or check the plugin guide.',
      'home.noteUnavailable': 'The local persistent browser service is unreachable. Re-enable Dafeiyu Cinema or try again shortly.',
      'home.open': 'Open channel',
      'platform.bilibili.name': 'Bilibili', 'platform.bilibili.nav': 'Bilibili',
      'platform.douyin.name': 'Douyin', 'platform.douyin.nav': 'Douyin',
      'platform.tencent.name': 'Tencent Video', 'platform.tencent.nav': 'Tencent Video',
      'platform.kuaishou.name': 'Kuaishou', 'platform.kuaishou.nav': 'Kuaishou',
      'platform.twitch.name': 'Twitch', 'platform.twitch.nav': 'Twitch',
      'platform.netflix.name': 'Netflix', 'platform.netflix.nav': 'Netflix',
      'platform.youtube.name': 'YouTube', 'platform.youtube.nav': 'YouTube',
      'platform.tiktok.name': 'TikTok', 'platform.tiktok.nav': 'TikTok',
      'platform.bilibili.desc': 'Animation, knowledge, and series when you want them.',
      'platform.douyin.desc': 'A little scroll, a little joy.',
      'platform.tencent.desc': 'Series, variety shows, and films to unwind with.',
      'platform.kuaishou.desc': 'Everyday moments and stories from real people.',
      'platform.twitch.desc': 'Live gaming, chats, and streams from around the world.',
      'platform.netflix.desc': 'Films, series, and documentaries, where available.',
      'platform.youtube.desc': 'Videos, music, and live streams from global creators.',
      'platform.tiktok.desc': 'Short videos and creators from around the world.',
      'toolbar.choose': 'Back to the channel picker', 'toolbar.back': 'Back', 'toolbar.forward': 'Forward',
      'toolbar.reload': 'Reload page', 'toolbar.home': 'Channel home', 'toolbar.loading': 'Loading', 'toolbar.label': 'Channel toolbar',
      'toolbar.close': 'Close channel',
      'home.openCount': 'Open channels: {count} · inactive channels release after about 15 minutes',
      'home.closeAll': 'Close all channels', 'home.closeAllConfirm': 'Close all channels? This only releases page memory and will not sign you out.',
      'action.cancel': 'Cancel', 'action.confirmCloseAll': 'Confirm close all', 'action.dismiss': 'Dismiss notice',
      'error.closeFailed': 'Close did not complete safely: the sign-in state could not be confirmed saved and the page released. Try again shortly.',
      'vault.badge': 'Sign-ins: 6-day minimum', 'vault.problem': 'Sign-in backup issue',
      'vault.title': 'Site cookies — sign-in and non-sign-in cookies alike — are kept in a private local browser profile and an encrypted backup. The window starts at first save and lasts about 6 days; a cookie reissued by the site or a new sign-in starts a fresh one. A longer expiry set by the site is preserved.',
      'vault.problemTitle': 'The encrypted sign-in backup currently cannot be read, restored, or written. The old backup is preserved; check the guide and retry.',
      'loading.connecting': 'Connecting to {name}…', 'loading.hint': 'Sign-in and video load right here in your cinema.',
      'error.title': 'This scene hasn’t loaded yet', 'error.titleUnsupported': 'One local browser is still needed',
      'error.unsupported': 'Persistent sign-in needs Google Chrome or Microsoft Edge installed on this computer. Install one, then choose Try again.',
      'error.service': 'The local persistent browser service is unreachable. Re-enable Dafeiyu Cinema or try again shortly.',
      'error.hint': 'Try again in a moment. If only this channel is unavailable, the site may be restricting embedded access.',
      'error.retry': 'Try again', 'error.external': 'Open in browser', 'error.crashed': 'The page for this channel stopped unexpectedly. Retry to bring it back.',
      'error.failed': 'The page could not be connected ({detail}).',
      'error.browserStart': 'The browser was found, but its background cinema process failed to start. Check that the browser can run, then try again.',
      'error.streamFailed': 'The page opened, but its screen stream did not start. Choose Try again to reconnect.',
      'stage.input': 'Interact with the current channel page. Press Ctrl+Shift+Tab to leave keyboard capture.',
      'stage.releaseHint': 'Ctrl+Shift+Tab leaves keyboard capture',
      'errors.offline': 'You appear to be offline. Reconnect and try again.',
      'errors.notFound': 'This site couldn’t be found. Check your network or DNS and try again.',
      'errors.refused': 'The site refused the connection. Try again in a moment.',
      'errors.timeout': 'The connection took too long. Please try again.',
      'errors.certificate': 'The site’s security certificate could not be verified.',
      'errors.reset': 'The connection was reset unexpectedly. Please try again.',
      'errors.emptyResponse': 'The site returned an empty response. Please try again.',
      'errors.other': 'The page didn’t load (error code {code}).',
    }
    const KO = {
      'panel.label': '다페이위 시네마', 'brand.name': '다페이위 시네마',
      'channels.label': '채널 선택',
      'hero.eyebrow': '나만의 작은 영화관 · 언제든 시작',
      'hero.title': '에이전트가 바쁜 사이,\n잠깐 한눈팔아요.',
      'hero.description': '채널은 여덟 개, 클릭 한 번이면 시작됩니다. 로그인, 검색, 재생을 이 작은 공간에서 모두 해결하세요.',
      'home.pick': '채널을 골라 바로 시작하세요', 'home.count': '채널 8개',
      'home.note': '로그인은 사이트 자체 페이지에서 진행됩니다. 입력한 키와 붙여넣은 내용은 인증된 로컬 시네마 채널을 통해서만 브라우저로 전달되며, 이 플러그인은 이를 기록하거나 저장하거나 제3자에게 전송하지 않습니다. 사이트 쿠키는 이 컴퓨터에 암호화되어 저장되며 최소 약 6일 동안 유지됩니다.',
      'home.noteLoading': '로컬 영구 저장소를 확인하는 중… 로그인 데이터는 이 컴퓨터에 암호화되어 최소 약 6일 동안 보관됩니다.',
      'home.noteMissing': 'Chrome 또는 Edge를 찾을 수 없습니다. 둘 중 하나를 설치한 뒤 시네마를 다시 열면 약 6일간 로그인이 유지됩니다.',
      'home.noteDegraded': '브라우저 프로필은 데이터를 영구 저장할 수 있지만 암호화된 세션 백업을 일시적으로 사용할 수 없습니다. 다시 시도하거나 플러그인 안내를 확인하세요.',
      'home.noteUnavailable': '로컬 영구 브라우저 서비스에 연결할 수 없습니다. 다페이위 시네마를 다시 활성화하거나 잠시 후 다시 시도하세요.',
      'home.open': '채널 열기',
      'platform.bilibili.name': '빌리빌리', 'platform.bilibili.nav': '빌리빌리',
      'platform.douyin.name': '더우인', 'platform.douyin.nav': '더우인',
      'platform.tencent.name': '텐센트 비디오', 'platform.tencent.nav': '텐센트',
      'platform.kuaishou.name': '콰이서우', 'platform.kuaishou.nav': '콰이서우',
      'platform.twitch.name': 'Twitch', 'platform.twitch.nav': 'Twitch',
      'platform.netflix.name': 'Netflix', 'platform.netflix.nav': 'Netflix',
      'platform.youtube.name': 'YouTube', 'platform.youtube.nav': 'YouTube',
      'platform.tiktok.name': 'TikTok', 'platform.tiktok.nav': 'TikTok',
      'platform.bilibili.desc': '애니메이션, 지식, 시리즈를 언제든 즐겨요.',
      'platform.douyin.desc': '새로운 영상으로 잠깐의 즐거움을.',
      'platform.tencent.desc': '드라마, 예능, 영화를 천천히.',
      'platform.kuaishou.desc': '평범한 일상과 사람들의 이야기.',
      'platform.twitch.desc': '전 세계 게임 라이브와 채팅을 실시간으로.',
      'platform.netflix.desc': '지역과 구독에 따라 제공되는 영화, 시리즈, 다큐멘터리.',
      'platform.youtube.desc': '전 세계 크리에이터의 영상, 음악, 라이브.',
      'platform.tiktok.desc': '전 세계 크리에이터의 짧은 영상.',
      'toolbar.choose': '채널 선택으로 돌아가기', 'toolbar.back': '뒤로', 'toolbar.forward': '앞으로',
      'toolbar.reload': '페이지 새로고침', 'toolbar.home': '채널 홈으로', 'toolbar.loading': '불러오는 중', 'toolbar.label': '채널 도구 모음',
      'toolbar.close': '채널 닫기',
      'home.openCount': '열린 채널 {count}개 · 비활성 채널은 약 15분 후 자동으로 해제됩니다',
      'home.closeAll': '모든 채널 닫기', 'home.closeAllConfirm': '모든 채널을 닫을까요? 페이지 메모리만 해제하며 로그아웃되지 않습니다.',
      'action.cancel': '취소', 'action.confirmCloseAll': '모두 닫기 확인', 'action.dismiss': '알림 닫기',
      'error.closeFailed': '닫기가 안전하게 완료되지 않았습니다. 로그인 상태가 저장되고 페이지가 해제되었는지 확인하지 못했습니다. 잠시 후 다시 시도하세요.',
      'vault.badge': '로그인 최소 6일 유지', 'vault.problem': '로그인 백업 오류',
      'vault.title': '사이트 쿠키(로그인 및 비로그인 쿠키 포함)는 로컬 비공개 브라우저 프로필과 암호화된 백업에 저장됩니다. 처음 저장한 때부터 약 6일간 보장되며, 사이트가 쿠키를 재발급하거나 다시 로그인하면 기간이 새로 시작됩니다. 사이트가 더 긴 유효기간을 설정하면 그대로 유지됩니다.',
      'vault.problemTitle': '암호화된 로그인 백업을 현재 읽거나 복원하거나 저장할 수 없습니다. 기존 백업은 보존되며, 안내를 확인한 뒤 다시 시도하세요.',
      'loading.connecting': '{name} 연결 중…', 'loading.hint': '로그인과 영상이 이 무대 안에서 불러와집니다.',
      'error.title': '이 장면은 아직 연결되지 않았습니다', 'error.titleUnsupported': '로컬 브라우저가 필요합니다',
      'error.unsupported': '영구 로그인을 사용하려면 이 컴퓨터에 Google Chrome 또는 Microsoft Edge가 설치되어 있어야 합니다. 설치 후 ‘다시 시도’를 누르세요.',
      'error.service': '다페이위 시네마의 로컬 영구 브라우저 서비스에 연결할 수 없습니다. 플러그인을 다시 활성화하거나 잠시 후 다시 시도하세요.',
      'error.hint': '잠시 후 다시 시도하세요. 이 채널만 열리지 않는다면 사이트가 삽입된 접근을 제한했을 수 있습니다.',
      'error.retry': '다시 시도', 'error.external': '브라우저에서 열기', 'error.crashed': '이 채널의 페이지가 예기치 않게 종료되었습니다. 다시 시도하면 이어서 볼 수 있습니다.',
      'error.failed': '페이지에 연결하지 못했습니다({detail}).',
      'error.browserStart': '브라우저는 찾았지만 백그라운드 시네마 브라우저가 시작되지 않았습니다. 브라우저를 실행할 수 있는지 확인한 뒤 다시 시도하세요.',
      'error.streamFailed': '페이지는 열렸지만 화면 스트림이 시작되지 않았습니다. ‘다시 시도’를 눌러 다시 연결하세요.',
      'stage.input': '현재 채널 페이지와 상호작용합니다. 키보드 캡처를 끝내려면 Ctrl+Shift+Tab을 누르세요.',
      'stage.releaseHint': 'Ctrl+Shift+Tab으로 키보드 캡처 종료',
      'errors.offline': '네트워크 연결이 끊긴 것 같습니다. 다시 연결한 뒤 시도하세요.',
      'errors.notFound': '사이트를 찾을 수 없습니다. 네트워크 또는 DNS를 확인한 뒤 다시 시도하세요.',
      'errors.refused': '사이트가 연결을 거부했습니다. 잠시 후 다시 시도하세요.',
      'errors.timeout': '연결 시간이 너무 오래 걸립니다. 잠시 후 다시 시도하세요.',
      'errors.certificate': '사이트의 보안 인증서를 확인할 수 없습니다.',
      'errors.reset': '연결이 예기치 않게 재설정되었습니다. 다시 시도하세요.',
      'errors.emptyResponse': '사이트가 빈 응답을 반환했습니다. 잠시 후 다시 시도하세요.',
      'errors.other': '페이지가 로드되지 않았습니다(오류 코드 {code}).',
    }
    const RU = {
      'panel.label': 'Кинотеатр Dafeiyu', 'brand.name': 'Кинотеатр Dafeiyu',
      'channels.label': 'Выбор канала',
      'hero.eyebrow': 'ЛИЧНЫЙ КИНОЗАЛ · ВСЕГДА ОТКРЫТ',
      'hero.title': 'Агент занят.\nМожно немного отвлечься.',
      'hero.description': 'Восемь каналов в один клик. Вход, поиск и просмотр — всё в этом маленьком уголке.',
      'home.pick': 'Выберите канал и начинайте', 'home.count': '8 каналов',
      'home.note': 'Вход выполняется на странице самого сайта. Введённые клавиши и вставленный текст передаются в браузер только по защищённому локальному каналу кинотеатра; плагин не записывает, не сохраняет и не отправляет их третьим лицам. Файлы cookie сайтов хранятся на этом компьютере в зашифрованном виде не менее примерно 6 дней.',
      'home.noteLoading': 'Проверка локального постоянного хранилища… Данные входа будут зашифрованы на этом компьютере и сохранены минимум примерно на 6 дней.',
      'home.noteMissing': 'Chrome или Edge не найден. Установите один из браузеров и снова откройте кинотеатр, чтобы включить сохранение входа примерно на 6 дней.',
      'home.noteDegraded': 'Профиль браузера может постоянно хранить данные, но зашифрованная резервная копия сеанса временно недоступна. Повторите попытку или ознакомьтесь с инструкцией к плагину.',
      'home.noteUnavailable': 'Не удаётся подключиться к локальному сервису постоянного браузера. Снова включите Dafeiyu Cinema или повторите попытку чуть позже.',
      'home.open': 'Открыть канал',
      'platform.bilibili.name': 'Bilibili', 'platform.bilibili.nav': 'Bilibili',
      'platform.douyin.name': 'Douyin', 'platform.douyin.nav': 'Douyin',
      'platform.tencent.name': 'Tencent Video', 'platform.tencent.nav': 'Tencent',
      'platform.kuaishou.name': 'Kuaishou', 'platform.kuaishou.nav': 'Kuaishou',
      'platform.twitch.name': 'Twitch', 'platform.twitch.nav': 'Twitch',
      'platform.netflix.name': 'Netflix', 'platform.netflix.nav': 'Netflix',
      'platform.youtube.name': 'YouTube', 'platform.youtube.nav': 'YouTube',
      'platform.tiktok.name': 'TikTok', 'platform.tiktok.nav': 'TikTok',
      'platform.bilibili.desc': 'Аниме, знания и сериалы — когда захочется.',
      'platform.douyin.desc': 'Немного коротких видео и немного радости.',
      'platform.tencent.desc': 'Сериалы, шоу и фильмы для неспешного отдыха.',
      'platform.kuaishou.desc': 'Повседневные моменты и истории обычных людей.',
      'platform.twitch.desc': 'Игровые трансляции и чаты со всего мира в прямом эфире.',
      'platform.netflix.desc': 'Фильмы, сериалы и документальные проекты — там, где доступны.',
      'platform.youtube.desc': 'Видео, музыка и прямые трансляции авторов со всего мира.',
      'platform.tiktok.desc': 'Короткие видео и авторы со всего мира.',
      'toolbar.choose': 'К выбору каналов', 'toolbar.back': 'Назад', 'toolbar.forward': 'Вперёд',
      'toolbar.reload': 'Обновить страницу', 'toolbar.home': 'На главную канала', 'toolbar.loading': 'Загрузка', 'toolbar.label': 'Панель канала',
      'toolbar.close': 'Закрыть канал',
      'home.openCount': 'Открытых каналов: {count} · неактивные каналы освобождаются примерно через 15 минут',
      'home.closeAll': 'Закрыть все каналы', 'home.closeAllConfirm': 'Закрыть все каналы? Это освободит только память страниц и не завершит вход в аккаунты.',
      'action.cancel': 'Отмена', 'action.confirmCloseAll': 'Подтвердить закрытие', 'action.dismiss': 'Закрыть уведомление',
      'error.closeFailed': 'Закрытие не завершилось безопасно: не удалось подтвердить сохранение состояния входа и освобождение страницы. Повторите попытку позже.',
      'vault.badge': 'Вход минимум на 6 дней', 'vault.problem': 'Проблема с копией входа',
      'vault.title': 'Файлы cookie сайтов — как для входа, так и без входа — хранятся в отдельном локальном профиле браузера и зашифрованной резервной копии. Срок начинается с первого сохранения и составляет около 6 дней; если сайт перевыпускает cookie или вы снова входите, срок начинается заново. Более длительный срок, установленный сайтом, сохраняется.',
      'vault.problemTitle': 'Зашифрованную резервную копию входа сейчас нельзя прочитать, восстановить или записать. Старая копия сохранена; проверьте инструкцию и повторите попытку.',
      'loading.connecting': 'Подключение к {name}…', 'loading.hint': 'Вход и видео загружаются прямо на этом экране.',
      'error.title': 'Этот показ пока не подключился', 'error.titleUnsupported': 'Нужен локальный браузер',
      'error.unsupported': 'Для постоянного входа на этом компьютере нужен Google Chrome или Microsoft Edge. Установите один из них и нажмите «Повторить».',
      'error.service': 'Не удаётся подключиться к локальному сервису постоянного браузера Dafeiyu Cinema. Снова включите плагин или повторите попытку позже.',
      'error.hint': 'Попробуйте ещё раз чуть позже. Если не открывается только этот канал, сайт может временно ограничивать встроенный доступ.',
      'error.retry': 'Повторить', 'error.external': 'Открыть в браузере', 'error.crashed': 'Страница этого канала неожиданно закрылась. Нажмите «Повторить», чтобы открыть её снова.',
      'error.failed': 'Не удалось подключиться к странице ({detail}).',
      'error.browserStart': 'Браузер найден, но фоновый браузер кинотеатра не запустился. Убедитесь, что браузер можно запустить, и повторите попытку.',
      'error.streamFailed': 'Страница открылась, но поток изображения не запустился. Нажмите «Повторить», чтобы подключиться снова.',
      'stage.input': 'Взаимодействуйте с текущей страницей канала. Нажмите Ctrl+Shift+Tab, чтобы выйти из захвата клавиатуры.',
      'stage.releaseHint': 'Ctrl+Shift+Tab — выйти из захвата клавиатуры',
      'errors.offline': 'Похоже, нет подключения к сети. Восстановите соединение и повторите попытку.',
      'errors.notFound': 'Не удалось найти сайт. Проверьте сеть или DNS и повторите попытку.',
      'errors.refused': 'Сайт отклонил подключение. Повторите попытку чуть позже.',
      'errors.timeout': 'Подключение заняло слишком много времени. Повторите попытку позже.',
      'errors.certificate': 'Не удалось проверить сертификат безопасности сайта.',
      'errors.reset': 'Соединение было неожиданно сброшено. Повторите попытку.',
      'errors.emptyResponse': 'Сайт вернул пустой ответ. Повторите попытку позже.',
      'errors.other': 'Страница не загрузилась (код ошибки {code}).',
    }
    const ES = {
      'panel.label': 'Cine Dafeiyu', 'brand.name': 'Cine Dafeiyu',
      'channels.label': 'Elige un canal',
      'hero.eyebrow': 'UNA PEQUEÑA SALA PARA TI · SIEMPRE ABIERTA',
      'hero.title': 'Tu agente está ocupado.\nTómate un respiro.',
      'hero.description': 'Ocho canales a un clic. Inicia sesión, busca y reproduce sin salir de tu espacio de trabajo.',
      'home.pick': 'Elige un canal y empieza la función', 'home.count': '8 canales',
      'home.note': 'Inicia sesión en la página de cada sitio. Las teclas y el texto pegado solo se envían al navegador por el canal local autenticado del cine; este complemento no registra, guarda ni envía esos datos a terceros. Las cookies de los sitios se guardan cifradas en este equipo durante un mínimo de unos 6 días.',
      'home.noteLoading': 'Comprobando el almacenamiento local persistente… Los datos de inicio de sesión se cifrarán en este equipo durante un mínimo de unos 6 días.',
      'home.noteMissing': 'No se encontró Chrome ni Edge. Instala uno de los dos y vuelve a abrir el cine para activar el inicio de sesión persistente durante unos 6 días.',
      'home.noteDegraded': 'El perfil del navegador puede guardar datos, pero la copia cifrada de la sesión no está disponible temporalmente. Vuelve a intentarlo o consulta la guía del complemento.',
      'home.noteUnavailable': 'No se puede conectar con el servicio local del navegador persistente. Vuelve a activar Cine Dafeiyu o inténtalo de nuevo en unos momentos.',
      'home.open': 'Entrar al canal',
      'platform.bilibili.name': 'Bilibili', 'platform.bilibili.nav': 'Bilibili',
      'platform.douyin.name': 'Douyin', 'platform.douyin.nav': 'Douyin',
      'platform.tencent.name': 'Tencent Video', 'platform.tencent.nav': 'Tencent',
      'platform.kuaishou.name': 'Kuaishou', 'platform.kuaishou.nav': 'Kuaishou',
      'platform.twitch.name': 'Twitch', 'platform.twitch.nav': 'Twitch',
      'platform.netflix.name': 'Netflix', 'platform.netflix.nav': 'Netflix',
      'platform.youtube.name': 'YouTube', 'platform.youtube.nav': 'YouTube',
      'platform.tiktok.name': 'TikTok', 'platform.tiktok.nav': 'TikTok',
      'platform.bilibili.desc': 'Animación, conocimiento y series cuando te apetezcan.',
      'platform.douyin.desc': 'Un poco de desplazamiento y un poco de alegría.',
      'platform.tencent.desc': 'Series, programas y películas para desconectar.',
      'platform.kuaishou.desc': 'Momentos cotidianos e historias de gente real.',
      'platform.twitch.desc': 'Videojuegos en directo, chats y emisiones de todo el mundo.',
      'platform.netflix.desc': 'Películas, series y documentales, donde estén disponibles.',
      'platform.youtube.desc': 'Vídeos, música y directos de creadores de todo el mundo.',
      'platform.tiktok.desc': 'Vídeos cortos y creadores de todo el mundo.',
      'toolbar.choose': 'Volver a la selección de canales', 'toolbar.back': 'Atrás', 'toolbar.forward': 'Adelante',
      'toolbar.reload': 'Recargar página', 'toolbar.home': 'Inicio del canal', 'toolbar.loading': 'Cargando', 'toolbar.label': 'Barra del canal',
      'toolbar.close': 'Cerrar canal',
      'home.openCount': 'Canales abiertos: {count} · los canales inactivos se liberan a los 15 minutos aproximadamente',
      'home.closeAll': 'Cerrar todos los canales', 'home.closeAllConfirm': '¿Cerrar todos los canales? Solo se liberará la memoria de las páginas y no se cerrará tu sesión.',
      'action.cancel': 'Cancelar', 'action.confirmCloseAll': 'Confirmar cierre total', 'action.dismiss': 'Descartar aviso',
      'error.closeFailed': 'El cierre no se completó de forma segura: no se pudo confirmar que la sesión se haya guardado y la página se haya liberado. Inténtalo de nuevo en un momento.',
      'vault.badge': 'Inicio: mínimo 6 días', 'vault.problem': 'Problema con la copia de inicio de sesión',
      'vault.title': 'Las cookies de los sitios —tanto de inicio de sesión como las demás— se guardan en un perfil local privado del navegador y en una copia cifrada. El plazo empieza con el primer guardado y dura unos 6 días; si el sitio vuelve a emitir una cookie o inicias sesión de nuevo, el plazo empieza de nuevo. Se conserva una caducidad más larga establecida por el sitio.',
      'vault.problemTitle': 'Ahora no se puede leer, restaurar ni escribir la copia cifrada de inicio de sesión. La copia anterior se conserva; consulta la guía y vuelve a intentarlo.',
      'loading.connecting': 'Conectando con {name}…', 'loading.hint': 'El inicio de sesión y el vídeo se cargan aquí mismo, en tu sala.',
      'error.title': 'Esta función aún no se ha conectado', 'error.titleUnsupported': 'Falta un navegador local',
      'error.unsupported': 'Para conservar la sesión hace falta tener Google Chrome o Microsoft Edge instalado en este equipo. Instala uno y pulsa «Reintentar».',
      'error.service': 'No se puede conectar con el servicio local del navegador persistente de Cine Dafeiyu. Vuelve a activar el complemento o inténtalo de nuevo en unos momentos.',
      'error.hint': 'Vuelve a intentarlo en un momento. Si solo falla este canal, puede que el sitio esté restringiendo el acceso integrado.',
      'error.retry': 'Reintentar', 'error.external': 'Abrir en el navegador', 'error.crashed': 'La página de este canal se cerró inesperadamente. Pulsa «Reintentar» para recuperarla.',
      'error.failed': 'No se pudo conectar con la página ({detail}).',
      'error.browserStart': 'Se encontró el navegador, pero el navegador en segundo plano del cine no pudo iniciarse. Comprueba que el navegador pueda ejecutarse y vuelve a intentarlo.',
      'error.streamFailed': 'La página se abrió, pero la transmisión de imagen no se inició. Pulsa «Reintentar» para volver a conectarte.',
      'stage.input': 'Interactúa con la página del canal actual. Pulsa Ctrl+Shift+Tab para salir del control del teclado.',
      'stage.releaseHint': 'Ctrl+Shift+Tab sale del control del teclado',
      'errors.offline': 'Parece que no hay conexión. Vuelve a conectarte e inténtalo de nuevo.',
      'errors.notFound': 'No se encontró el sitio. Comprueba la red o el DNS e inténtalo de nuevo.',
      'errors.refused': 'El sitio rechazó la conexión. Inténtalo de nuevo en unos momentos.',
      'errors.timeout': 'La conexión tardó demasiado. Inténtalo de nuevo.',
      'errors.certificate': 'No se pudo verificar el certificado de seguridad del sitio.',
      'errors.reset': 'La conexión se restableció de forma inesperada. Vuelve a intentarlo.',
      'errors.emptyResponse': 'El sitio devolvió una respuesta vacía. Inténtalo de nuevo en unos momentos.',
      'errors.other': 'La página no se cargó (código de error {code}).',
    }

    const API_BASE = '/dafeiyu-cinema/api'
    const ERROR_CODES = new Set(['offline', 'notFound', 'refused', 'timeout', 'certificate', 'reset', 'emptyResponse'])

    function describeFailure(t, error) {
      if (!error) return t('error.crashed')
      if (error.code === 'crashed') return t('error.crashed')
      if (error.code === 'browser-unavailable') return t('error.unsupported')
      if (error.code === 'browser-start-failed') return t('error.browserStart')
      if (error.code === 'stream-failed') return t('error.streamFailed')
      if (error.code === 'service-unavailable') return t('error.service')
      if (error.code === 'other') return t('errors.other', { code: error.detail || '?' })
      if (ERROR_CODES.has(error.code)) return t('errors.' + error.code)
      return t('error.failed', { detail: String(error.detail || error.code || '?') })
    }

    async function requestApi(endpoint, options = {}) {
      let response
      try { response = await fetch(API_BASE + endpoint, { cache: 'no-store', ...options }) }
      catch { throw Object.assign(new Error('The local cinema service did not answer'), { code: 'service-unavailable', status: 0 }) }
      let body
      try { body = await response.json() } catch {}
      if (!response.ok || body?.ok === false) {
        throw Object.assign(new Error(body?.error || 'The local cinema service refused the request'), {
          code: body?.code || (response.status >= 500 ? 'service-unavailable' : 'request-failed'), status: response.status,
        })
      }
      return body
    }

    const STYLE = `
.dfy-root {
  --dfy-warm: #E88758;
  display: flex; flex-direction: column; width: 100%; height: 100%; min-width: 0; min-height: 0;
  overflow: hidden; position: relative; box-sizing: border-box;
  color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base);
  font-family: inherit; font-size: 14px; line-height: 1.5; text-align: left;
  container: dfy-shell / inline-size;
}
.dfy-root *, .dfy-root *::before, .dfy-root *::after { box-sizing: border-box; }
.dfy-root button { font-family: inherit; -webkit-app-region: no-drag; }
.dfy-root button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.dfy-header { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 22px; height: 64px; padding: 0 24px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.dfy-brand { display: inline-flex; align-items: center; gap: 10px; flex: 0 0 auto; min-width: 0; padding: 0; margin: 0; border: 0; border-radius: 12px; color: inherit; background: transparent; text-align: left; }
.dfy-root button.dfy-brand { cursor: pointer; }
.dfy-brand-mark { display: grid; place-items: center; flex: 0 0 auto; width: 36px; height: 36px; border-radius: 11px; background: color-mix(in srgb, #279E9D 11%, transparent); }
.dfy-brand-copy { display: flex; flex-direction: column; min-width: 0; }
.dfy-brand-title { font-size: 17px; font-weight: 700; line-height: 1.25; letter-spacing: .015em; white-space: nowrap; }
.dfy-brand-kicker { margin-top: 2px; font-size: 8.5px; font-weight: 600; line-height: 1.25; letter-spacing: .17em; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.dfy-channels { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px; min-width: 0; }
.dfy-channel { display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto; height: 34px; padding: 0 11px; border: 0; border-radius: 10px; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 13px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer; transition: color .16s ease, background .16s ease; }
.dfy-channel:disabled, .dfy-card:disabled { opacity: .55; cursor: default; }
.dfy-channel.is-active { color: var(--dsw-alias-label-primary); font-weight: 600; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-brand-primary) 24%, transparent); }
.dfy-open-dot { display: inline-block; flex: none; width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-success-primary); }
.dfy-glyph { display: inline-grid; place-items: center; flex: 0 0 auto; width: 20px; height: 20px; border-radius: 6px; background: var(--dfy-accent); color: #FFF8ED; font-size: 11px; font-weight: 700; line-height: 1; letter-spacing: 0; }
.dfy-body { position: relative; display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; }
.dfy-home { flex: 1 1 auto; min-width: 0; min-height: 0; overflow-x: hidden; overflow-y: auto; padding: 28px clamp(20px, 3.2vw, 40px) 36px; }
.dfy-home-inner { display: flex; width: 100%; max-width: 1120px; margin: 0 auto; flex-direction: column; gap: 24px; animation: dfy-rise .32s ease-out both; }
.dfy-hero { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 24px; min-height: 308px; padding: clamp(26px, 3.1vw, 36px) clamp(28px, 3.8vw, 46px); overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 26px; background: linear-gradient(118deg, color-mix(in srgb, #F3A05F 11%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 54%, color-mix(in srgb, #6CA4EE 12%, var(--dsw-alias-bg-layer-1))); }
.dfy-hero-copy { position: relative; z-index: 1; flex: 1 1 auto; min-width: 0; max-width: 590px; }
.dfy-eyebrow { display: inline-flex; align-items: center; gap: 8px; margin: 0 0 14px; color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; line-height: 1.4; letter-spacing: .09em; }
.dfy-eyebrow-dot { display: inline-block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--dfy-warm); }
.dfy-heading { margin: 0; color: var(--dsw-alias-label-primary); font-size: clamp(30px, 3.9vw, 45px); font-weight: 700; line-height: 1.18; letter-spacing: -.035em; white-space: pre-line; text-wrap: balance; }
.dfy-hero-desc { max-width: 465px; margin: 16px 0 0; color: var(--dsw-alias-label-secondary); font-size: 14px; line-height: 1.8; }
.dfy-hero-art { position: relative; display: flex; flex: 0 0 auto; align-items: center; justify-content: center; width: clamp(128px, 12.5vw, 158px); aspect-ratio: 1052 / 1870; min-width: 0; margin: 0; padding: 0; overflow: visible; }
.dfy-hero-art::before { content: ''; position: absolute; z-index: 0; inset: -26px -28px -24px -32px; border-radius: 48% 45% 52% 43%; background: radial-gradient(ellipse at 46% 48%, color-mix(in srgb, #71B9F3 24%, transparent), color-mix(in srgb, #A2C8F4 11%, transparent) 52%, transparent 76%); transform: rotate(-9deg); pointer-events: none; }
.dfy-hero-portrait { position: relative; z-index: 1; width: 100%; height: 100%; overflow: hidden; border-radius: 23px; border: 1px solid rgba(109, 145, 201, .28); background: #FFFFFF; box-shadow: 0 18px 34px rgba(28, 64, 120, .14), 0 2px 5px rgba(28, 64, 120, .08); animation: dfy-float 6s ease-in-out infinite; }
.dfy-hero-portrait img { display: block; width: 100%; height: 100%; object-fit: contain; object-position: center; user-select: none; -webkit-user-drag: none; }
.dfy-pick-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 2px 13px; }
.dfy-pick-title { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.5; letter-spacing: -.01em; }
.dfy-pick-count { flex: none; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 500; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); }
.dfy-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.dfy-session-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 14px; padding: 10px 14px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 78%, transparent); }
.dfy-session-info { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.6; }
.dfy-session-confirm { display: flex; flex: 1 1 auto; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.dfy-session-warning { color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.6; }
.dfy-session-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.dfy-card { position: relative; display: flex; flex-direction: column; align-items: flex-start; width: 100%; min-width: 0; min-height: 174px; margin: 0; padding: 20px; overflow: hidden; border: 1px solid var(--dsw-alias-border-l1); border-radius: 18px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); text-align: left; cursor: pointer; appearance: none; transition: transform .18s ease, border-color .18s ease, background .18s ease; }
.dfy-card::after { content: ''; position: absolute; top: -58px; right: -48px; width: 140px; height: 140px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--dfy-accent) 15%, transparent) 0%, transparent 70%); pointer-events: none; }
.dfy-card-glyph { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 12px; background: var(--dfy-accent); color: #FFF8ED; font-size: 17px; font-weight: 700; line-height: 1; }
.dfy-card-title { margin-top: 14px; font-size: 16px; font-weight: 600; line-height: 1.4; letter-spacing: -.01em; }
.dfy-card-desc { margin-top: 5px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.7; }
.dfy-card-go { display: inline-flex; align-items: center; gap: 5px; margin-top: auto; padding-top: 16px; color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 500; line-height: 1.3; }
.dfy-card-arrow { display: inline-flex; transition: transform .18s ease; }
.dfy-note { display: flex; align-items: flex-start; gap: 9px; padding: 12px 15px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.75; }
.dfy-note-icon { flex: none; margin-top: 3px; opacity: .85; }
.dfy-note.is-warning { color: var(--dsw-alias-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 5%, var(--dsw-alias-bg-layer-1)); }
.dfy-note.is-warning .dfy-note-icon { color: var(--dsw-alias-state-warn-primary); opacity: 1; }
.dfy-toolbar { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; height: 46px; min-width: 0; padding: 0 14px; border-bottom: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); }
.dfy-nav { display: flex; flex: 0 0 auto; align-items: center; gap: 2px; }
.dfy-iconbtn { display: inline-grid; place-items: center; flex: none; width: 30px; height: 30px; margin: 0; padding: 0; border: 0; border-radius: 8px; color: var(--dsw-alias-label-secondary); background: transparent; cursor: pointer; transition: color .15s ease, background .15s ease; }
.dfy-iconbtn:disabled { opacity: .32; cursor: default; }
.dfy-divider { flex: none; width: 1px; height: 18px; margin: 0 4px; background: var(--dsw-alias-border-l1); }
.dfy-pageinfo { display: flex; flex: 1 1 auto; align-items: center; gap: 8px; min-width: 0; padding-left: 2px; }
.dfy-site-name { flex: none; max-width: 120px; overflow: hidden; color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; line-height: 1.4; white-space: nowrap; text-overflow: ellipsis; }
.dfy-title-divider { flex: none; color: var(--dsw-alias-label-secondary); opacity: .45; font-size: 11px; }
.dfy-pagetitle { min-width: 0; overflow: hidden; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.5; white-space: nowrap; text-overflow: ellipsis; }
.dfy-loading-pill { display: inline-flex; align-items: center; flex: none; gap: 6px; padding: 3px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); font-size: 11px; line-height: 1.5; white-space: nowrap; }
.dfy-loading-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-brand-primary); animation: dfy-pulse 1.2s ease-in-out infinite; }
.dfy-panes { position: relative; display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; min-height: 0; width: 100%; }
.dfy-panes[hidden] { display: none !important; }
.dfy-pane { position: relative; display: flex; flex: 1 1 auto; width: 100%; min-width: 0; min-height: 0; background: var(--dsw-alias-bg-base); }
.dfy-pane[hidden] { display: none !important; }
.dfy-vault-pill { display: inline-flex; align-items: center; flex: none; gap: 5px; padding: 3px 9px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); font-size: 11px; line-height: 1.5; white-space: nowrap; }
.dfy-vault-dot { display: inline-block; flex: none; width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-state-success-primary); }
.dfy-vault-pill.is-warning .dfy-vault-dot { background: var(--dsw-alias-state-warn-primary); }
.dfy-screen { position: relative; display: flex; flex: 1 1 auto; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; outline: none; background: var(--dsw-alias-bg-base); touch-action: none; -webkit-app-region: no-drag; }
.dfy-screen:has(.dfy-input-proxy:focus-visible) { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.dfy-frame { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: fill; user-select: none; -webkit-user-drag: none; pointer-events: none; background: var(--dsw-alias-bg-base); }
.dfy-input-proxy { position: absolute; top: 0; left: 0; width: 1px; height: 1px; padding: 0; margin: 0; border: 0; outline: none; resize: none; overflow: hidden; opacity: 0; color: transparent; background: transparent; pointer-events: none; }
.dfy-progress { position: absolute; z-index: 5; top: 0; left: 0; right: 0; height: 2px; overflow: hidden; pointer-events: none; background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.dfy-progress-bar { position: absolute; top: 0; bottom: 0; width: 30%; border-radius: 2px; background: var(--dsw-alias-brand-primary); animation: dfy-progress 1.3s ease-in-out infinite; }
.dfy-splash { position: absolute; z-index: 2; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; padding: 32px; overflow: auto; text-align: center; background: var(--dsw-alias-bg-base); pointer-events: none; }
.dfy-splash-mark { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 21px; border: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, #279E9D 8%, var(--dsw-alias-bg-layer-1)); animation: dfy-breathe 2.2s ease-in-out infinite; }
.dfy-splash-title { margin: 16px 0 0; color: var(--dsw-alias-label-primary); font-size: 15px; font-weight: 600; line-height: 1.6; }
.dfy-splash-hint { margin: 5px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.7; }
.dfy-error { position: absolute; z-index: 6; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 32px; overflow: auto; text-align: center; background: var(--dsw-alias-bg-base); }
.dfy-error-mark { display: grid; place-items: center; width: 62px; height: 62px; border-radius: 20px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); }
.dfy-error-title { margin: 16px 0 0; font-size: 17px; font-weight: 600; line-height: 1.5; }
.dfy-error-desc { max-width: 450px; margin: 7px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.75; overflow-wrap: anywhere; }
.dfy-error-tech { margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.6; opacity: .7; overflow-wrap: anywhere; }
.dfy-error-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 18px; }
.dfy-primary-btn, .dfy-secondary-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 34px; padding: 0 16px; border-radius: 10px; font-size: 13px; font-weight: 500; line-height: 1.3; cursor: pointer; transition: opacity .15s ease, background .15s ease; }
.dfy-primary-btn { border: 1px solid var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); }
.dfy-secondary-btn { border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.dfy-danger-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 30px; padding: 0 11px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, var(--dsw-alias-border-l2)); border-radius: 9px; color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-1)); font-size: 12px; font-weight: 500; line-height: 1.3; white-space: nowrap; cursor: pointer; transition: opacity .15s ease, background .15s ease; }
.dfy-danger-btn:disabled { opacity: .45; cursor: default; }
.dfy-compact { min-height: 28px; padding: 0 12px; font-size: 12px; }
.dfy-close-btn { flex: none; margin-left: 2px; }
.dfy-notice { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 24px; border-bottom: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 35%, var(--dsw-alias-border-l1)); color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 7%, var(--dsw-alias-bg-base)); font-size: 12px; line-height: 1.6; }
.dfy-notice-dismiss { display: inline-grid; place-items: center; flex: none; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; color: var(--dsw-alias-label-secondary); background: transparent; font-size: 17px; line-height: 1; cursor: pointer; }
@media (hover: hover) {
  .dfy-channel:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
  .dfy-channel.is-active:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, var(--dsw-alias-bg-layer-1)); }
  .dfy-card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--dfy-accent) 48%, var(--dsw-alias-border-l2)); background: color-mix(in srgb, var(--dfy-accent) 3%, var(--dsw-alias-bg-layer-1)); }
  .dfy-card:hover .dfy-card-arrow { transform: translateX(3px); }
  .dfy-iconbtn:hover:not(:disabled) { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
  .dfy-primary-btn:hover { opacity: .88; }
  .dfy-secondary-btn:hover { background: var(--dsw-alias-bg-layer-2); }
  .dfy-danger-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 13%, var(--dsw-alias-bg-layer-1)); }
  .dfy-notice-dismiss:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); }
}
.dfy-card:active { transform: translateY(0); }
.dfy-root button.dfy-brand:hover .dfy-brand-title { color: var(--dsw-alias-label-secondary); }
@keyframes dfy-float { 0%, 100% { transform: rotate(1.2deg) translateY(0); } 50% { transform: rotate(1.2deg) translateY(-4px); } }
@keyframes dfy-rise { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dfy-pulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
@keyframes dfy-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
@keyframes dfy-progress { 0% { left: -32%; } 100% { left: 102%; } }
@container dfy-shell (max-width: 900px) {
  .dfy-hero-art { width: 142px; }
  .dfy-hero-copy { max-width: 620px; }
  .dfy-hero { min-height: 296px; }
}
@container dfy-shell (max-width: 790px) {
  .dfy-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dfy-close-label { display: none; }
  .dfy-close-btn { width: 30px; padding: 0; }
  .dfy-session-confirm { justify-content: flex-start; }
}
@container dfy-shell (max-width: 900px) {
  .dfy-header { flex-wrap: wrap; height: auto; min-height: 60px; gap: 8px 16px; padding: 11px 16px 8px; }
  .dfy-channels { width: 100%; justify-content: flex-start; gap: 4px; }
  .dfy-channel { padding: 0 10px; }
  .dfy-home { padding: 20px 16px 28px; }
  .dfy-home-inner { gap: 20px; }
  .dfy-hero { padding: 24px 22px; min-height: 270px; gap: 18px; border-radius: 22px; }
  .dfy-hero-art { width: 112px; }
  .dfy-hero-desc { font-size: 13px; }
  .dfy-toolbar { padding: 0 10px; gap: 5px; }
}
@container dfy-shell (max-width: 440px) {
  .dfy-brand-title { font-size: 16px; }
  .dfy-channel { gap: 5px; padding: 0 8px; font-size: 12px; }
  .dfy-grid { grid-template-columns: minmax(0, 1fr); }
  .dfy-card { min-height: 158px; }
  .dfy-heading { font-size: 31px; }
  .dfy-hero { padding: 22px 18px; gap: 14px; }
  .dfy-hero-art { width: 92px; }
  .dfy-hero-art::before { inset: -14px -16px -12px -18px; }
  .dfy-title-divider, .dfy-site-name { display: none; }
  .dfy-note { padding: 11px 12px; }
}
@container dfy-shell (max-width: 375px) { .dfy-hero-art { display: none; } }
@container dfy-shell (max-width: 1000px) { .dfy-vault-pill { display: none; } }
@media (prefers-reduced-motion: reduce) {
  .dfy-root *, .dfy-root *::before, .dfy-root *::after { animation: none !important; transition: none !important; }
  .dfy-progress-bar { left: 0; width: 100%; opacity: .42; }
}
`

    function FishMark({ size = 24, active = true }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': 'true', focusable: 'false',
        style: { display: 'block', flexShrink: 0, opacity: active ? 1 : 0.84 },
      },
      h('path', { d: 'M22.5 19.2C25 17 29.2 14.1 32.4 13.2C31.4 17.2 31.3 21.2 32.6 25.4C29.2 24.5 25.3 22.2 22.7 20.4Z', fill: '#F28A68' }),
      h('path', { d: 'M17.3 10.3C18.8 6.8 22.6 5.2 25.6 5.6C24.7 8.1 24.2 10.6 24.4 13.1C21.9 12.3 19.4 11.5 17.3 10.3Z', fill: '#F5B957' }),
      h('ellipse', { cx: 16, cy: 19.3, rx: 12.8, ry: 10.1, fill: '#279E9D' }),
      h('circle', { cx: 10.7, cy: 17.2, r: 3.5, fill: '#FFF6DC' }),
      h('path', { d: 'M9.8 15.25L12.7 17.2L9.8 19.15Z', fill: '#173C47' }),
      h('path', { d: 'M15.8 22.7C17.5 23.8 19.9 23.8 21.6 22.6', stroke: '#14696E', strokeWidth: 1.4, strokeLinecap: 'round' }),
      h('circle', { cx: 6.3, cy: 11, r: 1.3, fill: '#4BC9BE' }))
    }

    /** User-supplied blue-haired whale character, framed as a portrait card. */
    function HeroArt() {
      return h('figure', { className: 'dfy-hero-art', 'aria-hidden': 'true' },
        h('div', { className: 'dfy-hero-portrait' },
          h('img', { src: API_BASE + '/artwork?v=1.7.0', alt: '', draggable: false, decoding: 'async' })))
    }

    function Svg({ size = 16, children }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true', focusable: 'false', style: { display: 'block', flexShrink: 0 } }, children)
    }
    function BackIcon() { return h(Svg, null, h('path', { d: 'M12.4 4.3 6.7 10l5.7 5.7', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' })) }
    function ForwardIcon() { return h(Svg, null, h('path', { d: 'M7.6 4.3 13.3 10l-5.7 5.7', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' })) }
    function ReloadIcon() { return h(Svg, null, h('path', { d: 'M16.1 7.2A6.6 6.6 0 1 0 16.6 11M16.5 3.7v4h-4', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })) }
    function HomeIcon() { return h(Svg, null, h('path', { d: 'M3.1 9.3 10 3.5l6.9 5.8M5.2 8.4v7.2h9.6V8.4M8.3 15.6v-4.3h3.4v4.3', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })) }
    function CloseIcon() { return h(Svg, { size: 14 }, h('path', { d: 'M5.1 5.1l9.8 9.8M14.9 5.1l-9.8 9.8', stroke: 'currentColor', strokeWidth: 1.65, strokeLinecap: 'round' })) }
    function ArrowIcon() { return h(Svg, { size: 14 }, h('path', { d: 'M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5', stroke: 'currentColor', strokeWidth: 1.55, strokeLinecap: 'round', strokeLinejoin: 'round' })) }
    function InfoIcon() { return h(Svg, { size: 15 }, h('circle', { cx: 10, cy: 10, r: 7.3, stroke: 'currentColor', strokeWidth: 1.4 }), h('path', { d: 'M10 9v4.3', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }), h('circle', { cx: 10, cy: 6.3, r: 0.9, fill: 'currentColor' })) }

    function Glyph({ platform }) {
      return h('span', { className: 'dfy-glyph', style: { '--dfy-accent': platform.accent }, 'aria-hidden': 'true' }, platform.glyph)
    }

    function CinemaIcon({ size }) {
      return h(FishMark, { size, active: true })
    }

    const KEY_DEFS = {
      Enter: { code: 'Enter', vk: 13 }, Backspace: { code: 'Backspace', vk: 8 }, Tab: { code: 'Tab', vk: 9 },
      Escape: { code: 'Escape', vk: 27 }, Delete: { code: 'Delete', vk: 46 }, ArrowUp: { code: 'ArrowUp', vk: 38 },
      ArrowDown: { code: 'ArrowDown', vk: 40 }, ArrowLeft: { code: 'ArrowLeft', vk: 37 }, ArrowRight: { code: 'ArrowRight', vk: 39 },
      Home: { code: 'Home', vk: 36 }, End: { code: 'End', vk: 35 }, PageUp: { code: 'PageUp', vk: 33 }, PageDown: { code: 'PageDown', vk: 34 },
      Insert: { code: 'Insert', vk: 45 }, F5: { code: 'F5', vk: 116 }, F11: { code: 'F11', vk: 122 }, F12: { code: 'F12', vk: 123 },
    }
    const MOUSE_BUTTONS = ['left', 'middle', 'right']
    const POINTER_MASKS = { 0: 1, 1: 4, 2: 2 }

    function modifiersOf(event) {
      return (event.altKey ? 1 : 0) | (event.ctrlKey ? 2 : 0) | (event.metaKey ? 4 : 0) | (event.shiftKey ? 8 : 0)
    }

    function normalizeClientRect(screen, clientX, clientY) {
      const rect = screen.getBoundingClientRect()
      if (!(rect.width > 0) || !(rect.height > 0)) return undefined
      return { nx: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)), ny: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)) }
    }

    function CinemaPanel({ t }) {
      const [activeId, setActiveId] = useState(null)
      const [opened, setOpened] = useState([])
      const [views, setViews] = useState({})
      const [generations, setGenerations] = useState({})
      const [service, setService] = useState({ state: 'checking', info: null })
      const [closing, setClosing] = useState(null)
      const [confirmingCloseAll, setConfirmingCloseAll] = useState(false)
      const [notice, setNotice] = useState('')
      const activeIdRef = useRef(null)
      const viewsRef = useRef({})
      viewsRef.current = views
      const mountedRef = useRef(false)
      const serviceSeqRef = useRef(0)
      const serviceFailuresRef = useRef(0)
      const platformName = (platform) => t('platform.' + platform.id + '.name')
      const platformNav = (platform) => t('platform.' + platform.id + '.nav')

      const checkService = useCallback(async () => {
        const seq = ++serviceSeqRef.current
        let next
        try {
          const info = await requestApi('/status')
          next = { state: info.available ? (info.vault?.error ? 'degraded' : 'ready') : 'missing', info }
        } catch (error) {
          next = { state: 'unavailable', info: null, error }
        }
        if (mountedRef.current && seq === serviceSeqRef.current) {
          if (next.state !== 'unavailable') {
            serviceFailuresRef.current = 0
            setService(next)
          } else {
            serviceFailuresRef.current++
            // Do not tear down a working stream for one transient localhost
            // status failure. Two consecutive failures do surface unavailable.
            setService(previous => serviceFailuresRef.current < 2 && (previous.state === 'ready' || previous.state === 'degraded') ? previous : next)
          }
          if ((next.state === 'ready' || next.state === 'degraded') && next.info && Array.isArray(next.info.openPlatforms)) {
            const hostOpen = PLATFORMS.filter(platform => next.info.openPlatforms.includes(platform.id)).map(platform => platform.id)
            setOpened(previous => {
              const active = activeIdRef.current
              const activeView = active ? viewsRef.current[active] : undefined
              // An `open` POST can be in flight while this 30-second status
              // poll finishes. Preserve only a channel still actually entering
              // (connecting/loading); a failed page must not keep a phantom
              // "open" marker forever just because it stays on screen.
              const stillEntering = active && previous.includes(active) && !hostOpen.includes(active)
                && activeView && (activeView.status === 'connecting' || activeView.loading)
              const entering = stillEntering ? [active] : []
              const nextOpen = [...hostOpen, ...entering]
              return nextOpen.length === previous.length && nextOpen.every(id => previous.includes(id)) ? previous : nextOpen
            })
          }
        }
        return next
      }, [])

      useEffect(() => {
        mountedRef.current = true
        void checkService()
        const timer = setInterval(() => { void checkService() }, 30000)
        return () => { mountedRef.current = false; clearInterval(timer) }
      }, [checkService])

      const updateView = useCallback((id, patch) => {
        setViews(previous => {
          const next = { ...(previous[id] || {}), ...patch }
          if (patch.status && patch.status !== 'error') delete next.error
          return { ...previous, [id]: next }
        })
      }, [])

      const showHome = () => {
        activeIdRef.current = null
        setConfirmingCloseAll(false)
        setActiveId(null)
      }

      const applyHostClosed = (result) => {
        const openPlatforms = Array.isArray(result.openPlatforms)
          ? PLATFORMS.filter(platform => result.openPlatforms.includes(platform.id)).map(platform => platform.id)
          : []
        setOpened(openPlatforms)
        const closed = new Set(Array.isArray(result.closed) ? result.closed : [])
        if (closed.size) {
          setViews(previous => {
            const next = { ...previous }
            for (const id of closed) delete next[id]
            return next
          })
          setGenerations(previous => {
            const next = { ...previous }
            for (const id of closed) delete next[id]
            return next
          })
        }
        setService(previous => previous.info ? {
          ...previous, info: { ...previous.info, running: Boolean(result.running), openPlatforms },
        } : previous)
      }

      const openPlatform = (platform) => {
        if (closing) return
        const alreadyOpen = opened.includes(platform.id)
        activeIdRef.current = platform.id
        setNotice('')
        setConfirmingCloseAll(false)
        setOpened(previous => previous.includes(platform.id) ? previous : [...previous, platform.id])
        if (!alreadyOpen) {
          setViews(previous => ({ ...previous, [platform.id]: { status: 'connecting', loading: true } }))
          setGenerations(previous => {
            if (!(platform.id in previous)) return previous
            const next = { ...previous }
            delete next[platform.id]
            return next
          })
        }
        setActiveId(platform.id)
      }

      const closeCurrent = async () => {
        const id = activeIdRef.current
        if (!id || closing) return
        setClosing(id)
        setNotice('')
        setConfirmingCloseAll(false)
        try {
          const result = await requestApi('/command', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'close', platform: id }),
          })
          applyHostClosed(result)
          if (activeIdRef.current === id) showHome()
        } catch (error) {
          setNotice(t('error.closeFailed'))
          void checkService()
        } finally {
          setClosing(null)
        }
      }

      const closeAllChannels = async () => {
        if (closing) return
        setClosing('all')
        setNotice('')
        setConfirmingCloseAll(false)
        try {
          const result = await requestApi('/command', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'close-all' }),
          })
          applyHostClosed(result)
          showHome()
        } catch (error) {
          setNotice(t('error.closeFailed'))
          void checkService()
        } finally {
          setClosing(null)
        }
      }

      const retryPlatform = (id) => {
        setViews(previous => ({ ...previous, [id]: { status: 'connecting', loading: true } }))
        setGenerations(previous => ({ ...previous, [id]: (previous[id] || 0) + 1 }))
        void checkService()
      }

      const control = (action) => {
        if (!activeId) return
        void requestApi('/command', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, platform: activeId }),
        }).catch(error => updateView(activeId, { status: 'error', loading: false, error: { code: error.code || 'service-unavailable', detail: error.message } }))
      }

      const activePlatform = PLATFORMS.find(platform => platform.id === activeId)
      const activeView = activeId ? views[activeId] || { status: 'connecting', loading: true } : {}
      const serviceReady = service.state === 'ready' || service.state === 'degraded'
      const servicePhase = serviceReady ? 'ready' : service.state
      const homeNote = {
        checking: 'home.noteLoading', ready: 'home.note', missing: 'home.noteMissing',
        degraded: 'home.noteDegraded', unavailable: 'home.noteUnavailable',
      }[service.state]
      const canRelease = opened.length > 0 || Boolean(service.info?.running)

      function renderHome() {
        return h('div', { className: 'dfy-home' },
          h('div', { className: 'dfy-home-inner' },
            h('section', { className: 'dfy-hero' },
              h('div', { className: 'dfy-hero-copy' },
                h('div', { className: 'dfy-eyebrow' }, h('span', { className: 'dfy-eyebrow-dot', 'aria-hidden': 'true' }), t('hero.eyebrow')),
                h('h1', { className: 'dfy-heading' }, t('hero.title')),
                h('p', { className: 'dfy-hero-desc' }, t('hero.description'))),
              h(HeroArt)),
            canRelease && h('div', { className: 'dfy-session-bar' },
              h('span', { className: 'dfy-session-info' }, t('home.openCount', { count: opened.length })),
              confirmingCloseAll
                ? h('div', { className: 'dfy-session-confirm', role: 'alertdialog', 'aria-label': t('home.closeAllConfirm') },
                  h('span', { className: 'dfy-session-warning' }, t('home.closeAllConfirm')),
                  h('div', { className: 'dfy-session-actions' },
                    h('button', { type: 'button', className: 'dfy-secondary-btn dfy-compact', disabled: Boolean(closing), autoFocus: true, onClick: () => setConfirmingCloseAll(false) }, t('action.cancel')),
                    h('button', { type: 'button', className: 'dfy-danger-btn dfy-compact', disabled: Boolean(closing), onClick: closeAllChannels }, t('action.confirmCloseAll'))))
                : h('button', { type: 'button', className: 'dfy-danger-btn dfy-compact', disabled: Boolean(closing), onClick: () => { setNotice(''); setConfirmingCloseAll(true) } }, t('home.closeAll'))),
            h('section', { 'aria-label': t('home.pick') },
              h('div', { className: 'dfy-pick-head' },
                h('h2', { className: 'dfy-pick-title' }, t('home.pick')),
                h('span', { className: 'dfy-pick-count' }, t('home.count'))),
              h('div', { className: 'dfy-grid' }, PLATFORMS.map(platform => h('button', {
                key: platform.id, type: 'button', className: 'dfy-card', style: { '--dfy-accent': platform.accent }, disabled: Boolean(closing),
                onClick: () => openPlatform(platform), 'aria-label': platformName(platform) + ' — ' + t('home.open'),
              },
              h('span', { className: 'dfy-card-glyph', 'aria-hidden': 'true' }, platform.glyph),
              h('span', { className: 'dfy-card-title' }, platformName(platform)),
              h('span', { className: 'dfy-card-desc' }, t('platform.' + platform.id + '.desc')),
              h('span', { className: 'dfy-card-go' }, t('home.open'), h('span', { className: 'dfy-card-arrow', 'aria-hidden': 'true' }, h(ArrowIcon)))))),
            h('div', { className: 'dfy-note' + (service.state === 'ready' || service.state === 'checking' ? '' : ' is-warning'), role: 'status' },
              h('span', { className: 'dfy-note-icon' }, h(InfoIcon)), h('span', null, t(homeNote))))))
      }

      function renderToolbar() {
        const view = activeView
        const ready = view.status === 'ready'
        const loading = Boolean(view.loading || view.status === 'connecting' || view.status === 'loading')
        const title = view.title || platformName(activePlatform)
        return h('div', { className: 'dfy-toolbar', role: 'toolbar', 'aria-label': t('toolbar.label') },
          h('div', { className: 'dfy-nav' },
            h('button', { type: 'button', className: 'dfy-iconbtn', title: t('toolbar.back'), 'aria-label': t('toolbar.back'), disabled: !ready || !view.canGoBack, onClick: () => control('back') }, h(BackIcon)),
            h('button', { type: 'button', className: 'dfy-iconbtn', title: t('toolbar.forward'), 'aria-label': t('toolbar.forward'), disabled: !ready || !view.canGoForward, onClick: () => control('forward') }, h(ForwardIcon)),
            h('button', { type: 'button', className: 'dfy-iconbtn', title: t('toolbar.home'), 'aria-label': t('toolbar.home'), disabled: !ready, onClick: () => control('home') }, h(HomeIcon)),
            h('span', { className: 'dfy-divider', 'aria-hidden': 'true' }),
            h('button', { type: 'button', className: 'dfy-iconbtn', title: t('toolbar.reload'), 'aria-label': t('toolbar.reload'), disabled: !ready, onClick: () => control('reload') }, h(ReloadIcon))),
          h('div', { className: 'dfy-pageinfo' },
            h(Glyph, { platform: activePlatform }),
            h('span', { className: 'dfy-site-name' }, platformName(activePlatform)),
            h('span', { className: 'dfy-title-divider', 'aria-hidden': 'true' }, '/'),
            h('span', { className: 'dfy-pagetitle', title }, title)),
          serviceReady && h('span', { className: 'dfy-vault-pill' + (service.state === 'degraded' ? ' is-warning' : ''), title: t(service.state === 'degraded' ? 'vault.problemTitle' : 'vault.title') },
            h('span', { className: 'dfy-vault-dot', 'aria-hidden': 'true' }), t(service.state === 'degraded' ? 'vault.problem' : 'vault.badge')),
          loading && h('span', { className: 'dfy-loading-pill', role: 'status' }, h('span', { className: 'dfy-loading-dot', 'aria-hidden': 'true' }), t('toolbar.loading')),
          h('button', { type: 'button', className: 'dfy-danger-btn dfy-close-btn', title: t('toolbar.close'), 'aria-label': t('toolbar.close'), disabled: Boolean(closing), onClick: closeCurrent }, h(CloseIcon), h('span', { className: 'dfy-close-label' }, t('toolbar.close'))))
      }

      const failure = activeView.status === 'error' ? activeView.error : undefined
      return h('div', { className: 'dfy-root' },
        h('style', null, STYLE),
        h('header', { className: 'dfy-header' },
          h(activeId ? 'button' : 'div', {
            className: 'dfy-brand', ...(activeId ? { type: 'button', title: t('toolbar.choose'), 'aria-label': t('toolbar.choose'), onClick: showHome } : {}),
          },
          h('span', { className: 'dfy-brand-mark' }, h(FishMark, { size: 28 })),
          h('span', { className: 'dfy-brand-copy' }, h('span', { className: 'dfy-brand-title' }, t('brand.name')), h('span', { className: 'dfy-brand-kicker' }, 'DAFEIYU CINEMA'))),
          h('nav', { className: 'dfy-channels', 'aria-label': t('channels.label') },
            PLATFORMS.map(platform => h('button', {
              key: platform.id, type: 'button', className: 'dfy-channel' + (activeId === platform.id ? ' is-active' : '') + (opened.includes(platform.id) ? ' is-open' : ''),
              'aria-current': activeId === platform.id ? 'page' : undefined,
              disabled: Boolean(closing),
              title: platformName(platform), onClick: () => openPlatform(platform),
            }, h(Glyph, { platform }), h('span', null, platformNav(platform)), opened.includes(platform.id) && h('span', { className: 'dfy-open-dot', 'aria-hidden': 'true' }))))),
        notice && h('div', { className: 'dfy-notice', role: 'alert' },
          h('span', null, notice),
          h('button', { type: 'button', className: 'dfy-notice-dismiss', title: t('action.dismiss'), 'aria-label': t('action.dismiss'), onClick: () => setNotice('') }, '×')),
        h('div', { className: 'dfy-body' },
          activePlatform ? renderToolbar() : renderHome(),
          h('div', { className: 'dfy-panes', hidden: activePlatform === undefined },
            activePlatform && activeView.status !== 'ready' && activeView.status !== 'error' && activeView.status !== 'unsupported' &&
              h('div', { className: 'dfy-splash', role: 'status' },
                h('div', { className: 'dfy-splash-mark' }, h(FishMark, { size: 42 })),
                h('p', { className: 'dfy-splash-title' }, t('loading.connecting', { name: platformName(activePlatform) })),
                h('p', { className: 'dfy-splash-hint' }, t('loading.hint'))),
            activePlatform && h(CinemaSite, {
              key: activePlatform.id, t, platform: activePlatform, generation: generations[activeId] || 0, visible: true,
              view: views[activeId] || { status: 'connecting', loading: true }, update: updateView, servicePhase,
            }),
            activePlatform && activeView.status === 'error' && failure && h('div', { className: 'dfy-error', role: 'alert' },
              h('div', { className: 'dfy-error-mark' }, h(FishMark, { size: 40 })),
              h('p', { className: 'dfy-error-title' }, t(failure.code === 'browser-unavailable' ? 'error.titleUnsupported' : 'error.title')),
              h('p', { className: 'dfy-error-desc' }, describeFailure(t, failure)),
              h('p', { className: 'dfy-error-desc' }, t('error.hint')),
              h('div', { className: 'dfy-error-actions' }, h('button', { type: 'button', className: 'dfy-primary-btn', onClick: () => retryPlatform(activeId) }, t('error.retry')))))))
    }

    /**
     * Only the active channel's view is mounted. Leaving it disconnects the
     * stream and releases the Canvas while the Host keeps the page warm for a
     * quick return. This component never gets a cookie value or browser handle.
     */
    function CinemaSite({ t, platform, generation, visible, view, update, servicePhase }) {
      const screenRef = useRef(null)
      const canvasRef = useRef(null)
      const sinkRef = useRef(null)
      const lastRetryRef = useRef(0)
      const inputRef = useRef({ queue: [], busy: false, generation: 0, waiters: [] })
      const pressedRef = useRef(new Map())
      const pointerRef = useRef(null)
      const clickRef = useRef(null)
      const wheelRef = useRef(null)
      const compositionRef = useRef(false)

      function isPointerMove(job) {
        return job.event.type === 'mouse' && job.event.event === 'mouseMoved'
      }
      async function drainInput() {
        const state = inputRef.current
        if (state.busy) return
        state.busy = true
        try {
          while (state.queue.length) {
            const job = state.queue.shift()
            try {
              await requestApi('/command', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: job.action, platform: job.platform, event: job.event }),
              })
            } catch {}
          }
        } finally {
          state.busy = false
          if (state.queue.length) { void drainInput(); return }
          for (const resolve of state.waiters.splice(0)) resolve()
        }
      }
      function sendInput(event, retain = false) {
        const state = inputRef.current
        const job = { action: 'input', platform: platform.id, event, retain }
        const queue = state.queue
        const last = queue[queue.length - 1]
        // A stalled Host should receive the latest pointer position, not every
        // intermediate move. Consecutive moves collapse into one queued job.
        if (!retain && last && !last.retain && isPointerMove(last) && isPointerMove(job)) {
          queue[queue.length - 1] = job
          return
        }
        if (queue.length >= MAX_INPUT_QUEUE) {
          if (isPointerMove(job)) return
          const moveIndex = queue.findIndex(isPointerMove)
          const dropIndex = moveIndex >= 0 ? moveIndex : queue.findIndex(item => !item.retain)
          if (dropIndex < 0) return
          queue.splice(dropIndex, 1)
        }
        queue.push(job)
        if (!state.busy) void drainInput()
      }
      function releaseHeldInputs() {
        const held = pointerRef.current
        pointerRef.current = null
        if (held) {
          sendInput({ type: 'mouse', event: 'mouseReleased', button: held.button, buttons: 0, clickCount: held.clickCount || 1, nx: held.nx, ny: held.ny }, true)
        }
        if (pressedRef.current.size) {
          for (const [code, meta] of pressedRef.current) {
            sendInput({ type: 'key', event: 'keyUp', key: meta.key, code, vk: meta.vk, modifiers: 0 }, true)
          }
          pressedRef.current.clear()
        }
      }

      useEffect(() => {
        if (!visible) return
        if (servicePhase === 'checking') return
        if (servicePhase === 'missing') {
          update(platform.id, { status: 'error', loading: false, error: { code: 'browser-unavailable' } })
          return
        }
        if (servicePhase === 'unavailable') {
          update(platform.id, { status: 'error', loading: false, error: { code: 'service-unavailable' } })
          return
        }
        const screen = screenRef.current
        if (!screen) return
        const inputGeneration = ++inputRef.current.generation
        let cancelled = false
        let source
        let observer
        let resizeTimer
        let reconnectTimer
        let connectionWatchdog
        let lastViewport = ''
        let reconnectAttempts = 0
        let decoding = false
        let pendingFrame
        let active = true
        let activation
        let resolveActivation
        const activationReady = new Promise(resolve => { resolveActivation = resolve })

        function measure() {
          const rect = screen.getBoundingClientRect()
          // Ask sites for a denser raster and keep canvas coordinates aligned
          // with the viewport. Chromium's screencast may still emit CSS-size frames.
          return { width: Math.max(320, Math.round(rect.width) || 1260), height: Math.max(220, Math.round(rect.height) || 820), dpr: SCREEN_DPR }
        }
        function signature(viewport) { return viewport.width + 'x' + viewport.height + '@' + viewport.dpr }
        function post(payload) {
          return requestApi('/command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        }
        async function paintFrame(data) {
          try {
            const binary = atob(data)
            const bytes = new Uint8Array(binary.length)
            for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
            const blob = new Blob([bytes], { type: 'image/jpeg' })
            const bitmap = await createImageBitmap(blob)
            try {
              const canvas = canvasRef.current
              if (!active || cancelled || !canvas) return
              const context = canvas.getContext('2d', { alpha: false })
              if (!context) return
              if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) { canvas.width = bitmap.width; canvas.height = bitmap.height }
              // Draw a fully decoded image in one paint. The previous frame stays visible during decoding.
              context.drawImage(bitmap, 0, 0)
            } finally { bitmap.close() }
          } catch {}
        }
        function pumpFrames() {
          if (decoding) return
          decoding = true
          void (async () => {
            try {
              while (active && !cancelled && pendingFrame !== undefined) {
                const next = pendingFrame
                pendingFrame = undefined
                await paintFrame(next)
              }
            } finally { decoding = false }
          })()
        }
        function closeSource(current) {
          if (!current) return
          try { current.close() } catch {}
        }
        function failEvents() {
          if (cancelled || !source) return
          const failed = source
          source = undefined
          clearTimeout(reconnectTimer); clearTimeout(connectionWatchdog)
          closeSource(failed)
          update(platform.id, { status: 'error', loading: false, error: { code: 'service-unavailable' } })
        }
        function connectEvents() {
          if (cancelled || source) return
          const current = new EventSource(API_BASE + '/events?platform=' + encodeURIComponent(platform.id))
          source = current
          current.onopen = () => {
            if (cancelled || source !== current) return
            reconnectAttempts = 0
            clearTimeout(reconnectTimer); clearTimeout(connectionWatchdog)
          }
          current.onmessage = (event) => {
            if (cancelled || source !== current) return
            let message
            try { message = JSON.parse(event.data) } catch { return }
            if (message.type === 'state' && message.state) {
              update(platform.id, message.state)
              // A Host error state ends in a retry overlay. Stop EventSource's
              // automatic reconnect loop; the retry button opens a new stream.
              if (message.state.status === 'error') {
                clearTimeout(reconnectTimer); clearTimeout(connectionWatchdog)
                source = undefined
                closeSource(current)
              }
            } else if (message.type === 'frame' && typeof message.data === 'string') {
              pendingFrame = message.data
              pumpFrames()
            }
          }
          current.onerror = () => {
            if (cancelled || source !== current) return
            if (current.readyState === EventSource.CLOSED) {
              clearTimeout(connectionWatchdog)
              reconnectAttempts++
              if (reconnectAttempts <= 6) reconnectTimer = setTimeout(() => {
                if (cancelled || source !== current) return
                source = undefined
                connectEvents()
              }, Math.min(3000, 250 * reconnectAttempts))
              else failEvents()
            } else if (!connectionWatchdog) {
              // EventSource retries CONNECTING itself. If it cannot reopen for
              // twelve seconds, surface an actionable error instead of freezing
              // the last frame with a green ready state.
              connectionWatchdog = setTimeout(() => {
                if (!cancelled && source === current && current.readyState !== EventSource.OPEN) failEvents()
              }, 12000)
            }
          }
        }

        const action = generation > lastRetryRef.current ? 'retry' : 'open'
        lastRetryRef.current = Math.max(lastRetryRef.current, generation)
        void (async () => {
          try {
            const initialViewport = measure()
            const response = await post({ action, platform: platform.id, viewport: initialViewport })
            if (response.state?.activation !== undefined) activation = response.state.activation
            resolveActivation(activation)
            if (cancelled) return
            lastViewport = signature(initialViewport)
            if (response.state) {
              activation = response.state.activation
              update(platform.id, response.state)
            }
            connectEvents()
            observer = new ResizeObserver(() => {
              if (cancelled) return
              const next = measure()
              if (signature(next) === lastViewport) return
              clearTimeout(resizeTimer)
              resizeTimer = setTimeout(async () => {
                if (cancelled) return
                const measured = measure()
                const sig = signature(measured)
                if (sig === lastViewport) return
                lastViewport = sig
                try { await post({ action: 'resize', platform: platform.id, viewport: measured }) }
                catch (error) { if (!cancelled) update(platform.id, { status: 'error', loading: false, error: { code: error.code || 'service-unavailable', detail: error.message } }) }
              }, 140)
            })
            observer.observe(screen)
          } catch (error) {
            resolveActivation(undefined)
            if (!cancelled) update(platform.id, { status: 'error', loading: false, error: { code: error.code || 'service-unavailable', detail: error.message } })
          }
        })()

        return () => {
          cancelled = true
          active = false
          pendingFrame = undefined
          const canvas = canvasRef.current
          if (canvas) { canvas.width = 1; canvas.height = 1 }
          clearTimeout(resizeTimer); clearTimeout(reconnectTimer); clearTimeout(connectionWatchdog)
          if (observer) observer.disconnect()
          if (source) source.close()
          source = undefined
          releaseHeldInputs()
          clickRef.current = null
          compositionRef.current = false
          if (sinkRef.current) sinkRef.current.value = ''
          const input = inputRef.current
          // Discard stale queued clicks/keys, but keep release events already
          // produced by blur so remote modifiers and mouse buttons cannot stick.
          const retained = input.queue.filter(job => job.retain)
          input.queue.length = 0
          input.queue.push(...retained)
          if (input.queue.length && !input.busy) void drainInput()
          // Keep page/account state in the Host. Pause only after the one
          // in-flight input and any release events have been delivered, and
          // skip it if this channel was already re-entered.
          const pauseWhenIdle = async () => {
            if (input.busy || input.queue.length) await new Promise(resolve => input.waiters.push(resolve))
            await activationReady
            if (cancelled && inputRef.current.generation === inputGeneration && activation !== undefined) {
              await requestApi('/command', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pause', platform: platform.id, activation }) }).catch(() => {})
            }
          }
          void pauseWhenIdle()
        }
      }, [platform.id, visible, generation, servicePhase, update])

      wheelRef.current = (event) => {
        if (!visible) return
        const screen = screenRef.current
        if (!screen) return
        const point = normalizeClientRect(screen, event.clientX, event.clientY)
        if (!point) return
        event.preventDefault()
        sendInput({ type: 'mouse', event: 'mouseWheel', ...point, deltaX: event.deltaX, deltaY: event.deltaY, modifiers: modifiersOf(event) })
      }
      useEffect(() => {
        const screen = screenRef.current
        if (!screen) return
        const listener = (event) => wheelRef.current?.(event)
        screen.addEventListener('wheel', listener, { passive: false })
        return () => screen.removeEventListener('wheel', listener)
      }, [platform.id])

      const focusSink = (event) => {
        const sink = sinkRef.current
        const screen = screenRef.current
        if (!sink || !screen) return
        if (event && typeof event.clientX === 'number') {
          const rect = screen.getBoundingClientRect()
          sink.style.left = Math.max(0, Math.min(rect.width - 2, event.clientX - rect.left)) + 'px'
          sink.style.top = Math.max(0, Math.min(rect.height - 20, event.clientY - rect.top)) + 'px'
        }
        try { sink.focus({ preventScroll: true }) } catch { sink.focus() }
      }
      const onPointerDown = (event) => {
        const screen = screenRef.current
        if (!screen) return
        // Keep the browser's default mousedown focus handling from moving
        // focus from our text sink back to the screen and firing onBlur.
        event.preventDefault()
        focusSink(event)
        const button = MOUSE_BUTTONS[event.button]
        if (!button) return
        const point = normalizeClientRect(screen, event.clientX, event.clientY)
        if (!point) return
        // PointerEvent.detail is 0 for pointerdown/up (only click/dblclick
        // carry it), so derive the multi-click count from time and distance.
        const now = performance.now()
        const previous = clickRef.current
        const repeated = Boolean(previous) && previous.button === button && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 5 && now - previous.at <= 500
        const clickCount = repeated ? Math.min(3, previous.count + 1) : 1
        clickRef.current = { button, x: event.clientX, y: event.clientY, at: now, count: clickCount }
        pointerRef.current = { id: event.pointerId, button, clickCount, ...point }
        try { screen.setPointerCapture(event.pointerId) } catch {}
        sendInput({ type: 'mouse', event: 'mousePressed', button, buttons: POINTER_MASKS[event.button], clickCount, ...point, modifiers: modifiersOf(event) })
      }
      const onPointerMove = (event) => {
        const screen = screenRef.current
        if (!screen) return
        const point = normalizeClientRect(screen, event.clientX, event.clientY)
        if (!point) return
        const held = pointerRef.current
        if (!held) {
          if (event.pointerType === 'mouse') sendInput({ type: 'mouse', event: 'mouseMoved', button: 'none', buttons: 0, ...point, modifiers: modifiersOf(event) })
          return
        }
        if (event.pointerId !== held.id) return
        held.nx = point.nx; held.ny = point.ny
        sendInput({ type: 'mouse', event: 'mouseMoved', button: held.button, buttons: event.buttons, ...point, modifiers: modifiersOf(event) })
      }
      const finishPointer = (event, pointerId, buttonOverride) => {
        const screen = screenRef.current
        const held = pointerRef.current
        if (!screen || !held || (pointerId !== undefined && held.id !== pointerId)) return
        const point = normalizeClientRect(screen, event.clientX, event.clientY)
        pointerRef.current = null
        try { screen.releasePointerCapture(held.id) } catch {}
        if (point) sendInput({ type: 'mouse', event: 'mouseReleased', button: buttonOverride || held.button, buttons: 0, clickCount: held.clickCount || 1, ...point, modifiers: modifiersOf(event) }, true)
      }
      const onPointerUp = (event) => finishPointer(event, event.pointerId)
      // Some embedded input paths dispatch mouseup without a pointerup. Finish
      // the press exactly once, whichever release notification arrives first.
      const onMouseUp = (event) => finishPointer(event, undefined, MOUSE_BUTTONS[event.button])
      const onPointerCancel = (event) => {
        const held = pointerRef.current
        if (!held || (event.pointerId !== undefined && held.id !== event.pointerId)) return
        pointerRef.current = null
        sendInput({ type: 'mouse', event: 'mouseReleased', button: held.button, buttons: 0, clickCount: held.clickCount || 1, nx: held.nx, ny: held.ny }, true)
      }
      const flushSink = () => {
        const sink = sinkRef.current
        if (!sink) return
        const text = sink.value
        sink.value = ''
        if (text && view.status !== 'error') sendInput({ type: 'text', text: text.slice(0, 2048) })
      }
      const onKeyDown = (event) => {
        if (!visible || event.isComposing || event.key === 'Process' || event.key === 'Dead' || event.key === 'Unidentified') return
        const modifier = event.metaKey || (event.ctrlKey && !event.altKey)
        const lower = typeof event.key === 'string' ? event.key.toLowerCase() : ''
        // Releasing keyboard capture must also work while the error overlay is
        // shown, so it precedes the error-state branch.
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.code === 'Tab') {
          event.preventDefault(); event.stopPropagation()
          try { sinkRef.current?.blur() } catch {}
          return
        }
        if (view.status === 'error') {
          // Leave plain Tab/Shift+Tab available for moving focus to Retry, but
          // keep outer-window shortcut protection and block hidden input/paste.
          if (modifier && !event.altKey && lower === 'v' && !event.shiftKey) { event.preventDefault(); event.stopPropagation(); return }
          if (modifier && ['w', 't', 'n', 'l'].includes(lower)) { event.preventDefault(); event.stopPropagation(); return }
          if (['F11', 'F12'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); return }
          if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) return
          event.preventDefault(); event.stopPropagation(); return
        }
        if (modifier && !event.altKey && lower === 'v' && !event.shiftKey) return // Paste arrives through the hidden text sink.
        // Do not let viewing shortcuts close or navigate the outer DSH window.
        if (modifier && ['w', 't', 'n', 'l'].includes(lower)) { event.preventDefault(); event.stopPropagation(); return }
        if (['F11', 'F12'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); return }
        let key = event.key
        let code = event.code || ''
        let vk = event.keyCode || 0
        let printable = false
        const altGr = !IS_MAC && event.ctrlKey && event.altKey && !event.metaKey
        const macOptionText = IS_MAC && event.altKey && !event.ctrlKey && !event.metaKey
        const canType = !modifier && (!event.altKey || altGr || macOptionText)
        if (key === ' ') { code = 'Space'; vk = 32; printable = canType }
        else if (typeof key === 'string' && key.length === 1) {
          if (!vk && key.charCodeAt(0) < 128) vk = key.toUpperCase().charCodeAt(0)
          printable = canType
        } else {
          const definition = KEY_DEFS[event.code] || KEY_DEFS[key]
          if (!definition) return
          key = KEY_DEFS[key] ? key : definition.code
          code = definition.code
          vk = definition.vk
        }
        event.preventDefault(); event.stopPropagation()
        const params = { type: 'key', event: 'keyDown', key, code, vk, modifiers: modifiersOf(event) }
        if (printable) params.text = key
        sendInput(params)
        pressedRef.current.set(code, { key, vk })
      }
      const onKeyUp = (event) => {
        if (!visible || event.isComposing) return
        let code = event.code || (event.key === ' ' ? 'Space' : event.key)
        let stored = pressedRef.current.get(code)
        if (!stored) {
          const definition = KEY_DEFS[code] || KEY_DEFS[event.key]
          if (definition && pressedRef.current.has(definition.code)) {
            code = definition.code
            stored = pressedRef.current.get(code)
          }
        }
        if (!stored) return
        pressedRef.current.delete(code)
        event.preventDefault(); event.stopPropagation()
        sendInput({ type: 'key', event: 'keyUp', key: stored.key, code, vk: stored.vk, modifiers: modifiersOf(event) }, true)
      }
      // Losing focus, switching channels, or entering the error overlay must not
      // strand a held mouse button or key in the remote page.
      const onBlur = () => { releaseHeldInputs(); clickRef.current = null }

      return h('div', { className: 'dfy-pane', hidden: !visible, 'aria-busy': view.status === 'connecting' || view.loading || view.status === 'loading' },
        h('div', {
          ref: screenRef, className: 'dfy-screen', role: 'group', 'aria-label': t('stage.input'), tabIndex: 0,
          title: t('stage.releaseHint'),
          onFocus: (event) => { if (event.target === event.currentTarget) focusSink() },
          onKeyDown, onKeyUp, onBlur, onPointerDown, onPointerMove, onPointerUp, onMouseUp, onPointerCancel, onLostPointerCapture: onPointerCancel,
          onContextMenu: event => event.preventDefault(), onDragStart: event => event.preventDefault(),
        },
        h('canvas', { ref: canvasRef, className: 'dfy-frame', 'aria-hidden': 'true' }),
        h('textarea', {
          ref: sinkRef, className: 'dfy-input-proxy', tabIndex: -1, 'aria-label': t('stage.input'), autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false, rows: 1,
          onCompositionStart: () => { compositionRef.current = true },
          onCompositionEnd: () => { compositionRef.current = false; flushSink() },
          onInput: (event) => { if (!compositionRef.current && !event.nativeEvent.isComposing) flushSink() },
          onPaste: (event) => {
            event.preventDefault(); event.stopPropagation()
            if (view.status === 'error') return
            const text = event.clipboardData ? event.clipboardData.getData('text/plain') : ''
            if (text) sendInput({ type: 'text', text: text.replace(/\r\n/g, '\n').slice(0, 2048) })
          },
        })))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        // DSH ships English, Chinese, Spanish, and Russian, but not Korean.
        // Register Korean as an external language pack with English fallback.
        // If a future DSH ships Korean, keep using that built-in definition.
        ctx.effect(() => {
          try {
            return ctx.locale.addLanguage({ id: 'ko', label: '한국어', fallback: 'en' })
          } catch (error) {
            if (/already registered/i.test(String(error?.message || ''))) return () => {}
            throw error
          }
        }, 'dafeiyu-cinema: Korean language pack')
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN, ko: KO, ru: RU, es: ES }), 'dafeiyu-cinema: dictionaries')
        ctx.effect(() => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, CinemaPanel), 'dafeiyu-cinema: main panel')
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 5,
          label: () => ctx.locale.bind(NS)('panel.label'), locale: NS,
        }, CinemaIcon)), 'dafeiyu-cinema: sidebar entry')
      },
    }
  },
})
