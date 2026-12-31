import * as THREE from 'three'

// 三組泡泡貼紙共用圓頂材質。底圖的紅色區域由 instanceColor 換色。
function artwork(shape) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const g = canvas.getContext('2d', { willReadFrequently: true })
  g.translate(192, 192)
  g.scale(192, 192)
  const ink = '#2a164e', white = '#fffaff', foil = '#bafaff', tint = '#ff0000'
  function paint(fill, stroke, width) {
    if (fill) { g.fillStyle = fill; g.fill() }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke() }
  }
  function oval(x, y, rx, ry, ...style) {
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
    paint(...style)
  }
  function path(points, ...style) {
    g.beginPath()
    points.forEach(([x,y], i) => i ? g.lineTo(x,y) : g.moveTo(x,y))
    g.closePath()
    paint(...style)
  }
  function star(x, y, r) {
    path([[x,y-r],[x+r*.25,y-r*.24],[x+r*.8,y],[x+r*.25,y+r*.24],[x,y+r],[x-r*.25,y+r*.24],[x-r*.8,y],[x-r*.25,y-r*.24]], white)
  }
  g.fillStyle = white
  g.fillRect(-1,-1,2,2)
  if (shape === 'planet') {
    oval(0,0,.87,.87,tint,ink,.046)
    star(-.52,-.44,.16)
    star(.4,.5,.13)
    star(.05,-.65,.09)
    g.rotate(-.34)
    oval(0,0,.78,.17,null,ink,.14)
    oval(0,0,.78,.17,null,white,.063)
    oval(0,0,.445,.445,foil,ink,.055)
    oval(0,-.045,.41,.34,white)
    oval(-.14,-.19,.13,.07,tint)
    g.beginPath()
    g.ellipse(0,0,.78,.17,0,0,Math.PI)
    paint(null,ink,.14)
    paint(null,'#ffd633',.065)
  } else if (shape === 'bolt') {
    oval(0,0,.89,.86,ink)
    oval(0,0,.83,.8,tint)
    for (let i = -1; i <= 1; i++) path([[-.71,i*.22],[-.26,i*.22-.035],[-.3,i*.22+.065]],white)
    path([[.14,-.76],[-.33,.12],[-.055,.12],[-.21,.76],[.48,-.22],[.16,-.22],[.4,-.76]],'#ffeb37',ink,.095)
    star(.52,.29,.17)
  } else {
    const petals = []
    for (let i = 0; i < 180; i++) {
      const a = i * Math.PI / 90, r = .75 - .116 * Math.sin(5 * a)
      petals.push([Math.cos(a)*r, Math.sin(a)*r])
    }
    path(petals,tint,ink,.038)
    oval(0,0,.42,.42,'#ffde39',ink,.045)
    for (const s of [-1,1]) oval(.145*s,-.09,.046,.098,ink)
    g.beginPath()
    g.arc(0,0,.255,.33,Math.PI-.33)
    paint(null,ink,.047)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

const vertexShader = /* glsl */`
  varying vec3 normalW, eye, tint, local;
  varying vec2 st;
  #ifdef STONE
    attribute vec3 facet;
    varying vec3 cut;
  #endif
  void main(){
    mat4 m = modelMatrix * instanceMatrix;
    vec4 world = m * vec4(position,1.);
    normalW = normalize(mat3(m) * normal);
    eye = cameraPosition - world.xyz;
    local = position;
    st = uv;
    tint = instanceColor;
    #ifdef STONE
      cut = facet;
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

// 棚燈的亮窗與黑旗隨視角在每個切面移動。底座用同一個反射場，保留銀色稜線。
const fragmentShader = /* glsl */`
  varying vec3 normalW, eye, tint, local;
  varying vec2 st;
  #ifdef STONE
    varying vec3 cut;
  #elif defined(STICKER)
    uniform sampler2D art;
  #endif
  float studio(vec3 r) {
    float stripe = r.y + .32 * r.x;
    float light = .045 + .75 * smoothstep(-.18,.48,stripe);
    light += 1.85 * (1. - smoothstep(.1,.16,abs(stripe+.32)));
    light += 2.5 * (1. - smoothstep(.1,.15,abs(r.x+.52))) * smoothstep(-.1,.15,r.y);
    light += 1.4 * (1. - smoothstep(.03,.075,abs(r.x-.64)));
    return light;
  }
  void main() {
    vec3 n=normalize(normalW), v=normalize(eye), r=reflect(-v,n);
    float nv=clamp(dot(v,n),0.,1.), e=studio(r);
    vec3 chrome = vec3(.8,.88,1.) * e + .07 + .34 * pow(1.-nv,4.);
    vec3 col;
    #ifdef STONE
      vec3 dye = cut.z>1.5 ? vec3(.77,.88,1.) : cut.z>.5 ? mix(tint,vec3(.33,.045,.96),.53) : tint;
      float a = cut.y * 3. + cut.x * 2.15;
      float flash = .5 + .5*cos(a + dot(r,vec3(4.,6.,2.)));
      float reflection = studio(normalize(r + .39*vec3(cos(a),sin(a),0.)));
      float sparkle = pow(flash, 9.);
      float flank = smoothstep(.1,.43,local.z);
      vec3 inside = refract(-v,n,.617);
      vec3 foil = normalize(vec3(cos(a),sin(a),-1.1));
      vec3 bounce = reflect(inside,foil);
      float back = studio(bounce);
      vec3 film = .73 + .27*cos(vec3(.1,2.7,4.8)+bounce.y*5.+a);
      col = dye * (.12 + .19*flank + flash*.58 + reflection*.23 + .28*back);
      col *= mix(film,vec3(1.),.5);
      col += sqrt(dye) * (.035 + .34*sparkle);
      col += vec3(.87,.91,1.) * (.045*e + sparkle*.68 + .31*pow(1.-nv,3.));
      if (cut.x>3.5) col = mix(col, dye*.78+.04,.19);
      if (cut.x<.5) col = chrome * mix(.47,1.,smoothstep(-.02,.09,local.z));
    #elif defined(STICKER)
      vec3 printColor = texture2D(art,st).rgb;
      float key = max(0.,printColor.r - max(printColor.g,printColor.b));
      printColor += key * (tint - vec3(1.,0.,0.));
      float shine = pow(max(0.,dot(r,normalize(vec3(-.46,.54,.80)))),62.);
      col = printColor * (.58 + .5*nv + .15*n.y) + e*.042 + shine*.98;
      col = mix(col,chrome,.4*pow(1.-nv,2.));
      col *= .46+.54*smoothstep(.005,.1,local.z);
    #else
      col = chrome * tint + vec3(.05,.06,.1);
    #endif
    gl_FragColor = vec4(col,1.);
    #include <colorspace_fragment>
  }
`

export function finish(shape) {
  const stud = shape === 'stud', sticker = ['planet','flower','bolt'].includes(shape)
  // 在透明機殼之後畫，只做一次深度寫入，也不會在 transmission 預繪時重複計數。
  return new THREE.ShaderMaterial({
    defines: sticker ? { STICKER: 1 } : stud ? {} : { STONE: 1 },
    uniforms: sticker ? { art: { value: artwork(shape) } } : {},
    vertexShader, fragmentShader, transparent: true, toneMapped: false,
  })
}

export function shadow() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 p;
      void main(){
        p = position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      void main(){
        float a=1.-smoothstep(.54,1.,length(p-vec2(.045,-.07)));
        gl_FragColor=vec4(.07,.02,.15,a*.56);
      }`,
  })
}

export function glint() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      varying float lit;
      uniform float time;
      void main(){
        p=position.xy;
        mat4 m=modelMatrix*instanceMatrix;
        vec4 c=viewMatrix*m*vec4(-.33,.4,.42,1.);
        float s=length(m[0].xyz);
        vec3 n=normalize(mat3(viewMatrix)*m[2].xyz);
        float angle=dot(n,vec3(8.,6.,0.))+float(gl_InstanceID)*2.398+time*1.4;
        lit=pow(max(0.,cos(angle)),9.)*smoothstep(.12,.6,n.z);
        c.xy+=p*s*2.55;
        c.z+=.32*s;
        gl_Position=lit<.08?vec4(2.,2.,2.,1.):projectionMatrix*c;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float lit;
      void main(){
        vec2 d=abs(p);
        float rays=exp(-36.*d.x-3.6*d.y)+exp(-36.*d.y-3.6*d.x);
        float core=exp(-dot(d,d)*55.);
        gl_FragColor=vec4(1.,.96,.99,lit*(rays*1.45+core)*(1.-smoothstep(.55,1.,length(p))));
      }`,
  })
}
