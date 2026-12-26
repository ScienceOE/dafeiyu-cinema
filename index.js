/**
 * Host half of 大肥鱼影院: an authenticated, loopback-only browser service.
 * It adds no model tools, prompt sections, or session events. The private
 * browser profile lives in the DSH home directory, outside Sessions.
 */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { CinemaHost, API_PREFIX } = require('./host-1.6.0.cjs')

export const inject = ['webServer']

export function apply(ctx) {
  ctx.effect(() => {
    const host = new CinemaHost({ logger: ctx.logger })
    host.start()
    let unregister
    try {
      unregister = ctx.webServer.register({
        kind: 'prefix',
        path: API_PREFIX,
        auth: 'required',
        handler: (req, res) => host.handle(req, res),
      })
    } catch (error) {
      void host.dispose()
      throw error
    }
    return async () => {
      try { unregister() } finally { await host.dispose() }
    }
  }, 'dafeiyu-cinema: local persistent browser')
}
