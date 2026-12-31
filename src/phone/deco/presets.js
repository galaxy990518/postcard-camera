// 座標以外蓋為準。三支各留出螢幕、印刷、鏡頭和喇叭的位置。
export const layouts = ['星軌', '電波', '蝶翼']
export function preset(id, style) {
  const pieces = []
  const put = (kind, x, y, rotation = 0, color = 0) => pieces.push({ kind, x, y, rotation, color })
  function arc(start, control, end, n, palette, pattern) {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const axis = k => (1-t)**2*start[k] + 2*t*(1-t)*control[k] + t*t*end[k]
      const kind = pattern[i % pattern.length]
      put(kind, axis(0), axis(1), i * 1.3, kind === 'stud' ? 0 : palette[i % palette.length])
    }
  }
  const ring = ['small','small','round','small','stud']
  const ice = [0,2,3,0,2], sun = [4,0,2,4,0], rose = [1,0,3,1,0]
  const colors = [ice,sun,rose][style]
  const [main, second] = [[2,3],[4,2],[1,3]][style]

  if (id === 'a') {
    arc([-.59,.73],[-.43,.38],[-.61,-.04],9,colors,ring)
    arc([.59,.67],[.45,.4],[.61,-.03],8,colors,ring)
    arc([-.42,-.94],[.04,-1.17],[.51,-.852],10,colors,ring)
    put('large',-.56,-.79,0,main)
    put('small',-.68,-.68)
    put('star',-.5,1.05,.26,second)
    put('round',-.27,1.12,.1,main)
    put('small',-.14,1.08)
    put('stud',.61,.9)
    put('round',.64,1.04,.1,second)
    put('large',.56,-.706,.3,second)
    put('small',.68,-.626)
    put(['planet','bolt','butterfly'][style], style === 2 ? .45 : .55,-.405,.29, [1,4,1][style])
    put(['star','flower','heart'][style],-.47,-.4,-.3,main)
    put('round',-.61,-.19,.1,second)
    put('small',-.29,-.24)
    put('stud',.23,-.22)
    put('small',.66,-.12,0,main)
  } else if (id === 'b') {
    arc([-.57,1.17],[0,1.58],[.57,1.17],12,colors,ring)
    arc([-.68,.14],[-.68,-.23],[-.49,-.51],7,colors,ring)
    arc([.68,.15],[.72,-.18],[.57,-.43],7,colors,ring)
    arc([-.56,-.89],[-.54,-1.22],[-.3,-1.31],6,colors,ring)
    arc([.54,-.83],[.53,-1.17],[.31,-1.3],6,colors,ring)
    put(['planet','flower','butterfly'][style],-.38,-.15,.28,[1,4,1][style])
    put(['star','bolt','heart'][style],.12,-.39,-.22,style === 1 ? 1 : main)
    put(['bolt','planet','star'][style],.37,-.075,-.12,style === 1 ? 3 : second)
    put('large',-.12,-.58,0,main)
    put('small',.05,-.64)
    put('round',-.3,-.48,.1,second)
    put('small',.03,-.14)
    put('star',-.42,-.69,-.38,second)
    put('round',.39,-.35,.2,main)
    put('round',-.72,1.08,.2,main)
    put('round',.72,1.08,.2,second)
  } else {
    for (let i=-5; i<=5; i++) put(Math.abs(i)===3 ? 'round' : i%2===0 ? 'small' : 'stud', i*.102, 1.303 - .097*Math.abs(i/5)**3, i, i%2 && Math.abs(i)!==3 ? 0 : colors[Math.abs(i)%5])
    arc([.59,-.23],[.71,-.76],[.452,-1.18],10,colors,ring)
    arc([-.574,-.889],[-.551,-1.15],[-.316,-1.238],5,colors,['stud','small'])
    arc([-.16,-.94],[.02,-1.18],[.27,-1.04],6,colors,['small','small','stud'])
    put(['planet','flower','butterfly'][style],.2,-.72,-.24,[1,4,1][style])
    put(['star','bolt','heart'][style],.098,.092,.25,style === 1 ? 1 : main)
    put(['bolt','planet','star'][style],-.255,.015,-.25,style === 2 ? 3 : 2)
    put('large',-.39,-.26,.32,main)
    put('round',-.28,-.425,.1,second)
    put('small',-.39,-.545)
    put('stud',-.35,-.655)
    put('small',-.42,.216)
    put('round',.355,.177,0,main)
    put('small',.466,.235)
    put('round',.46,-.891,0,second)
    put('round',.1,-.419,.1,main)
    put('small',.23,-.43)
    put('stud',-.052,-.539)
    for (const k of [-1,1]) {
      put('small',k*.607,1.116,0,main)
      put('round',k*.688,1.014,0,second)
    }
  }
  return pieces
}
