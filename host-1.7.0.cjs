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
const { spawn } = require('node:child_process')

const API_PREFIX = '/dafeiyu-cinema/api'
// Minimum retention for plugin-managed sign-in state. Chosen to sit inside
// the requested five-to-seven-day window. A site may set a longer expiry.
const RETENTION_DAYS = 6
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000
// Deliver a paced, coalesced stream. Active playback or recent input uses a
// shorter interval; an idle page returns to the calmer rate. Because Chromium
// only sends another frame after an ack, a static page costs no extra frames.
const FRAME_INTERVAL_MS = 75
const ACTIVE_FRAME_INTERVAL_MS = 40
// A raw frame arriving within this gap means the page is still changing. Keep
// fast pacing for a short trailing window, then fall back automatically.
const ACTIVE_FRAME_GAP_MS = 160
const ACTIVE_FRAME_HOLD_MS = 450
// Mouse/keyboard input can produce sparse frames (hover, cursor, menu). Give
// that interaction a longer low-latency window even when no video is playing.
const INPUT_LOW_LATENCY_MS = 900
const NAVIGATION_LOW_LATENCY_MS = 1400
// Text-forward pages need more chroma/luma detail than a default video stream.
// Screencast is still JPEG; 95 is a high-fidelity transport, not native vector text.
const FRAME_JPEG_QUALITY = 95
const MAX_BODY = 96 * 1024
// Inactive channels keep their page warm for a short return window, then the
// Host releases them without touching the persistent browser profile or vault.
const IDLE_TAB_TTL_MS = 15 * 60 * 1000
const IDLE_TAB_SWEEP_MS = 30 * 1000
const HOME = Object.freeze({
  bilibili: 'https://www.bilibili.com/',
  douyin: 'https://www.douyin.com/',
  tencent: 'https://v.qq.com/',
  kuaishou: 'https://www.kuaishou.com/',
  twitch: 'https://www.twitch.tv/',
  netflix: 'https://www.netflix.com/',
  youtube: 'https://www.youtube.com/',
  tiktok: 'https://www.tiktok.com/',
})
/**
 * Wraps WebAudio constructors before page scripts run so the Host can suspend
 * playing contexts when the channel is left. The page keeps native
 * AudioContext objects; construction and later explicit suspension are observed.
 */
const MEDIA_CONTROL_SCRIPT = `(() => {
  if (globalThis.__dafeiyuCinemaMedia) return
  const instances = new Set()
  const detachedAudio = new Set()
  const pausedMedia = new Set()
  const pausedAudio = new Set()
  const remember = (collection, value) => { collection.add(typeof WeakRef === 'function' ? new WeakRef(value) : value) }
  const deref = entry => typeof entry?.deref === 'function' ? entry.deref() : entry
  const wrap = (Native) => new Proxy(Native, {
    construct(target, args, newTarget) {
      const context = Reflect.construct(target, args, newTarget)
      remember(instances, context)
      return context
    },
  })
  for (const key of ['AudioContext', 'webkitAudioContext']) {
    const Native = window[key]
    if (typeof Native !== 'function') continue
    const descriptor = Object.getOwnPropertyDescriptor(window, key)
    if (!descriptor || (descriptor.configurable === false && descriptor.writable === false)) continue
    let Wrapped
    try { Wrapped = wrap(Native) } catch { continue }
    try { Object.defineProperty(window, key, { ...descriptor, value: Wrapped }) } catch {}
  }
  // new Audio() can play without ever entering the DOM, so remember those too.
  const NativeAudio = window.Audio
  if (typeof NativeAudio === 'function') {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'Audio')
    if (descriptor && (descriptor.configurable !== false || descriptor.writable !== false)) {
      try {
        const WrappedAudio = new Proxy(NativeAudio, {
          construct(target, args, newTarget) {
            const element = Reflect.construct(target, args, newTarget)
            remember(detachedAudio, element)
            return element
          },
        })
        Object.defineProperty(window, 'Audio', { ...descriptor, value: WrappedAudio })
      } catch {}
    }
  }
  // A later explicit pause()/suspend() by the page or user takes ownership
  // away from the plugin. Do not resume such an object when returning.
  try {
    const nativePause = HTMLMediaElement.prototype.pause
    if (typeof nativePause === 'function') {
      HTMLMediaElement.prototype.pause = function (...args) {
        if (pausedMedia.has(this)) pausedMedia.delete(this)
        return Reflect.apply(nativePause, this, args)
      }
    }
  } catch {}
  try {
    const prototypes = new Set([window.AudioContext?.prototype, window.webkitAudioContext?.prototype].filter(Boolean))
    for (const prototype of prototypes) {
      const nativeSuspend = prototype.suspend, nativeClose = prototype.close
      if (typeof nativeSuspend === 'function') {
        prototype.suspend = function (...args) {
          if (pausedAudio.has(this)) pausedAudio.delete(this)
          return Reflect.apply(nativeSuspend, this, args)
        }
      }
      if (typeof nativeClose === 'function') {
        prototype.close = function (...args) {
          if (pausedAudio.has(this)) pausedAudio.delete(this)
          return Reflect.apply(nativeClose, this, args)
        }
      }
    }
  } catch {}
  const settle = (promise, onFailure) => Promise.resolve(promise).catch(onFailure)
  const pause = async () => {
    let changed = false
    const media = new Set(document.querySelectorAll('video,audio'))
    for (const entry of detachedAudio) {
      const item = deref(entry)
      if (!item) { detachedAudio.delete(entry); continue }
      media.add(item)
    }
    for (const item of media) {
      try {
        if (item.paused || item.ended) continue
        item.pause()
        if (item.paused) { pausedMedia.add(item); changed = true }
      } catch {}
    }
    const pending = []
    for (const entry of instances) {
      const context = deref(entry)
      if (!context) { instances.delete(entry); continue }
      try {
        if (context.state === 'closed') { instances.delete(entry); pausedAudio.delete(context); continue }
        if (context.state !== 'running') continue
        const operation = context.suspend()
        pausedAudio.add(context)
        changed = true
        pending.push(settle(operation, () => { pausedAudio.delete(context) }))
      } catch {}
    }
    await Promise.all(pending)
    return changed
  }
  const resume = async () => {
    let changed = false
    const pending = []
    for (const item of pausedMedia) {
      pausedMedia.delete(item)
      try {
        if (!item.paused || item.ended) continue
        changed = true
        // play() can stay pending while a stream buffers; do not hold the
        // whole channel open on it. AudioContext.resume() is awaited below.
        settle(item.play(), () => {})
      } catch {}
    }
    for (const context of pausedAudio) {
      pausedAudio.delete(context)
      try {
        if (context.state === 'closed') continue
        if (context.state !== 'suspended') continue
        changed = true
        pending.push(settle(context.resume(), () => {}))
      } catch {}
    }
    await Promise.all(pending)
    return changed
  }
  Object.defineProperty(globalThis, '__dafeiyuCinemaMedia', {
    value: Object.freeze({ pause, resume }), configurable: false, enumerable: false, writable: false,
  })
})()`
const PAUSE_SCRIPT = 'globalThis.__dafeiyuCinemaMedia ? globalThis.__dafeiyuCinemaMedia.pause() : false'
const RESUME_SCRIPT = 'globalThis.__dafeiyuCinemaMedia ? globalThis.__dafeiyuCinemaMedia.resume() : false'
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
  const nativePreventDefault = Event.prototype.preventDefault
  const hostPrevented = new WeakMap()
  try {
    const descriptor = Object.getOwnPropertyDescriptor(Event.prototype, 'preventDefault')
    if (descriptor && descriptor.configurable !== false) {
      Object.defineProperty(Event.prototype, 'preventDefault', {
        ...descriptor,
        value: function (...args) {
          const state = hostPrevented.get(this)
          if (state) state.siteCancelled = true
          return Reflect.apply(nativePreventDefault, this, args)
        },
      })
    }
    const legacy = Object.getOwnPropertyDescriptor(Event.prototype, 'returnValue')
    if (legacy && legacy.get && legacy.set && legacy.configurable !== false) {
      Object.defineProperty(Event.prototype, 'returnValue', {
        ...legacy,
        get() { const state = hostPrevented.get(this); return state ? !state.siteCancelled : Reflect.apply(legacy.get, this, []) },
        set(value) {
          const state = hostPrevented.get(this)
          if (state && value === false) state.siteCancelled = true
          return Reflect.apply(legacy.set, this, [value])
        },
      })
    }
    const prevented = Object.getOwnPropertyDescriptor(Event.prototype, 'defaultPrevented')
    if (prevented && prevented.get && prevented.configurable !== false) {
      Object.defineProperty(Event.prototype, 'defaultPrevented', {
        ...prevented,
        get() { const state = hostPrevented.get(this); return state ? state.siteCancelled : Reflect.apply(prevented.get, this, []) },
      })
    }
  } catch {}
  window.open = function (url) {
    const href = url === undefined || url === null || url === '' ? null : approved(String(url))
    if (href) { location.assign(href); return window }
    return null
  }
  const hasNamedContext = (name) => {
    for (const node of document.querySelectorAll('iframe[name],frame[name],embed[name],object[name]')) {
      if (node.getAttribute('name') === name) return true
    }
    return false
  }
  // Capture on window before site handlers so stopPropagation cannot bypass
  // the compatibility layer. Never stop propagation: every site listener
  // still observes the click and may cancel it through preventDefault(),
  // Event.prototype.preventDefault, or the legacy returnValue = false.
  window.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    const path = typeof event.composedPath === 'function' ? event.composedPath() : []
    const origin = event.target
    const anchor = path.find(node => node && node.nodeType === 1 && typeof node.matches === 'function' && node.matches('a[href], area[href]'))
      || (origin && typeof origin.closest === 'function' ? origin.closest('a[href], area[href]') : null)
    if (!anchor || anchor.hasAttribute('download')) return
    const target = String(anchor.getAttribute('target') || '').trim()
    const lower = target.toLowerCase()
    if (!target || lower === '_self' || lower === '_parent' || lower === '_top') return
    if (lower !== '_blank' && hasNamedContext(target)) return
    const href = approved(anchor.href)
    if (!href) return
    // Suppress the native popup, but hide that host cancellation from later
    // site listeners so they see the same defaultPrevented value as without
    // this compatibility layer. If they cancel, navigation never starts.
    const state = { siteCancelled: false }
    hostPrevented.set(event, state)
    try { Reflect.apply(nativePreventDefault, event, []) } catch {}
    window.setTimeout(() => {
      if (!state.siteCancelled) { try { location.assign(href) } catch {} }
    }, 0)
  }, true)
})()`

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

async function fetchJsonWithTimeout(url, timeoutMs = 1500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  timer.unref?.()
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new Error('Browser control endpoint returned HTTP ' + response.status)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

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

  async protect(buffer) {
    if (process.platform === 'win32') return await this.runWindowsDPAPI('Protect', buffer, 'protection')
    const key = this.localKey()
    const nonce = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce)
    cipher.setAAD(Buffer.from('dafeiyu-cinema:cookie-vault:v1'))
    const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()])
    return Buffer.concat([Buffer.from('DFY1'), nonce, cipher.getAuthTag(), ciphertext])
  }

  async unprotect(buffer) {
    if (process.platform === 'win32') return await this.runWindowsDPAPI('Unprotect', buffer, 'unprotection')
    if (buffer.length < 28 || !buffer.subarray(0, 4).equals(Buffer.from('DFY1'))) throw new Error('Unsupported vault format')
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.localKey(), buffer.subarray(4, 16))
    decipher.setAAD(Buffer.from('dafeiyu-cinema:cookie-vault:v1'))
    decipher.setAuthTag(buffer.subarray(16, 32))
    return Buffer.concat([decipher.update(buffer.subarray(32)), decipher.final()])
  }

  /**
   * Run DPAPI in an asynchronous child so a cookie snapshot never blocks the
   * DSH Host event loop. The payload travels only over stdin; stdout and stderr
   * are never logged, and errors expose no secret material.
   */
  async runWindowsDPAPI(operation, buffer, label) {
    const script = `Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd(); $b=[Convert]::FromBase64String($s); $p=[System.Security.Cryptography.ProtectedData]::${operation}($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($p))`
    const input = buffer.toString('base64')
    const failure = () => new Error('Windows DPAPI ' + label + ' failed')
    return await new Promise((resolve, reject) => {
      let child
      let timer
      let settled = false
      let stdout = ''
      const finish = (error, value) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (error) reject(error)
        else resolve(value)
      }
      try {
        child = spawn(this.powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
          windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
        })
      } catch {
        reject(failure())
        return
      }
      timer = setTimeout(() => {
        try { child.kill() } catch {}
        finish(new Error('Windows DPAPI ' + label + ' timed out'))
      }, 8000)
      timer.unref?.()
      child.on('error', () => finish(failure()))
      child.stdout.setEncoding('utf8')
      child.stderr.setEncoding('utf8')
      child.stderr.on('data', () => {})
      child.stdout.on('data', chunk => {
        stdout += chunk
        if (stdout.length > 4 * 1024 * 1024) {
          try { child.kill() } catch {}
          finish(failure())
        }
      })
      child.stdin.on('error', () => {})
      child.on('close', code => {
        if (code !== 0 || !stdout.trim()) { finish(failure()); return }
        try { finish(null, Buffer.from(stdout.trim(), 'base64')) }
        catch { finish(failure()) }
      })
      child.stdin.end(input)
    })
  }

  localKey() {
    let key
    try { key = fs.readFileSync(this.keyPath) } catch (error) { if (error?.code !== 'ENOENT') throw error }
    if (key) {
      if (key.length === 32) return key
      throw new Error('The local vault key is invalid')
    }
    fs.mkdirSync(this.directory, { recursive: true })
    const generated = crypto.randomBytes(32)
    try {
      fs.writeFileSync(this.keyPath, generated, { mode: 0o600, flag: 'wx' })
      return generated
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error
      const existing = fs.readFileSync(this.keyPath)
      if (existing.length === 32) return existing
      throw new Error('The local vault key is invalid')
    }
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
    this.loadFailed = false
  }

  async read(now = Date.now()) {
    this.entries.clear()
    this.lastSavedAt = 0
    this.lastHash = ''
    this.lastError = ''
    this.loadFailed = false
    let encrypted
    try {
      encrypted = fs.readFileSync(this.file)
    } catch (error) {
      if (error?.code === 'ENOENT') {
        this.lastHash = this.contentHash(this.entries)
        return true
      }
      this.lastError = 'The saved sign-in backup could not be opened.'
      this.loadFailed = true
      return false
    }
    try {
      const decrypted = await this.box.unprotect(encrypted)
      const parsed = JSON.parse(decrypted.toString('utf8'))
      if (parsed?.version !== 1 || !Array.isArray(parsed.cookies)) throw new Error('Unsupported vault format')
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
      return true
    } catch (error) {
      this.entries.clear()
      this.lastSavedAt = 0
      this.lastHash = ''
      this.lastError = 'The saved sign-in backup could not be opened.'
      this.loadFailed = true
      return false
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

  /**
   * Cookies the running browser should keep only until the vault's six-day
   * floor. A site's longer expiry is left alone. Missing cookies are restored
   * only when their former natural expiry has passed inside that floor; an
   * explicit site deletion before natural expiry is respected.
   */
  retentionWrites(cookies, now = Date.now()) {
    const observed = new Map()
    for (const raw of cookies) {
      if (!raw || typeof raw.name !== 'string' || typeof raw.value !== 'string' || !raw.domain) continue
      if (!/^\.?[a-z0-9.-]+$/iu.test(raw.domain)) continue
      observed.set(keyOfCookie(raw), raw)
    }
    const writes = []
    for (const record of this.entries.values()) {
      const retainUntil = Number(record.retainUntil) || 0
      const minimum = Math.floor(retainUntil / 1000)
      if (minimum <= now / 1000) continue
      const raw = observed.get(keyOfCookie(record.cookie))
      if (!raw) {
        if (!record.cookie.session && Number(record.cookie.expires) > 0 && Number(record.cookie.expires) <= now / 1000) {
          const revived = normalizeCookie(record.cookie)
          delete revived.session
          revived.expires = minimum
          writes.push(revived)
        }
        continue
      }
      if (raw.value !== record.cookie.value || raw.session || !(Number(raw.expires) > 0)) continue
      // Do not rewrite every few seconds for a sub-second rounding difference.
      if (Number(raw.expires) + 2 >= minimum) continue
      const extended = normalizeCookie(raw)
      delete extended.session
      extended.expires = minimum
      writes.push(extended)
    }
    return writes
  }

  /** @param cookies raw CDP Storage.getCookies result. @returns true when the encrypted file changed. */
  async update(cookies, now = Date.now()) {
    // Never replace a backup that could not be opened. The Host retries read()
    // on later snapshots; keeping the original file makes transient failures
    // recoverable instead of turning them into permanent sign-in loss.
    if (this.loadFailed) return false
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
    // Compare cookie state without the observation timestamp. Otherwise every
    // five-second snapshot would rewrite the DPAPI file even when nothing changed.
    const hash = this.contentHash(next)
    if (hash === this.lastHash) {
      this.lastError = ''
      return false
    }
    const plaintext = JSON.stringify({ version: 1, retentionDays: RETENTION_DAYS, savedAt: now, cookies: [...next.entries()].map(([key, value]) => ({ key, ...value })) })
    try {
      const encrypted = await this.box.protect(Buffer.from(plaintext, 'utf8'))
      fs.mkdirSync(this.directory, { recursive: true })
      const temporary = this.file + '.tmp'
      fs.writeFileSync(temporary, encrypted, { mode: 0o600 })
      fs.renameSync(temporary, this.file)
    } catch (error) {
      this.lastError = 'The sign-in backup could not be saved.'
      throw error
    }
    this.entries = next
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

function browserControlError(message, code) {
  return Object.assign(new Error(message), { code })
}

function isBrowserControlError(error) {
  return error?.code === 'browser-control-timeout' || error?.code === 'browser-control-closed'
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
      let settled = false
      let timer
      const cleanup = () => {
        clearTimeout(timer)
        socket.removeEventListener('open', opened)
        socket.removeEventListener('error', failed)
        socket.removeEventListener('close', failed)
      }
      const settle = (error) => {
        if (settled) return
        settled = true
        cleanup()
        if (error) {
          try { socket.close() } catch {}
          reject(error)
        } else resolve()
      }
      const opened = () => settle()
      const failed = () => settle(new Error('Browser control channel did not open'))
      timer = setTimeout(() => settle(new Error('Browser control channel timed out')), 5000)
      timer.unref?.()
      socket.addEventListener('open', opened)
      socket.addEventListener('error', failed)
      socket.addEventListener('close', failed)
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
    if (this.socket.readyState !== 1) return Promise.reject(browserControlError('Browser control channel is closed', 'browser-control-closed'))
    const id = ++this.nextId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(browserControlError('Browser command timed out: ' + method, 'browser-control-timeout')) }, timeoutMs)
      timer.unref?.()
      this.pending.set(id, { resolve, reject, timer })
      try { this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })) }
      catch (error) { clearTimeout(timer); this.pending.delete(id); reject(browserControlError('Browser control channel is closed', 'browser-control-closed')) }
    })
  }

  closed() {
    if (!this.pending.size && this.isClosed) return
    this.isClosed = true
    for (const waiter of this.pending.values()) { clearTimeout(waiter.timer); waiter.reject(browserControlError('Browser control channel is closed', 'browser-control-closed')) }
    this.pending.clear()
    this.onClose?.()
  }

  close() { try { this.socket.close() } catch {}; this.closed() }
}

function captureProcessOutput(executable, args, timeoutMs = 4000) {
  return new Promise(resolve => {
    let child
    let settled = false
    let stdout = ''
    let timer
    const finish = value => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    try {
      child = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    } catch { finish(''); return }
    timer = setTimeout(() => { try { child.kill() } catch {}; finish('') }, timeoutMs)
    timer.unref?.()
    child.on('error', () => finish(''))
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      stdout += chunk
      if (stdout.length > 65536) { try { child.kill() } catch {}; finish('') }
    })
    child.on('close', code => finish(code === 0 ? stdout : ''))
  })
}

function windowsPowerShell() {
  return path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

function fileReplaceAtomically(file, contents) {
  const temporary = file + '.' + process.pid + '.' + Math.random().toString(36).slice(2) + '.tmp'
  try {
    fs.writeFileSync(temporary, contents, { mode: 0o600 })
    fs.renameSync(temporary, file)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch {}
    throw error
  }
}

function mainBrowserProcess(commandLine) {
  const args = typeof commandLine === 'string' && commandLine
    ? (commandLine.includes('\0') ? commandLine.split('\0').filter(Boolean) : splitWindowsCommandLine(commandLine))
    : []
  if (!args.length) return false
  for (let index = 0; index < args.length; index++) {
    if (args[index] === '--type' || args[index].startsWith('--type=')) return false
  }
  return /(?:msedge|chrome|chromium|microsoft edge)(?:\.exe)?$/iu.test(path.basename(args[0]))
}

async function listProfileBrowserProcesses(profileDirectory) {
  const found = []
  const seen = new Set()
  const add = (pid, commandLine) => {
    if (!Number.isInteger(pid) || pid <= 0 || seen.has(pid)) return
    if (!mainBrowserProcess(commandLine) || !commandLineUsesProfile(commandLine, profileDirectory)) return
    seen.add(pid)
    found.push(pid)
  }
  if (process.platform === 'win32') {
    const script = "$ErrorActionPreference='SilentlyContinue'; "
      + "$list = @(Get-CimInstance Win32_Process -Filter \"Name='msedge.exe' OR Name='chrome.exe'\" | Where-Object { $_.CommandLine -and $_.CommandLine -match '--user-data-dir' } | ForEach-Object { @{ pid=[int]$_.ProcessId; commandLine=[string]$_.CommandLine } }); "
      + "[Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $list -Compress -Depth 3))))"
    const encoded = (await captureProcessOutput(windowsPowerShell(), ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], 8000)).trim()
    if (encoded && /^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) {
      try {
        const decoded = Buffer.from(encoded, 'base64').toString('utf8')
        const parsed = decoded ? JSON.parse(decoded) : []
        for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
          if (item && typeof item === 'object') add(Number(item.pid), String(item.commandLine || ''))
        }
      } catch {}
    }
  } else if (process.platform === 'linux') {
    try {
      for (const entry of fs.readdirSync('/proc')) {
        if (!/^\d+$/u.test(entry)) continue
        try { add(Number(entry), fs.readFileSync(`/proc/${entry}/cmdline`, 'utf8')) } catch {}
      }
    } catch {}
  } else if (process.platform === 'darwin') {
    const output = await captureProcessOutput('/bin/ps', ['-ax', '-o', 'pid=,command='], 5000)
    for (const line of output.split(/\r?\n/u)) {
      const match = /^\s*(\d+)\s+(.+)$/u.exec(line)
      if (match) add(Number(match[1]), match[2])
    }
  }
  return found
}

async function listeningPortsOfProcess(pid) {
  const ports = new Set()
  const add = (value) => {
    const port = Number(value)
    if (Number.isInteger(port) && port > 0 && port < 65536) ports.add(port)
  }
  if (process.platform === 'win32') {
    const script = "$ErrorActionPreference='SilentlyContinue'; "
      + "Get-NetTCPConnection -OwningProcess " + Number(pid) + " -State Listen | ForEach-Object { [Console]::Out.WriteLine([string]$_.LocalPort) }"
    const output = await captureProcessOutput(windowsPowerShell(), ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], 5000)
    for (const line of output.split(/\r?\n/u)) if (/^\d+$/u.test(line.trim())) add(line.trim())
  } else if (process.platform === 'linux') {
    const inodes = new Set()
    try {
      for (const fd of fs.readdirSync(`/proc/${pid}/fd`)) {
        try {
          const link = fs.readlinkSync(`/proc/${pid}/fd/${fd}`)
          const match = /^socket:\[(\d+)\]$/u.exec(link)
          if (match) inodes.add(match[1])
        } catch {}
      }
    } catch {}
    if (inodes.size) {
      for (const table of ['/proc/net/tcp', '/proc/net/tcp6']) {
        let lines = []
        try { lines = fs.readFileSync(table, 'utf8').split(/\r?\n/u) } catch {}
        for (const line of lines) {
          const fields = line.trim().split(/\s+/u)
          if (fields.length < 10 || fields[3] !== '0A' || !inodes.has(fields[9])) continue
          add(parseInt(fields[1].split(':').slice(-1)[0], 16))
        }
      }
    }
  } else if (process.platform === 'darwin') {
    const output = await captureProcessOutput('/usr/sbin/lsof', ['-a', '-p', String(pid), '-iTCP', '-sTCP:LISTEN', '-Pn'], 5000)
    for (const match of output.matchAll(/:(\d+)\s+\(LISTEN\)/gu)) add(match[1])
  }
  return [...ports]
}

async function devToolsVersionForPort(port) {
  let version
  try { version = await fetchJsonWithTimeout(`http://127.0.0.1:${port}/json/version`, 1800) } catch { return undefined }
  try {
    const parsed = new URL(version?.webSocketDebuggerUrl || '')
    const loopback = ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsed.hostname)
    if (!loopback || !['ws:', 'wss:'].includes(parsed.protocol) || Number(parsed.port) !== Number(port)) return undefined
  } catch { return undefined }
  return version
}

async function processCommandLine(pid) {
  if (process.platform === 'win32') {
    const powershell = windowsPowerShell()
    // Windows PowerShell 5.1 writes redirected stdout in the console code page,
    // not UTF-8. Base64 the UTF-8 bytes so non-ASCII user/profile paths survive.
    const script = `$ErrorActionPreference='Stop'; $p=Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}' -ErrorAction SilentlyContinue; if($p -and $p.CommandLine){[Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$p.CommandLine)))}`
    const encoded = (await captureProcessOutput(powershell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script])).trim()
    if (!encoded || !/^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) return ''
    try { return Buffer.from(encoded, 'base64').toString('utf8') } catch { return '' }
  }
  if (process.platform === 'linux') {
    try { return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8') } catch { return '' }
  }
  if (process.platform === 'darwin') return (await captureProcessOutput('/bin/ps', ['-p', String(pid), '-o', 'command='])).trim()
  return ''
}

/** Split one process command line using the Windows C-runtime quoting rules. */
function splitWindowsCommandLine(commandLine) {
  const args = []
  let arg = ''
  let inArgument = false
  let quoted = false
  let i = 0
  while (i < commandLine.length) {
    const character = commandLine[i]
    if (character === '"') { quoted = !quoted; inArgument = true; i++; continue }
    if (character === '\\') {
      let slashes = 0
      while (i < commandLine.length && commandLine[i] === '\\') { slashes++; i++ }
      if (commandLine[i] === '"') {
        arg += '\\'.repeat(Math.floor(slashes / 2))
        if (slashes % 2 === 1) { arg += '"'; i++ }
        else { quoted = !quoted; i++ }
      } else arg += '\\'.repeat(slashes)
      inArgument = true
      continue
    }
    if (!quoted && /\s/u.test(character)) {
      if (inArgument) { args.push(arg); arg = ''; inArgument = false }
      i++
      continue
    }
    arg += character
    inArgument = true
    i++
  }
  if (inArgument || arg) args.push(arg)
  return args
}

function commandLineUsesProfile(commandLine, profileDirectory) {
  if (typeof commandLine !== 'string' || !commandLine) return false
  const args = commandLine.includes('\0') ? commandLine.split('\0').filter(Boolean) : splitWindowsCommandLine(commandLine)
  const profiles = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--user-data-dir') { if (args[i + 1]) profiles.push(args[++i]) }
    else if (args[i].startsWith('--user-data-dir=')) profiles.push(args[i].slice('--user-data-dir='.length))
  }
  if (profiles.length !== 1 || !profiles[0]) return false
  const canonical = value => {
    const resolved = path.resolve(value).replace(/[\\/]+$/u, '')
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
  return canonical(profiles[0]) === canonical(profileDirectory)
}

/** A browser left behind by a previous DSH process. It is not our ChildProcess. */
class AdoptedBrowser {
  constructor(pid, profileDirectory) {
    this.pid = pid
    this.profileDirectory = profileDirectory
    this.exitCode = null
    this.signalCode = null
    this.adopted = true
  }

  probe() {
    try { process.kill(this.pid, 0); return true }
    catch (error) {
      if (error?.code === 'ESRCH') this.markExited(-1)
      return error?.code !== 'ESRCH'
    }
  }

  markExited(code = -1) {
    if (this.exitCode === null) { this.exitCode = code; this.signalCode = 'gone' }
  }

  /** Never signal a stale PID until its command line proves it owns this profile. */
  async kill(signal = 'SIGTERM') {
    if (!this.probe()) return false
    const commandLine = await processCommandLine(this.pid)
    if (!commandLineUsesProfile(commandLine, this.profileDirectory)) return false
    try { process.kill(this.pid, signal); return true }
    catch (error) { if (error?.code === 'ESRCH') this.markExited(-1); return false }
  }
}

function browserProcessAlive(child) {
  if (!child) return false
  return child.adopted ? child.probe() : child.exitCode === null
}

async function stopBrowserProcess(child, graceMs = 2000) {
  if (!browserProcessAlive(child)) return
  try { await child.kill('SIGTERM') } catch {}
  const deadline = Date.now() + graceMs
  while (browserProcessAlive(child) && Date.now() < deadline) await sleep(80)
  if (!browserProcessAlive(child)) return
  try { await child.kill('SIGKILL') } catch {}
  for (let i = 0; i < 10 && browserProcessAlive(child); i++) await sleep(80)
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

/**
 * One coherent desktop Chrome identity for the UA string, User-Agent Client
 * Hints, navigator.platform, and the native high-entropy fields. Keeping
 * these derived together avoids exposing Edge hints behind a Chrome UA.
 */
function browserIdentity(version, platform = process.platform, architecture = process.arch) {
  const versionText = version?.Browser || version?.userAgent || ''
  const match = /(?:Headless)?Chrome\/([0-9]+)/.exec(version?.userAgent || '') || /\/([0-9]+)\./.exec(versionText)
  const major = match ? match[1] : '152'
  const fullVersion = `${major}.0.0.0`
  const tokens = platform === 'darwin'
    ? { ua: 'Macintosh; Intel Mac OS X 10_15_7', navigator: 'MacIntel', name: 'macOS', release: '10.15.7' }
    : platform === 'linux'
      ? { ua: 'X11; Linux x86_64', navigator: 'Linux x86_64', name: 'Linux', release: '' }
      : { ua: 'Windows NT 10.0; Win64; x64', navigator: 'Win32', name: 'Windows', release: '10.0.0' }
  const userAgent = `Mozilla/5.0 (${tokens.ua}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${fullVersion} Safari/537.36`
  const brands = [
    { brand: 'Google Chrome', version: major },
    { brand: 'Not_A Brand', version: '99' },
    { brand: 'Chromium', version: major },
  ]
  const fullVersionList = [
    { brand: 'Google Chrome', version: fullVersion },
    { brand: 'Chromium', version: fullVersion },
  ]
  const metadata = {
    brands, fullVersionList, fullVersion,
    platform: tokens.name, platformVersion: tokens.release,
    architecture: ['arm64', 'arm'].includes(architecture) ? 'arm' : 'x86',
    model: '', mobile: false, bitness: architecture === 'ia32' ? '32' : '64',
    wow64: false,
  }
  return { userAgent, navigatorPlatform: tokens.navigator, metadata }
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
    this.activations = new Map()
    this.cdp = undefined
    this.child = undefined
    this.browserInfo = undefined
    this.userAgent = undefined
    this.restoreError = undefined
    this.restoreMode = undefined
    this.vaultReady = undefined
    this.platformOps = new Map()
    this.disposal = undefined
    this.starting = undefined
    this.disposed = false
    const idleTtl = Number(options.idleTabTtlMs)
    const idleSweep = Number(options.idleSweepMs)
    this.idleTabTtlMs = Number.isFinite(idleTtl) && idleTtl > 0 ? idleTtl : IDLE_TAB_TTL_MS
    this.idleSweepMs = Number.isFinite(idleSweep) && idleSweep > 0 ? idleSweep : IDLE_TAB_SWEEP_MS
    this.idleSweep = undefined
    this.lifecycleTail = Promise.resolve()
    this.releasing = undefined
    this.lastSnapshotAt = 0
    this.snapshotting = undefined
    this.heartbeat = undefined
    this.vaultTimer = undefined
    this.artworkCache = undefined
    this.exitHook = () => { if (this.child && !this.child.adopted) { try { this.child.kill() } catch {} } }
    this.runtimeDir = this.dataDir
  }

  start() {
    if (this.disposed) return
    if (!this.vaultReady) this.vaultReady = this.vault.read().catch(() => false)
    process.once('exit', this.exitHook)
    this.heartbeat = setInterval(() => this.pingSubscribers(), 12000); this.heartbeat.unref?.()
    this.vaultTimer = setInterval(() => { if (this.cdp) void this.snapshotVault().catch(() => {}) }, 5000); this.vaultTimer.unref?.()
    this.idleSweep = setInterval(() => {
      void this.reclaimIdleTabs().catch(error => this.logger.warn('Dafeiyu Cinema: idle tab cleanup failed: ' + error.message))
    }, this.idleSweepMs)
    this.idleSweep.unref?.()
  }

  get profileDirectory() {
    return this.browserProfileOverride || this.directory || browserProfileDirectory(this.dataDir, this.findBrowser())
  }

  async ensureBrowser() {
    if (this.disposed) throw new Error('Cinema host is disposed')
    if (!this.vaultReady) this.vaultReady = this.vault.read().catch(() => false)
    await this.vaultReady.catch(() => {})
    if (this.disposed) throw new Error('Cinema host is disposed')
    if (this.cdp && this.child && this.child.exitCode === null) return this.cdp
    if (this.starting) return this.starting
    this.starting = this.launchBrowser().catch(error => {
      if (error?.code === 'browser-missing') throw error
      if (['browser-start-failed', 'browser-reconnect-unverified', 'host-disposed'].includes(error?.code)) throw error
      throw Object.assign(new Error('The persistent browser failed to start'), { code: 'browser-start-failed', cause: error })
    }).finally(() => { this.starting = undefined })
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
    let previousProcessUnverified = false
    try {
      const oldPid = Number(fs.readFileSync(pidFile, 'utf8'))
      if (Number.isInteger(oldPid) && oldPid > 0) {
        process.kill(oldPid, 0)
        const oldPort = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0])
        const commandLine = await processCommandLine(oldPid)
        const ownsProfile = commandLineUsesProfile(commandLine, this.profileDirectory)
        if (!commandLine) {
          try { process.kill(oldPid, 0); previousProcessUnverified = true } catch (error) { if (error?.code !== 'ESRCH') previousProcessUnverified = true }
        } else if (ownsProfile && oldPort > 0) {
          const adopted = new AdoptedBrowser(oldPid, this.profileDirectory)
          this.child = adopted
          try {
            return await this.connectBrowser(adopted, oldPid, oldPort)
          } catch (error) {
            if (this.child === adopted) this.child = undefined
            const stale = this.cdp
            this.cdp = undefined
            this.browserInfo = undefined
            this.engine = undefined
            this.restoreError = undefined
            try { stale?.close() } catch {}
            this.logger.warn('Dafeiyu Cinema: previous browser could not be reattached; starting a fresh one')
            await stopBrowserProcess(adopted, 1500)
            if (browserProcessAlive(adopted)) {
              throw Object.assign(new Error('The previous private browser could not be stopped safely'), { code: 'browser-reconnect-unverified' })
            }
          }
        } else if (ownsProfile) {
          const stale = new AdoptedBrowser(oldPid, this.profileDirectory)
          await stopBrowserProcess(stale, 1500)
          if (browserProcessAlive(stale)) previousProcessUnverified = true
        }
      }
    } catch (error) {
      if (error?.code === 'browser-reconnect-unverified') throw error
    }
    if (!previousProcessUnverified) {
      const recovered = await this.recoverLingeringBrowsers()
      if (recovered) return recovered
    }
    if (previousProcessUnverified) {
      throw Object.assign(new Error('The previous private browser process could not be verified; it was left untouched'), { code: 'browser-reconnect-unverified' })
    }

    try { fs.rmSync(portFile, { force: true }) } catch {}
    const args = [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${this.profileDirectory}`,
      '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-sync', '--disable-extensions',
      '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
      '--disable-features=Translate,MediaRouter,OptimizationHints', '--autoplay-policy=no-user-gesture-required',
      '--window-size=1260,820', '--disable-session-crashed-bubble', '--hide-crash-restore-bubble', 'about:blank',
    ]
    let child
    try {
      child = spawn(executable, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    } catch (error) {
      throw Object.assign(new Error('Persistent browser could not start'), { code: 'browser-start-failed', cause: error })
    }
    // ChildProcess may report ENOENT/EACCES asynchronously. Without this
    // listener Node raises an uncaught 'error' event and can terminate DSH.
    let spawnError
    child.on('error', error => { spawnError = error })
    let stderr = ''
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-4096) })
    this.child = child
    child.once('exit', (code, signal) => {
      if (this.child === child) this.handleBrowserExit(child, code, signal)
    })
    let port
    try {
      for (let i = 0; i < 280; i++) {
        if (this.disposed) throw Object.assign(new Error('Cinema host is disposed'), { code: 'host-disposed' })
        if (spawnError) break
        if (child.exitCode !== null) throw new Error('Persistent browser exited during startup (' + child.exitCode + ')')
        try { port = Number(fs.readFileSync(portFile, 'utf8').split('\n')[0]) } catch {}
        if (port > 0) break
        await sleep(75)
      }
      if (spawnError || !port) throw new Error(spawnError ? 'Persistent browser could not be started' : 'Persistent browser did not expose a DevTools port in time')
      if (this.disposed) throw Object.assign(new Error('Cinema host is disposed'), { code: 'host-disposed' })
      const cdp = await this.connectBrowser(child, child.pid, port)
      if (this.disposed) {
        cdp.close()
        throw Object.assign(new Error('Cinema host is disposed'), { code: 'host-disposed' })
      }
      // A fresh launch opens one startup page from the command line. Channels
      // create their own targets, so that initial blank page is never useful.
      try {
        const targets = await cdp.send('Target.getTargets', {}, undefined, 4000)
        for (const target of targets?.targetInfos || []) {
          if (target.type === 'page' && target.url === 'about:blank') {
            await cdp.send('Target.closeTarget', { targetId: target.targetId }, undefined, 4000).catch(() => {})
          }
        }
      } catch {}
      try { fileReplaceAtomically(pidFile, String(child.pid)) } catch {}
      return cdp
    } catch (error) {
      try { child.kill() } catch {}
      if (this.child === child) this.child = undefined
      const stale = this.cdp
      this.cdp = undefined
      this.browserInfo = undefined
      this.engine = undefined
      this.restoreError = undefined
      try { stale?.close() } catch {}
      if (['browser-start-failed', 'browser-missing', 'browser-reconnect-unverified', 'host-disposed'].includes(error?.code)) throw error
      throw Object.assign(new Error('Persistent browser failed to start'), { code: 'browser-start-failed', cause: error })
    }
  }

  async writeBrowserState(pid, port) {
    const directory = this.profileDirectory
    this.pidFile = path.join(directory, 'browser.pid')
    try { fileReplaceAtomically(this.pidFile, String(pid)) } catch {}
    try {
      const version = await devToolsVersionForPort(port)
      if (!version) return
      const target = new URL(version.webSocketDebuggerUrl)
      fileReplaceAtomically(path.join(directory, 'DevToolsActivePort'), `${port}\n${target.pathname}\n`)
    } catch {}
  }

  async recoverLingeringBrowsers() {
    const candidates = await listProfileBrowserProcesses(this.profileDirectory)
    for (const pid of candidates) {
      if (pid === process.pid) continue
      const stale = new AdoptedBrowser(pid, this.profileDirectory)
      if (!stale.probe()) continue
      this.logger.warn('Dafeiyu Cinema: found a lingering private browser for this profile; trying to recover it')
      const ports = await listeningPortsOfProcess(pid)
      for (const port of ports) {
        const version = await devToolsVersionForPort(port)
        if (!version) continue
        this.child = stale
        try {
          const cdp = await this.connectBrowser(stale, pid, port)
          await this.writeBrowserState(pid, port)
          this.logger.warn('Dafeiyu Cinema: reattached to the lingering private browser')
          return cdp
        } catch (error) {
          if (this.child === stale) this.child = undefined
          const lost = this.cdp
          this.cdp = undefined
          this.browserInfo = undefined
          this.engine = undefined
          this.restoreError = undefined
          this.restoreMode = undefined
          try { lost?.close() } catch {}
          this.logger.warn('Dafeiyu Cinema: could not reattach to the lingering browser (' + (error?.message || String(error)) + '); closing it')
        }
      }
      await this.closeLingeringBrowser(stale, ports)
    }
    return undefined
  }

  async closeLingeringBrowser(stale, ports) {
    for (const port of ports) {
      const version = await devToolsVersionForPort(port)
      if (!version) continue
      let cdp
      try {
        cdp = await Cdp.connect(version.webSocketDebuggerUrl, () => {}, () => {})
        await cdp.send('Browser.close', {}, undefined, 3000)
        this.logger.warn('Dafeiyu Cinema: asked the lingering private browser to close')
      } catch {} finally {
        try { cdp?.close() } catch {}
      }
      const deadline = Date.now() + 2500
      while (stale.probe() && Date.now() < deadline) await sleep(80)
      if (!stale.probe()) return
    }
    if (stale.probe()) await stopBrowserProcess(stale, 2000)
    if (stale.probe()) {
      throw Object.assign(new Error('The lingering private browser could not be stopped safely'), { code: 'browser-reconnect-unverified' })
    }
  }

  async connectBrowser(child, pid, port) {
    this.restoreError = undefined
    // Normal startup: the shared vault is the source of truth across engine
    // profiles and rollbacks. Late recovery after an unreadable vault is
    // different: cookies already issued in this running browser may be newer.
    this.restoreMode = this.vault.loadFailed ? 'merge' : 'vault'
    let version
    let lastError
    for (let i = 0; i < 25; i++) {
      try { version = await fetchJsonWithTimeout(`http://127.0.0.1:${port}/json/version`); if (version.webSocketDebuggerUrl) break } catch (error) { lastError = error }
      await sleep(120)
    }
    if (!version?.webSocketDebuggerUrl) throw new Error('Persistent browser control endpoint is unavailable')
    let wsUrl
    try {
      wsUrl = new URL(version.webSocketDebuggerUrl)
      const loopback = ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(wsUrl.hostname)
      if (!loopback || !['ws:', 'wss:'].includes(wsUrl.protocol) || Number(wsUrl.port) !== Number(port)) throw new Error('Non-loopback control URL')
    } catch { throw new Error('Persistent browser control endpoint is invalid') }
    const cdp = await Cdp.connect(version.webSocketDebuggerUrl, message => this.onCdpEvent(message), () => {
      if (this.child && this.child.pid === pid && !this.disposed) {
        const lost = this.child
        this.handleBrowserExit(lost, -1, 'connection closed')
        if (lost.adopted) void lost.kill('SIGTERM').catch(() => {})
        else try { lost.kill() } catch {}
      }
    })
    if (this.disposed) { cdp.close(); throw Object.assign(new Error('Cinema host is disposed'), { code: 'host-disposed' }) }
    this.cdp = cdp
    this.browserInfo = { product: version.Browser, protocolVersion: version['Protocol-Version'] || version.protocolVersion, pid }
    this.engine = isEdgeBrowser(version) ? 'Microsoft Edge' : 'Google Chrome'
    const identity = browserIdentity(version)
    this.userAgent = identity.userAgent
    this.navigatorPlatform = identity.navigatorPlatform
    this.userAgentMetadata = identity.metadata
    await this.restoreVaultIntoBrowser(cdp)
    return cdp
  }

  async restoreVaultIntoBrowser(cdp, mode = this.restoreMode || 'vault') {
    if (!this.vault.entries.size) {
      this.restoreError = undefined
      if (!this.vault.loadFailed) this.restoreMode = undefined
      return true
    }
    try {
      const current = await cdp.send('Storage.getCookies', {}, undefined, 8000)
      const existing = new Map((current.cookies || []).map(cookie => [keyOfCookie(cookie), cookie]))
      const restored = this.vault.restoreParams()
      const cookies = []
      for (const cookie of restored) {
        const present = existing.get(keyOfCookie(cookie))
        if (!present) { cookies.push(cookie); continue }
        const currentExpiry = present.session ? 0 : Number(present.expires) || 0
        if (present.value !== cookie.value) {
          // In normal startup the vault wins over a stale profile (for
          // example an older Chrome profile after falling back from Edge).
          // During late recovery, keep the newer value the live site issued.
          if (mode === 'vault') cookies.push(cookie)
          continue
        }
        // Same value: preserve current attributes and never shorten a longer
        // site expiry. Only refresh a session/shorter-lived cookie to the
        // retained expiry when the backup is authoritative or extends it.
        if (mode === 'merge' && currentExpiry >= (Number(cookie.expires) || 0)) continue
        const merged = normalizeCookie(present)
        delete merged.session
        merged.expires = Math.max(currentExpiry, Number(cookie.expires) || 0)
        cookies.push(merged)
      }
      if (cookies.length) await cdp.send('Storage.setCookies', { cookies }, undefined, 8000)
      this.restoreError = undefined
      this.restoreMode = undefined
      return true
    } catch (error) {
      this.restoreError = 'The saved sign-in backup could not be restored.'
      this.logger.warn('Dafeiyu Cinema: saved sign-in cookies could not be restored: ' + error.message)
      return false
    }
  }

  handleBrowserExit(child, code, signal, quiet = false) {
    if (this.child !== child) return
    const intentional = Boolean(this.releasing)
    if (child.adopted) child.markExited(code ?? -1)
    this.child = undefined
    const old = this.cdp
    this.cdp = undefined
    this.browserInfo = undefined
    this.engine = undefined
    this.userAgentMetadata = undefined
    this.navigatorPlatform = undefined
    this.restoreError = undefined
    if (old) old.close()
    for (const tab of this.tabs.values()) {
      clearTimeout(tab.timeout)
      clearTimeout(tab.frameTimer)
      tab.frameTimer = undefined
      tab.pendingFrameAck = undefined
      tab.error = { code: 'crashed' }; tab.status = 'error'; tab.loading = false
      this.broadcastState(tab)
      tab.screencasting = false
      for (const subscriber of tab.subscribers) {
        if (subscriber.closed) continue
        subscriber.closed = true
        try { if (subscriber.pendingState !== undefined) subscriber.res.write('data: ' + subscriber.pendingState + '\n\n') } catch {}
        try { subscriber.res.end() } catch {}
      }
      tab.subscribers.clear()
    }
    this.tabs.clear()
    if (this.pidFile && !browserProcessAlive(child)) { try { fs.rmSync(this.pidFile, { force: true }) } catch {} }
    if (!this.disposed && !quiet && !intentional) this.logger.warn('Dafeiyu Cinema: persistent browser stopped unexpectedly')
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
      viewport: tab.viewport, persistent: true, retentionDays: RETENTION_DAYS, activation: tab.activation || 0,
    }
  }

  broadcastState(tab) {
    const state = JSON.stringify({ type: 'state', state: this.publicState(tab) })
    if (state === tab.lastState) return
    tab.lastState = state
    for (const subscriber of tab.subscribers) this.queueSubscriberState(subscriber, state)
  }

  queueSubscriberState(subscriber, state) {
    if (subscriber.closed || subscriber.res.destroyed) return false
    if (subscriber.blocked) {
      // States are tiny and replaced by the newest one; never queue them behind
      // arbitrarily many frames on a slow socket.
      subscriber.pendingState = state
      return false
    }
    try {
      const ok = subscriber.res.write('data: ' + state + '\n\n')
      if (!ok) subscriber.blocked = true
      return ok
    } catch {
      try { subscriber.res.destroy?.() } catch {}
      return false
    }
  }

  queueSubscriberFrame(subscriber, frame) {
    if (subscriber.closed || subscriber.res.destroyed) return false
    if (subscriber.blocked) {
      // At most one undelivered frame per subscriber. Newer frames replace it,
      // so a slow client cannot make the Host buffer every JPEG.
      subscriber.pendingFrame = frame
      return false
    }
    try {
      const ok = subscriber.res.write('data: ' + frame + '\n\n')
      if (!ok) subscriber.blocked = true
      return ok
    } catch {
      try { subscriber.res.destroy?.() } catch {}
      return false
    }
  }

  flushSubscriber(subscriber) {
    if (subscriber.closed || subscriber.res.destroyed) return
    while (!subscriber.blocked) {
      let payload
      if (subscriber.pendingState !== undefined) {
        payload = subscriber.pendingState
        subscriber.pendingState = undefined
      } else if (subscriber.pendingFrame !== undefined) {
        payload = subscriber.pendingFrame
        subscriber.pendingFrame = undefined
      } else return
      try {
        const ok = subscriber.res.write('data: ' + payload + '\n\n')
        if (!ok) subscriber.blocked = true
      } catch {
        // Let the response's close/error handlers perform normal subscriber
        // cleanup (remove from the set and pause when it was the last one).
        try { subscriber.res.destroy?.() } catch {}
        return
      }
    }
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
        if (tab.status === 'ready' && !tab.subscribers.size) await this.setNetworkMonitoring(tab, false)
        this.broadcastState(tab); void this.refreshTitle(tab); void this.refreshHistory(tab)
        break
      }
      case 'Page.loadEventFired': {
        if (tab.status === 'error') break
        tab.loading = false
        if (isHttp(tab.url)) { tab.firstHttpSeen = true; tab.status = 'ready'; clearTimeout(tab.timeout) }
        if (tab.status === 'ready' && !tab.subscribers.size) await this.setNetworkMonitoring(tab, false)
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
    void this.setNetworkMonitoring(tab, false).catch(() => {})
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

  runPlatformOp(platform, task) {
    const previous = this.platformOps.get(platform) || Promise.resolve()
    const run = previous.catch(() => {}).then(task)
    const tracked = run.finally(() => {
      if (this.platformOps.get(platform) === tracked) this.platformOps.delete(platform)
    })
    this.platformOps.set(platform, tracked)
    return tracked
  }

  /**
   * Serialize browser creation, explicit release, and idle release. Input and
   * media commands stay outside this gate so they never delay teardown.
   */
  runBrowserLifecycle(task) {
    const previous = this.lifecycleTail || Promise.resolve()
    let release
    const gate = new Promise(resolve => { release = resolve })
    this.lifecycleTail = gate
    return previous.catch(() => {}).then(task).finally(release)
  }

  nextActivation(platform) {
    const next = (this.activations.get(platform) || 0) + 1
    this.activations.set(platform, next)
    return next
  }

  async open(platform, viewport) {
    if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
    return this.runPlatformOp(platform, () => this.runBrowserLifecycle(async () => {
      await this.ensureBrowser()
      if (this.disposed) throw new Error('Cinema host is disposed')
      let tab = this.tabs.get(platform)
      if (!tab) tab = await this.createTab(platform, viewport)
      else {
        tab.activation = this.nextActivation(platform)
        tab.idleSince = Date.now()
        if (viewport) await this.resize(tab, viewport)
        await this.resumeTab(tab)
      }
      return this.publicState(tab)
    }))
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
      lowLatencyUntil: Date.now() + NAVIGATION_LOW_LATENCY_MS, lastRawFrameAt: 0,
      removed: false, lastState: '', activation: this.nextActivation(platform), idleSince: Date.now(),
      networkEnabled: false, networkWanted: false, networkPending: undefined,
    }
    this.tabs.set(platform, tab)
    const timeout = setTimeout(() => { if (tab.status !== 'ready' && tab.status !== 'error' && !tab.removed) this.failTab(tab, { code: 'timeout' }) }, 35000)
    timeout.unref?.(); tab.timeout = timeout
    try {
      await cdp.send('Page.enable', {}, sessionId)
      await cdp.send('Page.bringToFront', {}, sessionId).catch(() => {})
      await cdp.send('Inspector.enable', {}, sessionId).catch(() => {})
      await cdp.send('Emulation.setUserAgentOverride', {
        userAgent: this.userAgent, userAgentMetadata: this.userAgentMetadata,
        acceptLanguage: 'zh-CN,zh;q=0.9,en;q=0.8,en-US;q=0.7', platform: this.navigatorPlatform || 'Win32',
      }, sessionId)
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: safeViewport.width, height: safeViewport.height, deviceScaleFactor: safeViewport.dpr, mobile: false }, sessionId)
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: MEDIA_CONTROL_SCRIPT }, sessionId)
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

  /**
   * Network events are only needed to diagnose main-document navigation.
   * Keep them on while a channel is loading or has a viewer, and turn them off
   * for background tabs so media-fragmented sites do not flood the shared CDP
   * socket with unrelated request events. Runtime.enable is intentionally not
   * used: the Host only evaluates scripts and does not consume Runtime events.
   */
  async setNetworkMonitoring(tab, enabled) {
    if (!tab || tab.removed || !this.cdp) return false
    tab.networkWanted = Boolean(enabled)
    if (tab.networkPending) return tab.networkPending
    if (tab.networkEnabled === tab.networkWanted) return true
    const cdp = this.cdp
    const run = (async () => {
      try {
        while (this.cdp === cdp && !tab.removed && tab.networkEnabled !== tab.networkWanted) {
          const wanted = tab.networkWanted
          try {
            await cdp.send(wanted ? 'Network.enable' : 'Network.disable', {}, tab.sessionId, 5000)
          } catch {
            break
          }
          if (this.cdp !== cdp || tab.removed) return false
          tab.networkEnabled = wanted
        }
        return this.cdp === cdp && !tab.removed && tab.networkEnabled === tab.networkWanted
      } catch { return false }
    })()
    const tracked = run.finally(() => { if (tab.networkPending === tracked) tab.networkPending = undefined })
    tab.networkPending = tracked
    return tracked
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
    this.boostLatency(tab, NAVIGATION_LOW_LATENCY_MS)
    tab.mainDocumentRequest = undefined
    await this.setNetworkMonitoring(tab, true)
    tab.status = tab.status === 'ready' ? 'ready' : 'loading'; tab.loading = true; tab.error = undefined
    clearTimeout(tab.timeout)
    tab.timeout = setTimeout(() => { if (tab.status !== 'ready' && tab.status !== 'error' && !tab.removed) this.failTab(tab, { code: 'timeout' }) }, 35000); tab.timeout.unref?.()
    this.broadcastState(tab)
    try {
      const result = await this.cdp.send('Page.navigate', { url }, tab.sessionId)
      const failure = result?.errorText ? networkFailure(result.errorText) : undefined
      if (failure) this.failTab(tab, failure)
    } catch (error) {
      if (/timed out/i.test(error?.message || '')) this.failTab(tab, { code: 'timeout' })
      else this.failTab(tab, { code: 'other', detail: 'navigation failed' })
    }
  }

  async resize(tab, viewport) {
    const next = this.safeViewport(viewport)
    if (next.width === tab.viewport.width && next.height === tab.viewport.height && next.dpr === tab.viewport.dpr) return
    tab.viewport = next
    this.boostLatency(tab)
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

  targetFrameInterval(tab, now = Date.now()) {
    return now < (tab.lowLatencyUntil || 0) ? ACTIVE_FRAME_INTERVAL_MS : FRAME_INTERVAL_MS
  }

  armFrameTimer(tab, wait) {
    if (tab.frameTimer || tab.removed || !tab.screencasting) return
    tab.frameTimer = setTimeout(() => {
      tab.frameTimer = undefined
      if (!tab.removed && tab.screencasting) this.publishFrame(tab)
    }, Math.max(1, wait))
    tab.frameTimer.unref?.()
  }

  rescheduleFrame(tab, now = Date.now()) {
    if (!tab || tab.removed || !tab.screencasting || tab.pendingFrameAck === undefined) return
    if (tab.frameTimer) { clearTimeout(tab.frameTimer); tab.frameTimer = undefined }
    const wait = Math.max(0, (tab.lastFrameSentAt || 0) + this.targetFrameInterval(tab, now) - now)
    if (wait === 0) this.publishFrame(tab)
    else this.armFrameTimer(tab, wait)
  }

  boostLatency(tab, duration = INPUT_LOW_LATENCY_MS) {
    if (!tab || tab.removed) return
    const now = Date.now()
    tab.lowLatencyUntil = Math.max(tab.lowLatencyUntil || 0, now + duration)
    // A frame may already be waiting for the old 75 ms slot. Pull it forward.
    this.rescheduleFrame(tab, now)
  }

  async startScreencast(tab) {
    tab.castWanted = true
    if (tab.removed || !this.cdp || tab.screencasting) return
    if (tab.castPending) return tab.castPending
    tab.castPending = (async () => {
      let lastError
      // Fast failures still get five short retries. Slow/unresponsive CDP
      // commands share a fixed budget so the user sees "stream failed" within
      // a predictable time instead of waiting several minutes.
      const deadline = Date.now() + 15000
      for (let attempt = 0; attempt < 5 && tab.castWanted && !tab.removed && this.cdp && Date.now() < deadline; attempt++) {
        try {
          // A freshly attached headless target can need a beat before it is active.
          await this.cdp.send('Target.activateTarget', { targetId: tab.targetId }, undefined, Math.min(2500, Math.max(500, deadline - Date.now()))).catch(() => {})
          await this.cdp.send('Page.bringToFront', {}, tab.sessionId, Math.min(2500, Math.max(500, deadline - Date.now()))).catch(() => {})
          const { width, height, dpr } = tab.viewport
          await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: FRAME_JPEG_QUALITY, maxWidth: Math.round(width * dpr), maxHeight: Math.round(height * dpr), everyNthFrame: 1 }, tab.sessionId, Math.max(500, deadline - Date.now()))
          tab.screencasting = true; tab.lastFrameAt = Date.now(); lastError = undefined
          break
        } catch (error) {
          lastError = error
          if (attempt < 4 && Date.now() + 350 < deadline) await sleep(Math.min(350, deadline - Date.now()))
        }
      }
      tab.castPending = undefined
      if (lastError) {
        this.logger.warn('Dafeiyu Cinema: screencast could not start: ' + lastError.message)
        if (tab.castWanted && !tab.removed && this.cdp && this.tabs.get(tab.platform) === tab) {
          tab.castWanted = false
          this.failTab(tab, { code: 'stream-failed' })
        }
      } else if (!tab.castWanted || !tab.subscribers.size) await this.stopScreencast(tab)
    })()
    return tab.castPending
  }

  async stopScreencast(tab) {
    tab.castWanted = false
    if (tab.castPending) {
      await tab.castPending.catch(() => {})
      // A new subscriber may have requested streaming while the old start was
      // still in flight. In that case do not stop the stream it just joined.
      if (tab.castWanted) return
    }
    clearTimeout(tab.frameTimer); tab.frameTimer = undefined; tab.pendingFrameAck = undefined
    if (!tab.screencasting || !this.cdp) return
    tab.screencasting = false
    try { await this.cdp.send('Page.stopScreencast', {}, tab.sessionId, 5000) } catch {}
  }

  async pauseTab(tab, { ifIdle = false, activation } = {}) {
    if (!this.cdp || tab.removed) return
    if (activation !== undefined && tab.activation !== activation) return
    await this.stopScreencast(tab)
    if (!this.cdp || tab.removed) return
    if (activation !== undefined && tab.activation !== activation) return
    if (ifIdle && (tab.castWanted || tab.subscribers.size)) return
    try { await this.cdp.send('Runtime.evaluate', { expression: PAUSE_SCRIPT, returnByValue: true, awaitPromise: true, silent: true }, tab.sessionId, 5000) } catch {}
    if (!tab.subscribers.size && !tab.removed) await this.setNetworkMonitoring(tab, false)
  }

  async resumeTab(tab) {
    if (!this.cdp || tab.removed) return
    await this.setNetworkMonitoring(tab, true)
    try { await this.cdp.send('Runtime.evaluate', { expression: RESUME_SCRIPT, returnByValue: true, awaitPromise: true, silent: true }, tab.sessionId, 5000) } catch {}
  }

  onFrame(message) {
    const tab = this.sessionFor(message.sessionId)
    if (!tab || !tab.screencasting) return
    const frame = message.params || {}
    if (typeof frame.data !== 'string') return
    tab.frame = frame.data
    tab.pendingFrameAck = frame.sessionId
    const now = Date.now()
    if (tab.lastRawFrameAt && now - tab.lastRawFrameAt <= ACTIVE_FRAME_GAP_MS) {
      tab.lowLatencyUntil = Math.max(tab.lowLatencyUntil || 0, now + ACTIVE_FRAME_HOLD_MS)
    }
    tab.lastRawFrameAt = now
    const wait = Math.max(0, (tab.lastFrameSentAt || 0) + this.targetFrameInterval(tab, now) - now)
    if (wait === 0) {
      this.publishFrame(tab)
    } else this.armFrameTimer(tab, wait)
  }

  publishFrame(tab) {
    if (!tab || tab.removed || !tab.screencasting || !this.cdp) return
    const ack = tab.pendingFrameAck
    tab.pendingFrameAck = undefined
    tab.lastFrameSentAt = Date.now()
    tab.frameSeq++; tab.lastFrameAt = Date.now()
    const payload = JSON.stringify({ type: 'frame', seq: tab.frameSeq, data: tab.frame })
    for (const subscriber of tab.subscribers) this.queueSubscriberFrame(subscriber, payload)
    // Chromium is released after the paced frame is handed to each subscriber
    // (or replaces that subscriber's previous pending frame). Node's per-socket
    // backpressure keeps at most one queued frame beyond the socket buffer.
    if (ack !== undefined) { try { void this.cdp.send('Page.screencastFrameAck', { sessionId: ack }, tab.sessionId, 5000).catch(() => {}) } catch {} }
  }

  subscribe(tab, req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'Connection': 'keep-alive',
      'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no',
    })
    if (typeof res.flushHeaders === 'function') res.flushHeaders()
    const subscriber = { res, closed: false, blocked: false, pendingState: undefined, pendingFrame: undefined }
    const onDrain = () => {
      if (subscriber.closed) return
      subscriber.blocked = false
      this.flushSubscriber(subscriber)
    }
    res.on('drain', onDrain)
    tab.subscribers.add(subscriber)
    tab.idleSince = undefined
    const cleanup = () => {
      if (subscriber.closed) return
      subscriber.closed = true; tab.subscribers.delete(subscriber)
      res.off?.('drain', onDrain)
      subscriber.pendingState = undefined
      subscriber.pendingFrame = undefined
      if (!tab.subscribers.size && !tab.removed) {
        tab.idleSince = Date.now()
        void this.pauseTab(tab, { ifIdle: true, activation: tab.activation }).catch(() => {})
      }
    }
    res.on('close', cleanup); res.on('error', cleanup)
    this.queueSubscriberState(subscriber, JSON.stringify({ type: 'state', state: this.publicState(tab) }))
    if (tab.frame) this.queueSubscriberFrame(subscriber, JSON.stringify({ type: 'frame', seq: tab.frameSeq, data: tab.frame }))
    // A new SSE connection (including EventSource's automatic reconnect after
    // a transient drop) re-enters the channel and resumes only what the Host paused.
    void this.resumeTab(tab).catch(() => {})
    void this.startScreencast(tab)
  }

  pingSubscribers() {
    for (const tab of this.tabs.values()) {
      for (const subscriber of tab.subscribers) {
        if (subscriber.closed || subscriber.blocked) continue
        try {
          if (!subscriber.res.write(': keep-alive\n\n')) subscriber.blocked = true
        } catch {}
      }
    }
  }

  async closeTab(tab) {
    if (tab.removed) return
    tab.removed = true; clearTimeout(tab.timeout)
    clearTimeout(tab.frameTimer); tab.frameTimer = undefined
    for (const subscriber of tab.subscribers) {
      subscriber.closed = true
      subscriber.pendingState = undefined
      subscriber.pendingFrame = undefined
      try { subscriber.res.end() } catch {}
    }
    tab.subscribers.clear()
    if (this.tabs.get(tab.platform) === tab) this.tabs.delete(tab.platform)
    if (this.cdp) {
      try { await this.cdp.send('Target.closeTarget', { targetId: tab.targetId }, undefined, 5000) }
      catch (error) { if (isBrowserControlError(error)) throw error }
    }
  }

  /**
   * A still-running browser can lose its control channel or stop answering.
   * Retry uses this to discard every old target and start from a clean CDP
   * connection instead of reusing a dead WebSocket.
   */
  async restartBrowser(reason = 'browser command failed') {
    if (this.disposed) return
    this.logger.warn('Dafeiyu Cinema: restarting the persistent browser (' + reason + ')')
    const oldCdp = this.cdp
    const oldChild = this.child
    if (oldChild && this.child === oldChild) this.handleBrowserExit(oldChild, -1, 'restart', true)
    else { this.cdp = undefined; try { oldCdp?.close() } catch {} }
    if (oldChild) await stopBrowserProcess(oldChild, 2000)
    if (this.pidFile && (!oldChild || !browserProcessAlive(oldChild))) { try { fs.rmSync(this.pidFile, { force: true }) } catch {} }
  }

  async retry(platform, viewport) {
    return this.runPlatformOp(platform, () => this.runBrowserLifecycle(async () => {
      if (this.disposed) throw new Error('Cinema host is disposed')
      const old = this.tabs.get(platform)
      try {
        if (old) await this.closeTab(old)
        await this.ensureBrowser()
        if (this.disposed) throw new Error('Cinema host is disposed')
        return this.publicState(await this.createTab(platform, viewport))
      } catch (error) {
        if (this.disposed || !isBrowserControlError(error)) throw error
        await this.restartBrowser('retry after ' + error.message)
        if (this.disposed) throw new Error('Cinema host is disposed')
        await this.ensureBrowser()
        if (this.disposed) throw new Error('Cinema host is disposed')
        return this.publicState(await this.createTab(platform, viewport))
      }
    }))
  }

  async retainObservedCookies(cdp, cookies, now) {
    const writes = this.vault.retentionWrites(cookies, now)
    if (!writes.length) return cookies
    await cdp.send('Storage.setCookies', { cookies: writes }, undefined, 8000)
    const observed = new Map(cookies.map(cookie => [keyOfCookie(cookie), cookie]))
    for (const cookie of writes) observed.set(keyOfCookie(cookie), cookie)
    return [...observed.values()]
  }

  async captureVaultSnapshot() {
    const cdp = this.cdp
    if (!cdp) return false
    try {
      let recovered = false
      if (this.vault.loadFailed) recovered = await this.vault.read()
      if (this.vault.loadFailed) return false
      // A late successful read (or a previous restore failure) must place
      // the recovered cookies back into the running browser before taking a
      // new snapshot. Otherwise an empty/new browser cookie set would
      // overwrite the just-recovered login backup.
      if (recovered || this.restoreError) {
        if (!(await this.restoreVaultIntoBrowser(cdp))) return false
      }
      if (this.restoreError) return false
      const result = await cdp.send('Storage.getCookies', {}, undefined, 8000)
      if (!Array.isArray(result?.cookies)) throw new Error('Cookie snapshot was not an array')
      const now = Date.now()
      const cookies = await this.retainObservedCookies(cdp, result.cookies, now)
      await this.vault.update(cookies, now)
      this.lastSnapshotAt = Date.now()
      return true
    } catch (error) {
      this.vault.lastError = 'Sign-in backup could not be refreshed.'
      this.logger.warn('Dafeiyu Cinema: cookie backup failed: ' + error.message)
      return false
    }
  }

  async snapshotVault({ final = false } = {}) {
    if (!this.cdp || this.releasing || this.disposed && !final) return false
    if (this.snapshotting) return this.snapshotting
    this.snapshotting = this.captureVaultSnapshot().finally(() => { this.snapshotting = undefined })
    return this.snapshotting
  }

  async finalizeVaultSnapshot() {
    if (!this.cdp) return true
    while (this.snapshotting) await this.snapshotting.catch(() => {})
    if (!this.cdp) return true
    return this.snapshotVault({ final: true })
  }

  lifecycleResult(closed = []) {
    return { ok: true, closed, running: Boolean(this.cdp), openPlatforms: [...this.tabs.keys()] }
  }

  /**
   * Close the private browser without disposing the Host. The cookie vault and
   * timers stay alive so a later open can lazily create a new browser.
   * Caller must hold the browser lifecycle gate.
   */
  async releaseBrowserLocked({ finalSnapshot = true, requireSnapshot = false } = {}) {
    let snapshotSaved = true
    if (this.starting) {
      if (this.child) await stopBrowserProcess(this.child, 500)
      await this.starting.catch(() => {})
    }
    if (finalSnapshot) {
      if (!this.vaultReady) this.vaultReady = this.vault.read().catch(() => false)
      await this.vaultReady.catch(() => {})
      snapshotSaved = await this.finalizeVaultSnapshot()
      if (!snapshotSaved && requireSnapshot) {
        throw Object.assign(new Error('The sign-in backup could not be refreshed before releasing the cinema browser'), {
          code: 'final-snapshot-failed', status: 503,
        })
      }
    }
    this.releasing = 'release'
    const cdp = this.cdp
    const child = this.child
    try {
      for (const tab of this.tabs.values()) {
        clearTimeout(tab.timeout); clearTimeout(tab.frameTimer); tab.removed = true
        tab.frameTimer = undefined; tab.pendingFrameAck = undefined
        for (const subscriber of tab.subscribers) {
          subscriber.closed = true
          subscriber.pendingState = undefined
          subscriber.pendingFrame = undefined
          try { subscriber.res.end() } catch {}
        }
        tab.subscribers.clear()
      }
      this.tabs.clear()
      try { if (cdp) await cdp.send('Browser.close', {}, undefined, 3500) } catch {}
      for (let i = 0; browserProcessAlive(child) && i < 25; i++) await sleep(80)
      if (child) await stopBrowserProcess(child, 1000)
      if (this.snapshotting) await this.snapshotting.catch(() => {})
    } finally {
      try { cdp?.close() } catch {}
      this.cdp = undefined
      this.child = undefined
      this.browserInfo = undefined
      this.engine = undefined
      this.userAgent = undefined
      this.userAgentMetadata = undefined
      this.navigatorPlatform = undefined
      this.restoreError = undefined
      this.restoreMode = undefined
      if (this.pidFile && (!child || !browserProcessAlive(child))) { try { fs.rmSync(this.pidFile, { force: true }) } catch {} }
      this.releasing = undefined
    }
    return { snapshotSaved, ...this.lifecycleResult() }
  }

  async closePlatform(platform) {
    if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
    return this.runPlatformOp(platform, () => this.runBrowserLifecycle(async () => {
      const tab = this.tabs.get(platform)
      if (!tab || tab.removed) return this.lifecycleResult([])
      const originallyOpen = [...this.tabs.keys()]
      if (this.tabs.size === 1) {
        await this.releaseBrowserLocked({ requireSnapshot: true })
      } else {
        try {
          await this.closeTab(tab)
        } catch (error) {
          if (!isBrowserControlError(error)) throw error
          // closeTab removes its bookkeeping before asking Chromium. If that
          // control channel timed out, the target may still be alive but can
          // no longer be addressed through tabs. Tear down the private browser
          // instead of leaving an unreachable page behind.
          this.logger.warn('Dafeiyu Cinema: explicit close lost browser control; releasing the private browser')
          const released = await this.releaseBrowserLocked({ finalSnapshot: true, requireSnapshot: false })
          if (!released.snapshotSaved) {
            throw Object.assign(new Error('The cinema browser was closed after losing control, but the final sign-in snapshot could not be confirmed'), {
              code: 'final-snapshot-failed', status: 503, released: true,
            })
          }
          return this.lifecycleResult(originallyOpen)
        }
      }
      return this.lifecycleResult([platform])
    }))
  }

  async closeAllPlatforms() {
    return this.runBrowserLifecycle(async () => {
      const closed = [...this.tabs.keys()]
      if (this.cdp || this.child || closed.length) await this.releaseBrowserLocked({ requireSnapshot: true })
      return this.lifecycleResult(closed)
    })
  }

  /**
   * Idle pages are unreachable viewers: only tabs with no SSE subscriber for
   * the full TTL are eligible. A foreground or paused-but-visible channel is
   * never reclaimed by this timer.
   */
  async reclaimIdleTabs(now = Date.now()) {
    if (this.disposed) return this.lifecycleResult([])
    const checkNow = Math.max(Number.isFinite(Number(now)) ? Number(now) : Date.now(), Date.now())
    const candidate = [...this.tabs.values()].some(tab => !tab.removed && tab.subscribers.size === 0
      && Number.isFinite(tab.idleSince) && checkNow - tab.idleSince >= this.idleTabTtlMs)
    if (!candidate) return this.lifecycleResult([])
    return this.runBrowserLifecycle(async () => {
      if (this.disposed) return this.lifecycleResult([])
      const expired = [...this.tabs.values()].filter(tab => !tab.removed && tab.subscribers.size === 0
        && Number.isFinite(tab.idleSince) && checkNow - tab.idleSince >= this.idleTabTtlMs)
      if (!expired.length) return this.lifecycleResult([])
      if (expired.length === this.tabs.size) {
        try {
          await this.releaseBrowserLocked({ requireSnapshot: true })
        } catch (error) {
          if (error?.code === 'final-snapshot-failed') {
            this.logger.warn('Dafeiyu Cinema: idle release postponed because the final cookie snapshot failed')
            return this.lifecycleResult([])
          }
          throw error
        }
        return this.lifecycleResult(expired.map(tab => tab.platform))
      }
      const closed = []
      const originallyOpen = [...this.tabs.keys()]
      let controlFailure = false
      for (const tab of expired) {
        if (tab.removed || tab.subscribers.size) continue
        try { await this.closeTab(tab); closed.push(tab.platform) }
        catch (error) {
          if (isBrowserControlError(error)) { controlFailure = true; break }
          this.logger.warn('Dafeiyu Cinema: idle tab could not be closed: ' + error.message)
        }
      }
      if (controlFailure) {
        this.logger.warn('Dafeiyu Cinema: idle close lost browser control; releasing the private browser')
        const released = await this.releaseBrowserLocked({ finalSnapshot: true, requireSnapshot: false })
        if (!released.snapshotSaved) {
          this.logger.warn('Dafeiyu Cinema: browser was released after losing control, but the final cookie snapshot could not be confirmed')
          return { ...this.lifecycleResult(originallyOpen), snapshotSaved: false }
        }
        return this.lifecycleResult(originallyOpen)
      }
      return this.lifecycleResult(closed)
    })
  }

  async command(payload) {
    const action = payload?.action
    const platform = payload?.platform
    if (action === 'open' || action === 'retry') {
      if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
      return { ok: true, state: action === 'retry' ? await this.retry(platform, payload.viewport) : await this.open(platform, payload.viewport) }
    }
    if (action === 'close') return this.closePlatform(platform)
    if (action === 'close-all') return this.closeAllPlatforms()
    if (action === 'pause') {
      const activation = Number.isInteger(payload.activation) ? payload.activation : undefined
      if (platform !== undefined) {
        if (!validPlatform(platform)) throw Object.assign(new Error('Unknown channel'), { status: 400 })
        if (activation === undefined) return { ok: true, ignored: true }
        const tab = this.tabs.get(platform); if (tab) await this.pauseTab(tab, { activation })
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
    this.boostLatency(tab, NAVIGATION_LOW_LATENCY_MS)
    if (['back', 'forward', 'reload', 'home'].includes(action)) await this.setNetworkMonitoring(tab, true)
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
    this.boostLatency(tab)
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
      if (event.event === 'mouseWheel') {
        // Chromium scales wheel deltas by the emulated deviceScaleFactor. The
        // client sends native DOM pixel deltas, so compensate here to preserve
        // the scroll distance at the cinema's 1.5 rendering density.
        params.deltaX = number(event.deltaX) * tab.viewport.dpr
        params.deltaY = number(event.deltaY) * tab.viewport.dpr
      }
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
      engine: this.engine || (executable ? (isEdgeExecutable(executable) ? 'Microsoft Edge' : 'Google Chrome') : undefined),
      version: this.browserInfo?.product, running: Boolean(this.cdp), openPlatforms: [...this.tabs.keys()],
      vault: { cookieCount: info.cookieCount, savedAt: info.savedAt, retainUntil: info.retainUntil, error: info.error || this.restoreError },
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
        if (!this.artworkCache) this.artworkCache = fs.readFileSync(path.join(__dirname, 'assets', 'deepseek-whale.png'))
        const art = this.artworkCache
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
        let length = 0
        const chunks = []
        for await (const chunk of req) {
          length += chunk.length
          if (length > MAX_BODY) { sendJson(413, { ok: false, error: 'Request is too large' }); return }
          chunks.push(chunk)
        }
        const body = Buffer.concat(chunks).toString('utf8')
        let payload
        try { payload = JSON.parse(body) } catch { sendJson(400, { ok: false, error: 'Invalid JSON' }); return }
        const result = await this.command(payload)
        sendJson(200, result); return
      }
      sendJson(404, { ok: false, error: 'Unknown cinema endpoint' })
    } catch (error) {
      const startupFailure = error?.code === 'browser-missing' || error?.code === 'browser-start-failed' || error?.code === 'browser-reconnect-unverified'
      const finalSnapshotFailure = error?.code === 'final-snapshot-failed'
      const status = Number.isInteger(error?.status) ? error.status : startupFailure || finalSnapshotFailure || /browser|Chromium/i.test(error?.message || '') ? 503 : 500
      const code = error?.code === 'browser-missing' ? 'browser-unavailable' : startupFailure ? 'browser-start-failed' : finalSnapshotFailure ? 'final-snapshot-failed' : 'request-failed'
      if (!res.headersSent) {
        const message = code === 'browser-unavailable'
          ? 'An installed Chrome or Edge browser is required for persistent sign-in.'
          : finalSnapshotFailure
            ? 'The sign-in backup could not be confirmed saved while closing the cinema browser.'
            : 'The cinema browser request failed.'
        sendJson(status, { ok: false, code, error: message })
      }
    }
  }

  dispose() {
    if (this.disposal) return this.disposal
    this.disposal = this.shutdown()
    return this.disposal
  }

  async shutdown() {
    if (this.disposed) return
    this.disposed = true
    clearInterval(this.heartbeat); clearInterval(this.vaultTimer); clearInterval(this.idleSweep)
    process.removeListener('exit', this.exitHook)
    await this.runBrowserLifecycle(async () => {
      await this.releaseBrowserLocked({ finalSnapshot: true, requireSnapshot: false })
      this.platformOps.clear()
    })
  }
}

module.exports = {
  CinemaHost, CookieVault, SecretBox, API_PREFIX, RETENTION_DAYS, RETENTION_MS, HOME, POPUP_COMPAT_SCRIPT,
  MEDIA_CONTROL_SCRIPT, PAUSE_SCRIPT, RESUME_SCRIPT, AdoptedBrowser, browserIdentity, isBrowserControlError,
  commandLineUsesProfile, processCommandLine, splitWindowsCommandLine, browserProcessAlive, stopBrowserProcess,
  mainBrowserProcess, listProfileBrowserProcesses, listeningPortsOfProcess, devToolsVersionForPort, fileReplaceAtomically,
  FRAME_INTERVAL_MS, ACTIVE_FRAME_INTERVAL_MS, ACTIVE_FRAME_GAP_MS, ACTIVE_FRAME_HOLD_MS, INPUT_LOW_LATENCY_MS, NAVIGATION_LOW_LATENCY_MS,
  IDLE_TAB_TTL_MS, IDLE_TAB_SWEEP_MS,
  executableCandidates, findBrowser, isEdgeExecutable, isEdgeBrowser, browserProfileDirectory,
}
