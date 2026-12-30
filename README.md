# Dafeiyu Cinema

**English** | [简体中文](README.zh.md) | [한국어](README.ko.md) | [Русский](README.ru.md) | [Español](README.es.md)

**Your agent is busy. Let the fish play for a while.**

An open-source sidebar cinema plugin for DeepSeek Harness. Click **Dafeiyu Cinema** in the DSH sidebar, choose one of eight video or live-streaming channels, and sign in, search, and watch on each site's own page inside the DSH workspace.

> Package: **`dafeiyu-cinema`** · MITNC-1.1 License. This is not an official DeepSeek plugin and is not affiliated with any of the video platforms.
>
> **Install the build that matches your DSH version:**
>
> | Your DSH | Package to install | npm tag | GitHub Release |
> | --- | --- | --- | --- |
> | Official `@deepseek-ai/dsh@0.3.0-rc.5` | `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `latest` | `v1.7.2-dsh0.3.0-rc.5` |
> | DSH Desktop `0.4.1-alpha.1` development build | `dafeiyu-cinema@1.7.4` | `next` | `v1.7.4` |
>
> **Install only one build.** A bare `npm install dafeiyu-cinema` installs npm `latest`, which is the build for official DSH `0.3.0-rc.5`. For DSH Desktop `0.4.1-alpha.1`, use `dafeiyu-cinema@next`, `dafeiyu-cinema@1.7.4`, or the `v1.7.4` GitHub Release.
>
> **Personal project:** developed and maintained solely by its author. External development, maintenance, pull requests, co-maintenance, and offers to take over maintenance are not accepted. GitHub Issues and Discussions are closed. You are welcome to fork it under the MITNC-1.1 License for your own use, but upstream will not merge outside changes.
>
> **Support scope:** This is a personally maintained open-source plugin, and only environments verified by the author are guaranteed. For installation or runtime issues on other systems, browsers, or sites, please troubleshoot them yourself, fork and modify the project, or ask a local agent for help. The author does not provide individual environment adaptation, feature requests, or maintenance support.

## Supported channels

| Channel | Home page | Notes |
| --- | --- | --- |
| Bilibili | https://www.bilibili.com/ | Animation, knowledge, and series |
| Douyin | https://www.douyin.com/ | Short videos and live streams |
| Tencent Video | https://v.qq.com/ | Series, variety shows, and films |
| Kuaishou | https://www.kuaishou.com/ | Short videos and live streams |
| Twitch | https://www.twitch.tv/ | Global gaming live streams |
| Netflix | https://www.netflix.com/ | Films, series, and documentaries; subject to region, subscription, and DRM |
| YouTube | https://www.youtube.com/ | Creator videos, music, and live streams |
| TikTok | https://www.tiktok.com/ | Short videos and creator content |

The plugin only opens each site's own pages in a local browser. It does not proxy, download, or crack video, and it does not bypass DRM, paywalls, regional restrictions, or CAPTCHAs. Sign-in, memberships, copyright, quality, and CAPTCHAs are determined by each site.

> **About the international channels:** Twitch, Netflix, YouTube, and TikTok may be affected by regional networks, account region, subscription, DRM, site restrictions on headless browsers, or site redesigns. **Opening a home page does not guarantee that video will play.** If a page fails to load, the plugin shows an error and you can retry later.
>
> During 1.5.x testing in the author's network environment, the original four sites reached ready normally. The four newer sites encountered connection timeouts or resets, or, for Netflix, a regional "Not Available" page. Their actual video playback was therefore **not confirmed**. The plugin provides entries to the sites' official pages; availability depends on your network and account conditions.

## Features

- **Eight channels:** every channel has its own tab. Switching channels keeps a page in the background, while leaving a channel pauses playing audio/video elements and running WebAudio, and returning resumes only media that this plugin paused.
- **Channel memory controls:** the current-channel toolbar has **Close channel**; the home screen shows opened channels and **Close all channels** with a confirmation. Closing the last channel (or closing all) saves a final encrypted cookie snapshot and shuts down the entire private browser, while DSH and the plugin stay enabled. A channel with no viewer for about 15 minutes is released automatically (checked every 30 seconds); returning before then reuses its warm page. Closing a page does not sign you out.
- **Five languages:** the plugin UI and documentation are available in English, Simplified Chinese, Korean, Russian, and Spanish. The repository's default home page is English. The UI follows DSH's language selection; Korean is supplied by this plugin as an additional language pack.
- **Edge first, Chrome fallback:** on Windows, the plugin prefers the installed Microsoft Edge and falls back to Google Chrome when Edge is not found. `DSH_DAFEIYU_BROWSER` overrides the choice. Edge and Chrome use separate profile directories so they cannot lock or stop each other's browser process.
- **Adaptive streaming:** the target interval is about **40 ms** while the picture changes continuously or after recent input, returning to **75 ms** when the page is quiet. JPEG quality remains **95**. Each subscriber keeps at most one pending newer frame and respects backpressure.
- **Retryable stream errors:** repeated failures while starting the screen stream show a localized error with **Try again** instead of only writing to a log. The total startup-retry budget is about 16 seconds.
- **Browser recovery:** if closing or creating a tab hits a closed or unresponsive browser-control channel, **Try again** shuts down that private browser, discards its tabs, and launches a fresh one.
- **Input:** mouse, right-click, double/triple-click, wheel, keyboard, IME text, and paste are relayed to the cinema browser through an authenticated local route. `Ctrl+Shift+Tab` releases keyboard capture, including while an error overlay is shown. Paste is plain text only (up to 2,048 characters); it does not emit the site's native `paste` event or carry images or rich text.
- **About six days of sign-in retention:** site cookies are saved in a private browser profile and an encrypted backup, and can be restored across Edge/Chrome switches. Details are below.

## Installation

### Requirements

- Windows. `1.7.4` adds stale-browser recovery for the private headless browser: before launching, the Host looks for a lingering main browser process whose `--user-data-dir` exactly matches the cinema profile directory and either reattaches when its control endpoint is still usable or closes it cleanly before starting a fresh instance; `browser.pid` is now removed only after that browser process is gone. The new recovery tests run against a real headless Edge with the state files deleted. Entry points, channels and `engines.dsh` are unchanged from `1.7.3`.
- Microsoft Edge or Google Chrome must be installed locally. There is no public CDN, runtime npm dependency, or install script. macOS, Linux, and other desktop platforms have not been individually verified in a real GUI.

### Install from npm

| Your DSH | Command | Installs |
| --- | --- | --- |
| Official `@deepseek-ai/dsh@0.3.0-rc.5` | `npm install dafeiyu-cinema@latest` or `npm install dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5` | `1.7.2-dsh0.3.0-rc.5` |
| DSH Desktop `0.4.1-alpha.1` development build | `npm install dafeiyu-cinema@next` or `npm install dafeiyu-cinema@1.7.4` | `1.7.4` |

A bare `npm install dafeiyu-cinema` is the same as `@latest`: it installs the official DSH `0.3.0-rc.5` build, **not** the DSH Desktop `0.4.1-alpha.1` build.

### Install from GitHub source

Choose the pair that matches your DSH version.

**Official `@deepseek-ai/dsh@0.3.0-rc.5` → package `dafeiyu-cinema@1.7.2-dsh0.3.0-rc.5`** (Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5); branch `compat/dsh-0.3.0-rc.5`):

```powershell
git clone --branch v1.7.2-dsh0.3.0-rc.5 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

This creates `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz`.

**DSH Desktop `0.4.1-alpha.1` development build → package `dafeiyu-cinema@1.7.4`** (Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4); branch `main`):

```powershell
git clone --branch v1.7.4 --depth 1 https://github.com/ScienceOE/dafeiyu-cinema.git
cd dafeiyu-cinema
npm pack
```

This creates `dafeiyu-cinema-1.7.4.tgz`.

Then install the generated archive for your DSH version through DSH's plugin manager (local archive). Alternatively, use the local-directory install option on the checked-out repository root containing `package.json`, then enable **Dafeiyu Cinema**. Install only one build. Do not hand-edit the profile's `package.json` or `cordis.patch.yml`.

### Install a GitHub Release asset

| Your DSH | Download this asset |
| --- | --- |
| Official `@deepseek-ai/dsh@0.3.0-rc.5` | Release [`v1.7.2-dsh0.3.0-rc.5`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.2-dsh0.3.0-rc.5) → `dafeiyu-cinema-1.7.2-dsh0.3.0-rc.5.tgz` |
| DSH Desktop `0.4.1-alpha.1` development build | Release [`v1.7.4`](https://github.com/ScienceOE/dafeiyu-cinema/releases/tag/v1.7.4) → `dafeiyu-cinema-1.7.4.tgz` |

Install the downloaded `.tgz` through DSH's plugin manager (local archive).

DSH `0.3.0-rc.4` is an older line: use the separate release `v1.6.0-dsh0.3.0-rc.4` and branch `compat/dsh-0.3.0-rc.4`.

After upgrading or changing Host code, reload the plugin and confirm which browser is actually running. DSH may cache loaded CommonJS modules; this release uses a versioned Host filename (`host-1.7.0.cjs`).

## Sign-in retention: about six days minimum

- **The backup covers site network cookies stored by the cinema browser, including both sign-in cookies and non-sign-in cookies such as analytics or preference cookies.** There is no filter by name or purpose. They share one encrypted backup with the expiry and restore rules below.
- A newly seen or rotated cookie gets a **six-day minimum** from first save. Seeing the same value again does not extend it. When a site reissues a cookie with a new value or you sign in again, the minimum window starts over.
- **A longer expiry set by the site is preserved.** A shorter local expiry is extended to the minimum. If the site invalidates the session server-side, clears cookies, or asks you to sign in again, its rules still apply.
- **The running browser is refreshed, not only startup restores.** While a cookie is inside that six-day floor, each periodic snapshot checks its browser expiry. If it is shorter than the floor, the Host writes the floor back through Chromium's cookie API and skips already-extended cookies on later snapshots. A very short cookie that expires naturally between snapshots can be revived from the vault while the floor remains; an explicit deletion before its natural expiry is respected rather than endlessly undone.
- A normal shutdown takes a final encrypted snapshot. During operation the Host checks every five seconds, but writes only when cookie state or expiry actually changes. On Windows, DPAPI runs in an asynchronous child process so it does not block the DSH Host event loop.
- If an old backup cannot be read, decrypted, or restored, the Host keeps the original file, stops overwriting it, and marks the status as degraded rather than replacing it with an empty snapshot. On a normal start the vault is authoritative and may replace stale values in an older engine profile. After late recovery from a failed startup read, only missing cookies are restored, newer live values and longer same-value expiry are kept, and nothing is written until the restore into the browser succeeds.

This is a cookie minimum, not a guarantee that every site stays signed in under every region, risk-control policy, or account condition. Web Storage, Service Workers, and IndexedDB are not copied between engines.

## Why screen streaming

The first version used DSH Desktop's official restricted `<webview>` directly, but its guest was an in-process temporary partition and lost sign-ins when DSH exited. To let a separate browser keep sign-ins, the plugin renders each site in a local Edge or Chrome process and sends the picture to the panel:

1. Chromium exports JPEG through `Page.startScreencast` at quality 95. The Host keeps the newest frame and paces it, then sends it over SSE through the authenticated DSH `webServer` route `/dafeiyu-cinema/api/events` to the signed-in DSH client.
2. The client fully decodes each bitmap before drawing it to a canvas, so old and new frames are never mixed together. Each subscriber keeps at most one pending newer frame, and a slow client cannot make the Host queue unlimited JPEG data.
3. Mouse, wheel, keyboard, IME text, and paste return over the authenticated route to the Host, which converts them into Chromium DevTools Input events. The input queue is bounded and coalesces consecutive mouse moves. Leaving a channel drops stale input and retains release events.
4. Audio is not carried in the JPEG frames; the background browser handles it directly. Text sharpness and motion smoothness remain below a native browser; this is not WebRTC or hardware video streaming.

Secure rendering needs a reasonably recent browser and Web APIs. The plugin has no custom page build step; its client uses native React `createElement` directly. Core regression results follow below.

## Privacy and security

- The plugin sends no telemetry, injects no site content into the model, and adds no model tools, prompts, or Session events.
- Host HTTP routes use `auth: 'required'`; only an authenticated local DSH client can reach them. The DevTools control port is assigned by the browser on loopback, and its control address is not given to visited pages or to the DSH frontend.
- The renderer receives only frames, title, URL, loading/history state, and local notices. Cookie values are handled only between the Host, the browser, and the encryption library; they never enter React state, the UI, project documentation, or logs.
- Keys, IME text, and pasted text you explicitly enter are relayed through the authenticated local route and Host memory to the cinema browser, but are not written to plugin logs, sessions, telemetry, or model context. The plugin does not automatically fill saved passwords.
- Windows encrypts the backup with the current user's DPAPI; other platforms use a random local AES-256-GCM key. The backup is `$DSH_HOME/dafeiyu-cinema/cookie-vault.bin`, and the profile directory also contains the browser's own cookie database. These are local user-level protections, not a hardware key and not a defense against a malicious process running as the same system user.
- Ordinary left clicks on approved HTTP(S) links that request a new popup are folded into the current channel. This covers `target="_blank"` and other non-reserved named targets when the page has no matching `iframe`, `frame`, `embed`, or `object` name. The window-level capture compatibility listener runs before site handlers and suppresses the native popup without stopping propagation or exposing its own cancellation to them. It tracks cancellation through `preventDefault()` (including calls on `Event.prototype`) and legacy `returnValue = false`, and defers the same-channel navigation to the next task so the site's cancellation can stop it. Clicks already prevented by the site, modified clicks, downloads, `_self`/`_parent`/`_top`, targets matching an existing named frame, and non-HTTP(S) addresses are left to the browser. HTTP(S) URLs passed to `window.open` navigate the current channel immediately (the function returns the current window); popup-based OAuth flows that poll a separate window handle or depend on extra window features may not work. Popups opened by other paths are not drawn in the panel.
- The Host presents a consistent desktop Chrome identity: the User-Agent string, `userAgentMetadata` / `Sec-CH-UA` hints, `navigator.platform`, and the derived architecture, bitness, and version fields agree, without `Headless` or Edge-only brands. The running binary is still Edge when Edge is selected; this is a compatibility override, not a guarantee that sites will accept it or that every operating-system version detail is native.

## Files

- `client.js`: browser-side React main panel, eight channels, five-language dictionaries, canvas, input proxy, toolbars, theme styles, whale artwork reference, and error views.
- `host-1.7.0.cjs`: local Host browser service, Edge-first/Chrome-fallback selection, engine-isolated profile directories and verified PID reattachment, SSE and command routes, CookieVault with runtime expiry write-back, asynchronous DPAPI, adaptive 40/75 ms frame pacing, stream failure state, CDP input forwarding, coherent browser identity, precise media/WebAudio pause and resume, popup compatibility, restart recovery, explicit channel closing, idle browser release, and on-demand CDP network monitoring.
- `index.js`: registers the Host `webServer` routes and lifecycle.
- `README.md`, `README.zh.md`, `README.ko.md`, `README.ru.md`, `README.es.md`: documentation in five languages; this file is English.
- `docs/GUIDE*.md`: short quick-start guides in five languages, used as the plugin manager's default Overview document instead of the long verification notes.
- `package.json`, `cordis.patch.yml`, `assets/deepseek-whale.png` (360×640 optimized hero illustration, about 233 KB), `icon.svg`, `locale/*.json` (five-language plugin-manager titles, descriptions, and detail entry points), `LICENSE`.

## Verification summary

Development and verification use temporary profile directories, self-owned loopback test pages, and **synthetic cookies**, never real account cookies or credentials. The following is a hand-maintained summary, not a complete test suite shipped with the package.

- **1.7.4 stale-browser recovery (2026-12-30):** isolated tests against a real headless Edge started the cinema's private browser and then deleted `browser.pid` and `DevToolsActivePort`; the next Host discovered the process by its exact `--user-data-dir`, reattached, restored both state files and confirmed CDP was usable. A lingering browser without a usable control endpoint was closed safely and replaced; normal dispose ended the adopted browser. In the live Windows DSH Desktop `0.4.1-alpha.1` cinema panel, closing the orphan browser made Bilibili load and clicking a video card navigate to the video page. Actual video playback without a Bilibili login was not verified.
- **DSH `0.4.1-alpha.1` compatibility (2026-12-30):** `1.7.3` only updates `engines.dsh` to `^0.4.1-alpha.1` and refreshes the documentation and package version; runtime logic is unchanged from `1.7.2`. On the Windows desktop DSH `0.4.1-alpha.1`, the plugin is confirmed enabled and active, the Host route `/dafeiyu-cinema/api` is registered behind authentication, and both the main panel and sidebar entry are registered and active. Site playback, input, audio, and sign-in retention were not re-accepted item by item in this pass.
- **1.7.0 memory lifecycle and event scoping:** real DSH Desktop `0.4.0-rc.1` development build + Edge acceptance verified opening channels and live frames, closing the current channel and all channels with confirmation/cancel, full private-browser release with the process count returning to zero, warm reuse within the idle window, cold relaunch, and closing the last channel from the toolbar. Isolated real-Edge tests covered synthetic-cookie final snapshots and restore across relaunch, the 15-minute idle-release path with an accelerated timer, explicit close/relaunch/close-all, navigation error classification, `Runtime.evaluate` without Runtime events, and on-demand Network monitoring. Under a synthetic noisy-background benchmark, CDP events fell about 97.6% and Host CPU about 88%; foreground frame cadence did not show a measured improvement. Long-duration multi-site stress, audio/input regression at all eight sites, and real-account server-side session retention were not revalidated.
- **DSH `0.4.0-rc.1` development build compatibility (2026-12-27):** the unchanged `1.6.0` package is compatible with the DSH Desktop `0.4.0-rc.1` development build update in the verified Windows + Edge environment. Runtime inspection confirmed that the plugin was enabled and active; a real-window smoke test opened the cinema home showing all eight channels and a Bilibili channel displaying its real page with live frame updates. Only this smoke test was run on `rc.1`; other sites, input, audio, video playback, login retention, and error recovery were not re-tested item by item. The official DSH `0.3.0-rc.5` compatibility build is versioned, accepted, and released separately.
- **1.5.2 localization:** English, Simplified Chinese, Korean, Russian, and Spanish dictionaries have identical key sets. Language switching and localized plugin detail documents were verified in isolated DSH environments; English is the repository home page.
- **1.6.0 cookie, media, and browser fixes:** in an isolated real Edge, a synthetic one-hour non-session cookie was extended to its six-day floor once, follow-up snapshots made no additional write, and a restart restored the later expiry from the DPAPI vault. Leaving a channel suspended running WebAudio and paused playing DOM and detached audio while leaving user-paused media alone; returning resumed only plugin-paused objects. A trusted `target="_blank"` click reached the site listener and navigated the panel channel. UA, `Sec-CH-UA` request headers, and `navigator.userAgentData` agreed on Chrome 159 without Edge brands. An injected CDP timeout on retry replaced the hung browser and produced a ready tab in about 3.3 seconds. Reattached-process tests confirmed graceful exit-state updates, verified command-line ownership, and no signal to a mismatched process. Follow-up checks covered a non-ASCII profile path, exact rather than prefix path ownership, late window-level cancellation, folding a missing named target, revoking ownership after a later explicit pause/suspend, and monotonically increasing activation across retry so a stale pause could not stop the replacement.
- **1.5.0 channels:** eight channel definitions, five-language dictionaries, and the Host channel whitelist pass. A real isolated Edge loaded the original four sites (Bilibili, Douyin, Tencent Video, Kuaishou) to ready with valid `1280×760` JPEG frames. Under the development network, Twitch and YouTube timed out or reset, TikTok reset, and Netflix returned a “Not Available” regional page with no title or video; the new sites were therefore not marked as playback-verified.
- **1.4.0 adaptive streaming:** on the same continuously animated page in real Edge, the fixed 75 ms cadence produced about 12.0 fps and the adaptive build about 20.3 fps. Frame-interval p50 improved from 83.7 ms to 49.9 ms, p95 from 89.2 ms to 53.4 ms. Continuous changes enter the 40 ms tier; after animation stops, no new frames are sent and the target returns to 75 ms; input immediately returns to about 0.9 seconds of the fast tier. A real client bundle in Edge verified double/triple-click, wheel, input queueing, NumpadEnter, AltGr, focus exit, and error retry.
- **1.4.0 stream errors:** a model injecting five consecutive `Page.startScreencast` failures broadcasts `stream-failed`; the real client shows a localized error, closes the failed SSE, and retry establishes a new stream.
- **1.3.1 data and reliability:** cookie minimum, same-value non-extension, reset on new value, expired-cookie omission, and short/long expiry rules pass. With simulated decryption failures or corrupt formats, the original backup is preserved byte-for-byte; recovery restores missing old cookies while keeping newer live values and longer expiry. DPAPI now runs asynchronously while the event loop continues processing timers. Real-Edge checks cover UTF-8 chunking, concurrent open, startup failure, adaptive resizing, and browser pauses.
- **Historical release environments:** 1.3.0/1.4.0 validation saw Windows system Edge, persistent sign-in profiles, and existing Bilibili sign-in visible. Those real-account screenshots and runtime data are not included in the public repository. The 1.4.0 and 1.5.x main builds target DSH `0.4.0-alpha.1`; `0.3.0-rc.4` and `0.3.0-rc.5` use their separate compatibility branches and READMEs.
- **Known limits:** no wall-clock six-day wait was performed; long-duration stability and stress testing, audio listening tests (no audio is streamed; the background browser handles sound itself), different regional networks/accounts/DRM, and every site workflow have not been fully verified. Clipboard paste is plain text only and does not create a native paste event. Popup-based OAuth flows that depend on a separate window handle or window features may not work. The Chrome identity mapping for macOS and Linux is covered only by unit checks, not real systems.

## Personal project and maintenance

This is the author's personal hobby project. **It does not accept outside development, maintenance, pull requests, co-maintenance, or offers to take over maintenance, and it does not handle feature requests.** GitHub Issues, Discussions, Projects, and Wiki are disabled. The code is MITNC-1.1-licensed, so you may fork it for your own use, but upstream will not merge external changes.

For local maintenance, the author uses a temporary `DSH_HOME` and separate browser profile directories, never real accounts or production cookies for automated tests. Personal accounts, avatars, nicknames, recommendations, local usernames/paths, session IDs, tokens, and other private information are removed from logs, screenshots, recordings, and test data before any commit.

## License

Code is licensed under the [MITNC-1.1 License](./LICENSE). Site names, brands, video content, and services belong to their respective owners. This project has no official affiliation with DeepSeek, Bilibili, Douyin, Tencent Video, Kuaishou, Twitch, Netflix, YouTube, or TikTok.
