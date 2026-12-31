// 每列是機身、透明窗、數字鍵、方向盤。色票 id 包含機型，跨機型仍能還原同一顏色。
const nav = ['round', 'heart', 'star', 'flower', 'butterfly']
const colors = new Map()
const make = (id, bodies, accents, caps, styles) => {
  function swatches(part, rows) {
    return rows.split(' ').map((row, i) => {
      const hex = '#' + row.slice(-6), key = id + '-' + part + i
      colors.set(key, hex)
      return { id: key, name: row.slice(0, -6), hex, color: hex }
    })
  }
  const body = swatches('body', bodies), accent = swatches('accent', accents), keys = swatches('keys', caps)
  const sets = styles.map(([name, k, shape], i) => ({
    id: id + '-' + i, name, look: { body: body[i].id, accent: accent[i].id, keys: keys[k].id, nav: shape },
  }))
  return { body, accent, keys, sets, presets: sets, nav }
}

export const palettes = {
  a: make('a',
    '極夜172651 冰湖62cfff 霓紫9466ff 石榴d72b54 月白f1f5ff 深海00595f 日落ff8037 煙粉ed97cc',
    '電光24edff 藍莓2445fc 星芒ffe354 糖霜ffc4ae 青檸80da14 薄荷55ffbd 靛藍3924b7 洋紅ed0071',
    '霧藍a4e6ff 石墨19234c 珍珠fffbf4 海松005875 蜜桃ffc8cb 香檳ffe5a5',
    [['午夜極光', 0, 'star'], ['湖心訊號', 1, 'round'], ['星河紫電', 2, 'butterfly'], ['紅莓流星', 4, 'heart'],
      ['青檸冰沙', 1, 'flower'], ['潛水日記', 3, 'round'], ['落日快線', 5, 'star'], ['櫻花通訊', 2, 'heart']]),
  b: make('b',
    '酸橙bbec42 橘汽ff8533 海鹽0ce4d9 葡萄8543db 藍汽1e78fa 草莓ff5477 蘇打c5eaff 海苔123e48',
    '西瓜ff3b63 青瓷00d9b4 蜜柑ff780c 檸檬fff43a 青蘋6fea32 紫莓7c2eff 葡萄e82aaf 蜂蜜ffbd13',
    '青瓷e5fff8 深藍142764 淡檸fff39d 紫莓482178 糖粉ffd3ef 海灣006479',
    [['青瓜氣泡', 0, 'flower'], ['柑橘浮冰', 5, 'star'], ['汽水泳池', 2, 'round'], ['紫蘇果凍', 4, 'butterfly'],
      ['深藍彈珠', 1, 'star'], ['粉莓奶昔', 3, 'heart'], ['棉花汽水', 0, 'butterfly'], ['黑糖蜂蜜', 2, 'flower']]),
  c: make('c',
    '薔薇fa499a 杏仁ffe2c2 黑櫻2e193f 丁香b296ff 蜜瓜7bdfb1 藍莓3645c9 緋紅ce1938 銀霧dce6f7',
    '冰晶67faff 野莓fc3364 玫紅ff1b92 蝶藍5340ec 桃紅fa1a76 麥芽ffd656 芝麻381846 鳶尾a235ff',
    '雪白fffcfb 奶油fff0bc 黑莓321743 紫糖e5d3ff 碧藍95f2ff 玫瑰a00551',
    [['泡泡桃心', 0, 'heart'], ['甜杏花束', 5, 'flower'], ['夜蝶玫瑰', 2, 'butterfly'], ['丁香水晶', 3, 'round'],
      ['薄荷花園', 0, 'flower'], ['星空情書', 4, 'star'], ['櫻桃絲絨', 1, 'heart'], ['銀河蝶影', 3, 'butterfly']]),
}

export const factoryLook = { body: null, accent: null, keys: null, nav: 'round' }
export const hexOf = value => colors.get(value) ?? value
export function patchLook(before, patch) {
  if (patch == null) return { ...factoryLook }
  const next = { ...before }
  for (const slot of ['body', 'accent', 'keys']) {
    const value = patch[slot]
    if (value === null || colors.has(value) || typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) next[slot] = value
  }
  if (patch.nav === null || nav.includes(patch.nav)) next.nav = patch.nav ?? 'round'
  return next
}
