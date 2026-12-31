// 產生分享預覽圖和圖示：node scripts/share.mjs（改了首頁樣子才需要重跑，結果放在 public/）
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
const server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' }); await server.listen()
const url = `http://localhost:${server.httpServer.address().port}/`
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-rasterization'], env: { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib' } })
async function shoot(path, width, height, query, css, html = '', type = 'png') {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await p.goto(`${url}?t=1.2&${query}`, { waitUntil: 'commit' }); await p.waitForFunction('window.__ready', null, { timeout: 60000 })
  await p.evaluate(([css, html]) => { document.querySelector('#load')?.remove(); const s = document.createElement('style'); s.textContent = `#ui{display:none}${css}`; document.head.append(s); document.body.insertAdjacentHTML('beforeend', html); return document.fonts.ready }, [css, html])
  await p.evaluate(() => document.fonts.load('700 40px "LXGW WenKai TC"', '明信片相機放一張照片，印成開花的明信片')); await p.waitForTimeout(500)
  await p.screenshot({ path, type, ...(type === 'jpeg' ? { quality: 88 } : {}) }); await p.close(); console.log(path)
}
// 圖示只要相機和花，不要 HELLO；從同一個畫面縮成各種大小
async function resize(from, list) {
  const p = await browser.newPage()
  for (const [path, size] of list) {
    const u = await p.evaluate(async ([b64, mime, size]) => { const i = new Image(); i.src = `data:${mime};base64,${b64}`; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, size, size); return c.toDataURL('image/png').split(',')[1] }, [readFileSync(from).toString('base64'), from.endsWith('svg') ? 'image/svg+xml' : 'image/png', size])
    writeFileSync(path, Buffer.from(u, 'base64')); console.log(path)
  }
  await p.close()
}
try {
  await shoot('public/share.jpg', 1200, 630, 'theme=orchard', '.og{position:fixed;right:40px;bottom:22px;background:#ff0f78;color:#fff;font:700 30px/1.2 "LXGW WenKai TC",sans-serif;padding:.5em .95em .55em;border-radius:99px;box-shadow:0 10px 24px -8px rgb(0 0 0/.45);-webkit-text-stroke:.03em currentColor}', '<div class="og">放一張照片，印成開花的明信片</div>', 'jpeg')
  await shoot('輸出/圖示_大.png', 1024, 1024, 'theme=orchard&icon=1&dist=11.6', '')
  await resize('輸出/圖示_大.png', [['public/icons/icon-512.png', 512], ['public/icons/icon-192.png', 192], ['public/icons/apple-touch-icon.png', 180]])
  await resize('public/icons/favicon.svg', [['public/icons/favicon-32.png', 32], ['輸出/favicon_16.png', 16], ['輸出/favicon_256.png', 256]])
} finally { await browser.close(); await server.close() }
process.exit(0)
