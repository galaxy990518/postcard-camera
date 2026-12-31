// 只記小角色狀態、遊戲紀錄與下一封信的序號。時鐘往回調時不倒扣。
const key = 'postcard-camera:companions:1'
const hour = 3600000
const bound = n => Math.min(100,Math.max(12,n))
export const price = 5
export const friends = {
  a: { name:'啵頻', greet:'收到妳啦', play:'翻個星圈', face:'roll',
    chat:[['喂？這裡是','月球分機。'],['我對著月亮','喊妳的名字，'],['回音說牠也','很想妳！']] },
  b: { name:'橘汽', greet:'啵！開瓶', play:'跳泡泡舞', face:'joy',
    chat:[['聽到了嗎？','啵啵啵！'],['這是我練的','汽水鼓。'],['最後一顆泡','留給妳按！']] },
  c: { name:'絨朵', greet:'借妳抱抱', play:'花瓣轉圈', face:'shy',
    chat:[['噓，我正在','縫一朵雲。'],['剛剛縫歪了','多出個角，'],['剛好能掛住','妳的夢。']] },
}

const letters = [
  ['撿到一顆星','裝進口袋裡','走路叮叮響'],
  ['今天的風','把我的哈欠','吹成了圈圈'],
  ['想妳的時候','我就把時間','看了又看'],
  ['偷偷告訴妳','月亮的背面','有吐司香'],
  ['剛才練飛行','落在一朵雲','軟得不想走'],
  ['我跟影子','玩猜拳又是','平手耶！'],
  ['收好這一封','裡面夾著','迷你抱抱'],
  ['今天的晚霞','像果醬一樣','沾到鼻尖了'],
  ['一朵小雨雲','借走我的傘','說要去散步'],
  ['我把小煩惱','摺成紙飛機','咻！飛走了'],
  ['有人敲窗戶','原來是星星','想搭便車'],
  ['剛數完綿羊','最後那一隻','跟我說晚安'],
]
const fortunes = [
  ['蓬鬆籤','留點空白','給雲朵打滾'],
  ['發光籤','今天的妳','自帶小燈泡'],
  ['慢慢籤','繞一點路','多看一朵花'],
  ['口袋籤','把小小得意','偷偷帶回家'],
  ['飛行籤','讓想像力','坐靠窗那排'],
  ['餅乾籤','碎成渣也能','拌進冰淇淋'],
  ['冒泡籤','有趣的念頭','記得撈起來'],
  ['擁抱籤','今天的抱抱','可以續杯'],
  ['彩筆籤','畫歪的線','很適合跳舞'],
  ['睡衣籤','放空五分鐘','世界等妳喔'],
  ['探險籤','換一條小路','跟貓打招呼'],
  ['回音籤','誇自己一句','我幫妳重播'],
]
export function fortune(d) {
  const day = Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
  return fortunes[(day % fortunes.length + fortunes.length) % fortunes.length]
}

export function createHome(storage) {
  let saved
  try { saved = JSON.parse(storage?.getItem(key)) } catch { /* 儲存空間可能停用 */ }
  const data = { points:10, best:{}, pets:{}, letter:0, ...saved }
  const visiting = new Set()
  function save() {
    try { storage?.setItem(key,JSON.stringify(data)) } catch { /* 本次仍可玩 */ }
  }
  function visit(id,time) {
    const pet = data.pets[id] ??= { joy:68, food:61, born:time, last:time, care:0, nap:0 }
    const elapsed = Math.max(0,time-pet.last)/hour
    const missed = !visiting.has(id) && elapsed>=18
    if (!visiting.has(id) || elapsed >= 1/60) {
      visiting.add(id)
      pet.food = bound(pet.food-elapsed*2)
      pet.joy = bound(pet.joy-elapsed*1.25)
      pet.last = Math.max(time,pet.last)
      save()
    }
    const days = Math.max(0,time-pet.born)/(24*hour)
    const growth = days + pet.care/12
    return { ...friends[id], ...pet, missed, level:growth>=6 ? 3 : growth>=1 ? 2 : 1 }
  }
  function care(id,time,action) {
    const pet = data.pets[id]
    if (action === 'feed') {
      if (data.points < price) return false
      data.points -= price
      pet.food = bound(pet.food+30)
    }
    pet.joy = bound(pet.joy+(action==='play'?22:8))
    pet.nap = action==='sleep' ? time+15*60000 : 0
    pet.care++
    save()
    return true
  }
  function award(game,points,score) {
    data.points += points
    data.best[game] = Math.max(data.best[game] || 0,score)
    save()
  }
  function letter() {
    const next = letters[data.letter % letters.length]
    data.letter = (data.letter+1) % letters.length
    save()
    return next
  }
  return { data, visit, care, award, letter }
}
