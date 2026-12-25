import { writeFile } from 'node:fs/promises'
import { BufferAttribute } from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Package indexed Three.js geometry and baked JPEGs directly in one glTF 2
// binary. This avoids requiring DOM image codecs in the offline build.
export async function exportGLB(parts,textures,file){
  const doc={
    extensionsUsed:['KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization'],
    asset:{version:'2.0',generator:'KnowApex / Three.js'},
    scene:0,scenes:[{name:file.replace(/(-lite)?\.glb$/, ''),nodes:[]}],nodes:[],meshes:[],
    materials:[{name:'Weathered enamel',pbrMetallicRoughness:{
      baseColorTexture:{index:0},metallicRoughnessTexture:{index:1}
    }}],
    textures:[],images:[],buffers:[],bufferViews:[],accessors:[]
  }
  const buffers=[]
  let offset=0
  function pad(bytes,n=0){
    return Buffer.concat([bytes,Buffer.alloc((4-bytes.byteLength%4)%4,n)])
  }
  function view(data,target){
    const bytes=pad(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
    const id=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.byteLength,target})-1
    buffers.push(bytes)
    offset+=bytes.byteLength
    return id
  }
  function attribute(attr,box){
    const scalar=attr.itemSize===1
    return doc.accessors.push({
      bufferView:view(attr.array,scalar?34963:34962),
      count:attr.count,type:scalar?'SCALAR':'VEC'+attr.itemSize,
      componentType:attr.array instanceof Uint16Array?5123:scalar?5125:5126,
      normalized:attr.normalized||undefined,
      min:box?.min.toArray(),max:box?.max.toArray()
    })-1
  }
  function packedNormals(normals){
    // Normalized signed bytes, padded to maintain glTF's 4-byte vertex stride.
    const data=new Int8Array(normals.count*4)
    for(let i=0;i<normals.count;i++)for(let k=0;k<3;k++){
      data[4*i+k]=Math.round(normals.array[3*i+k]*127)
    }
    const bufferView=view(data,34962)
    doc.bufferViews[bufferView].byteStride=4
    return doc.accessors.push({bufferView,componentType:5120,type:'VEC3',count:normals.count,normalized:true})-1
  }
  function word(number){
    const data=Buffer.alloc(4)
    data.writeUInt32LE(number)
    return data
  }

  for(const image of textures){
    const bufferView=view(image)
    doc.textures.push({source:doc.images.push({bufferView,mimeType:'image/jpeg'})-1})
  }
  const paired=file.startsWith('mozambique-akimbo')
  let tris=0
  for(const section of new Set(parts.map(p=>p.section))){
    const pieces=parts.filter(p=>p.section===section).map(p=>p.geo)
    const joined=mergeGeometries(pieces)
    joined.translate(-822,-267,0).rotateZ(Math.PI).scale(1/1700,1/1700,1/1700)
    const geom=mergeVertices(joined,1e-6)
    geom.computeBoundingBox()
    const {position,normal,uv}=geom.attributes
    const packedUV=new BufferAttribute(Uint16Array.from(uv.array,x=>Math.round(x*65535)),2,true)
    const attrs={POSITION:attribute(position,geom.boundingBox),NORMAL:packedNormals(normal),TEXCOORD_0:attribute(packedUV)}
    const mesh=doc.meshes.push({name:section,primitives:[{attributes:attrs,material:0,indices:attribute(geom.index)}]})-1
    // The two Mozambique instances share accessor buffers and both textures.
    for(const side of paired?[-1,1]:[0]){
      const node={name:section,mesh}
      if(side){
        node.name+=side===1?' L':' R'
        node.translation=[-.094*side,.145*side,.153*side]
        node.rotation=[0,Math.sin(side*.05),0,Math.cos(side*.05)]
      }
      doc.scenes[0].nodes.push(doc.nodes.push(node)-1)
    }
    tris+=geom.index.count/3
  }
  doc.buffers.push({byteLength:offset})
  const json=pad(Buffer.from(JSON.stringify(doc)),32)
  const glb=Buffer.concat([Buffer.from('glTF'),word(2),word(28+json.length+offset),
    word(json.length),Buffer.from('JSON'),json,word(offset),Buffer.from('BIN\0'),...buffers])
  console.log(file,tris,'triangles,',doc.nodes.length,'assemblies,',glb.length,'bytes')
  await writeFile(new URL('../public/weapons/'+file,import.meta.url),glb)
}

