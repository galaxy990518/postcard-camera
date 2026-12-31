import * as THREE from 'three'
import { factoryLook, hexOf, patchLook } from './palettes.js'
import { createPad } from './pad.js'

// 一個通道包含 sRGB 與上色比例。比例為 0 直接走原始材質；快速重選時從當下的顏色接續。
function channel() {
  const value = new THREE.Vector4(0, 0, 0, 0), start = value.clone(), end = value.clone()
  return {
    value,
    aim(hex) {
      start.copy(value)
      if (hex) {
        const rgb = parseInt(hex.slice(1), 16)
        end.set((rgb >> 16) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255, 1)
        if (!start.w) start.copy(end).setW(0)
      } else end.copy(value).setW(0)
    },
    step(t) { value.lerpVectors(start, end, t) },
  }
}

export function createLook() {
  const body = channel(), accent = channel(), keys = channel()
  let look = { ...factoryLook }, age = 1
  const uniforms = { pcBody: body, pcAccent: accent, pcKeys: keys, pcPad: { value: 0 } }
  return {
    uniforms,
    revision: 0,
    get value() { return { ...look } },
    set(patch) {
      look = patchLook(look, patch)
      body.aim(hexOf(look.body))
      accent.aim(hexOf(look.accent))
      keys.aim(hexOf(look.keys))
      uniforms.pcPad.value = look.nav === 'round' ? 0 : 1
      age = 0
      return look.nav
    },
    update(dt) {
      if (age >= 0.3) return
      age = Math.min(0.3, age + dt)
      this.revision++
      const t = THREE.MathUtils.smoothstep(age, 0, 0.3)
      body.step(t); accent.step(t); keys.step(t)
    },
  }
}

// 漆面在物理光照前換顏料。圖案、背光和按鍵另外取印刷遮罩，讓深淺配色都讀得到字。
const helpers = /* glsl */`
uniform vec4 pcBody, pcAccent, pcKeys;
uniform float pcPad;
uniform vec3 pcDefault;
float pcLuma(vec3 c) { return dot(c, vec3(.24,.66,.10)); }
vec3 pcInk(vec3 c) { return pcLuma(c) < .51 ? vec3(1.,.99,.96) : vec3(.032,.041,.115); }
vec3 pcPaint(vec3 lit, vec3 dye) {
  float l = pcLuma(lit);
  float pearl = smoothstep(.91,1.,l);
  return dye * (.09 + .88*l) + .24*pearl*(1.-dye) + .105*(lit-l) + .04*l;
}
vec3 pcGlass(vec3 lit, vec3 dye) {
  float v = max(lit.r,max(lit.g,lit.b)), w = min(lit.r,min(lit.g,lit.b));
  return mix(dye * v + .08*w, vec3(v), smoothstep(.32,1.,w));
}
`

const lacquer = /* glsl */`
if (pcBody.a > 0.) {
  vec3 pcView = normalize(vViewPosition);
  float pcSide = 1. - abs(dot(normal,pcView));
  vec3 pcRay = reflect(-pcView,normal);
  float pcStripe = pcRay.y + .46*pcRay.x;
  float pcBand = 1. - smoothstep(.025,.32,abs(pcStripe-.31));
  vec3 pcTint = pcBody.rgb * pcBody.rgb;
  vec3 pcPearl = mix(pcTint, pcTint.gbr, .23*smoothstep(.08,.73,pcSide));
  vec3 pcCoat = pcPearl * (.85 + .33*pcRay.y) + .014;
  diffuseColor.rgb *= mix(vec3(1.), pcCoat, pcBody.a);
  totalEmissiveRadiance *= mix(vec3(1.), pcPearl + .05, pcBody.a);
  totalEmissiveRadiance += pcBody.a*(.18*pcBand + .42*pcSide*pcSide)*(.38 + pcPearl);
}
`
const pigment = /* glsl */`
if(pcAccent.a > 0.) {
  vec3 pcTint = pcAccent.rgb * pcAccent.rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, pcTint, pcAccent.a);
  totalEmissiveRadiance = mix(totalEmissiveRadiance, pcTint*length(totalEmissiveRadiance), pcAccent.a);
}
`

const finishes = {
  arrow: 'if(pcPad>0. || pcAccent.a>0.) rgb=mix(rgb,pcInk(mix(pcDefault,pcAccent.rgb,pcAccent.a)),max(pcPad,pcAccent.a));',
  edge: 'if(pcBody.a>0.) rgb=mix(rgb,pcPaint(rgb,pcBody.rgb)*.62,pcBody.a);',
  accent: 'if(pcAccent.a>0.) rgb=mix(rgb,pcGlass(rgb,pcAccent.rgb),pcAccent.a);',
  circuit: `if(pcAccent.a+pcBody.a>0.){
    vec3 pcb=mix(rgb,vec3(max(rgb.g,rgb.b)),pcBody.a*.88);
    float line=smoothstep(.24,.70,texture2D(map,vMapUv).r);
    rgb=mix(pcb,pcGlass(rgb,pcAccent.rgb),pcAccent.a*(.15+.85*line));
  }`,
  window: 'if(pcAccent.a>0.) rgb=mix(rgb,pcGlass(rgb,pcAccent.rgb),pcAccent.a);',
  shell: 'if(pcBody.a>0.) rgb=mix(rgb,pcGlass(rgb,pcBody.rgb*.89+.11),pcBody.a);',
  label: 'if(pcKeys.a>0. && rgb.r<.75) rgb=mix(rgb,pcInk(pcKeys.rgb),pcKeys.a);',
  ink: `if(pcBody.a+pcAccent.a>0.){
    float l=pcLuma(rgb), chroma=max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b));
    vec3 paper=mix(vec3(.93),pcBody.rgb,pcBody.a);
    vec3 ink=pcInk(paper);
    float mask=smoothstep(.16,.46,chroma);
    vec3 logo=mix(rgb,pcAccent.rgb,pcAccent.a);
    float contrast=1.-smoothstep(.12,.38,abs(pcLuma(logo)-pcLuma(paper)));
    logo=mix(logo,ink,.65*contrast*pcBody.a);
    rgb=mix(mix(rgb,ink,pcBody.a*(1.-smoothstep(.38,.58,l))),logo,mask);
  }`,
  pad: `if(pcAccent.a+pcPad>0.){
    vec3 dye=mix(pcDefault,pcAccent.rgb,pcAccent.a);
    vec3 reflection=reflect(-normalize(vViewPosition),normal);
    float stripe=1.-smoothstep(.03,.24,abs(reflection.x+.5*reflection.y+.26));
    vec3 face=dye*(.74+.29*reflection.y)+.12*rgb+.46*stripe+.24*smoothstep(.25,.85,reflection.y);
    rgb=mix(rgb,face,max(pcPad,pcAccent.a)*(1.-keyPulse));
  }`,
  center: `if(pcPad>0.) rgb=mix(rgb,vec3(.89,.945,1.)*(.43+.69*max(rgb.r,max(rgb.g,rgb.b))),.86*(1.-keyPulse));
    else if(pcAccent.a>0.) rgb=mix(rgb,pcGlass(rgb,pcAccent.rgb),pcAccent.a*(1.-keyPulse));`,
  numeric: `if(pcKeys.a>0.){
    vec3 cap=pcPaint(rgb,pcKeys.rgb);
    float rim=1.-abs(dot(normal,normalize(vViewPosition)));
    cap *= .99-.32*smoothstep(.035,.47,rim);
    cap += .26*smoothstep(.34,.9,rim);
    #ifdef USE_MAP
      float paper=texture2D(map,vMapUv).g;
      cap=mix(pcInk(pcKeys.rgb),cap,smoothstep(.055,.93,paper));
    #endif
    rgb=mix(rgb,cap,pcKeys.a*(1.-keyPulse));
  }`,
}

// 材質只在組裝時接一次。乙的材質會跨畫質重用，拆除時還原掛鉤。
function coat(material, role, uniforms) {
  const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey
  const base = material.customProgramCacheKey()
  material.customProgramCacheKey = () => base + '/finish/' + role
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    // 造型盤的凹口較深，把四個箭頭收進鍵面內，射線仍使用原座標。
    if (role === 'arrow') {
      shader.vertexShader = 'uniform float pcPad;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nif(pcPad>0.) { transformed.xy *= vec2(.755,.77); transformed.z += .003; }')
    }
    if (role === 'body' || role === 'accent' && material.isMeshStandardMaterial) {
      const mark = role === 'body' ? '#include <lights_physical_fragment>' : '#include <emissivemap_fragment>'
      shader.fragmentShader = helpers + shader.fragmentShader.replace(mark, (role === 'body' ? lacquer : pigment) + mark)
      return
    }
    const mark = '#include <colorspace_fragment>'
    shader.fragmentShader = helpers + shader.fragmentShader.replace(mark, mark + `
    {
      vec3 rgb=gl_FragColor.rgb;
      ${finishes[role]}
      gl_FragColor.rgb=rgb;
    }`)
  }
  return () => {
    material.onBeforeCompile = compile
    material.customProgramCacheKey = cacheKey
  }
}

export function dress(model, controls, look, id) {
  const roles = new Map(), finish = model.finish
  const original = controls.tint.clone(), tint = new THREE.Color()
  const uniforms = { ...look.uniforms, pcDefault: { value: original.clone().convertLinearToSRGB() } }
  let top
  if (finish) {
    for (const [role, list] of Object.entries(finish)) {
      if (Array.isArray(list)) for (const mat of list) roles.set(mat, role)
    }
    model.group.traverse(o => {
      const source = controls.sources.get(o.material)
      if (finish.arrow && (source ?? o.material) === finish.arrow && o.parent === model.keys.up.object) {
        roles.set(o.material, 'arrow')
        return
      }
      if (!source) return
      const part = o.userData.part
      if (part === 'key:nav' && source === finish.pad) {
        top = o
        roles.set(o.material, 'pad')
      } else if (part === 'key:ok' && id !== 'c') roles.set(o.material, 'center')
      else if (/^key:[0-9*#]$/.test(part)) roles.set(o.material, 'numeric')
      else if (roles.has(source)) roles.set(o.material, roles.get(source))
    })
  }
  const restore = [...roles].map(([m, role]) => coat(m, role, uniforms))
  const pad = top && createPad(top, finish.chrome, id)
  const spark = new THREE.Color(), colors = []
  let last = -1
  return {
    colors,
    nav(name) { pad?.set(name) },
    update() {
      if (last === look.revision) return
      last = look.revision
      const { x, y, z, w } = uniforms.pcAccent.value
      const color = tint.setRGB(x, y, z, THREE.SRGBColorSpace).getHex()
      controls.tint.copy(original).lerp(tint, w)
      colors.length = 0
      if (w) {
        colors.push(color, spark.copy(tint).offsetHSL(0.055, 0, 0.18).getHex(), spark.copy(tint).offsetHSL(-0.06, 0, -0.08).getHex())
      }
    },
    dispose() {
      pad?.dispose()
      for (const undo of restore) undo()
    },
  }
}
