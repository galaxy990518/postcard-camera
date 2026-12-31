// 全流程測試：打包好的網站從首頁走到存檔。先 npm run build，再 npm test
// 用 ?t=0 的定格模式，時間由測試推進，慢的電腦結果也一樣。本機想用顯示卡加速：TEST_GPU=1（WSL）
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import { FORMATS } from '../src/postcard/formats.js'

const gpu = process.env.TEST_GPU
const args = gpu ? ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const env = gpu ? { ...process.env, GALLIUM_DRIVER: 'd3d12', LD_LIBRARY_PATH: '/usr/lib/wsl/lib' } : process.env
const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' })
const url = `http://127.0.0.1:${server.httpServer.address().port}/`
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args, env })
const t0 = Date.now(), log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s  ${s}`)
let failed = 0

async function run(name, { width, height, theme, photo, message, auto, format }) {
  const page = await browser.newPage({ viewport: { width, height } }), errors = []
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const step = (s) => page.evaluate((s) => { window.__step(s); return window.__flow.mode }, s)
  try {
    await page.goto(`${url}?t=0`, { waitUntil: 'commit' }); await page.waitForFunction('window.__ready'); log(`${name}：開好`)

    for (const id of ['island', 'sunset', 'orchard', 'y2k', theme]) {
      const got = await page.evaluate((id) => { document.querySelector(`#ui .pc-themes input[value="${id}"]`).click(); window.__step(0.1); return document.documentElement.dataset.theme }, id)
      assert.equal(got, id, '點色票要換主題')
    }
    log(`${name}：換主題正常`)

    // 測試照片當場畫：左半紅、右半藍，存檔後看得出有沒有左右相反
    const data = await page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#e01010'; x.fillRect(0, 0, w / 2, h); x.fillStyle = '#1030e0'; x.fillRect(w / 2, 0, w / 2, h); return c.toDataURL('image/png').split(',')[1] }, photo)
    await page.setInputFiles('#photo', { name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') })
    await page.waitForFunction("window.__flow.mode === 'frame'"); await step(1.5)
    const size = page.locator('#ui .pk-size input:checked'); assert.equal(await size.inputValue(), auto, '要照照片形狀先選好尺寸')
    if (format !== auto) await page.locator(`#ui .pk-size input[value=${format}]`).check()
    await step(0.3); log(`${name}：照片放上螢幕，${FORMATS[format].name}`)

    await page.getByRole('button', { name: '拍照' }).click()
    let mode = ''; for (let i = 0; i < 40 && mode !== 'result'; i++) { mode = await step(0.4); await page.waitForTimeout(30) }
    assert.equal(mode, 'result', '按快門後要印出明信片'); await step(1); log(`${name}：印出來了`)

    await page.locator('#ui .pk-field input').fill(message); await page.waitForTimeout(300)
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '存成圖片' }).click()])
    assert.match(file.suggestedFilename(), /^postcard-\d{8}\.png$/)
    const png = await readFile(await file.path())
    const F = FORMATS[format], P = F.photo; assert.equal(png.readUInt32BE(16), F.w, '寬'); assert.equal(png.readUInt32BE(20), F.h, '高')
    const px = await page.evaluate(async ([b64, F, P]) => {
      const b = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), c = document.createElement('canvas'); c.width = b.width; c.height = b.height
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const at = (u, v) => [...x.getImageData(u, v, 1, 1).data].slice(0, 3)
      const strip = (F.narrow ? x.getImageData(90, F.h - 125, F.w - 180, 60) : x.getImageData(270, F.h - 170, F.w - 840, 130)).data; let ink = 0; for (let i = 0; i < strip.length; i += 4) if (strip[i] + strip[i + 1] + strip[i + 2] < 560) ink++
      return { left: at(P.x + P.w * 0.15, 400), right: at(P.x + P.w * 0.85, 400), ink }
    }, [png.toString('base64'), F, P])
    assert.ok(px.left[0] > 150 && px.left[2] < 90, `照片左邊要是紅的：${px.left}`); assert.ok(px.right[2] > 150 && px.right[0] < 90, `照片右邊要是藍的：${px.right}`)
    assert.ok(px.ink > 800, `明信片上要有寫的字：${px.ink}`)
    log(`${name}：存檔正確`)

    // 貼紙：貼一張內建的、放一張自己的，存進明信片的畫面要變
    const look = () => page.evaluate(() => { const c = window.__flow.canvas, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] > 200 && d[i + 2] < 60) n++; return n })
    const before = await look()
    await page.getByRole('button', { name: '貼紙', exact: true }).click(); await page.locator('[data-pick=heart-pink]').click()
    const green = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#14e01e'; x.beginPath(); x.arc(150, 150, 90, 0, 7); x.fill(); return c.toDataURL().split(',')[1] })
    await page.setInputFiles('.ps input[type=file]', { name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from(green, 'base64') }); await page.locator('.ps-own').waitFor()
    await page.waitForFunction("document.querySelectorAll('.ps-s').length === 2"); await page.getByRole('button', { name: '完成' }).click(); await page.waitForTimeout(300)
    assert.ok(await look() > before + 5000, '自己的貼紙要出現在明信片上'); log(`${name}：貼紙正常`)

    await page.getByRole('button', { name: '返回' }).click(); assert.equal(await step(0.5), 'home', '要回得了首頁')
    assert.deepEqual(errors, [], '不能有網頁錯誤'); log(`${name}：通過`)
  } catch (e) { failed++; console.error(`${name}：失敗\n`, e.message, errors); await page.screenshot({ path: `輸出/測試失敗_${name}.png`, timeout: 60000 }).catch(() => {}) } finally { await page.close() }
}

// 手機那一面：換三支、按鍵、放照片、裝飾、記住排法、回相機
async function phone(name) {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } }), errors = []
  page.setDefaultTimeout(120000); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const step = (s) => page.evaluate((s) => window.__step(s), s), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('postcard-phone-deco') ?? '{}'))
  const open = async () => { await page.goto(`${url}?t=0&quality=low`, { waitUntil: 'commit' }); await page.waitForFunction('window.__ready'); await page.getByRole('button', { name: '手機', exact: true }).click(); await page.waitForFunction("document.documentElement.dataset.stage === 'phone' && !document.querySelector('.sw.busy')"); await step(0.1) }
  try {
    await open(); const tone = await page.evaluate(() => window.__tone()); log(`${name}：手機打開了`)
    for (const id of ['a', 'b', 'c']) { await page.locator(`.ph-models input[value=${id}]`).check(); await page.waitForFunction((id) => window.__phone.phone.modelId === id, id); await step(0.8); assert.equal(await page.evaluate(() => window.__phone.phone.visibleId), id, '要換到選的那支') }
    log(`${name}：三支都換得過去`)
    // 滑動開蓋：蓋子跟著手指，放開彈到底
    const swipe = (from, to) => page.evaluate(([from, to]) => { window.__down(0, from); for (let i = 1; i <= 6; i++) window.__move(0, from + (to - from) * i / 6); window.__up() }, [from, to])
    await swipe(0, 0.6); await step(1.5); assert.ok(await page.evaluate(() => window.__phone.phone.openness > 0.95), '往上滑要打開')
    await swipe(0.5, -0.2); await step(1.5); assert.ok(await page.evaluate(() => window.__phone.phone.openness < 0.05), '往下滑要闔上')
    assert.deepEqual(await page.evaluate(() => { const { ui } = window.__phone, out = []; ui.key('ok'); for (const [u, v] of [[0.8, 0.2], [0.2, 0.93]]) { ui.update(0.5); ui.tap(u, v); ui.update(0.5); out.push(ui.state) } ui.key('end'); ui.update(0.5); return out }), ['mail', 'letter'], '點螢幕要能打開信件')
    log(`${name}：滑動開蓋、點螢幕正常`)
    const keys = await page.evaluate(() => { const { phone, ui } = window.__phone, seen = []; for (const k of ['ok', 'right', 'end', 'softR']) { phone.press(k); phone.release(); seen.push(ui.state) } phone.press('end'); phone.release(); return seen })
    assert.deepEqual(keys, ['menu', 'menu', 'idle', 'album'], '按鍵要能操作選單')
    const photo = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 100); return c.toDataURL().split(',')[1] })
    const look = () => page.evaluate(() => window.__phone.ui.main.toDataURL()), before = await look()
    await page.setInputFiles('.ph input[type=file]', { name: 'p.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') }); await page.waitForFunction('window.__phone.phone.opening'); await step(1.5)
    assert.notEqual(await look(), before, '照片要變成桌布'); assert.ok(await page.evaluate(() => window.__phone.phone.openness > 0.95), '放照片後手機要打開'); log(`${name}：按鍵和桌布正常`)
    // 拖照片進來要變桌布，不能跑去相機的取景
    await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 50; const b = await new Promise((ok) => c.toBlob(ok)), d = new DataTransfer(); d.items.add(new File([b], 'x.png', { type: 'image/png' })); dispatchEvent(new DragEvent('drop', { dataTransfer: d, cancelable: true })) }); await page.waitForTimeout(500); await step(0.2)
    assert.equal(await page.evaluate(() => window.__flow.mode), 'home', '手機頁拖照片不能進相機流程')
    await page.getByRole('button', { name: '裝飾', exact: true }).click(); await step(1); await page.getByRole('tab', { name: '水鑽' }).click(); await step(1); await page.getByRole('button', { name: '幫我排' }).click(); const n = (await kept()).c?.length; assert.ok(n > 10, `一鍵排要貼上裝飾：${n}`)
    await page.getByRole('button', { name: '全部拿掉' }).click(); assert.equal((await kept()).c.length, 0); await page.getByRole('button', { name: '復原' }).click(); assert.equal((await kept()).c.length, n, '復原要拿得回來')
    await page.getByRole('tab', { name: '配色' }).click(); await page.locator('.pl-set').nth(3).click(); await page.getByRole('button', { name: '大鍵' }).click(); await page.getByRole('button', { name: '星星', exact: true }).click(); await step(1)
    const worn = await page.evaluate(() => window.__phone.phone.look); assert.equal(worn.nav, 'star'); assert.ok(worn.body, '要換到整套配色')
    await page.getByRole('tab', { name: '鑰匙圈' }).click(); await page.getByRole('button', { name: '絨朵' }).click(); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('postcard-phone-look')).c.charm.pendant), 'fluff')
    // 存成圖片和動畫：檔案要真的打得開，做到一半離開也要恢復
    await page.locator('.pd-share').click(); const made = () => page.waitForFunction("document.querySelector('.px-view').getAttribute('aria-busy') === 'false'"), size = () => page.evaluate(async () => { const f = window.__phone.share.file, b = await createImageBitmap(f); return [f.type, b.width, b.height] })
    await made(); assert.deepEqual(await size(), ['image/png', 1080, 1920]); await page.getByRole('button', { name: '方形' }).click(); await page.getByRole('button', { name: '開合動畫' }).click(); await page.waitForTimeout(50); await made(); assert.match(await page.evaluate(() => window.__phone.share.file.type), /^(video\/mp4|image\/gif)$/)
    const film = () => page.evaluate(() => document.querySelector('.px-view canvas').toDataURL()), still = await film(); await page.waitForTimeout(700); assert.notEqual(await film(), still, '動畫預覽要會動')
    await page.getByRole('button', { name: '限動' }).click(); await page.getByRole('button', { name: '回去' }).click(); await page.waitForFunction('!window.__phone.capturing'); await step(0.2); log(`${name}：配色、鑰匙圈、存檔正常`)
    await page.getByRole('button', { name: '相機', exact: true }).click(); await page.waitForFunction("document.documentElement.dataset.stage === 'camera' && !document.querySelector('.sw.busy')"); await step(0.1)
    const [was, is] = await page.evaluate(() => [window.__tone().camera, window.__tone().now]); assert.equal(is, was, '切回相機色調要還原'); assert.notEqual(tone.now, was)
    await open(); assert.equal(await page.evaluate(() => { let n = 0; window.__phone.phone.model.lid.getObjectByName('phone-deco')?.traverse((m) => { if (m.name === 'shadow') n = m.count }); return n }), n, '重開網頁要記得裝飾')
    assert.equal(await page.evaluate(() => window.__phone.phone.look.nav), 'star', '重開網頁要記得配色')
    assert.deepEqual(errors, [], '不能有網頁錯誤'); log(`${name}：通過`)
  } catch (e) { failed++; console.error(`${name}：失敗\n`, e.message, errors); await page.screenshot({ path: `輸出/測試失敗_${name}.png`, timeout: 60000 }).catch(() => {}) } finally { await page.close() }
}

const CASES = {
  電腦橫式: { width: 960, height: 540, theme: 'orchard', photo: [1200, 800], message: '今天的海好藍，下次一起來', auto: 'land', format: 'land' },
  手機直式: { width: 390, height: 844, theme: 'y2k', photo: [800, 1200], message: 'Wish you were here', auto: 'tall', format: 'story' },
}
const pick = process.argv[2] // 只跑一種：npm test -- 手機直式
if (pick && pick !== '手機玩法' && !CASES[pick]) throw new Error(`沒有這個測試：${pick}`)
await Promise.all(Object.entries(CASES).filter(([k]) => !pick || k === pick).map(([k, v]) => run(k, v)).concat(!pick || pick === '電腦橫式' || pick === '手機玩法' ? phone('手機玩法') : []))
await browser.close(); await server.close(); process.exit(failed ? 1 : 0)
