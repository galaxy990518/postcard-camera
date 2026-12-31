import * as THREE from 'three'
import { shape } from './jewels.js'

// 每節都沿用原物理節點，珠串內有連續的銀線，緞帶由有厚度的帶芯和兩道滾邊組成。
export function strand(style,color,n,silver) {
  const root=new THREE.Group(), parts=[]
  const tone=new THREE.MeshStandardMaterial({color,envMap:silver.envMap,roughness:.22,metalness:.25,emissive:color,emissiveIntensity:.12})
  const ribbon=style==='ribbon'
  const split=style==='stars'
  function part(geometry,material,count=n) {
    const mesh=new THREE.InstancedMesh(geometry,material,count)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled=false
    root.add(mesh)
    parts.push(mesh)
    return mesh
  }
  const wire=part(new THREE.CylinderGeometry(.012,.012,.089,7),silver)
  const ends=part(new THREE.TorusGeometry(.036,.009,6,16).scale(.77,1.45,1),silver,2)
  let beads,stars,edge,bow
  if(ribbon) {
    beads=part(new THREE.BoxGeometry(.081,.092,.018),tone)
    edge=part(new THREE.BoxGeometry(.008,.092,.021),silver,2*n)
    bow=new THREE.Group()
    const loop=new THREE.TorusGeometry(.039,.011,7,20)
    const knot=new THREE.Mesh(new THREE.SphereGeometry(.028,12,8),silver)
    knot.position.z=.039
    bow.add(knot)
    for(const sign of [-1,1]) {
      const wing=new THREE.Mesh(loop,tone)
      wing.scale.set(1.42,.66,1.42)
      wing.position.set(.058*sign,.021,.027)
      wing.rotation.z=.36*sign
      bow.add(wing)
    }
    root.add(bow)
  } else {
    beads=part(new THREE.SphereGeometry(split?.031:.044,12,8),tone,split?Math.floor(n/2):n)
    if(split)stars=part(new THREE.ExtrudeGeometry(shape('star',.061),{
      depth:.021,bevelSize:.008,bevelThickness:.009,bevelSegments:2,
    }).translate(0,0,-.0105),tone,Math.ceil(n/2))
    for(const item of [beads,stars])if(item) {
      for(let i=0;i<item.count;i++)item.setColorAt(i,new THREE.Color(i%3===1?'#ffb9ea':'#ffffff'))
    }
  }
  const m=new THREE.Matrix4(), shift=new THREE.Matrix4()
  function place(i,matrix) {
    wire.setMatrixAt(i,matrix)
    if(i===0 || i===n-1)ends.setMatrixAt(i===0?0:1,matrix)
    if(split) {
      if(i%2)beads.setMatrixAt(i>>1,matrix)
      else stars.setMatrixAt(i>>1,matrix)
    } else beads.setMatrixAt(i,matrix)
    if(ribbon)for(let j=0;j<2;j++) {
      m.multiplyMatrices(matrix,shift.makeTranslation(j?.037:-.037,0,0))
      edge.setMatrixAt(2*i+j,m)
    }
    if(bow && i===n-1)matrix.decompose(bow.position,bow.quaternion,bow.scale)
    if(i===n-1)for(const item of parts)item.instanceMatrix.needsUpdate=true
  }
  return {root,place}
}
