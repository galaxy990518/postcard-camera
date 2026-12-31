import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { gel } from '../../y2k/materials.js'
import { outline,thumb,ear,tie,capsuleStars } from './index.js'

const TAU=Math.PI*2
export function shape(id,r) {
  return new THREE.Shape(outline(id).map(([x,y])=>new THREE.Vector2(r*x,r*y)))
}
function cut(id,r,depth,bevel,detail) {
  return new THREE.ExtrudeGeometry(shape(id,r),{
    depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:detail,curveSegments:4,
  }).translate(0,0,-depth/2)
}
export function release(root,shared) {
  const materials=new Set(), geometries=new Set()
  root.removeFromParent()
  root.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.geometry)geometries.add(o.geometry)
    if(o.material && o.material!==shared)materials.add(o.material)
  })
  geometries.forEach(g=>g.dispose())
  materials.forEach(m=>{m.map?.dispose();m.dispose()})
}

// 將照片置中裁成正方形。前後各有自己的 UV，翻轉後字仍然正向。
function insert(id,photo,tint,r,add) {
  const source=photo?.width && photo?.height ? photo : thumb(id,tint)
  const map=new THREE.CanvasTexture(source)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  const ink=new THREE.MeshBasicMaterial({map,toneMapped:false})
  const size=Math.min(source.width,source.height)
  const geo=new THREE.ShapeGeometry(shape(id,r))
  geo.computeBoundingBox()
  const span=geo.boundingBox.getSize(new THREE.Vector3()), center=geo.boundingBox.getCenter(new THREE.Vector3())
  const pos=geo.attributes.position, uv=geo.attributes.uv
  const k=size/Math.max(span.x,span.y)
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(pos.getX(i)-center.x)*k/source.width,.5+(pos.getY(i)-center.y)*k/source.height)
  add(geo,ink,0,0,.004)
  add(geo,ink,0,0,-.004).rotation.y=Math.PI
}

export function jewel(id,color,photo,quality,silver) {
  const root=new THREE.Group(), detail=quality==='low'?2:3
  const cache=new Map()
  const enamel=(tone,metalness=.16)=>{
    if(!cache.has(tone))cache.set(tone,new THREE.MeshStandardMaterial({
      envMap:silver.envMap,color:tone,metalness,roughness:.19,emissive:tone,emissiveIntensity:.09,
    }))
    return cache.get(tone)
  }
  const add=(geom,mat,x=0,y=0,z=0)=>{
    const mesh=new THREE.Mesh(geom,mat)
    mesh.position.set(x,y,z)
    root.add(mesh)
    return mesh
  }
  const orb=new THREE.SphereGeometry(1,detail*6,detail*4)
  function bead(mat,x,y,z,rx,ry=rx,rz=rx,angle=0){
    const o=add(orb,mat,x,y,z)
    o.scale.set(rx,ry,rz)
    o.rotation.z=angle
    return o
  }
  const paint=enamel(color), milk=enamel('#fff6ec'), ink=enamel('#201139')
  const hoop=(r,d,x,y,z,mat=silver)=>add(new THREE.TorusGeometry(r,d,7,24),mat,x,y,z)
  // Ø 0.048 的穿孔與側向扣環互鎖；扣環上弧套進最後一節鍊子。
  hoop(.033,.009,0,.241,0)
  hoop(.053,.011,0,.294,0).rotation.y=Math.PI/2
  const stem=bottom=>add(new THREE.CylinderGeometry(.013,.018,.217-bottom,12),silver,0,(.217+bottom)/2)
  const gem=(x,y,z,r=.025,mat=milk)=>bead(mat,x,y,z,r,r,.014)
  const sides=[-1,1]
  const gold=enamel('#ffb52a',.35)
  if(id==='dice') {
    stem(.15)
    const box=add(new RoundedBoxGeometry(.319,.319,.319,detail,.052),paint)
    box.rotation.set(-.22,.32,-.19)
    const patterns=[[0],[1,9],[1,0,9],[1,3,7,9],[1,3,0,7,9],[1,3,4,6,7,9]]
    const axes=[[0,0],[0,Math.PI/2],[-Math.PI/2,0],[Math.PI/2,0],[0,-Math.PI/2],[0,Math.PI]]
    for(let i=0;i<6;i++){
      const face=new THREE.Group()
      face.rotation.set(...axes[i],0)
      box.add(face)
      for(const n of patterns[[4,0,2,3,5,1][i]]){
        const pip=bead(milk,n?((n-1)%3-1)*.083:0,n?(Math.floor((n-1)/3)-1)*.083:0,.157,.024,.024,.008)
        face.add(pip)
      }
    }
  } else if(id==='capsule') {
    stem(.18)
    const candy=new THREE.Group()
    // 上下殼共用連續弧面，透明半邊沒有封口面擋住裡面的立體星星。
    const curve=[new THREE.Vector2(.12,0)]
    for(let i=0;i<=12;i++) {
      const a=Math.PI*i/24
      curve.push(new THREE.Vector2(.12*Math.cos(a),.08+.12*Math.sin(a)))
    }
    const half=new THREE.LatheGeometry(curve,32)
    const clear=gel('#c5f4ff',{alpha:.14,glow:.72,deep:.44})
    clear.envMap=silver.envMap
    clear.depthWrite=false
    clear.side=THREE.DoubleSide
    const dome=add(half,clear)
    dome.renderOrder=5
    const satin=silver.clone()
    satin.color.set('#a7b2c5')
    satin.roughness=.56
    satin.metalness=.67
    const band=new THREE.LatheGeometry([[0,-.017],[.119,-.017],[.124,-.014],[.124,.014],[.119,.017],[0,.017]]
      .map(([x,y])=>new THREE.Vector2(x,y)),32)
    candy.add(dome,add(half,paint).rotateX(Math.PI),add(band,satin))
    for(const [x,y,z,r,tone,angle] of capsuleStars){
      const star=add(cut('star',r,.011,.003,2),enamel(tone),x,y,z)
      star.rotation.set(angle*.4,-angle,angle)
      candy.add(star)
    }
    root.add(candy)
    candy.rotation.z=-.22
  } else if(id==='fluff') {
    stem(.12)
    const fur=enamel(new THREE.Color(color).lerp(new THREE.Color('#fff5fe'),.39))
    fur.roughness=.43
    const aqua=enamel('#4beaff')
    // 把每束毛的根部埋進橢圓絨芯，背面也留一圈起伏。尖耳和彩帶沿用縮圖輪廓。
    bead(fur,0,-.016,0,.187,.146,.113)
    for(let i=0;i<12;i++){
      const a=TAU*i/12
      bead(fur,.154*Math.sin(a),.115*Math.cos(a)-.016,.007,.062,.06,.081,-a)
    }
    function piece(points,s,mat,z,depth,bevel){
      const contour=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(s*x,y)))
      add(new THREE.ExtrudeGeometry(contour,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:detail}),mat,0,0,z)
    }
    bead(milk,0,-.012,.083,.15,.107,.069)
    const pixel=new THREE.BoxGeometry(.014,.014,.018)
    const eye=new THREE.BoxGeometry(.029,.032,.02)
    for(const s of sides) {
      piece(ear,s,paint,-.031,.074,.009)
      piece([[.071,.096],[.137,.181],[.146,.071]],s,milk,.052,.003,.002)
      piece(tie,s,paint,.069,.021,.004)
      add(eye,ink,s*.057,0,.145).rotation.y=s*.19
      bead(enamel('#ff7fab'),s*.091,-.039,.13,.02,.009,.011).rotation.y=s*.36
      add(pixel,ink,s*.014,-.029,.148)
    }
    add(pixel,ink,0,-.041,.146)
    for(let i=0;i<5;i++){
      const a=TAU*i/5
      bead(aqua,.033*Math.sin(a),-.127+.033*Math.cos(a),.115,.023,.026,.019,-a)
    }
    gem(0,-.127,.135,.022,gold)
  } else if(id==='echo'||id==='soda'){
    const echo=id==='echo'
    stem(echo?.12:.15)
    for(const s of sides) {
      bead(paint,s*.076,-.145,.016,.05,.044,.059,-s*.25)
      if(echo) {
        bead(silver,s*.155,0,0,.046,.082,.056)
        bead(paint,s*.19,0,0,.026,.053,.044)
        bead(silver,s*.184,-.062,0,.09,.027,.056,s*.58)
      } else {
        bead(enamel('#00ccb0'),s*.055,.15,0,.08,.039,.04,s*.51)
        bead(paint,s*.15,-.074,0,.077,.042,.059,-s*.2)
      }
    }
    if(echo) {
      bead(silver,0,.007,0,.169,.143,.13)
      bead(paint,0,.158,0,.042)
      hoop(.123,.011,0,.143,0).rotation.x=1.39
    } else {
      bead(paint,0,-.003,0,.164,.16,.134)
      bead(enamel('#00c8c9'),0,-.099,.002,.17,.061,.122)
      bead(gold,0,-.113,.125,.026)
      gem(-.06,.111,.091,.019)
    }
    bead(echo?paint:milk,0,-.012,.084,.15,.101,.073)
    for(const s of sides){
      bead(ink,.062*s,-.002,.151,.015,.025,.009)
      gem(.062*s-.004,.008,.155,.005)
      bead(enamel('#ff678d'),.092*s,-.04,.137,.023,.012,.009)
    }
    bead(ink,0,-.041,.156,.018,.013,.006)
    bead(enamel('#ff678d'),0,-.047,.16,.009,.006,.004)
  } else {
    const badge=id.startsWith('photo-')
    const r=id==='photo-square'?.222:.204
    const top={heart:.085,'photo-heart':.085,star:.193,moon:.177,butterfly:.075,flower:.177,clover:.17}[id]??.178
    stem(top)
    if(badge){
      const fr=shape(id,r)
      const hole=new THREE.Path(shape(id,r-.02).getPoints())
      fr.holes.push(hole)
      add(new THREE.ExtrudeGeometry(fr,{depth:.045,bevelSize:.004,bevelThickness:.005,bevelSegments:2}).translate(0,0,-.0225),paint)
      insert(id,photo,color,r-.018,add)
    } else {
      add(cut(id,r-.015,.054,.019,detail),paint)
      for(const s of sides) {
        add(cut(id,r*.75,.009,.005,1),silver,0,0,.046*s)
        add(cut(id,r*.66,.008,.005,1),paint,0,0,.056*s)
      }
    }
    const glass=gel(badge?'#eafaff':color,{alpha:badge?.09:.23,glow:.72,deep:.44})
    glass.envMap=silver.envMap
    glass.depthWrite=false
    glass.side=THREE.DoubleSide
    add(cut(id,r,.065,.022,detail),glass).renderOrder=5
    if(id==='flower'||id==='clover') {
      for(const s of sides) {
        const r=id==='clover'?.04:.069
        bead(gold,0,0,s*.069,r,r,.032)
        if(id==='clover')for(let i=0;i<4;i++){
          const a=i*Math.PI/2
          bead(milk,.069*Math.sin(a),.069*Math.cos(a),s*.066,.006,.034,.006,-a)
        }
      }
    } else if(id==='butterfly') {
      bead(silver,0,0,.069,.028,.114,.024)
      for(const s of sides) {
        gem(.108*s,.078,.069,.023)
        gem(.081*s,-.068,.069,.016,gold)
      }
    } else if(id==='moon') {
      add(cut('star',.064,.021,.006,2),gold,.053,.043,.008)
      add(new THREE.CylinderGeometry(.005,.005,.133,8),silver,.053,.122,0)
      gem(-.141,-.055,.068,.018)
    } else if(!badge){
      add(cut('star',.045,.014,.005,1),milk,0,.001,.073)
      gem(-.07,.068,.065,.014)
    }
  }
  return root
}
