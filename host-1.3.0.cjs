'use strict'

/**
 * 大肥鱼影院 Host service.
 *
 * A private, on-disk Microsoft Edge (Windows first choice) or Chrome profile
 * keeps site Web Storage across DSH restarts. CookieVault separately encrypts
 * login cookies so they can be restored by either Chromium engine. The DSH
 * client receives a JPEG screencast and forwards input over authenticated
 * loopback routes owned by DSH's own web server. There is no debugging port
 * exposed to the DSH renderer or to visited pages, and no cookie value ever
 * crosses the bridge into the client or the session log.
 */

const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const crypto = require('node:crypto')
const { spawn, spawnSync } = require('node:child_process')

const API_PREFIX = '/dafeiyu-cinema/api'
// Minimum retention for plugin-managed sign-in state. Chosen to sit inside
// the requested five-to-seven-day window. A site may set a longer expiry.
const RETENTION_DAYS = 6
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000
// Deliver a paced, coalesced stream. Acking every raw Chromium frame lets a
// 60Hz video overwhelm the client and can leave old frames queued in SSE.
const FRAME_INTERVAL_MS = 75
// Text-forward pages need more chroma/luma detail than a default video stream.
// Screencast is still JPEG; 95 is a high-fidelity transport, not native vector text.
const FRAME_JPEG_QUALITY = 95
const MAX_BODY = 96 * 1024
const HOME = Object.freeze({
  bilibili: 'https://www.bilibili.com/',
  douyin: 'https://www.douyin.com/',
  tencent: 'https://v.qq.com/',
  kuaishou: 'https://www.kuaishou.com/',
})
const PAUSE_SCRIPT = "(function(){for(const item of document.querySelectorAll('video,audio')){try{if(!item.paused)item.pause()}catch{}}return true})()"
const TITLE_SCRIPT = "document.title"
const PING_SCRIPT = "(() => { try { window.dispatchEvent(new Event('focus')); return true } catch { return false } })()"

/**
 * The remote browser may create a secondary tab for target=_blank/window.open.
 * Those tabs cannot be drawn by this single screencast, so approved HTTP(S)
 * popup addresses open in the same channel, just like the previous carrier.
 * Non-HTTP schemes are not navigated.
 */
const POPUP_COMPAT_SCRIPT = `(() => {
  const approved = (value) => {
    try {
      const url = new URL(value, location.href)
      return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password ? url.href : null
    } catch { return null }
  }
  const originalOpen = window.open
  window.open = function (url) {
    const href = url === undefined || url === null || url === '' ? null : approved(String(url))
    if (href) { location.assign(href); return window }
    return originalOpen ? originalOpen.call(window, 'about:blank', '_self') : window
  }
  document.addEventListener('click', (event) => {
    const origin = event.target
    const anchor = origin && typeof origin.closest === 'function' ? origin.closest('a[href]') : null
    if (!anchor || !anchor.target || anchor.target === '_self') return
    const href = approved(anchor.href)
    if (!href) return
    event.preventDefault()
    event.stopImmediatePropagation()
    location.assign(href)
  }, true)
})()`

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

function effectiveUntil(record) {
  const natural = !record.cookie.session && Number(record.cookie.expires) > 0 ? Number(record.cookie.expires) * 1000 : 0
  return Math.max(Number(record.retainUntil) || 0, natural)
}

function executableCandidates() {
  const list = []
  if (process.env.DSH_DAFEIYU_BROWSER) list.push(process.env.DSH_DAFEIYU_BROWSER)
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
    // Prefer Edge on Windows. Check every install root for Edge before falling
    // back to Chrome: Edge commonly lives under Program Files (x86) even when
    // Chrome is under Program Files.
    for (const root of roots) {
      list.push(path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
    }
    for (const root of roots) list.push(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'))
  } else if (process.platform === 'darwin') {
    list.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium')
  } else {
    list.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge')
  }
  return [...new Set(list)]
}

function findBrowser() {
  for (const candidate of executableCandidates()) {
    try { if (fs.statSync(candidate).isFile()) return candidate } catch {}
  }
  return undefined
}

function isEdgeExecutable(executable) {
  return typeof executable === 'string' && /(?:^|[\\/])msedge(?:\.exe)?$/iu.test(executable)
}

function isEdgeBrowser(version = {}) {
  return /(?:^|\s)Edg\//u.test(version.Browser || '') || /(?:^|\s)Edg\//u.test(version.userAgent || '')
}

// Site Web Storage is engine-specific. Keep Edge in its own directory while
// retaining the 1.2 Chrome profile for fallback/rollback. The encrypted cookie
// backup lives in dataDir, outside either profile, and is shared by both.
function browserProfileDirectory(dataDir, executable, platform = process.platform) {
  const folder = platform === 'win32' && isEdgeExecutable(executable) ? 'browser-profile-edge' : 'browser-profile'
  return path.join(dataDir, folder)
}

function validPlatform(value) { return typeof value === 'string' && Object.hasOwn(HOME, value) }
function isHttp(value) { return typeof value === 'string' && /^https?:\/\//iu.test(value) }

function keyOfCookie(cookie) {
  return [cookie.domain, cookie.path, cookie.name, cookie.partitionKey ? JSON.stringify(cookie.partitionKey) : ''].join('\u0000')
}

function normalizeCookie(cookie) {
  const value = {
    name: cookie.name,
    value: cookie.value,
    domain: cookie.domain,
    path: cookie.path,
    secure: Boolean(cookie.secure),
    httpOnly: Boolean(cookie.httpOnly),
    session: Boolean(cookie.session),
  }
  if (!cookie.session && Number.isFinite(cookie.expires) && cookie.expires > 0) value.expires = cookie.expires
  for (const key of ['sameSite', 'priority', 'sameParty', 'sourceScheme', 'sourcePort', 'partitionKey']) {
    if (cookie[key] !== undefined) value[key] = cookie[key]
  }
  return value
}

/** DPAPI at rest on Windows; mode-0600 local AES key on other platforms. */
class SecretBox {
  constructor(directory) {
    this.directory = directory
    this.keyPath = path.join(directory, 'local-vault.key')
    this.powershell = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  }

  protect(buffer) {
    if (process.platform === 'win32') {
      const script = "Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd(); $b=[Convert]::FromBase64String($s); $p=[System.Security.Cryptography.ProtectedData]::Protect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($p))"
      const result = spawnSync(this.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { input: buffer.toString('base64'), encoding: 'utf8', timeout: 8000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
      if (result.status !== 0 || !result.stdout || !result.stdout.trim()) throw new Error('Windows DPAPI protection failed')
      return Buffer.from(result.stdout.trim(), 'base64')
    }
    const key = this.localKey()
    const nonce = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from('dafeiyu-cinema:cookie-vault:v1'))
    const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()])
    return Buffer.concat([Buffer.from('DFY1'), nonce, cipher.getAuthTag(), ciphertext])
  }

  unprotect(buffer) {
    if (process.platform === 'win32') {
      const script = "Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd(); $b=[Convert]::FromBase64String($s); $p=[System.Security.Cryptography.ProtectedData]::Unprotect($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($p))"
      const result = spawnSync(this.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { input: buffer.toString('base64'), encoding: 'utf8', timeout: 8000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 })
      if (result.status !== 0 || !result.stdout || !result.stdout.trim()) throw new Error('Windows DPAPI unprotection failed')
      return Buffer.from(result.stdout.trim(), 'base64')
    }
    if (buffer.length < 28 || !buffer.subarray(0, 4).equals(Buffer.from('DFY1'))) throw new Error('Unsupported vault format')
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.localKey(), buffer.subarray(4, 16))
    decipher.setAAD(Buffer.from('dafeiyu-cinema:cookie-vault:v1'))
    decipher.setAuthTag(buffer.subarray(16, 32))
    return Buffer.concat([decipher.update(buffer.subarray(32)), decipher.final()])
  }

  localKey() {
    try {
      const key = fs.readFileSync(this.keyPath)
      if (key.length === 32) return key
    } catch {}
    fs.mkdirSync(this.directory, { recursive: true })
    const key = crypto.randomBytes(32)
    fs.writeFileSync(this.keyPath, key, { mode: 0o600 })
    return key
  }
}

/**
 * Encrypted backup of cookies, including HttpOnly and browser-session cookies.
 * A browser-session cookie is retained for at least six days from the first
 * time this vault sees that cookie value. Seeing the same value again does not
 * keep extending the window; a changed value (a site renewal or new login)
 * starts a fresh one. Cookies that already have a later expiry keep it.
 */
class CookieVault {
  constructor(directory, options = {}) {
    this.directory = directory
    this.file = path.join(directory, 'cookie-vault.bin')
    this.box = options.secretBox || new SecretBox(directory)
    this.entries = new Map()
    this.lastSavedAt = 0
    this.lastHash = ''
    this.lastError = ''
  }

  read(now = Date.now()) {
    this.entries.clear()
    this.lastSavedAt = 0
    try {
      const decrypted = this.box.unprotect(fs.readFileSync(this.file))
      const parsed = JSON.parse(decrypted.toString('utf8'))
      if (parsed?.version !== 1 || !Array.isArray(parsed.cookies)) return
      for (const record of parsed.cookies) {
        if (!record || typeof record.key !== 'string' || !record.cookie || typeof record.cookie.name !== 'string' || typeof record.cookie.value !== 'string') continue
        if (!/^[a-z0-9.-]+$/iu.test(record.cookie.domain || '')) continue
        const retainUntil = Number(record.retainUntil)
        if (!Number.isFinite(retainUntil)) continue
        if (effectiveUntil({ cookie: record.cookie, retainUntil }) < now) continue
        this.entries.set(record.key, { cookie: record.cookie, firstSeen: Number(record.firstSeen) || now, retainUntil })
      }
      this.lastSavedAt = Number(parsed.savedAt) || now
      this.lastHash = this.contentHash(this.entries)
    } catch (error) {
      if (error && error.code !== 'ENOENT') this.lastError = 'The saved sign-in backup could not be opened.'
    }
  }

  /** @returns cookies ready for CDP Storage.setCookies. */
  restoreParams(now = Date.now()) {
    const result = []
    for (const record of this.entries.values()) {
      const cookie = normalizeCookie(record.cookie)
      if (cookie.session && record.retainUntil < now) continue
      const minimum = Math.floor(record.retainUntil / 1000)
      if (cookie.session || !(cookie.expires > 0)) cookie.expires = minimum
      else cookie.expires = Math.max(cookie.expires, minimum)
      delete cookie.session
      if (cookie.expires <= now / 1000) continue
      result.push(cookie)
    }
    return result
  }

  /** @param cookies raw CDP Storage.getCookies result. @returns true when the encrypted file changed. */
  update(cookies, now = Date.now()) {
    const next = new Map()
    for (const raw of cookies) {
      if (!raw || typeof raw.name !== 'string' || typeof raw.value !== 'string' || !raw.domain) continue
      // Keep the private cinema profile limited to network cookies, not Chrome UI data.
      if (!/^\.?[a-z0-9.-]+$/iu.test(raw.domain)) continue
      const key = keyOfCookie(raw)
      const prior = this.entries.get(key)
      const sameValue = prior && prior.cookie.value === raw.value
      const firstSeen = sameValue ? prior.firstSeen : now
      // Only a new login or a newly issued value starts a fresh six-day floor.
      // Repeated snapshots of the same value do not extend it indefinitely.
      const retainUntil = sameValue ? prior.retainUntil : now + RETENTION_MS
      next.set(key, { cookie: normalizeCookie(raw), firstSeen, retainUntil })
    }
    this.entries = next
    // Compare cookie state without the observation timestamp. Otherwise every
    // five-second snapshot would rewrite the DPAPI file even when nothing changed.
    const hash = this.contentHash(next)
    if (hash === this.lastHash) return false
    const plaintext = JSON.stringify({ version: 1, retentionDays: RETENTION_DAYS, savedAt: now, cookies: [...next.entries()].map(([key, value]) => ({ key, ...value })) })
    const encrypted = this.box.protect(Buffer.from(plaintext, 'utf8'))
    fs.mkdirSync(this.directory, { recursive: true })
    const temporary = this.file + '.tmp'
    fs.writeFileSync(temporary, encrypted, { mode: 0o600 })
    fs.renameSync(temporary, this.file)
    this.lastHash = hash
    this.lastSavedAt = now
    this.lastError = ''
    return true
  }

  contentHash(entries) {
    return crypto.createHash('sha256').update(JSON.stringify([...entries.entries()])).digest('hex')
  }

  summary() {
    const now = Date.now()
    const active = [...this.entries.values()].filter(record => effectiveUntil(record) >= now)
    return {
      cookieCount: active.length,
      savedAt: this.lastSavedAt || null,
      retainUntil: active.length ? Math.max(...active.map(record => effectiveUntil(record))) : null,
      encrypted: true,
      error: this.lastError || undefined,
    }
  }
}

class Cdp {
  constructor(socket, onEvent, onClose) {
    this.socket = socket
    this.onEvent = onEvent
    this.onClose = onClose
    this.nextId = 0
    this.pending = new Map()
    socket.addEventListener('message', (event) => this.receive(event))
    socket.addEventListener('close', () => this.closed())
    socket.addEventListener('error', () => this.closed())
  }

  static async connect(url, onEvent, onClose) {
    const socket = new WebSocket(url)
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true })
      socket.addEventListener('error', () => reject(new Error('Browser control channel did not open')), { once: true })
    })
    return new Cdp(socket, onEvent, onClose)
  }

  receive(event) {
    let message
    try { message = JSON.parse(event.data) } catch { return }
    if (message.id) {
      const waiter = this.pending.get(message.id)
      if (!waiter) return
      this.pending.delete(message.id)
      clearTimeout(waiter.timer)
      if (message.error) waiter.reject(new Error(String(message.error.message || 'Browser command failed')))
      else waiter.resolve(message.result || {})
      return
    }
    if (message.method) this.onEvent(message)
  }

  send(method, params = {}, sessionId, timeoutMs = 18000) {
    if (this.socket.readyState !== 1) return Promise.reject(new Error('Browser control channel is closed'))
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('Browser command timed out: ' + method)) }, timeoutMs)
      timer.unref?.()
      this.pending.set(id, { resolve, reject, timer })
      try { this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })) }
      catch (error) { clearTimeout(timer); this.pending.delete(id); reject(error) }
    })
  }

  closed() {
    if (!this.pending.size && this.isClosed) return
    this.isClosed = true
    for (const waiter of this.pending.values()) { clearTimeout(waiter.timer); waiter.reject(new Error('Browser control channel closed')) }
    this.pending.clear()
    this.onClose?.()
  }

  close() { try { this.socket.close() } catch {}; this.closed() }
}

const FAILURE_MAP = new Map([
  ['net::ERR_INTERNET_DISCONNECTED', 'offline'], ['net::ERR_NAME_NOT_RESOLVED', 'notFound'], ['net::ERR_CONNECTION_REFUSED', 'refused'],
  ['net::ERR_CONNECTION_TIMED_OUT', 'timeout'], ['net::ERR_TIMED_OUT', 'timeout'], ['net::ERR_CONNECTION_RESET', 'reset'],
  ['net::ERR_EMPTY_RESPONSE', 'emptyResponse'], ['net::ERR_CERT_AUTHORITY_INVALID', 'certificate'], ['net::ERR_CERT_COMMON_NAME_INVALID', 'certificate'],
  ['net::ERR_CERT_DATE_INVALID', 'certificate'], ['net::ERR_CERT_AUTHORITY_INVALID', 'certificate'], ['net::ERR_SSL_PROTOCOL_ERROR', 'certificate'],
])

function networkFailure(errorText) {
  if (errorText === 'net::ERR_ABORTED') return undefined
  if (FAILURE_MAP.has(errorText)) return { code: FAILURE_MAP.get(errorText) }
  return { code: 'other', detail: String(errorText || 'network error').replace(/^net::/, '') }
}

class CinemaHost {
  constructor(options = {}) {
    this.dataDir = options.dataDir || path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'dafeiyu-cinema')
    this.directory = undefined
    this.browserProfileOverride = options.browserProfile
    this.logger = options.logger || { info() {}, warn() {}, error() {} }
    this.findBrowser = options.findBrowser || findBrowser
    this.platformHome = options.platformHome || HOME
    this.vault = options.vault || new CookieVault(this.dataDir)
    this.tabs = new Map()
    this.cdp = undefined
    this.child = undefined
    this.browserInfo = undefined
    this.userAgent = undefined
    this.starting = undefined
    this.disposed = false
    this.lastSnapshotAt = 0
    this.snapshotting = undefined
    this.heartbeat = undefined
    this.vaultTimer = undefined
    this.exitHook = () => { try { this.child?.kill() } catch {} }
    this.runtimeDir = this.dataDir
    this.vault.read()
  }

  start() {
    if (this.disposed) return
    process.once('exit', this.exitHook)
    this.heartbeat = setInterval(() => this.pingSubscribers(), 12000); this.heartbeat.unref?.()
    this.vaultTimer = setInterval(() => { if (this.cdp) void this.snapshotVault().catch(() => {}) }, 5000); this.vaultTimer.unref?.()
  }

  get profileDirectory() {
    return this.browserProfileOverride || this.directory || browserProfileDirectory(this.dataDir, this.findBrowser())
  }

  async ensureBrowser() {
    if (this.disposed) throw new Error('Cinema host is disposed')
    if (this.cdp && this.child && this.child.exitCode === null) return this.cdp
    if (this.starting) return this.starting
    this.starting = this.launchBrowser().finally(() => { this.starting = undefined })
    return this.starting
  }

  async launchBrowser() {
    const executable = this.findBrowser()
    if (!executable) throw Object.assign(new Error('A persistent Chromium browser is required'), { code: 'browser-missing' })
    // Resolve the engine-specific profile at launch too, in case an override
    // changed which installed browser findBrowser selects.
    this.directory = this.browserProfileOverride || browserProfileDirectory(this.dataDir, executable)
    fs.mkdirSync(this.profileDirectory, { recursive: true })
    const portFile = path.join(this.profileDirectory, 'DevToolsActivePort')
    // Keep the PID paired with its port file. A Chrome PID/port must never be
    // adopted by Edge (or vice versa) when falling back between profiles.
    const pidFile = path.join(this.profileDirectory, 'browser.pid')
    this.pidFile = pidFile

    // Reattach after an unclean DSH exit: the old private browser is still alive.
    try {
      const oldPid = Number(fs.readFileSync(pidFile, 'utf8'))
      if (Number.isInteger(oldPid) && oldPid > 0) {
        process.kill(oldPid, 0)
        const oldPort = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0])
        if (oldPort > 0) {
          const adopted = { pid: oldPid, exitCode: null, kill() { try { process.kill(oldPid) } catch {} } }
          this.child = adopted
          return await this.connectBrowser(adopted, oldPid, oldPort)
        }
      }
    } catch {}

    try { fs.rmSync(portFile, { force: true }) } catch {}
    const args = [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${this.profileDirectory}`,
      '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync', '--disable-extensions',
      '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
      '--disable-features=Translate,MediaRouter,OptimizationHints', '--autoplay-policy=no-user-gesture-required',
      '--window-size=1260,820', '--disable-session-crashed-bubble', '--hide-crash-restore-bubble', 'about:blank',
    ]
    const child = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-4096) })
    this.child = child
    const exitPromise = new Promise((resolve) => child.once('exit', (code, signal) => resolve({ code, signal })))
    child.once('exit', (code, signal) => {
      if (this.child === child) this.handleBrowserExit(child, code, signal)
    })
    let port
    for (let i = 0; i < 180; i++) {
      if (child.exitCode !== null) throw new Error('Persistent browser exited during startup (' + child.exitCode + ')')
      try { port = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0]) } catch {}
      if (port > 0) break
      await sleep(75)
    }
    if (!port) { try { child.kill() } catch {}; throw new Error('Persistent browser did not start') }
    try {
      const cdp = await this.connectBrowser(child, child.pid, port)
      try { fs.writeFileSync(pidFile, String(child.pid), { mode: 0o600 }) } catch {}
      void exitPromise
      return cdp
    } catch (error) {
      try { child.kill() } catch {}
      throw error
    }
  }

  async connectBrowser(child, pid, port) {
    let version
    let lastError
    for (let i = 0; i < 25; i++) {
      try { version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); if (version.webSocketDebuggerUrl) break } catch (error) { lastError = error }
      await sleep(120)
    }
    if (!version?.webSocketDebuggerUrl) throw new Error('Persistent browser control endpoint is unavailable')
    const cdp = await Cdp.connect(version.webSocketDebuggerUrl, message => this.onCdpEvent(message), () => {
      if (this.child && this.child.pid === pid && !this.disposed) this.handleBrowserExit(this.child, -1, 'connection closed')
    })
    this.cdp = cdp
    this.browserInfo = { product: version.Browser, protocolVersion: version['Protocol-Version'] || version.protocolVersion, pid }
            this.engine = isEdgeBrowser(version) ? 'Microsoft Edge' : 'Google Chrome'
    const versionText = version.Browser || version.userAgent || ''
    const match = /(?:Headless)?Chrome\/([0-9]+)/.exec(version.userAgent || '') || /\/([0-9]+)\./.exec(versionText)
    const major = match ? match[1] : '152'
    const platformToken = process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7' : process.platform === 'linux' ? 'X11; Linux x86_64' : 'Windows NT 10.0; Win64; x64'
    this.userAgent = `Mozilla/5.0 (${platformToken}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`
    try {
      if (this.vault.entries.size) await cdp.send('Storage.setCookies', { cookies: this.vault.restoreParams() }, undefined, 8000)
    } catch (error) { this.logger.warn('Dafeiyu Cinema: saved sign-in cookies could not be restored: ' + error.message) }
    return cdp
  }

  handleBrowserExit(child, code, signal) {
    if (this.child !== child) return
    this.child = undefined
    const old = this.cdp
    this.cdp = undefined
    this.browserInfo = undefined
    this.engine = undefined
    if (old) old.close()
    for (const tab of this.tabs.values()) {
      clearTimeout(tab.timeout)
      tab.error = { code: 'crashed' }; tab.status = 'error'; tab.loading = false
      this.broadcastState(tab)
      tab.screencasting = false
    }
    this.tabs.clear()
    if (this.pidFile) { try { fs.rmSync(this.pidFile, { force: true }) } catch {} }
    if (!this.disposed) this.logger.warn('Dafeiyu Cinema: persistent browser stopped unexpectedly')
  }

  onCdpEvent(message) {
    if (message.method === 'Page.screencastFrame') { this.onFrame(message); return }
    const tab = message.sessionId ? this.sessionFor(message.sessionId) : undefined
    if (!tab) return
    this.onTabEvent(tab, message.method, message.params || {}).catch(error => this.logger.warn('Dafeiyu Cinema browser event: ' + error.message))
  }

  sessionFor(sessionId) {
    for (const tab of this.tabs.values()) if (tab.sessionId === sessionId) return tab
    return undefined
  }

  publicState(tab) {
    return {
      platform: tab.platform, status: tab.status, loading: tab.loading, title: tab.title, url: tab.url,
      canGoBack: tab.canGoBack, canGoForward: tab.canGoForward, error: tab.error,
      viewport: tab.viewport, persistent: true, retentionDays: RETENTION_DAYS,
    }
  }

  broadcastState(tab) {
    const state = JSON.stringify({ type: 'state', state: this.publicState(tab) })
    if (state === tab.lastState) return
    tab.lastState = state
    for (const subscriber of tab.subscribers) this.writeSubscriber(subscriber, state)
  }

  writeSubscriber(subscriber, payload) {
    if (subscriber.closed || subscriber.res.destroyed) return false
    try { return subscriber.res.write('data: ' + payload + '\n\n') } catch { return false }
  }

  async onTabEvent(tab, method, params) {
    if (tab.removed || this.tabs.get(tab.platform) !== tab) return
    switch (method) {
      case 'Page.frameNavigated': {
        if (params.frame?.parentId) break
        tab.mainFrameId = params.frame.id
        const url = params.frame.url || ''
        if (isHttp(url)) {
          tab.url = url; tab.error = undefined
          if (tab.status !== 'ready') tab.status = 'loading'
          tab.loading = true
          tab.broadcastScheduled = true
          this.broadcastState(tab)
          void this.refreshTitle(tab)
          void this.refreshHistory(tab)
        } else if (tab.firstHttpSeen && url.startsWith('about:')) {
          // Never display the internal initial blank as a cinema page.
          await this.navigateUrl(tab, this.platformHome[tab.platform])
        }
        break
      }
      case 'Page.frameStartedLoading': {
        if (params.frameId !== tab.mainFrameId) break
        if (tab.status !== 'error') { tab.loading = true; if (tab.status === 'ready' || tab.status === 'connecting') tab.status = 'loading'; this.broadcastState(tab) }
        break
      }
      case 'Page.frameStoppedLoading': {
        if (params.frameId !== tab.mainFrameId || tab.status === 'error') break
        tab.loading = false
        if (isHttp(tab.url)) { tab.firstHttpSeen = true; tab.status = 'ready'; clearTimeout(tab.timeout) }
        this.broadcastState(tab); void this.refreshTitle(tab); void this.refreshHistory(tab)
        break
      }
      case 'Page.loadEventFired': {
        if (tab.status === 'error') break
        tab.loading = false
        if (isHttp(tab.url)) { tab.firstHttpSeen = true; tab.status = 'ready'; clearTimeout(tab.timeout) }
        this.broadcastState(tab); void this.refreshTitle(tab); void this.refreshHistory(tab)
        break
      }
      case 'Page.navigatedWithinDocument': {
        if (params.frameId !== tab.mainFrameId || !isHttp(params.url)) break
        tab.url = params.url; tab.loading = false; tab.status = 'ready'; this.broadcastState(tab); void this.refreshTitle(tab); void this.refreshHistory(tab)
        break
      }
      case 'Network.requestWillBeSent': {
        if (params.type === 'Document' && params.frameId === tab.mainFrameId) tab.mainDocumentRequest = params.requestId
        break
      }
      case 'Network.loadingFailed': {
        if (params.requestId !== tab.mainDocumentRequest) break
        const error = networkFailure(params.errorText)
        if (error) this.failTab(tab, error)
        break
      }
      case 'Page.javascriptDialogOpening': {
        void this.cdp?.send('Page.handleJavaScriptDialog', { accept: false }, tab.sessionId).catch(() => {})
        break
      }
      case 'Inspector.targetCrashed': { this.failTab(tab, { code: 'crashed' }); break }
      default: break
    }
  }

  failTab(tab, error) {
    if (tab.removed) return
    tab.status = 'error'; tab.loading = false; tab.error = error
    clearTimeout(tab.timeout)
    this.broadcastState(tab)
    void this.stopScreencast(tab).catch(() => {})
  }

  async refreshTitle(tab) {
    try {
      const result = await this.cdp?.send('Runtime.evaluate', { expression: TITLE_SCRIPT, returnByValue: true }, tab.sessionId, 5000)
      const title = result?.result?.value
      if (typeof title === 'string' && title && title !== tab.title) { tab.title = title; this.broadcastState(tab) }
    } catch {}
  }

  async refreshHistory(tab) {
    try {
      const result = await this.cdp?.send('Page.getNavigationHistory', {}, tab.sessionId, 5000)
      if (!result || !Array.isArray(result.entries)) return
      const current = result.entries.find(entry => entry.id === result.currentIndex) || result.entries[result.currentIndex]
      const entries = result.entries.filter(entry => isHttp(entry.url))
      const index = entries.findIndex(entry => current && entry.id === current.id)
      tab.history = entries; tab.historyIndex = index
      const back = index > 0, forward = index >= 0 && index < entries.length - 1
      if (back !== tab.canGoBack || forward !== tab.canGoForward) { tab.canGoBack = back; tab.canGoForward = forward; this.broadcastState(tab) }
    } catch {}
  }

  async open(platform, viewport) {
    if (!validPlatform(platform)) throw new Error('Unknown channel')
    await this.ensureBrowser()
    let tab = this.tabs.get(platform)
    if (!tab) tab = await this.createTab(platform, viewport)
    else if (viewport) await this.resize(tab, viewport)
    return this.publicState(tab)
  }

  async createTab(platform, viewport) {
    const cdp = this.cdp
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    await cdp.send('Target.activateTarget', { targetId }).catch(() => {})
    const safeViewport = this.safeViewport(viewport)
    const tab = {
      platform, targetId, sessionId, status: 'connecting', loading: true, title: '', url: this.platformHome[platform] || '', canGoBack: false, canGoForward: false,
      error: undefined, history: [], historyIndex: -1, mainFrameId: undefined, mainDocumentRequest: undefined, firstHttpSeen: false,
      viewport: safeViewport, subscribers: new Set(), frame: undefined, frameSeq: 0, screencasting: false, castWanted: false, castPending: undefined,
      removed: false, lastState: '',
    }
    this.tabs.set(platform, tab)
    const timeout = setTimeout(() => { if (tab.status !== 'ready' && tab.status !== 'error' && !tab.removed) this.failTab(tab, { code: 'timeout' }) }, 35000)
    timeout.unref?.(); tab.timeout = timeout
    try {
      await cdp.send('Page.enable', {}, sessionId)
      await cdp.send('Page.bringToFront', {}, sessionId).catch(() => {})
      await cdp.send('Runtime.enable', {}, sessionId)
      await cdp.send('Network.enable', {}, sessionId)
      await cdp.send('Inspector.enable', {}, sessionId).catch(() => {})
      await cdp.send('Emulation.setUserAgentOverride', { userAgent: this.userAgent, acceptLanguage: 'zh-CN,zh;q=0.9,en;q=0.8,en-US;q=0.7', platform: 'Win32' }, sessionId)
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: safeViewport.width, height: safeViewport.height, deviceScaleFactor: safeViewport.dpr, mobile: false }, sessionId)
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: POPUP_COMPAT_SCRIPT }, sessionId)
      tab.mainFrameId = (await cdp.send('Page.getFrameTree', {}, sessionId))?.frameTree?.frame?.id
      this.broadcastState(tab)
      await this.navigateUrl(tab, this.platformHome[platform])
    } catch (error) {
      if (!tab.removed) this.failTab(tab, { code: 'other', detail: 'browser command failed' })
      throw error
    }
    return tab
  }

  safeViewport(viewport) {
    const width = Number(viewport?.width)
    const height = Number(viewport?.height)
    const dpr = Number(viewport?.dpr)
    return {
      width: Number.isFinite(width) ? Math.max(320, Math.min(1920, Math.round(width))) : 1260,
      height: Number.isFinite(height) ? Math.max(220, Math.min(1200, Math.round(height))) : 820,
      dpr: Number.isFinite(dpr) ? Math.max(1, Math.min(1.5, dpr)) : 1,
    }
  }

  async navigateUrl(tab, url) {
    if (!tab || tab.removed || !this.cdp) return
    tab.status = tab.status === 'ready' ? 'ready' : 'loading'; tab.loading = true; tab.error = undefined
    clearTimeout(tab.timeout)
    tab.timeout = setTimeout(() => { if (tab.status !== 'ready' && tab.status !== 'error' && !tab.removed) this.failTab(tab, { code: 'timeout' }) }, 35000); tab.timeout.unref?.()
    this.broadcastState(tab)
    try { await this.cdp.send('Page.navigate', { url }, tab.sessionId) } catch (error) { this.failTab(tab, { code: 'other', detail: 'navigation failed' }) }
  }

  async resize(tab, viewport) {
    const next = this.safeViewport(viewport)
    if (next.width === tab.viewport.width && next.height === tab.viewport.height && next.dpr === tab.viewport.dpr) return
    tab.viewport = next
    if (!this.cdp || tab.removed) return
    try {
      await this.cdp.send('Emulation.setDeviceMetricsOverride', { width: next.width, height: next.height, deviceScaleFactor: next.dpr, mobile: false }, tab.sessionId)
      if (tab.screencasting) {
        const wanted = tab.castWanted
        await this.stopScreencast(tab)
        if (wanted && tab.subscribers.size) await this.startScreencast(tab)
      }
      this.broadcastState(tab)
    } catch {}
  }

  async startScreencast(tab) {
    tab.castWanted = true
    if (tab.removed || !this.cdp || tab.screencasting) return
    if (tab.castPending) return tab.castPending
    tab.castPending = (async () => {
      let lastError
      for (let attempt = 0; attempt < 5 && tab.castWanted && !tab.removed && this.cdp; attempt++) {
        try {
          // A freshly attached headless target can need a beat before it is active.
          await this.cdp.send('Target.activateTarget', { targetId: tab.targetId }, undefined, 5000).catch(() => {})
          await this.cdp.send('Page.bringToFront', {}, tab.sessionId, 5000).catch(() => {})
          const { width, height, dpr } = tab.viewport
          await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: FRAME_JPEG_QUALITY, maxWidth: Math.round(width * dpr), maxHeight: Math.round(height * dpr), everyNthFrame: 1 }, tab.sessionId)
          tab.screencasting = true; tab.lastFrameAt = Date.now(); lastError = undefined
          break
        } catch (error) {
          lastError = error
          if (attempt < 4) await sleep(350)
        }
      }
      tab.castPending = undefined
      if (lastError) this.logger.warn('Dafeiyu Cinema: screencast could not start: ' + lastError.message)
      else if (!tab.castWanted || !tab.subscribers.size) await this.stopScreencast(tab)
    })()
    return tab.castPending
  }

  async stopScreencast(tab) {
    tab.castWanted = false
    if (tab.castPending) await tab.castPending.catch(() => {})
    clearTimeout(tab.frameTimer); tab.frameTimer = undefined; tab.pendingFrameAck = undefined
    if (!tab.screencasting || !this.cdp) return
    tab.screencasting = false
    try { await this.cdp.send('Page.stopScreencast', {}, tab.sessionId, 5000) } catch {}
  }

  async pauseTab(tab) {
    await this.stopScreencast(tab)
    if (!this.cdp || tab.removed) return
    try { await this.cdp.send('Runtime.evaluate', { expression: PAUSE_SCRIPT, returnByValue: true, silent: true }, tab.sessionId, 5000) } catch {}
  }

  onFrame(message) {
    const tab = this.sessionFor(message.sessionId)
    if (!tab || !tab.screencasting) return
    const frame = message.params || {}
    if (typeof frame.data !== 'string') return
    tab.frame = frame.data
    tab.pendingFrameAck = frame.sessionId
    const now = Date.now()
    const wait = Math.max(0, (tab.lastFrameSentAt || 0) + FRAME_INTERVAL_MS - now)
    if (wait === 0) {
      this.publishFrame(tab)
    } else if (!tab.frameTimer) {
      tab.frameTimer = setTimeout(() => {
        tab.frameTimer = undefined
        if (!tab.removed && tab.screencasting) this.publishFrame(tab)
      }, wait)
      tab.frameTimer.unref?.()
    }
  }

  publishFrame(tab) {
    if (!tab || tab.removed || !tab.screencasting || !this.cdp) return
    const ack = tab.pendingFrameAck
    tab.pendingFrameAck = undefined
    tab.lastFrameSentAt = Date.now()
    tab.frameSeq++; tab.lastFrameAt = Date.now()
    const payload = JSON.stringify({ type: 'frame', seq: tab.frameSeq, data: tab.frame })
    for (const subscriber of tab.subscribers) this.writeSubscriber(subscriber, payload)
    // Release the next frame only after this paced frame reaches subscribers.
    if (ack !== undefined) { try { void this.cdp.send('Page.screencastFrameAck', { sessionId: ack }, tab.sessionId, 5000).catch(() => {}) } catch {} }
  }

  subscribe(tab, req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'Connection': 'keep-alive',
      'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no',
    })
    if (typeof res.flushHeaders === 'function') res.flushHeaders()
    const subscriber = { res, closed: false }
    tab.subscribers.add(subscriber)
    const cleanup = () => {
      if (subscriber.closed) return
      subscriber.closed = true; tab.subscribers.delete(subscriber)
      if (!tab.subscribers.size) void this.pauseTab(tab).catch(() => {})
    }
    res.on('close', cleanup); res.on('error', cleanup)
    this.writeSubscriber(subscriber, JSON.stringify({ type: 'state', state: this.publicState(tab) }))
    if (tab.frame) this.writeSubscriber(subscriber, JSON.stringify({ type: 'frame', seq: tab.frameSeq, data: tab.frame }))
    void this.startScreencast(tab)
  }

  pingSubscribers() {
    for (const tab of this.tabs.values()) {
      for (const subscriber of tab.subscribers) { if (!subscriber.closed) { try { subscriber.res.write(': keep-alive\n\n') } catch {} } }
    }
  }

  async closeTab(tab) {
    if (tab.removed) return
    tab.removed = true; clearTimeout(tab.timeout)
    for (const subscriber of tab.subscribers) { subscriber.closed = true; try { subscriber.res.end() } catch {} }
    tab.subscribers.clear()
    if (this.tabs.get(tab.platform) === tab) this.tabs.delete(tab.platform)
    if (this.cdp) { try { await this.cdp.send('Target.closeTarget', { targetId: tab.targetId }, undefined, 5000) } catch {} }
  }

  async retry(platform, viewport) {
    const old = this.tabs.get(platform)
    if (old) await this.closeTab(old)
    await this.ensureBrowser()
    return this.publicState(await this.createTab(platform, viewport))
  }

  async snapshotVault() {
    if (!this.cdp || this.disposed && !this._finalSnapshot) return
    if (this.snapshotting) return this.snapshotting
    this.snapshotting = (async () => {
      try {
        const result = await this.cdp.send('Storage.getCookies', {}, undefined, 8000)
        if (Array.isArray(result.cookies)) this.vault.update(result.cookies)
        this.lastSnapshotAt = Date.now()
      } catch (error) { this.vault.lastError = 'Sign-in backup could not be refreshed.'; this.logger.warn('Dafeiyu Cinema: cookie backup failed: ' + error.message) }
    })().finally(() => { this.snapshotting = undefined })
    return this.snapshotting
  }

  async command(payload) {
    const action = payload?.action
    const platform = payload?.platform
    if (action === 'open' || action === 'retry') {
      if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
      return { ok: true, state: action === 'retry' ? await this.retry(platform, payload.viewport) : await this.open(platform, payload.viewport) }
    }
    if (action === 'pause') {
      if (platform !== undefined) {
        if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
        const tab = this.tabs.get(platform); if (tab) await this.pauseTab(tab)
      } else for (const tab of this.tabs.values()) await this.pauseTab(tab)
      return { ok: true }
    }
    if (action === 'resize') {
      if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
      const tab = this.tabs.get(platform); if (tab) await this.resize(tab, payload.viewport)
      return { ok: true }
    }
    if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
    const tab = this.tabs.get(platform)
    if (!tab || tab.removed) throw Object.assign(new Error('Channel is not open'), { status: 404 })
    if (action === 'input') { await this.input(tab, payload.event); return { ok: true } }
    if (!this.cdp) throw Object.assign(new Error('Browser is not available'), { status: 503 })
    switch (action) {
      case 'back': if (tab.canGoBack && tab.historyIndex > 0) { await this.cdp.send('Page.navigateToHistoryEntry', { entryId: tab.history[tab.historyIndex - 1].id }, tab.sessionId); tab.loading = true; this.broadcastState(tab) } break
      case 'forward': if (tab.canGoForward && tab.historyIndex >= 0) { await this.cdp.send('Page.navigateToHistoryEntry', { entryId: tab.history[tab.historyIndex + 1].id }, tab.sessionId); tab.loading = true; this.broadcastState(tab) } break
      case 'reload': await this.cdp.send('Page.reload', { ignoreCache: false }, tab.sessionId); tab.loading = true; this.broadcastState(tab); break
      case 'home': await this.navigateUrl(tab, this.platformHome[platform]); break
      default: throw Object.assign(new Error('Unknown action'), { status: 400 })
    }
    return { ok: true }
  }

  async input(tab, event) {
    if (!this.cdp || !event || typeof event !== 'object') return
    const { width, height } = tab.viewport
    const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
    const x = Math.max(0, Math.min(width, Math.round(number(event.nx) * width)))
    const y = Math.max(0, Math.min(height, Math.round(number(event.ny) * height)))
    if (event.type === 'mouse') {
      const allowed = new Set(['mousePressed', 'mouseReleased', 'mouseMoved', 'mouseWheel'])
      if (!allowed.has(event.event)) return
      const buttons = Math.max(0, Math.min(31, Math.trunc(number(event.buttons))))
      const modifiers = Math.max(0, Math.min(31, Math.trunc(number(event.modifiers))))
      const params = { type: event.event, x, y, modifiers, buttons, button: ['left', 'right', 'middle'].includes(event.button) ? event.button : 'none' }
      if (event.event === 'mousePressed' || event.event === 'mouseReleased') params.clickCount = Math.max(1, Math.min(3, Math.trunc(number(event.clickCount) || 1)))
      if (event.event === 'mouseWheel') { params.deltaX = number(event.deltaX); params.deltaY = number(event.deltaY) }
      await this.cdp.send('Input.dispatchMouseEvent', params, tab.sessionId, 6000)
    } else if (event.type === 'text' && typeof event.text === 'string' && event.text.length <= 2048) {
      await this.cdp.send('Input.insertText', { text: event.text }, tab.sessionId, 6000)
    } else if (event.type === 'key' && ['keyDown', 'keyUp'].includes(event.event) && typeof event.key === 'string') {
      const modifiers = Math.max(0, Math.min(31, Math.trunc(number(event.modifiers))))
      const params = { type: event.event === 'keyDown' ? (event.text ? 'keyDown' : 'rawKeyDown') : 'keyUp', key: event.key, code: event.code || '', modifiers, windowsVirtualKeyCode: Math.trunc(number(event.vk)), nativeVirtualKeyCode: Math.trunc(number(event.vk)) }
      if (event.text && event.key.length === 1) { params.text = event.key; params.unmodifiedText = event.key }
      await this.cdp.send('Input.dispatchKeyEvent', params, tab.sessionId, 6000)
    }
  }

  status() {
    const executable = this.findBrowser()
    const info = this.vault.summary()
    return {
      ok: true, available: Boolean(executable) || Boolean(this.cdp), persistent: true, retentionDays: RETENTION_DAYS, encrypted: info.encrypted,
      engine: this.engine || (executable ? (executable.toLowerCase().includes('msedge') ? 'Microsoft Edge' : 'Google Chrome') : undefined),
      version: this.browserInfo?.product, running: Boolean(this.cdp),
      vault: { cookieCount: info.cookieCount, savedAt: info.savedAt, retainUntil: info.retainUntil, error: info.error },
    }
  }

  async handle(req, res) {
    const url = new URL(req.url || '/', 'http://localhost')
    const endpoint = url.pathname.slice(API_PREFIX.length).replace(/^\/+|\/+$/gu, '')
    const sendJson = (status, value) => {
      if (res.headersSent) return
      const body = Buffer.from(JSON.stringify(value))
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(body)
    }
    try {
      if (endpoint === 'status' && (req.method === 'GET' || req.method === 'HEAD')) {
        if (req.method === 'HEAD') { res.writeHead(200, { 'Cache-Control': 'no-store' }); res.end(); return }
        sendJson(200, this.status()); return
      }
      if (endpoint === 'artwork' && (req.method === 'GET' || req.method === 'HEAD')) {
        const art = fs.readFileSync(path.join(__dirname, 'assets', 'deepseek-whale.png'))
        res.writeHead(200, {
          'Content-Type': 'image/png', 'Content-Length': art.length, 'Cache-Control': 'private, max-age=86400, immutable',
          'X-Content-Type-Options': 'nosniff',
        })
        res.end(req.method === 'HEAD' ? undefined : art)
        return
      }
      if (endpoint === 'events' && req.method === 'GET') {
        const tab = this.tabs.get(url.searchParams.get('platform'))
        if (!tab || tab.removed) { sendJson(404, { ok: false, error: 'Channel is not open' }); return }
        this.subscribe(tab, req, res); return
      }
      if (endpoint === 'command' && req.method === 'POST') {
        let length = 0, body = ''
        for await (const chunk of req) {
          length += chunk.length
          if (length > MAX_BODY) { sendJson(413, { ok: false, error: 'Request is too large' }); return }
          body += chunk.toString('utf8')
        }
        let payload
        try { payload = JSON.parse(body) } catch { sendJson(400, { ok: false, error: 'Invalid JSON' }); return }
        const result = await this.command(payload)
        sendJson(200, result); return
      }
      sendJson(404, { ok: false, error: 'Unknown cinema endpoint' })
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : /browser|Chromium|browser-missing/i.test(error?.message || '') ? 503 : 500
      const code = error?.code === 'browser-missing' || /Chromium browser is required|Persistent browser/.test(error?.message || '') ? 'browser-unavailable' : 'request-failed'
      if (!res.headersSent) sendJson(status, { ok: false, code, error: code === 'browser-unavailable' ? 'An installed Chrome or Edge browser is required for persistent sign-in.' : 'The cinema browser request failed.' })
    }
  }

  async dispose() {
    if (this.disposed) return
    this.disposed = true
    clearInterval(this.heartbeat); clearInterval(this.vaultTimer)
    process.removeListener('exit', this.exitHook)
    for (const tab of this.tabs.values()) {
      clearTimeout(tab.timeout); tab.removed = true
      for (const subscriber of tab.subscribers) { subscriber.closed = true; try { subscriber.res.end() } catch {} }
      tab.subscribers.clear()
    }
    try { if (this.cdp) await this.cdp.send('Storage.getCookies', {}, undefined, 6000).then(result => { if (Array.isArray(result.cookies)) this.vault.update(result.cookies) }) } catch {}
    try { if (this.cdp) await this.cdp.send('Browser.close', {}, undefined, 3500) } catch {}
    const child = this.child
    for (let i = 0; child && child.exitCode === null && i < 25; i++) await sleep(80)
    if (child && child.exitCode === null) { try { child.kill() } catch {} }
    if (this.snapshotting) await this.snapshotting.catch(() => {})
    try { this.cdp?.close() } catch {}
    this.cdp = undefined; this.child = undefined; this.tabs.clear()
    if (this.pidFile) { try { fs.rmSync(this.pidFile, { force: true }) } catch {} }
  }
}

module.exports = { CinemaHost, CookieVault, SecretBox, API_PREFIX, RETENTION_DAYS, RETENTION_MS, HOME, POPUP_COMPAT_SCRIPT, executableCandidates, findBrowser, isEdgeExecutable, isEdgeBrowser, browserProfileDirectory }
