import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import sharp from 'sharp'
import * as THREE from 'three'
import arsenal from '../src/arsenal.json' with {type:'json'}
import { arrangePistols, frameModel } from '../src/model.ts'
import { carParts } from '../models/car.mjs'
import { displayParts } from '../models/armory.mjs'

// Build the position-only scene, retaining transforms for both pistols.
// Every view must fit even isolated tips that vertex subsampling can miss.
function verifySupport(doc,file,base,filename){
  const scene=new THREE.Group()
  for(const node of doc.nodes){
    const primitive=doc.meshes[node.mesh].primitives[0]
    const accessor=doc.accessors[primitive.attributes.POSITION]
    const view=doc.bufferViews[accessor.bufferView]
    const coords=new Float32Array(file.buffer,file.byteOffset+base+view.byteOffset,accessor.count*3)
    const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(coords,3))
    const mesh=new THREE.Mesh(geometry)
    if(node.translation)mesh.position.fromArray(node.translation)
    if(node.rotation)mesh.quaternion.fromArray(node.rotation)
    scene.add(mesh)
  }
  if(filename==='mozambique-akimbo.glb'){
    const alternate=arrangePistols(scene.clone(),true,false)
    assert.equal(alternate.children.length,doc.meshes.length)
    assert.ok(alternate.children.every(n=>n.position.length()===0&&n.quaternion.w===1))
  }else if(filename==='p2020.glb'||filename==='wingman.glb'){
    const alternate=arrangePistols(scene.clone(),false,true)
    const [left,right]=alternate.children
    assert.equal(left.children[0].children[0].geometry,right.children[0].children[0].geometry)
    assert.ok(left.position.z*right.position.z<0)
  }
  const {pivot,support}=frameModel(scene)
  const point=new THREE.Vector3()
  for(const [pitch,yaw] of [[.23,-.42],[.9,1.15],[-.79,-2],[1.56,3.06]]){
    pivot.rotation.set(pitch,yaw,.14,'ZXY')
    pivot.updateMatrixWorld()
    const box=new THREE.Box3()
    for(const p of support)box.expandByPoint(point.copy(p).applyQuaternion(pivot.quaternion))
    assert.ok(box.expandByScalar(1e-6).containsBox(new THREE.Box3().setFromObject(pivot,true)))
  }
}

async function inspect(filename,budget,resolution){
  const file=readFileSync(new URL('../public/weapons/'+filename,import.meta.url))
  assert.ok(file.length<budget)
  assert.equal(file.toString('ascii',0,4),'glTF')
  assert.equal(file.readUInt32LE(4),2)
  assert.equal(file.readUInt32LE(8),file.length)
  const end=20+file.readUInt32LE(12)
  const doc=JSON.parse(file.toString('utf8',20,end))
  assert.equal(end+8+file.readUInt32LE(end),file.length)
  assert.equal(doc.buffers[0].byteLength,file.readUInt32LE(end))
  assert.equal(doc.images.length,2)
  assert.ok(doc.images.every(image=>image.bufferView!==undefined&&!image.uri))
  for(const image of doc.images){
    const view=doc.bufferViews[image.bufferView]
    const offset=end+8+view.byteOffset
    const {width,height}=await sharp(file.subarray(offset,offset+view.byteLength)).metadata()
    assert.equal(width,resolution)
    assert.equal(height,resolution)
  }
  assert.equal(doc.materials.length,1)
  const pbr=doc.materials[0].pbrMetallicRoughness
  assert.equal(pbr.baseColorTexture.index,0)
  assert.equal(pbr.metallicRoughnessTexture.index,1)
  const sections=doc.meshes.map(mesh=>mesh.name)
  const instances=filename.startsWith('mozambique-akimbo')?2:1
  assert.equal(doc.nodes.length,instances*sections.length)
  if(resolution===2048)verifySupport(doc,file,end+8,filename)
  const geometry=doc.meshes.map(({primitives:[p]})=>[p.indices,...Object.values(p.attributes)].map(index=>{
    const view=doc.bufferViews[doc.accessors[index].bufferView]
    const start=end+8+view.byteOffset
    return file.subarray(start,start+view.byteLength)
  }))
  const triangles=doc.meshes.reduce((total,mesh)=>total+doc.accessors[mesh.primitives[0].indices].count/3,0)
  return {geometry,triangles,sections,nodes:doc.nodes}
}

for(const {id} of arsenal)test(id+' desktop and mobile have identical geometry and embedded materials',async()=>{
  const desktop=await inspect(id+'.glb',5_000_000,2048)
  const mobile=await inspect(id+'-lite.glb',3_000_000,1024)
  assert.deepEqual(mobile,desktop)
  assert.ok(desktop.triangles>=8000&&desktop.triangles<=50_000)
  // The archived GLBs are self-contained. Check the source layouts too
  // when the separate side-view artwork is available.
  if(id!=='car'&&!existsSync(new URL('../public/weapons/'+id+'.webp',import.meta.url)))return
  const parts=id==='car'?carParts():(await displayParts(id)).parts
  assert.deepEqual(desktop.sections,[...new Set(parts.map(p=>p.section))])
  assert.equal(desktop.triangles,parts.reduce((n,p)=>n+p.geo.attributes.position.count/3,0))
})
