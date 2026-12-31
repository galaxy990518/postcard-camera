// y2k 主題共用的打光：一間水藍的攝影棚，左上大柔光箱、右邊細長燈、下面反桃紅。背景的立體物件和 HELLO 都照這間，看起來才在同一個地方
// 顏色都是「螢幕上看到的顏色」，不是線性色
export const hex = (h) => `vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(',')})`
export const GLSL_ROOM = /* glsl */`
float lampBox(vec3 r, vec3 d, vec3 u, vec2 size, float soft){ vec3 v = cross(d, u); float k = dot(r, d), c = min(size.x, size.y) * .5; vec2 q = abs(vec2(dot(r, v), dot(r, u)) / max(k, .05)) - size + c; return k > 0. ? 1. - smoothstep(0., soft, length(max(q, 0.)) - c) : 0.; }
float lamps(vec3 r, float soft){ vec3 a = normalize(vec3(-.46, .62, .64)), b = normalize(vec3(.84, .18, .5)); return max(lampBox(r, a, normalize(vec3(.2, .8, -.55) - a * dot(vec3(.2, .8, -.55), a)), vec2(.46, .2), soft), .85 * lampBox(r, b, normalize(vec3(-.1, 1., -.2) - b * dot(vec3(-.1, 1., -.2), b)), vec2(.06, .7), soft)); }
vec3 room(vec3 r){ // 銳利的反射，鉻用
  float y = r.y + .07 * sin(r.x * 3.1 + r.z * 1.7), w = max(fwidth(y), .004);
  vec3 up = mix(${hex('#ffffff')}, ${hex('#9be6ff')}, smoothstep(.02, .22, y)); up = mix(up, ${hex('#2a9dff')}, smoothstep(.2, .55, y)); up = mix(up, ${hex('#e6f8ff')}, smoothstep(.62, .9, y));
  vec3 dn = mix(${hex('#2b2750')}, ${hex('#8d86b8')}, smoothstep(.0, .2, -y)); dn = mix(dn, ${hex('#ff5fae')}, smoothstep(.16, .42, -y)); dn = mix(dn, ${hex('#ffe0ee')}, smoothstep(.5, .8, -y));
  return mix(dn, up, smoothstep(-w, w, y)) + lamps(r, .06); }
vec3 satin(vec3 r){ // 霧面銀漆：同一間房間，但糊開，留住灰階才像銀
  float y = r.y + .06 * sin(r.x * 2.6); vec3 c = mix(${hex('#8a86a6')}, ${hex('#eceaf4')}, smoothstep(-.4, .45, y)); c = mix(c, ${hex('#5f5a80')}, .62 * exp(-pow((y + .1) / .15, 2.)));
  c = mix(c, ${hex('#a9dcff')}, .34 * smoothstep(.2, .75, y)); c = mix(c, ${hex('#ff8fc4')}, .5 * smoothstep(-.22, -.8, y)); return c + lamps(r, .5) * .34; }
`
