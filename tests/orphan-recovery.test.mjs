import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const hostPath = path.resolve(here, '..', 'host-1.7.0.cjs')
const cinema = require(hostPath)

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

test('browser process matching accepts only the main browser owning the exact profile', () => {
  const profile = path.join(os.tmpdir(), 'cinema-profile-check')
  const main = '"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --headless=new --user-data-dir="' + profile + '" about:blank'
  const renderer = '"msedge.exe" --type=renderer --user-data-dir="' + profile + '"'
  const crashpad = '"msedge.exe" --type=crashpad-handler --user-data-dir="' + profile + '"'
  const other = '"msedge.exe" --headless=new --user-data-dir="' + profile + '-other"'
  assert.equal(cinema.mainBrowserProcess(main), true)
  assert.equal(cinema.mainBrowserProcess(renderer), false)
  assert.equal(cinema.mainBrowserProcess(crashpad), false)
  assert.equal(cinema.commandLineUsesProfile(main, profile), true)
  assert.equal(cinema.commandLineUsesProfile(other, profile), false)
})

test('a running browser without state files is discovered and adopted', { timeout: 60000 }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dafeiyu-orphan-'))
  const dataDir = path.join(root, 'data')
  let first, second, orphanPid
  const logs = []
  const logger = { info(){}, warn: (...args) => logs.push(args.join(' ')), error: (...args) => logs.push(args.join(' ')) }
  try {
    first = new cinema.CinemaHost({ dataDir, logger })
    await first.ensureBrowser()
    orphanPid = first.child.pid
    assert.ok(first.cdp, 'first host owns a browser')
    const profileDir = first.profileDirectory
    assert.equal(fs.existsSync(path.join(profileDir, 'browser.pid')), true)
    // Reproduce the broken state: the private browser is alive and holds the
    // profile lock, but neither discovery file remains (as in the incident).
    fs.rmSync(path.join(profileDir, 'browser.pid'), { force: true })
    fs.rmSync(path.join(profileDir, 'DevToolsActivePort'), { force: true })
    second = new cinema.CinemaHost({ dataDir, logger })
    second.start()
    const cdp = await second.ensureBrowser()
    assert.ok(cdp, 'the second host should reconnect to the running browser')
    assert.equal(second.child.pid, orphanPid)
    assert.equal(Number(fs.readFileSync(path.join(profileDir, 'browser.pid'), 'utf8')), orphanPid)
    const restoredPort = Number(fs.readFileSync(path.join(profileDir, 'DevToolsActivePort'), 'utf8').split('\n')[0])
    assert.ok(restoredPort > 0)
    assert.ok(await cinema.devToolsVersionForPort(restoredPort))
    const version = await cdp.send('Browser.getVersion', {})
    assert.match(version.product, /(?:Edg|Chrome|Chromium)\//)
    await second.dispose()
    second = undefined
    await sleep(800)
    orphanPid = undefined
  } finally {
    try { await second?.dispose() } catch {}
    if (orphanPid) { try { process.kill(orphanPid, 'SIGKILL') } catch {} }
    // first is intentionally abandoned mid-session: drop its timer-free state so
    // the process can exit after the test has verified the adoption.
    try { first?.cdp?.close() } catch {}
    await sleep(300)
    try { fs.rmSync(root, { recursive: true, force: true }) } catch {}
  }
})

test('a still-alive browser keeps browser.pid when its control channel drops', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dafeiyu-pid-'))
  try {
    const host = new cinema.CinemaHost({ dataDir: path.join(root, 'data') })
    const pidFile = path.join(root, 'browser.pid')
    fs.writeFileSync(pidFile, '1234')
    host.pidFile = pidFile
    const alive = { pid: 1234, exited: false, markExited() { this.exited = true }, probe() { return true }, adopted: true }
    host.child = alive
    host.handleBrowserExit(alive, -1, 'connection closed')
    assert.equal(fs.existsSync(pidFile), true, 'pid file stays while the browser can still be adopted')
    assert.equal(host.child, undefined)
    const deadPidFile = path.join(root, 'dead-browser.pid')
    fs.writeFileSync(deadPidFile, '1234')
    host.pidFile = deadPidFile
    const dead = { pid: 1234, markExited() {}, probe() { return false }, adopted: true }
    host.child = dead
    host.handleBrowserExit(dead, 1, null)
    assert.equal(fs.existsSync(deadPidFile), false, 'pid file is removed only once the browser is gone')
  } finally {
    try { fs.rmSync(root, { recursive: true, force: true }) } catch {}
  }
})
test('a lingering browser without a usable control endpoint is closed and replaced', { timeout: 60000 }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dafeiyu-no-cdp-'))
  const dataDir = path.join(root, 'data')
  const executable = cinema.findBrowser()
  assert.ok(executable, 'Edge or Chrome is installed')
  fs.mkdirSync(dataDir, { recursive: true })
  const profileDir = cinema.browserProfileDirectory(dataDir, executable)
  fs.mkdirSync(profileDir, { recursive: true })
  const { spawn } = await import('node:child_process')
  const stale = spawn(executable, ['--headless=new', `--user-data-dir=${profileDir}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { windowsHide: true, stdio: 'ignore' })
  let host
  const alive = pid => { try { process.kill(pid, 0); return true } catch { return false } }
  try {
    await sleep(900)
    assert.equal(stale.exitCode, null, 'the old browser is running without a DevTools endpoint')
    const oldPid = stale.pid
    const reachable = []
    for (const port of await cinema.listeningPortsOfProcess(oldPid)) if (await cinema.devToolsVersionForPort(port)) reachable.push(port)
    assert.deepEqual(reachable, [], 'the old browser exposes no usable DevTools endpoint')
    host = new cinema.CinemaHost({ dataDir, logger: { info() {}, warn() {}, error() {} } })
    host.start()
    await host.ensureBrowser()
    assert.notEqual(host.child.pid, oldPid)
    assert.equal(alive(oldPid), false, 'the unreachable old browser was closed first')
    assert.ok(await cinema.devToolsVersionForPort(Number(fs.readFileSync(path.join(profileDir, 'DevToolsActivePort'), 'utf8').split('\n')[0])))
    await host.dispose()
    host = undefined
  } finally {
    try { stale.kill('SIGKILL') } catch {}
    try { await host?.dispose() } catch {}
    await sleep(300)
    try { fs.rmSync(root, { recursive: true, force: true }) } catch {}
  }
})
