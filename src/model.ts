import * as THREE from 'three'
import { ConvexHull } from 'three/addons/math/ConvexHull.js'

// Calculate the distance to an edge in two passes, including the open spaces
// inside a stock or trigger guard. It drives the bevels and rounded grips.
function edgeDistances(pixels: Uint8ClampedArray, width: number, height: number) {
  const field = new Float32Array(width * height)
  for (let i = 0; i < field.length; i++) field[i] = pixels[i*4+3] > 120 ? 999 : 0
  for (const step of [1, -1]) {
    for (let j = 0; j < field.length; j++) {
      const i = step > 0 ? j : field.length - j - 1
      if (!field[i]) continue
      const prev = i - step * width
      field[i] = Math.min(field[i],field[i-step]+1,field[prev]+1,
        field[prev-step]+Math.SQRT2,field[prev+step]+Math.SQRT2)
    }
  }
  return field
}

// Build a closed mesh from cross-sections. Narrow regions have a round section,
// wide plates use a softer chamfer, with local relief sampled from the finish.
function buildProfile(skin: THREE.Texture, id: string) {
  const image = skin.image as HTMLImageElement
  const tall = image.height > image.width
  const width = 4 + Math.round(460 * Math.min(1, image.width/image.height))
  const height = 4 + Math.round(460 * Math.min(1, image.height/image.width))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image,2,2,width-4,height-4)
  const pixels = ctx.getImageData(0,0,width,height).data
  const field = edgeDistances(pixels,width,height)
  const half = tall ? 7 : Math.min(27,5 + (height-4) * .072)
  const coords: number[] = [], uv: number[] = [], faces: number[] = [], edges: number[] = []
  const index = new Int32Array(width*height).fill(-1)
  const smooth = (value: number) => Math.max(0,Math.min(1,value))
  for(let i=0;i<field.length;i++) {
    if (!field[i]) continue
    const x = i % width, y = Math.floor(i/width)
    const u = (x-1.5)/(width-4), v = (y-1.5)/(height-4)
    const rim = Math.min(1,(field[i]-.6)/(half*.72))
    const grip = smooth((v-.5)*6)
    const scale = 1 - .29*grip - .15*smooth((u-.8)*15)
    const round = Math.sqrt(rim*(2-rim))
    const body = half * (.39 + .61*round) * scale
    const relief = ((pixels[i*4+1]+pixels[i*4])/510-.35) * half * .18
    index[i]=coords.length/3
    for(const side of [1,-1]) {
      coords.push(width/2-x, height/2-y, side*(body+relief))
      uv.push(u,1-v)
    }
  }
  // The outward-facing edge of every boundary triangle closes both shells.
  const border = new Map<number,number>()
  const count = coords.length/3
  function triangle(a: number,b: number,c: number) {
    faces.push(a,b,c,c+1,b+1,a+1)
    for (const [s,t] of [[a,b],[b,c],[c,a]]) {
      if(!border.delete(t*count+s)) border.set(s*count+t,s)
    }
  }
  for(let i=0;i<index.length-width-1;i++){
    const a=index[i], b=index[i+1], c=index[i+width+1], d=index[i+width]
    if(a>=0 && c>=0) {
      if(b>=0) triangle(a,b,c)
      if(d>=0) triangle(a,c,d)
    } else if(b>=0 && d>=0) {
      if(a>=0) triangle(a,b,d)
      if(c>=0) triangle(b,c,d)
    }
  }
  // Separate rim vertices to keep the hard crease at each panel edge.
  const rimIndices = new Map<number,number>()
  function rimVertex(i: number) {
    const prior = rimIndices.get(i)
    if(prior !== undefined) return prior
    const vertex = coords.length/3
    coords.push(coords[i*3],coords[i*3+1],coords[i*3+2])
    uv.push(uv[i*2],uv[i*2+1])
    rimIndices.set(i,vertex)
    return vertex
  }
  for(const [key,s] of border) {
    const t=key-s*count
    const a=rimVertex(s), b=rimVertex(t), c=rimVertex(t+1), d=rimVertex(s+1)
    edges.push(a,d,c,a,c,b)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setIndex(faces.concat(edges))
  geometry.addGroup(0,faces.length,0)
  geometry.addGroup(faces.length,edges.length,1)
  geometry.computeVertexNormals()
  const finish = new THREE.MeshStandardMaterial({map:skin,bumpMap:skin,bumpScale:.35,metalness:.25,roughness:.66})
  const metal = new THREE.MeshStandardMaterial({color:0x34353a, metalness:.6, roughness:.46})
  const group = new THREE.Group()
  group.add(new THREE.Mesh(geometry,[finish,metal]))
  if (id !== 'bocek-max') {
    // Find the central axis of the muzzle on the leading edge.
    let top=height, bottom=0
    for(let y=2; y<height-2; y++) {
      if(field[y*width+5]){top=Math.min(top,y);bottom=y}
    }
    const radius = Math.min(half*.83,(bottom-top)*.48)
    if (radius>1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius*.74,radius*.26,8,28),metal)
      ring.position.set(width/2-1,height/2-(top+bottom)/2,0)
      ring.rotation.y = Math.PI/2
      const bore = new THREE.Mesh(new THREE.CircleGeometry(radius*.63,32),new THREE.MeshBasicMaterial({color:0x060607}))
      bore.position.copy(ring.position)
      bore.rotation.copy(ring.rotation)
      group.add(ring,bore)
    }
  }
  return group
}

// Cache only binaries for the last pair of weapons. Each parse owns its GPU
// resources, so the viewer can safely discard a stale scene after a switch.
const binaries=new Map<string,ArrayBuffer>()
async function modelData(url:string,signal:AbortSignal) {
  const cached=binaries.get(url)
  if(cached)return cached
  const response=await fetch(url,{signal})
  if(!response.ok)throw new Error('GLB '+response.status)
  return response.arrayBuffer()
}

// The Mozambique file contains paired instances, P2020 contains one.
// Reuse their vertex buffers, materials and textures for either stance.
export function arrangePistols(scene:THREE.Group,pairedSource:boolean,dual:boolean) {
  if(pairedSource===dual)return scene
  if(pairedSource){
    for(const node of [...scene.children]){
      if(node.position.z<0)scene.remove(node)
      else{
        node.position.set(0,0,0)
        node.quaternion.identity()
      }
    }
    return scene
  }
  const pair=new THREE.Group()
  const bounds=new THREE.Box3().setFromObject(scene)
  const width=bounds.getSize(new THREE.Vector3()).x
  scene.position.sub(bounds.getCenter(new THREE.Vector3()))
  for(const side of [-1,1]){
    const holder=new THREE.Group()
    holder.add(side===1?scene:scene.clone())
    holder.position.set(-side*.225*width,side*.205*width,side*.19*width)
    holder.rotation.y=side*.08
    pair.add(holder)
  }
  return pair
}

export async function loadWeaponModel(id:string,dual:boolean,signal:AbortSignal) {
  const lite=matchMedia('(max-width: 750px)').matches
  const url='/weapons/'+id+(lite?'-lite':'')+'.glb'
  try{
    const [{GLTFLoader},data]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),modelData(url,signal)])
    signal.throwIfAborted()
    const {scene}=await new GLTFLoader().parseAsync(data,'')
    if(!signal.aborted){
      binaries.delete(url)
      binaries.set(url,data)
      if(binaries.size>2)binaries.delete(binaries.keys().next().value!)
    }
    scene.traverse(part=>{
      if(part instanceof THREE.Mesh && part.material.map)part.material.map.anisotropy=4
    })
    return frameModel(arrangePistols(scene,id==='mozambique-akimbo',dual))
  }catch(error){
    signal.throwIfAborted()
    binaries.delete(url)
    console.warn(id+' GLB unavailable, using the legacy model',error)
  }
  const skin=await new THREE.TextureLoader().loadAsync('/weapons/'+id+'.webp')
  skin.colorSpace=THREE.SRGBColorSpace
  skin.anisotropy=4
  const mesh=id==='car'?(await import('./car')).buildCar(skin):buildProfile(skin,id)
  return frameModel(arrangePistols(mesh,false,dual))
}

export function frameModel(mesh:THREE.Group) {
  const bounds = new THREE.Box3().setFromObject(mesh)
  mesh.position.sub(bounds.getCenter(new THREE.Vector3()))
  const pivot = new THREE.Group()
  pivot.add(mesh)
  const size = bounds.getSize(new THREE.Vector3())
  pivot.scale.setScalar(1 / Math.max(size.x, size.y))
  // Only convex hull vertices can touch the frustum first. Keeping them all
  // avoids clipping thin tips and reduces the per-frame projection work.
  const hull = new ConvexHull().setFromObject(pivot)
  const points = new Set<THREE.Vector3>()
  for(const face of hull.faces){
    for(let i=0;i<3;i++)points.add(face.getEdge(i).head().point)
  }
  const support = [...points]
  return { pivot, support, aspect: size.x/size.y }
}

export type WeaponModel=ReturnType<typeof frameModel>
export function disposeWeapon(model: WeaponModel) {
  const textures = new Set<THREE.Texture>()
  const materials = new Set<THREE.Material>()
  const geometries = new Set<THREE.BufferGeometry>()
  model.pivot.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    geometries.add(object.geometry)
    for(const material of [object.material].flat()) materials.add(material)
  })
  geometries.forEach(geometry=>geometry.dispose())
  materials.forEach(material => {
    for(const value of Object.values(material))if(value instanceof THREE.Texture)textures.add(value)
    material.dispose()
  })
  textures.forEach(texture=>{
    texture.dispose()
    texture.image?.close?.()
  })
}
