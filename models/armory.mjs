// Exterior display pieces in a 1000-unit illustration frame, +Y down.
// Depth, underside, back panels and end caps are independent of the artwork.
import * as T from 'three'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { layouts } from './layouts.mjs'

const sides=[-1,1]
const pi=Math.PI
const rect=(x,y,w,h,r=0)=>{
  r=Math.min(w*.45,h*.45,r)
  return r?[x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r]:[x,y,x+w,y,x+w,y+h,x,y+h]
}
const circle=(x,y,r,n=16)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(2*pi*i/n),y+r*Math.sin(2*pi*i/n)]).flat()
const path=a=>Array.from({length:a.length/2},(_,i)=>new T.Vector2(a[2*i],a[2*i+1]))
const alongX=new T.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1)

function kit(parts,u){
  let section='Housing'
  const group=name=>{section=name}
  function add(geometry,paint){
    const geo=geometry.index?geometry.toNonIndexed():geometry
    if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
    parts.push({geo,paint,section})
    return geo
  }
  function prism(outline,holes,z1,z2,b){
    const s=new T.Shape(path(outline))
    s.holes=holes.map(a=>new T.Path(path(a)))
    const d=Math.abs(z2-z1)
    b=Math.min(b,d*.36)
    return new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:b>0,bevelSegments:1,bevelSize:b,bevelThickness:b})
      .translate(0,0,Math.min(z1,z2)+b)
  }
  const slab=(p,z1,z2,paint='shell',holes=[],b=1.25*u)=>add(prism(p,holes,z1,z2,b),paint)
  const body=(p,d,holes=[],paint='shell',b=1.85*u)=>slab(p,-d,d,paint,holes,b)
  const block=(x,y,w,h,d,r=3*u,paint='shell')=>body(rect(x,y,w,h,r),d,[],paint,Math.min(1.3*u,w*.08,h*.08))
  function pair(p,z,h=3*u,paint='trim',holes=[],b=.8*u){
    for(const s of sides)slab(p,s*(z-u),s*(z+h),paint,holes,b)
  }
  function panel(x,y,w,h,z,r=3*u,paint='trim',lift=3*u){
    pair(rect(x,y,w,h,r),z,lift,paint)
  }
  function beam(x,end,y,h,d,paint='iron',r=3*u,z=0){
    return add(prism(rect(y-h/2,z-d,h,2*d,r),[],x,end,Math.min(1.15*u,h*.05)).applyMatrix4(alongX),paint)
  }
  function tube(points,r,paint='iron',smooth=true,n=8){
    const line=new T.CurvePath()
    const vertices=points.map(p=>new T.Vector3(...p))
    if(smooth)line.add(new T.CatmullRomCurve3(vertices))
    else for(let i=1;i<vertices.length;i++)line.add(new T.LineCurve3(vertices[i-1],vertices[i]))
    const segments=vertices.length*(smooth?5:3)
    const wall=new T.TubeGeometry(line,segments,r,n,false)
    const pieces=[wall.toNonIndexed()]
    // Cap the actual end rings, including very small cable tips.
    for(const end of [0,segments]){
      const start=end*(n+1)
      const indices=[]
      for(let i=1;i<n-1;i++)indices.push(start,start+i,start+i+1)
      const at=i=>new T.Vector3().fromBufferAttribute(wall.attributes.position,i)
      const normal=T.Triangle.getNormal(at(start),at(start+1),at(start+2),new T.Vector3())
      if((end===0?-1:1)*normal.dot(wall.tangents[end])<0)indices.reverse()
      const cap=wall.setIndex(indices).toNonIndexed()
      cap.computeVertexNormals()
      pieces.push(cap)
    }
    add(mergeGeometries(pieces),paint)
  }
  // Revolve a radial profile around X. Interior wall and muzzle lip have
  // their own faces, giving the tip real depth even straight on.
  function spin(profile,y,paint='steel',z=0,n=24){
    const p=profile.map(([x,r])=>new T.Vector2(r,x))
    const geo=new T.LatheGeometry(p,n).rotateZ(-pi/2).translate(0,y,z)
    return add(geo,paint)
  }
  function barrel(x,end,y,r,paint='steel',z=0,n=20){
    const b=Math.min(u*1.15,(end-x)*.25,r*.16)
    const g=new T.CylinderGeometry(r,r,end-x-2*b,n,1,true).rotateZ(-pi/2)
    const pieces=[g.translate((x+end)/2,y,z)]
    for(const s of sides){
      const tip=s>0?end:x
      pieces.push(new T.CylinderGeometry(r-b,r,b,n,1,true).rotateZ(-s*pi/2).translate(tip-s*b/2,y,z))
      pieces.push(new T.CircleGeometry(r-b,n).rotateY(s*pi/2).translate(tip,y,z))
    }
    add(mergeGeometries(pieces),paint)
  }
  function muzzle(x,end,y,r,z=0,paint='iron'){
    const l=end-x
    spin([[x,r*.55],[x,r*.87],[x+.07*l,r],[end-.12*l,r],[end,r*.86],[end,r*.55],[x,r*.55]],y,paint,z)
    barrel(x+.38*l,end+u,y,.565*r,'seam',z)
    for(const a of [.1,.77])spin([[x+l*a,r*.96],[x+l*(a+.025),r*1.055],[x+l*(a+.09),r*1.055],[x+l*(a+.11),r*.96]],y,a>.5?'dark':'steel',z)
    for(let i=0;i<12;i++){
      const theta=i*pi/6
      const g=new T.BoxGeometry(l*.42,r*.033,r*.14)
      add(g.translate(x+.47*l,r,0).rotateX(theta).translate(0,y,z),'seam')
    }
  }
  function disc(x,y,r,z,h,paint='steel',n=16,hole=0){
    for(const s of sides)slab(circle(x,y,r,n),s*z,s*(z+h),paint,hole?[circle(x,y,hole,n)]:[],Math.min(.72*u,r*.09))
  }
  function pins(z,r,...xy){
    for(let i=0;i<xy.length;i+=2){
      const x=xy[i],y=xy[i+1]
      disc(x,y,r,z-u,1.5*u,'seam',10)
      disc(x,y,r*.74,z+.3*u,1.05*u,'metal',8)
      disc(x,y,r*.34,z+1.25*u,.3*u,'dark',6)
    }
  }
  function vents(x,y,w,h,z,count,step,slant=0,dy=0){
    for(let i=0;i<count;i++){
      const a=x+i*step,b=y+i*dy,r=Math.min(w,h)*.2
      const cut=inset=>rect(a+inset,b+inset,w-2*inset,h-2*inset,r).map((v,k,arr)=>k%2?v:v+(arr[k+1]-b)*slant/h)
      pair(cut(0),z,.85*u,'seam',[],.18*u)
      pair(cut(0),z,1.42*u,'steel',[cut(Math.min(w,h)*.16)],.18*u)
    }
  }
  function rail(x,end,y,d,pitch=14*u){
    const count=Math.max(2,Math.round((end-x)/pitch)),step=(end-x)/count
    beam(x,end,y+6*u,7*u,d*.78,'iron')
    for(let i=0;i<count;i++)beam(x+i*step,x+(i+.74)*step,y+1.7*u,4.9*u,d,'steel',1.6*u)
  }
  function sight(x,y,w,h,d){
    block(x,y+h*.65,w,h*.38,d,2*u,'iron')
    for(const s of sides)slab([x,y+.74*h,x+w*.06,y+.3*h,x+w*.44,y,x+w*.75,y,x+w,y+h*.77],s*d*.68,s*d,'trim')
    block(x+.45*w,y+.18*h,.12*w,.62*h,2*u,u,'dark')
    block(x+.45*w,y+.17*h,.12*w,.11*h,2.4*u,u,'cyan')
    pins(d,3.2*u,x+.5*w,y+.54*h)
  }
  // Only one side carries the raised inspection lever, the reverse gets
  // an inset service plate and three small status bars.
  function latch(x,y,w,h,z){
    slab(rect(x,y,w,h,2*u),z-u,z+2*u,'iron')
    slab(rect(x+w*.08,y+h*.2,w*.84,h*.54,u),z+1.8*u,z+3*u,'seam')
    slab(rect(x+w*.12,y+h*.22,w*.28,h*.5,u),z+2*u,z+7*u,'metal')
    slab(rect(x,y,w,h,2*u),-z+u,-z-2*u,'trim')
    for(let i=0;i<3;i++)slab(rect(x+w*(.58+.11*i),y+.22*h,w*.055,h*.56),-z-2*u,-z-2.4*u,i===2?'dark':'cyan',[],.1)
  }
  function pad(x,y,w,h,d){
    block(x,y,w,h,d,w*.18,'rubber')
    const count=Math.ceil(h/(8*u))
    for(let i=0;i<count;i++)beam(x+w*.66,x+w+1.5*u,y+h*(i+.5)/count,h/count*.47,d*.96,'dark',u)
    panel(x+w*.14,y+h*.09,w*.34,h*.82,d,u,'iron',u)
  }
  function grip(x,y,w,h,dx,d){
    const p=(a,b)=>[x+a*w+dx*b,y+h*b]
    body([ ...p(.03,0),...p(.96,0),...p(.9,.2),...p(1,.87),...p(.93,.99),...p(.09,1),...p(.02,.93),...p(.06,.61),...p(0,.25)],d,[],'polymer',2.6*u)
    pair([...p(.18,.2),...p(.78,.19),...p(.87,.84),...p(.78,.89),...p(.21,.9),...p(.15,.84)],d,2*u,'stipple')
    for(let i=0;i<5;i++){
      const b=.37+i*.09
      pair([...p(.25,b),...p(.77,b-.045),...p(.77,b-.024),...p(.25,b+.022)],d+2*u,.8*u,'polymer',[],.22*u)
    }
    body([...p(.01,.92),...p(.99,.89),...p(1,.99),...p(.06,1.02)],d+1.2*u,[],'rubber',u)
    pins(d+2*u,2.8*u,...p(.49,.27),...p(.5,.83))
  }
  function guard(x,y,w,h,d){
    const p=(a,b)=>[x+a*w,y+b*h]
    body([...p(0,0),...p(.11,.01),...p(.15,.69),...p(.22,.83),...p(.8,.83),...p(.94,.65),...p(1,.02),...p(1.1,.08),...p(1,.78),...p(.82,.99),...p(.17,.99),...p(.06,.76)],d,[],'metal',.72*u)
    body([...p(.52,-.1),...p(.71,-.1),...p(.72,.29),...p(.66,.53),...p(.53,.71),...p(.48,.69),...p(.57,.46),...p(.6,.26)],d*.62,[],'iron',u)
  }
  function magazine(x,y,w,h,dx,d){
    const p=(a,b)=>[x+w*a+dx*b,y+h*b]
    body([...p(0,0),...p(1,0),...p(1,.9),...p(.9,1),...p(.04,.99),...p(0,.8)],d,[],'shell',u)
    for(const f of [.1,.84])pair([...p(f,.08),...p(f+.065,.08),...p(f+.065,.94),...p(f,.94)],d,1.6*u,'steel',[],.5*u)
    for(const b of [.24,.46,.68])pair([...p(.19,b),...p(.8,b),...p(.8,b+.015),...p(.19,b+.015)],d,.7*u,'iron',[],.24*u)
    body([...p(-.035,.91),...p(1.04,.91),...p(1.04,1),...p(-.035,1)],d+2*u,[],'trim',u)
    pins(d,2.4*u,...p(.29,.8),...p(.7,.8))
  }
  return {u,group,body,slab,block,pair,panel,beam,tube,spin,barrel,muzzle,disc,pins,vents,rail,sight,latch,pad,grip,guard,magazine,rect,circle,sides}
}

export async function displayParts(id){
  const src=sharp(fileURLToPath(new URL('../public/weapons/'+id+'.webp',import.meta.url)))
  const {width,height:h}=await src.metadata()
  const height=Math.round(1000*h/width),scale=Math.min(1.6,1720/Math.hypot(1000,height))
  const parts=[]
  const [unit,draw]=layouts[id]
  draw(kit(parts,unit))
  for(const {geo,section} of parts){
    geo.scale(scale,scale,scale).translate(822-scale*500,267-scale*height/2,0)
    for(const field of ['position','normal']){
      if(!geo.attributes[field].array.every(Number.isFinite))throw Error(id+' / '+section+' has invalid '+field)
    }
  }
  const rgba=src.resize(2000,2*height,{fit:'fill'}).ensureAlpha()
  const detail=await rgba.clone().raw().toBuffer()
  const edge=await rgba.clone().blur(13).raw().toBuffer()
  // Rectangles around lettering in drawing coordinates. Read their U
  // coordinates in reverse on the side facing the initial camera.
  const lettering={
    wingman:[[481,132,597,169],[125,48,218,86],[423,297,496,338]],
    're-45-burst':[[147,217,339,252],[621,108,738,151]],
    'r-301':[[251,48,297,75]],
    'g7-scout':[[344,58,411,76]],
    havoc:[[784,86,848,114]],
    prowler:[[657,247,753,278]],
    p2020:[[50,89,150,129],[527,134,698,155]],
    'mozambique-akimbo':[[462,79,561,114],[643,97,696,119],[35,91,204,107]],
    'r-99':[[440,292,517,354]],
  }
  return {parts,artwork:{scale,height,detail,edge,letters:lettering[id]}}
}
