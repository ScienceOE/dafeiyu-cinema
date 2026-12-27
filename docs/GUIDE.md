# Dafeiyu Cinema — quick guide

Dafeiyu Cinema is a personal hobby plugin for DeepSeek Harness. It is not an official DeepSeek plugin. The author develops and maintains it alone and does not accept outside development, maintenance, pull requests, co-maintenance, or feature requests. You may fork it under MIT for your own use.

**Support scope:** This is a personally maintained open-source plugin, and only environments verified by the author are guaranteed. For installation or runtime issues on other systems, browsers, or sites, please troubleshoot them yourself, fork and modify the project, or ask a local agent for help. The author does not provide individual environment adaptation, feature requests, or maintenance support.

## Start watching

1. Install the release matching your DSH version. This compatibility build is for the official `@deepseek-ai/dsh@0.3.0-rc.5` and was verified in its isolated Web UI for installation, the eight-channel cinema home, opening channels, the localized error/retry view, closing the current channel, Close all channels confirmation and cancel, release of the private browser, and cold relaunch. External sites yielded no frames in that test run, so live video playback on DSH `0.3.0-rc.5` was not confirmed. The main `1.7.0` build is for DSH `0.4.x` and was tested on the DSH Desktop `0.4.0-rc.1` development build. Do not install both builds together.
2. Click **Dafeiyu Cinema** in the DSH sidebar.
3. Choose one of the eight channels and sign in, search, or browse on that site's own page inside the panel. Each channel has its own tab; opened channels stay loaded while you switch.

The plugin is only a viewer and input bridge for the sites' official pages. It does not proxy or download video, bypass paywalls or DRM, or bypass CAPTCHAs.

## Controls

- **Mouse and touchpad:** move, click, right-click, double/triple-click, and scroll on the picture are forwarded to the site. Text fields can be focused by clicking the picture.
- **Keyboard:** after clicking the picture, typing and supported shortcut keys go to the site. Press `Ctrl+Shift+Tab` to release keyboard capture; this also works when an error message is showing.
- **Paste:** use the normal paste shortcut or context-menu paste. Only plain text is sent, up to 2,048 characters. Images, rich text, and files are not pasted, and the site receives inserted text rather than a native `paste` event.
- **Toolbar:** back, forward, home, and reload operate on the current channel.
- **Leaving and returning:** leaving a channel pauses playing audio/video elements and running WebAudio. Returning resumes only the media and audio contexts that this plugin paused; media you had already paused stays paused.
- **Closing and cleanup:** **Close channel** in the toolbar closes the current page and returns to the home screen; **Close all channels** asks for confirmation. Closing the last channel also shuts down the private browser without signing out. A channel with no viewer for about 15 minutes is released automatically (checked every 30 seconds); reopening within that window reuses the existing page.
- **Errors:** a failed page or stream shows an error with **Try again**. Retry also restarts the private browser if its control channel has stopped responding.

## Sign-in retention

The plugin keeps its own local browser profile and an encrypted CookieVault. A cookie receives a **minimum of about six days** from the first save of that value. A longer expiry set by the site is preserved; a shorter browser expiry inside the floor is refreshed during periodic snapshots. Signing in again or receiving a new cookie value starts a new six-day window. The site can still invalidate the session on its server or require another sign-in.

The floor applies to cookies handled by this plugin. Web Storage, Service Workers, and IndexedDB are not copied between Edge and Chrome. The backup uses Windows DPAPI on Windows and a local key file elsewhere. It is not a hardware-backed secret store.

## Good to know

- Bilibili, Douyin, Tencent Video, and Kuaishou reached ready with picture frames in the author's isolated Edge test. Twitch, Netflix, YouTube, and TikTok hit timeouts, resets, or a regional “Not Available” page, so actual video playback on those four sites is **not confirmed**. Availability depends on your network, account, region, subscription, DRM, and the site's browser checks.
- Audio is played by the background Edge or Chrome process, not transported in the JPEG frames. The panel picture is live JPEG screencast, so sharp text and motion are below a native browser.
- Ordinary left clicks on approved HTTP(S) links that would open a popup—`target="_blank"` or a named target with no matching `iframe`, `frame`, `embed`, or `object`—open in the same channel after site handlers have had a chance to cancel. Clicks already prevented, modified clicks, downloads, `_self`/`_parent`/`_top`, and targets matching an existing named frame are left alone; `window.open(HTTP(S) URL)` still opens the same channel immediately. Popup-based OAuth flows that poll a separate popup handle or need extra window features may not work.
- The plugin sends no telemetry, adds no model tools, and does not put page content or input into prompts or Session logs. Keystrokes and pasted text are relayed to the selected site as normal page input, so do not enter secrets on a page you do not trust.

## More information

[English README](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.md) · [简体中文说明](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.zh.md) · [한국어 안내](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.ko.md) · [Документация](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.ru.md) · [Guía en español](https://github.com/ScienceOE/dafeiyu-cinema/blob/compat/dsh-0.3.0-rc.5/README.es.md)

The full documentation lists every channel, privacy details, file layout, verification evidence, and known limits.
