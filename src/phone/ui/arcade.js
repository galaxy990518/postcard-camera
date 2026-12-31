// 四首獨立短曲。每個字元是音階索引，點是延音；落點和可選的聲音共用一張譜。
const scales = [
  [392,494,587,659,740,880,988],
  [330,392,440,494,587,659,784],
  [349,440,523,587,659,698,880],
  [415,466,554,622,698,831,932],
]
export const songs = [
  ['郵差踢踏',.54,'024.315.2403261.435.120.'],
  ['潮汐電台',.47,'531.243102.463.5120463.4.120.'],
  ['果醬火箭',.41,'012.435.362140.253164.0245.310.'],
  ['雲端跳格',.36,'351062.3415.620315.423016.251420.3.'],
].map(([title,step,pattern],index)=>{
  const notes=[]
  for(const [i,ch] of [...pattern].entries()) {
    if(ch!=='.') notes.push({ at:1.6+i*step, hz:scales[index][ch], lane:Number(ch)%3 })
  }
  return { title, notes, duration:1.6+pattern.length*step+.4 }
})

export const games = ['game','rhythm','stars']
export const gameNames = ['貪食蛇','節奏點點','接星星']
export const lead = 1.5
const grace = .19
export function createRound(mode,index=0) {
  const music=mode==='rhythm', song=songs[index]
  const notes=music?song.notes:[]
  if(!music) {
    let x=2
    for(let at=1.7;at<30;at+=1.2-at*.016) {
      x=(x+1+Math.floor(Math.random()*4))%5
      notes.push({at,lane:x})
    }
  }
  const g={
    phase:'ready', mode, index, notes, time:0, next:0, lane:2, combo:0, streak:0,
    score:0, hits:0, extra:0, mark:'', until:0, audio:false, duration:music?song.duration:30,
    record:music?'song'+index:'stars',
  }
  // 暫停後只排剩餘的音符，保留開頭的空拍。
  function sequence() {
    const rest=notes.filter(n=>n.at>=g.time)
    if(!rest.length)return []
    return [[0,Math.max(0,rest[0].at-g.time-.04)],...rest.map((note,i)=>
      [note.hz,(rest[i+1]?.at ?? g.duration)-note.at])]
  }
  function judge(value,label,award) {
    g.mark=label
    g.until=g.time+.32
    if(!value) { g.combo=0; return }
    g.hits++
    g.combo++
    g.streak=Math.max(g.streak,g.combo)
    g.score+=value
    award(g.record,value,g.score)
  }
  function press(lane,award) {
    if(g.phase!=='playing')return false
    if(!music) { g.lane=Math.max(0,Math.min(4,lane)); return true }
    const n=notes[g.next]
    const diff=n?Math.abs(g.time-n.at):Infinity
    if(diff>grace || lane!==n.lane) {
      g.extra++
      judge(0,diff>grace?'等拍':'換線',award)
      return true
    }
    g.next++
    judge(diff<=.095?3:2,diff<=.095?'超準':'很好',award)
    return true
  }
  function tick(dt,award) {
    if(g.phase!=='playing')return false
    const old=g.time
    g.time=Math.min(g.duration,g.time+dt)
    while(g.next<notes.length && g.time>=notes[g.next].at+(music?grace:0)) {
      const hit=!music && notes[g.next].lane===g.lane
      judge(hit?2:0,hit?'接住':'漏接',award)
      g.next++
    }
    if(g.time>=g.duration)g.phase='over'
    return g.phase==='over' || Math.floor(old*30)!==Math.floor(g.time*30)
  }
  return Object.assign(g,{sequence,press,tick})
}
