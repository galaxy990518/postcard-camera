const swatches = ['#ff187e','#18ced0','#7061ff','#ff8718','#a1df33','#40a5ff','#ffe031','#ed72ff']
export const charms = [
  ['heart','心跳糖',0],['star','星芒',6],['butterfly','幻蝶',2],['moon','彎月',5],
  ['clover','四葉草',4],['flower','花火',7],['capsule','迷你膠囊',1],['dice','骰子',0],
  ['echo','啵頻',5],['soda','橘汽',3],['fluff','絨朵',0],
  ['photo-round','圓形相片',1],['photo-heart','心形相片',0],['photo-square','方形相片',2],
].map(([id,name,i])=>({id,name,colors:[swatches[i],...swatches.filter(c=>c!==swatches[i])]}))
export const chains = [
  {id:'silver',name:'銀鍊'}, {id:'beads',name:'珠珠'},
  {id:'stars',name:'星星珠'}, {id:'ribbon',name:'緞帶'},
]

// 公仔與 96px 小圖共用的輪廓和膠囊內的星星位置。
export const ear = [[.036,.094],[.143,.22],[.163,.105],[.152,.041]]
export const tie = [[.014,-.124],[.098,-.106],[.165,-.078],[.228,-.165],
  [.186,-.157],[.179,-.202],[.136,-.141],[.062,-.148]]
export const capsuleStars = [
  [-.036,.128,-.003,.043,'#ffb315',.17],
  [.057,.105,.012,.033,'#9654ff',-.33],
  [-.066,.056,.015,.031,'#06ccec',-.44],
  [.016,.057,.04,.039,'#ff348c',.49],
]

// 共用吊飾外輪廓。座標為正面，中心 (0,0)，向上為正。
export function outline(id) {
  const path=[]
  const point=(x,y)=>path.push([x,y])
  const polar=(count,radius)=>{
    for(let i=0;i<count;i++){
      const a=i/count*Math.PI*2, r=radius(a,i)
      point(r*Math.sin(a),r*Math.cos(a))
    }
  }
  if(id==='heart'||id==='photo-heart') {
    for(let i=0;i<56;i++) {
      const a=i*Math.PI/28
      point(Math.sin(a)**3,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2.4)/16)
    }
  } else if(id==='moon') {
    for(let i=0;i<=32;i++){
      const a=.98+i*(2*Math.PI-1.96)/32
      point(Math.cos(a),Math.sin(a))
    }
    for(let i=1;i<24;i++){
      const a=Math.PI*i/24
      point(.557-.89*Math.sin(a),-.83*Math.cos(a))
    }
  } else if(id==='star')polar(10,(_,i)=>i%2?.53:1)
  else if(id==='flower')polar(72,a=>.82+.17*Math.cos(6*a))
  else if(id==='clover')polar(96,a=>.745+.252*Math.cos(4*a)-.112*Math.cos(8*a))
  else if(id==='butterfly') {
    const wing=[[0,.46],[.12,.34],[.36,.61],[.77,.84],[.98,.81],[1,.6],[.93,.3],[.65,.02],[.82,-.35],[.72,-.68],[.48,-.78],[.22,-.64],[.09,-.37],[0,-.6]]
    return wing.concat(wing.slice(1,-1).reverse().map(([x,y])=>[-x,y]))
  } else if(id==='photo-square'||id==='dice') {
    for(let j=0;j<4;j++)for(let i=0;i<=6;i++){
      const a=(j+i/6)*Math.PI/2
      point((j<2?.64:-.64)+.21*Math.sin(a),(j===0||j===3?.64:-.64)+.21*Math.cos(a))
    }
  } else polar(48,()=>.95)
  return path
}

export function thumb(id,color) {
  const c=document.createElement('canvas')
  c.width=c.height=96
  const g=c.getContext('2d',{willReadFrequently:true})
  const tint=color||charms.find(v=>v.id===id)?.colors[0]||swatches[0]
  function oval(x,y,w,h,fill,angle=0){
    g.beginPath()
    g.ellipse(x,y,w,h,angle,0,Math.PI*2)
    g.fillStyle=fill
    g.fill()
  }
  function fill() {
    const grad=g.createLinearGradient(22,12,69,86)
    for(const [i,col] of ['#fff',tint,'#ffffff',tint,'#27195a'].entries())grad.addColorStop([0,.32,.39,.56,1][i],col)
    g.lineJoin='round'
    g.lineWidth=5
    g.strokeStyle='#4f497d'
    g.stroke()
    g.fillStyle=grad
    g.fill()
    g.lineWidth=2
    g.strokeStyle='#fbfdff'
    g.stroke()
  }
  if(id==='fluff'){
    g.translate(48,49)
    g.scale(192,-192)
    g.lineJoin='round'
    function piece(points,sign,base,edge){
      g.beginPath()
      for(const [x,y] of points)g.lineTo(sign*x,y)
      g.closePath()
      g.strokeStyle=edge;g.lineWidth=.017;g.stroke()
      g.fillStyle=base;g.fill()
    }
    for(const s of [-1,1]){
      piece(ear,s,tint,'#541744')
      piece([[.071,.096],[.137,.181],[.146,.071]],s,'#ffe3ef',tint)
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      oval(.159*Math.sin(a),.119*Math.cos(a)-.016,.061,.059,tint)
      oval(.157*Math.sin(a),.116*Math.cos(a)-.016,.051,.049,'#ffffff66')
    }
    oval(0,-.012,.145,.105,'#fff7f4')
    for(const s of [-1,1]){
      piece(tie,s,tint,'#671651')
      g.fillStyle='#291337';g.fillRect(s*.057-.015,-.017,.03,.033)
      g.fillStyle='#ff7fab';g.fillRect(s*.091-.017,-.046,.034,.015)
    }
    g.fillStyle='#291337'
    for(const i of [-1,0,1])g.fillRect(.014*i-.007,i?-.036:-.048,.014,.014)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5
      oval(.034*Math.sin(a),-.127+.034*Math.cos(a),.023,.023,'#4beaff')
    }
    oval(0,-.127,.023,.023,'#ffb315')
  } else if(id==='echo'||id==='soda'){
    if(id==='echo'){
      oval(48,16,7,7,tint)
      oval(48,24,2,7,'#364685')
      oval(48,51,45,10,tint)
    } else {
      for(const s of [-1,1])oval(48+s*10,19,16,7,'#00b7ae',s*-.55)
    }
    g.beginPath();g.arc(48,54,31,0,Math.PI*2);fill()
    oval(48,58,25,18,'#fff8f4')
    for(const s of [-1,1]){
      oval(48+s*11,55,3,5,'#241347')
      oval(48+s*16,62,4,2,'#ff6ba0')
      oval(48+s*12,81,8,5,tint)
    }
    oval(48,62,4,3,'#561442')
  } else if(id==='capsule'){
    g.translate(48,48);g.rotate(.22);g.translate(-48,-48)
    g.beginPath();g.roundRect(23,6,50,84,25)
    g.fillStyle='#d9f8ffd9';g.fill()
    g.lineWidth=2.5;g.strokeStyle='#65769e';g.stroke()
    const enamel=g.createLinearGradient(23,0,73,0)
    enamel.addColorStop(0,tint);enamel.addColorStop(.24,'#fff');enamel.addColorStop(.46,tint);enamel.addColorStop(1,tint)
    g.fillStyle=enamel;g.beginPath();g.roundRect(24,48,48,41,[0,0,24,24]);g.fill()
    for(const [x,y,,r,col,a] of capsuleStars){
      g.beginPath()
      for(const [u,v] of outline('star')){
        g.lineTo(48+210*(x+r*(u*Math.cos(a)-v*Math.sin(a))),48-210*(y+r*(v*Math.cos(a)+u*Math.sin(a))))
      }
      g.fillStyle=col;g.fill()
    }
    const band=g.createLinearGradient(21,0,75,0)
    band.addColorStop(0,'#8391ae');band.addColorStop(.4,'#e8edf6');band.addColorStop(1,'#8690aa')
    g.fillStyle=band;g.beginPath();g.roundRect(21,44,54,8,2);g.fill()
  } else {
    g.beginPath()
    for(const [x,y] of outline(id))g.lineTo(48+x*42,48-y*42)
    g.closePath();fill()
    if(id.startsWith('photo')){
      g.fillStyle='#fff';g.fillRect(30,38,36,26)
      oval(48,51,10,10,tint);oval(48,51,5,5,'#fff')
      g.fillRect(40,34,16,4)
    } else if(id==='dice') {
      for(const [x,y] of [[0,0],[1,1],[-1,-1],[1,-1],[-1,1]])oval(48+18*x,48+18*y,5,5,'#fff')
    } else if(id==='flower'||id==='clover')oval(48,48,11,11,'#ffed75')
    else if(id==='butterfly')oval(48,49,5,20,'#faffff')
  }
  return c
}
