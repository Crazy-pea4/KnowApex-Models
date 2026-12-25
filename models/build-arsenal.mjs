import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import arsenal from '../src/arsenal.json' with {type:'json'}
import { displayParts } from './armory.mjs'
import { bake } from './bake.mjs'
import { exportGLB } from './export-glb.mjs'

const ids=process.argv.slice(2)
const available=arsenal.map(w=>w.id)
for(const id of ids)if(!available.includes(id))throw Error('Unknown weapon '+id)
if(ids.length===1){
  const id=ids[0]
  if(id==='car')await import('./build-car.mjs')
  else{
    const {parts,artwork}=await displayParts(id)
    const textures=await bake(parts,artwork)
    for(const size of [2048,1024])await exportGLB(parts,await textures(size),id+(size===2048?'':'-lite')+'.glb')
  }
}else{
  const queue=ids.length?ids:available.slice()
  // Each bake has its own atlas buffers. Release them between weapons.
  async function worker(){
    while(queue.length){
      const id=queue.shift()
      await new Promise((resolve,reject)=>{
        const child=spawn(process.execPath,[process.argv[1],id],{stdio:'inherit'})
        child.on('error',reject)
        child.on('exit',code=>code===0?resolve():reject(Error('Build failed for '+id)))
      })
    }
  }
  await Promise.all(Array.from({length:Math.min(3,availableParallelism())},worker))
}
