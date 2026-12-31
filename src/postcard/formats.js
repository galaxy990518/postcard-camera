// 明信片尺寸。w、h 是存檔的像素；photo 是照片的位置；narrow 是把字放到最下面一整行的版面
const make = (id, name, w, h, narrow) => {
  const bottom = narrow ? 320 : 200, photo = { x: 60, y: 60, w: w - 120, h: h - 60 - bottom }
  return { id, name, w, h, narrow, photo, ratio: photo.w / photo.h }
}
export const FORMATS = Object.fromEntries([
  make('land', '橫式', 1800, 1350, false),
  make('tall', '直式', 1350, 1800, true),
  make('square', '方形', 1500, 1500, false),
  make('story', '限動', 1080, 1920, true),
  make('wide', '寬幅', 1920, 1080, false),
].map((f) => [f.id, f]))
export const DEFAULT_FORMAT = 'land'
// 依照片形狀先選一個最不會裁到的
export const suit = (w, h) => { const a = w / h; return a > 1.12 ? 'land' : a > 0.93 ? 'square' : 'tall' }
