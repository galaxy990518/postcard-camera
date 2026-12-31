// 截圖：node scripts/shot.mjs <頁面> <輸出.png> [寬x高]
// 例：node scripts/shot.mjs "dev/camera.html?view=front&t=1" 輸出/相機/front.png 1600x900
// 會自己開伺服器和瀏覽器，拍完就關，不留常駐程式。
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const [page = 'index.html?t=1', out = '輸出/首頁.png', size = '1600x900'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.pid}` })
await server.listen()
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'], env: { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib' } })
let code = 0
const t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'
try {
  const p = await browser.newPage({ viewport: { width, height } })
  p.on('console', (m) => { if (m.type() === 'error') { console.error('網頁錯誤：', m.text()); code = 1 } })
  p.on('pageerror', (e) => { console.error('網頁錯誤：', e.message); code = 1 })
  await p.goto(`http://localhost:${server.httpServer.address().port}/${page}`, { waitUntil: 'commit' })
  await p.waitForFunction('window.__ready', null, { timeout: 120000 })
  const ready = sec()
  mkdirSync(dirname(out), { recursive: true })
  await p.screenshot({ path: out, timeout: 120000 })
  console.log(out, `畫好 ${ready}、存圖 ${sec()}`, JSON.stringify(await p.evaluate('window.__info()')))
} catch (e) { console.error(e.message); code = 1 } finally {
  await browser.close(); await server.close()
  const { rmSync } = await import('node:fs'); rmSync(`node_modules/.vite-${process.pid}`, { recursive: true, force: true })
}
process.exit(code)
