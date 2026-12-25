import { carParts } from './car.mjs'
import { bake } from './bake.mjs'

import { exportGLB } from './export-glb.mjs'

const parts=carParts()
const textures=await bake(parts)
await exportGLB(parts,await textures(2048),'car.glb')
await exportGLB(parts,await textures(1024),'car-lite.glb')
