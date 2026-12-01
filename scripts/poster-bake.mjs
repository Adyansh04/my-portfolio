/**
 * Re-takes the static-mode posters (public/posters/zone-N.jpg) from the 3D world.
 *
 *   npm run dev            # in one terminal
 *   npm run posters:bake   # in another
 *
 * Phones and reduced-motion visitors get these as the page background instead of the live world,
 * so they need re-taking when the world changes a lot. The world only exists inside a browser, so
 * this drives one: headless Chrome is started here, the page is scrolled to the middle of each
 * zone exactly as a visitor would scroll it (so the map, the robot and the camera are where they
 * would be), and the canvas is saved. Chrome is found on the PATH, or set CHROME_BIN.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL = process.env.SITE_URL ?? 'http://localhost:3000/my-portfolio/?mode=world&capture=1'
const PORT = Number(process.env.CDP_PORT ?? 9377)
const OUT = new globalThis.URL('../public/posters/', import.meta.url)
const ZONES = ['hero', 'profile', 'experience', 'projects', 'hackathons', 'credentials', 'contact']
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const profile = mkdtempSync(join(tmpdir(), 'poster-bake-'))
const chrome = spawn(
  process.env.CHROME_BIN ?? 'google-chrome',
  ['--headless=new', `--remote-debugging-port=${PORT}`, '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,900', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'],
  { stdio: 'ignore' },
)
const done = (code) => {
  // Chrome is still writing to its profile for a moment after it is told to stop
  chrome.once('exit', () => {
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
    process.exit(code)
  })
  chrome.kill()
}

try {
  let page
  for (let i = 0; i < 40 && !page; i++) {
    await sleep(250)
    page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  if (!page) throw new Error('Chrome did not start; is it installed? (set CHROME_BIN to its path)')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const pending = new Map()
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    const p = pending.get(d.id)
    if (!p) return
    pending.delete(d.id)
    d.error ? p.reject(new Error(d.error.message)) : p.resolve(d.result)
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => (pending.set(++id, { resolve, reject }), ws.send(JSON.stringify({ id, method, params }))))
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluation failed')
    return r.result.value
  }

  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false })
  await send('Page.enable')
  await send('Page.navigate', { url: URL })
  // the world, its models and every room's light have to be in before the first frame is worth keeping
  for (let i = 0; i < 120; i++) {
    await sleep(500)
    if (await run(`typeof window.__captureWorld === 'function' && !!document.getElementById('contact')`).catch(() => false)) break
    if (i === 119) throw new Error(`the world never came up at ${URL}; is "npm run dev" running?`)
  }
  await sleep(12000)

  mkdirSync(OUT, { recursive: true })
  for (const [i, zone] of ZONES.entries()) {
    // the middle of the zone, at the point in a beat where the robot has stopped and the copy is up
    const frame = await run(`(async () => {
      const el = document.getElementById(${JSON.stringify(zone)})
      const top = el.getBoundingClientRect().top + scrollY
      const beats = Math.max(1, el.querySelectorAll('.beat, .beat-acc').length)
      // the first zone early, while the robot is still on its pad; the last one late, once the camera has
      // come back down from the loop-closure rise to the docked robot
      const zt = ${i === 0 ? 0.2 : i === ZONES.length - 1 ? 0.97 : `(Math.floor(0.55 * beats) + 0.8) / beats`}
      scrollTo(0, top + Math.min(0.98, zt) * (el.offsetHeight - innerHeight))
      await new Promise((r) => setTimeout(r, 5200))
      return window.__captureWorld()
    })()`)
    const buf = Buffer.from(frame.slice(frame.indexOf(',') + 1), 'base64')
    writeFileSync(new globalThis.URL(`zone-${i}.jpg`, OUT), buf)
    console.log(`zone-${i}.jpg  ${zone.padEnd(12)} ${(buf.length / 1024).toFixed(0)} kB`)
  }
  ws.close()
  done(0)
} catch (e) {
  console.error(String(e.message ?? e))
  done(1)
}
