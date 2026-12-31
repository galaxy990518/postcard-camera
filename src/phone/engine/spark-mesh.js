import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export const STAR = 0, HEART = 1, NOTE = 2, BUBBLE = 3, GLOW = 4, RING = 5, TRAIL = 6

function charms() {
  const star = new THREE.Shape(), heart = new THREE.Shape(), note = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5, r = i % 2 ? 0.49 : 0.94
    if (!i) star.moveTo(0, r)
    else star.lineTo(r * Math.sin(a), r * Math.cos(a))
  }
  heart.moveTo(0, -0.86)
  heart.bezierCurveTo(0.34, -0.55, 0.94, -0.17, 0.94, 0.27)
  heart.bezierCurveTo(0.94, 0.78, 0.4, 1.17, 0, 0.52)
  heart.bezierCurveTo(-0.4, 1.17, -0.94, 0.78, -0.94, 0.27)
  heart.bezierCurveTo(-0.94, -0.17, -0.34, -0.55, 0, -0.86)
  note.moveTo(-0.12, -0.4)
  note.lineTo(-0.12, 0.95)
  note.bezierCurveTo(0.16, 0.66, 0.86, 0.6, 0.57, -0.01)
  note.quadraticCurveTo(0.45, 0.28, 0.09, 0.33)
  note.lineTo(0.09, -0.55)
  note.bezierCurveTo(0.01, -1.08, -0.89, -1.09, -0.74, -0.62)
  note.quadraticCurveTo(-0.65, -0.3, -0.12, -0.4)

  // 每個模型用同一套小飾品。合成一份頂點，讓不同輪廓、泡泡和光暈同批繪製。
  const pieces = [star, heart, note].map(shape => new THREE.ExtrudeGeometry(shape, {
    depth: 0.2, bevelSize: 0.065, bevelThickness: 0.09, bevelSegments: 1, curveSegments: 5,
  }).translate(0, 0, -0.1))
  pieces.push(new THREE.SphereGeometry(1, 14, 10), new THREE.PlaneGeometry(2, 2))
  const parts = pieces.map((g, i) => {
    g.deleteAttribute('uv')
    const part = g.index ? g : mergeVertices(g)
    const tag = new Float32Array(part.attributes.position.count).fill(i)
    part.setAttribute('piece', new THREE.BufferAttribute(tag, 1))
    return part
  })
  return mergeGeometries(parts)
}

// 顏色直接用 sRGB，三支的色調映射、燈數與陰影品質不同也共用同一個程式。
const vertexShader = /* glsl */`
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
attribute vec3 position, normal;
attribute mat4 instanceMatrix;
attribute float piece, kind;
attribute vec4 paint;
varying vec4 dye;
varying vec3 n, p;
varying float style, bevel;
void main() {
  if (piece != min(kind, 4.0)) { gl_Position = vec4(2.,2.,2.,1.); return; }
  mat4 mv = modelViewMatrix * instanceMatrix;
  vec4 pos = mv * vec4(position,1.);
  if (kind == 4.) pos = mv[3] + vec4(position * length(mv[0].xyz), 0.);
  gl_Position = projectionMatrix * pos;
  n = normalize(mat3(mv) * normal);
  bevel = 1. - abs(normal.z);
  p = position;
  style = kind;
  dye = paint;
}`

const fragmentShader = /* glsl */`
precision highp float;
varying vec4 dye;
varying vec3 n, p;
varying float style, bevel;
void main() {
  vec3 c = dye.rgb, N = normalize(n);
  float alpha = dye.a, r = length(p.xy);
  if (style > 5.5) {
    alpha *= (1. - smoothstep(0.,1.,abs(p.y))) * smoothstep(-1.,0.85,p.x);
    c = mix(c, vec3(1.), smoothstep(0.,1.,p.x));
  } else if (style > 4.5) {
    float edge = abs(r - .83);
    c = mix(c, vec3(1.), 1. - smoothstep(.01,.09,edge));
    alpha *= 1. - smoothstep(.015,.15,edge);
  } else if (style > 3.5) {
    float flare = pow(max(0.,1. - abs(p.x*p.y)*26. - r), 2.);
    alpha *= min(1., 2.2*flare + 1.15*pow(max(0.,1.-r),2.));
    c = mix(c, vec3(1.), smoothstep(.05,.58,flare));
  } else if (style > 2.5) {
    float rim = pow(1.-abs(N.z), 1.4);
    vec3 film = .56 + .44*cos(vec3(0.,2.1,4.2) + N.y*4. + N.z*6.);
    float glint = smoothstep(.94,.98,dot(N,vec3(-.46,.5,.73))) +
                  smoothstep(.96,.99,dot(N,vec3(.59,-.65,.48)));
    c = mix(mix(c,film,.47),vec3(1.),min(1.,glint + rim*.42));
    alpha *= min(1.,.19 + rim*1.8 + glint);
  } else {
    // 斜邊反射銀色棚燈，透明漆面上留一道會隨著翻轉移動的高光。
    float rim = smoothstep(.03,.33,bevel);
    float band = .55 + .45*sin(11.*N.y + 4.*N.x);
    vec3 silver = mix(vec3(.21,.29,.49),vec3(1.),band);
    float shine = smoothstep(.82,1., dot(N,vec3(-.45,.53,.72)) + .17*p.y);
    float gleam = 1. - smoothstep(.015,.11,abs(p.y - .32*p.x - .47 + .32*N.x));
    vec3 face = c * (.94 + .18*p.y) + .3*pow(max(0.,p.y),2.) + .37*shine + .25*gleam;
    c = mix(face, silver, rim*.87);
    alpha *= .89 + .11*rim;
  }
  gl_FragColor = vec4(c, alpha);
}`

export function createSparkMesh(capacity) {
  const g = charms()
  g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage))
  const mat = new THREE.RawShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new THREE.InstancedMesh(g, mat, capacity)
  mesh.name = 'phone-sparks'
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.count = 0
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = 12
  mesh.raycast = () => {}
  return mesh
}
