// 一格一格畫的三種身體，共用表情與腳步。原點在兩眼中間。
const bodies = {
  a: [
    '.......#######.......',
    '.....##ooooooo##.....',
    '....#oo##ooo##oo#....',
    '...#ooooooooooooo#...',
    '....####.....####....',
    '..##ooooooooooooo##..',
    '.#o#ooooooooooooo#o#.',
    '.#o#ooooooooooooo#o#.',
    '.#o#ooooooooooooo#o#.',
    '..##ooooooooooooo##..',
    '...#ooooooooooooo#...',
    '.###ooooooooooooo###.',
    '....####.....####....',
    '.##ooooo#####ooooo##.',
    '...#####ooooo#####...',
    '........#####........',
  ],
  b: [
    '.........###.........',
    '.......##***##.......',
    '......#*oo****#......',
    '.....#**o******#.....',
    '....#**oooooo***#....',
    '...#*oooooooooo**#...',
    '...#ooooooooooooo#...',
    '..#+ooooooooooooo+#..',
    '..#+ooooooooooooo+#..',
    '..#+ooooooooooooo+#..',
    '.#++ooooooooooooo++#.',
    '#++++ooooooooooo++++#',
    '#oo+++ooo***ooo+++oo#',
    '.##++++++***++++++##.',
    '...#oo++#+++#++oo#...',
    '....####.###.####....',
  ],
  c: [
    '....###.......###....',
    '...#o**#..#..#**o#...',
    '...#o***##b##***o#...',
    '.###+**+++++++**+###.',
    '#oo+++++++++++++++oo#',
    '#++*++ooooooooo++*++#',
    '.#*++ooooooooooo++*#.',
    '..#+ooooooooooooo+#..',
    '.##+ooooooooooooo+##.',
    '#o++ooooooooooooo++o#',
    '#+++ooooooooooooo+++#',
    '.#*++ooooooooooo++*#.',
    '..##++ooooboooo++##..',
    '...#**+++#b#+++**#...',
    '...#+oo+#...#+oo+#...',
    '....####.....####....',
  ],
}

export function heart(p,x,y,color) {
  p.rect(x-2,y-2,2,1,color)
  p.rect(x+1,y-2,2,1,color)
  for(let i=0;i<4;i++) p.rect(x-3+i,y+i-1,7-2*i,1,color)
}

export function sprite(p,t,x,y,pet,face,frame,scale=1) {
  const {ink,bg,hot,mid,id} = t
  const colors = { '#':ink, o:bg, '*':hot, '+':mid, b:t.blue || bg }
  const phase = frame%4, stride = face==='walk' ? phase%2 : 0
  const lift = face==='joy' ? [0,1,2,1][phase] : stride
  const g = p.g
  g.save()
  g.translate(Math.round(x),Math.round(y-lift*scale))
  if (face==='roll') g.rotate(phase*Math.PI/2)
  g.scale(scale,scale)
  const r = (x,y,w,h,c=ink)=>p.rect(x,y,w,h,c)
  const dot = (x,y,c=ink)=>p.dot(x,y,c)
  // 成長後，啵頻伸出收訊翼，橘汽長出橘葉，絨朵抽出彩帶。
  if (pet.level>=2) {
    for (const sign of [-1,1]) {
      if (id==='a') {
        for(let i=0;i<4;i++) r(sign*(9+i),-2-i,1,6-i)
        dot(sign*11,-2,bg)
      } else if (id==='b') {
        for(let i=1;i<7;i++) {
          const h=Math.min(i,7-i)
          r(sign*i,-7-i/2-h,1,h+2)
          r(sign*i,-7-i/2-h+1,1,h,mid)
        }
      } else {
        for(let i=0;i<5;i++) {
          r(sign*(8+i),3+i,1,4)
          r(sign*(8+i),4+i,1,2,hot)
        }
      }
    }
  }
  for(const sign of [-1,1]) r(sign*4-1,6,3,face==='sleep'?1:3+(stride && sign===1 ? 1:0))
  bodies[id].forEach((row,j)=>{
    for(let i=0;i<row.length;i++) if(colors[row[i]]) dot(i-10,j-8,colors[row[i]])
  })
  if(id==='a') {
    r(-1,-11,1,4)
    r(-2,-11,3,2)
    dot(-1,-10,bg)
  }
  if(id==='b' && pet.level===1) {
    r(1,-10,3,3,mid)
    dot(2,-9,bg)
  }
  if(pet.level===3) {
    if(id==='a') {
      r(-6,-11,12,1)
      r(-6,-10,1,2)
      r(5,-10,1,2)
      r(-5,-8,10,1)
    } else if(id==='b') {
      for (const i of [-10,8]) {
        p.frame(i,-8,4,4,mid)
        dot(i+2,-7,hot)
        dot(i+3,-10,mid)
      }
    } else {
      heart(p,0,-9,ink)
      r(-1,-9,3,1,hot)
      dot(0,-8,hot)
    }
  }
  const sleeping = face==='sleep'
  for (const s of [-1,1]) {
    const ex=s*4, ey=face==='look' ? -2:-1
    if(sleeping || face==='shy') {
      r(ex-1,0,3,1)
      dot(ex+s,-1)
    } else if(face==='joy' || face==='eat') {
      r(ex-1,-1,3,1)
      dot(ex-1,0)
      dot(ex+1,0)
    } else {
      r(ex-1,ey,2,id==='a'?2:3)
      if(id!=='a') dot(ex-1,ey,bg)
    }
    if(!sleeping) {
      const blush = face==='shy' ? 3:2
      r(s*5-1,2,blush,1,hot)
      if(face==='shy') r(s*5,3,2,1,hot)
    }
  }
  if(sleeping) dot(0,2)
  else if(face==='eat' || face==='joy') {
    r(-2,1,5,2)
    r(-1,3,3,1)
    r(-1,2,3,1,id==='a'?bg:hot)
  } else {
    dot(-1,1)
    dot(1,1)
    dot(0,2)
  }
  g.restore()
}

export function snooze(p,x,y,color) {
  p.rect(x,y,5,1,color)
  p.rect(x,y+4,5,1,color)
  for(let i=1;i<=3;i++)p.dot(x+4-i,y+i,color)
}
