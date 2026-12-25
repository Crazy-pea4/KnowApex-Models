// Offline UV charts, ambient occlusion and material baking. Everything is
// packed into a shared atlas, including markings on opposite sides.
import sharp from 'sharp'

export const size=2304
const N=size*size
const palette={
  alloy:[147,151,155,.48,.66], steel:[92,100,110,.43,.74],
  iron:[54,60,69,.52,.54], metal:[101,106,114,.42,.64],
  dark:[41,45,51,.58,.32], seam:[16,18,23,.76,.16],
  nickel:[180,188,192,.34,.82], amber:[230,129,34,.43,.37],
  ivory:[218,213,188,.5,.25], rubber:[43,45,49,.87,.04],
  grip:[76,91,113,.78,.06], red:[184,41,36,.47,.28],
  marker:[255,197,59,.4,.2],
  shell:[92,98,105,.49,.38], polymer:[64,68,74,.74,.08],
  trim:[129,135,141,.42,.5], cyan:[66,215,218,.26,.24],
  stipple:[63,70,79,.81,.08], brass:[185,140,74,.41,.67], glass:[33,98,118,.19,.65]
}
const channels=Object.keys(palette)
const clamp=(n,max=1)=>Math.min(max,Math.max(0,n))
const basis=[[2,1],[0,2],[0,1]]
function chartsFor(parts){
  const charts=[]
  for(const part of parts){
    const {position:p,normal:n}=part.geo.attributes
    const faces=new Map()
    for(let i=0;i<p.count;i+=3){
      const a=Math.abs(n.getX(i)), b=Math.abs(n.getY(i)), c=Math.abs(n.getZ(i))
      const axis=a>b?(a>c?0:2):(b>c?1:2)
      const sign=Math.sign(n.array[3*i+axis])
      const key=axis*sign+3*sign
      const [u,v]=basis[axis]
      if(!faces.has(key))faces.set(key,{part,axis,sign,u,v,ids:[],x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity})
      const chart=faces.get(key)
      chart.ids.push(i)
      for(let j=0;j<3;j++){
        const x=p.array[(i+j)*3+u],y=p.array[(i+j)*3+v]
        chart.x0=Math.min(x,chart.x0)
        chart.x1=Math.max(x,chart.x1)
        chart.y0=Math.min(y,chart.y0)
        chart.y1=Math.max(y,chart.y1)
      }
    }
    charts.push(...faces.values())
  }
  return charts
}
function pack(charts){
  // Shelves of similar height, using the short side of each island.
  const pad=3
  for(let resolution=1.25;resolution>.3;resolution-=.04){
    for(const c of charts){
      const scale=resolution*(c.axis===2?(c.part.paint==='amber'||c.part.paint==='grip'?1.45:1):.74)
      const dx=Math.max(1,c.x1-c.x0),dy=Math.max(1,c.y1-c.y0)
      const w=Math.max(2,Math.ceil(dx*scale)),h=Math.max(2,Math.ceil(dy*scale))
      c.rotated=h>w
      c.w=Math.max(w,h)+2*pad
      c.h=Math.min(w,h)+2*pad
      c.sx=w/dx
      c.sy=h/dy
    }
    charts.sort((a,b)=>b.h-a.h||b.w-a.w)
    const rows=[]
    let y=0
    for(const c of charts){
      let row=rows.find(r=>r.x+c.w<=size)
      if(!row){
        row={x:0,y}
        y+=c.h
        rows.push(row)
      }
      c.x=row.x+pad
      c.y=row.y+pad
      row.x+=c.w
    }
    if(y<=size&&charts.every(c=>c.w<=size))return resolution
  }
  throw Error('Material atlas overflow')
}

// Fill a projected triangle using barycentric coordinates at pixel centers.
function raster(ax,ay,bx,by,cx,cy,width,height,visit){
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5))
  const x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5))
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5))
  const y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5))
  bx-=ax; by-=ay; cx-=ax; cy-=ay
  const det=bx*cy-cx*by
  if(Math.abs(det)<1e-7)return
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const rx=x+.5-ax,ry=y+.5-ay
    const b=(cy*rx-cx*ry)/det,c=(bx*ry-by*rx)/det
    if(b>=-1e-6&&c>=-1e-6&&b+c<=1.000001)visit(y*width+x,b,c)
  }
}

function unfold(parts){
  const charts=chartsFor(parts)
  const density=pack(charts)
  console.log(charts.length,'UV islands at',density.toFixed(2),'texels per drawing unit')
  const pos=new Float32Array(3*N),norm=new Float32Array(3*N),paint=new Uint8Array(N)
  const edges=new Uint16Array(N)
  for(const [index,c] of charts.entries()){
    const part=c.part
    const p=part.geo.attributes.position.array,n=part.geo.attributes.normal.array
    const uv=part.geo.attributes.uv.array
    for(const i of c.ids){
      for(let k=i;k<i+3;k++){
        const u=(p[k*3+c.u]-c.x0)*c.sx,v=(p[k*3+c.v]-c.y0)*c.sy
        uv[2*k]=(c.x+(c.rotated?v:u))/size
        uv[2*k+1]=(c.y+(c.rotated?u:v))/size
      }
      const a=i*3,t=i*2
      raster(uv[t]*size,uv[t+1]*size,uv[t+2]*size,uv[t+3]*size,uv[t+4]*size,uv[t+5]*size,size,size,(j,b,d)=>{
        const depth=a+c.axis
        const value=p[depth]*(1-b-d)+p[depth+3]*b+p[depth+6]*d
        if(paint[j]&&c.sign*(pos[3*j+c.axis]-value)>0)return
        for(let k=0;k<3;k++){
          pos[j*3+k]=p[a+k]*(1-b-d)+p[a+k+3]*b+p[a+k+6]*d
          norm[j*3+k]=n[a+k]
        }
        paint[j]=channels.indexOf(part.paint)+1
        edges[j]=index+1
      })
    }
  }
  return {pos,norm,paint,edges}
}

function occlusion(parts,{pos,norm,paint}){
  // Sample the visibility hemisphere with an orthographic depth pass for
  // each Fibonacci direction. Only atlas texels are shaded, never per frame.
  const width=1792,half=width/2,count=44
  const depth=new Float32Array(width*width),shadow=new Float32Array(N)
  const surface=Float32Array.from(parts.flatMap(p=>Array.from(p.geo.attributes.position.array)))
  const projected=new Float32Array(surface.length)
  const ids=[]
  for(let i=0;i<N;i++)if(paint[i])ids.push(i)
  for(let sample=0;sample<count;sample++){
    const dz=1-(sample+.5)*2/count,t=sample*2.39996323,r=Math.sqrt(1-dz*dz)
    const ux=-Math.sin(t),uy=Math.cos(t),dx=uy*r,dy=-ux*r
    const vx=-dz*uy,vy=dz*ux,vz=r
    depth.fill(-1e8)
    for(let i=0;i<surface.length;i+=3){
      const x=surface[i]-822,y=surface[i+1]-267,z=surface[i+2]
      projected[i]=half+x*ux+y*uy
      projected[i+1]=half+x*vx+y*vy+z*vz
      projected[i+2]=x*dx+y*dy+z*dz
    }
    for(let i=0;i<surface.length;i+=9){
      const p=projected,a=p[i+2],b=p[i+5]-a,c=p[i+8]-a
      raster(p[i],p[i+1],p[i+3],p[i+4],p[i+6],p[i+7],width,width,(j,k,h)=>{
        depth[j]=Math.max(depth[j],a+b*k+c*h)
      })
    }
    for(const j of ids){
      const i=j*3
      const cosine=norm[i]*dx+norm[i+1]*dy+norm[i+2]*dz
      if(cosine<.07)continue
      const x=pos[i]-822+norm[i]*1.3,y=pos[i+1]-267+norm[i+1]*1.3,z=pos[i+2]+norm[i+2]*1.3
      const u=Math.floor(half+x*ux+y*uy),v=Math.floor(half+x*vx+y*vy+z*vz)
      const diff=depth[v*width+u]-(x*dx+y*dy+z*dz)
      if(diff>.1)shadow[j]+=cosine*4/count*(.33+.67/(1+diff/93))
    }
  }
  return shadow
}

function hash(x,y){
  let v=Math.imul(x,73856093)^Math.imul(y,19349663)
  v=Math.imul(v^v>>>16,0x7feb352d)
  v=Math.imul(v^v>>>15,0x846ca68b)
  return ((v^v>>>16)>>>0)/4294967296
}
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
  return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b
}
async function markings(){
  // Type on the positive side is mirrored in drawing space so that it
  // reads correctly after the finished model is turned towards the camera.
  const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="7200" height="1200">']
  for(const s of [1,-1]){
    const text=(x,y,h,label,fill='#f6ede0',w=0)=>{
      svg.push('<g transform="translate('+((x+(s===1?0:1800))*2)+' '+y*2+') scale('+(-s*2)+' 2)" fill="'+fill+'">')
      svg.push('<text font-family="Arial, sans-serif" font-size="'+h+'" font-weight="bold" text-anchor="middle" letter-spacing="1" y="'+h*.34+'" '+(w?'textLength="'+w+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+label+'</text></g>')
    }
    text(273,183,25,'C.A.R.','#262a31')
    text(662,160,8,'CAUTION    //    KEEP CLEAR','#6c1716')
    text(794,466,11,'K A   0 9 1 7','#251d1b')
    text(522,234,11,'KA-31.9','#181d23')
    text(1188,174,8,'NO. 026','#f0eee6')
    text(1312,147,11,'III  31','#b8babe')
    text(1439,144,9,'KNOWAPEX    /    LAB','#b7b9c2')
    text(1612,208,13,'+','#241d1b')
    text(1086,159,14,s===1?'/// 01':'/// 02','#443226')
    for(let i=0;i<3;i++){
      const x=(s>0?0:1800)+154+i*9
      svg.push('<path d="M'+x*2+' 380l12 -32h9l-12 32Z" fill="#eedaac"/>')
    }
  }
  return sharp(Buffer.from(svg.join('')+'</svg>')).ensureAlpha().raw().toBuffer()
}

function padIslands(images,mask){
  for(let step=1;step<=4;step++){
    const next=mask.slice()
    for(let i=0;i<N;i++){
      if(mask[i])continue
      for(const d of [-1,1,-size,size]){
        if(!mask[i+d])continue
        next[i]=1
        for(const image of images)for(let j=0;j<3;j++)image[i*3+j]=image[(i+d)*3+j]
        break
      }
    }
    mask=next
  }
}

export async function bake(parts,artwork){
  const atlas=unfold(parts)
  const {pos,norm,paint,edges}=atlas
  const shadow=occlusion(parts,atlas)
  const ink=artwork?null:await markings()
  const color=Buffer.alloc(N*3),surface=Buffer.alloc(N*3)
  for(let j=0;j<N;j++){
    surface[3*j]=255
    surface[3*j+1]=145
    surface[3*j+2]=126
  }
  for(let j=0;j<N;j++){
    if(!paint[j])continue
    const i=j*3,x=pos[i],y=pos[i+1],z=pos[i+2]
    const key=channels[paint[j]-1],base=palette[key]
    let sum=shadow[j]*3,weight=3,edge=0
    for(const d of [-1,1,-size,size,-2,2,-2*size,2*size]){
      if(edges[j+d]===edges[j]){
        sum+=shadow[j+d]
        weight++
      }else edge+=Math.abs(d)===1||Math.abs(d)===size?.65:.2
    }
    const ao=clamp(1-1.04*sum/weight)
    const u=x+z*.42,v=y-z*.74
    const grain=hash(j,91)-.5
    const dust=noise(u*.14,v*.14)
    const cloud=noise(u*.032,v*.032)
    const scratch=noise(.02*u,.51*(v+.17*u))
    const abrasion=clamp((dust+.42*cloud+.32*grain-.59)*3.1)
    let wear=clamp(edge*(.12+.83*abrasion)+clamp((scratch-.83)*6)*.32)
    if(base[4]<.28||key==='seam')wear*=.09
    let light=1+grain*.115+(cloud-.5)*.12+(dust-.5)*.08+(scratch-.5)*.056
    if(key==='grip'||key==='stipple'){
      const grooves=Math.max(Math.cos(x*.74+y*.27),Math.cos(x*.39-y*.74))
      light*=grooves>.77?.6:grooves>.42?1.26:.95
    }
    const idx=4*(Math.round(y*2)*7200+Math.round(x*2)+(z<0?3600:0))
    const opacity=ink&&Math.abs(norm[i+2])>.97&&x>=0&&y>=0?ink[idx+3]/255:0
    // Use the local elevation's paint on enamel panels. Roll the low
    // frequency colour around the edges without stretching side decals.
    const enamel=artwork&&(key==='shell'||key==='polymer'||key==='trim'||key==='stipple')
    const face=Math.abs(norm[i+2])
    let src,offset,mix=0
    if(enamel){
      let u=Math.round((x-822)/artwork.scale*2+1000)
      const v=Math.round((y-267)/artwork.scale*2+artwork.height)
      if(z>0&&face>.91&&artwork.letters){
        for(const [left,top,right,bottom] of artwork.letters){
          if(u>=left*2&&u<=right*2&&v>=top*2&&v<=bottom*2){
            u=(left+right)*2-u
            break
          }
        }
      }
      if(u>=0&&u<2000&&v>=0&&v<artwork.height*2){
        offset=(v*2000+u)*4
        src=face>.91&&artwork.detail[offset+3]>210?artwork.detail:artwork.edge
        mix=clamp(src[offset+3]/112)*(key==='stipple'?.47:.62+.34*face)
      }
    }
    for(let k=0;k<3;k++){
      let albedo=opacity>0?base[k]*(1-opacity)+(ink[idx+k]??0)*opacity:base[k]
      if(mix)albedo=albedo*(1-mix)+(src[offset+k]*1.07+9)*mix
      color[i+k]=clamp((albedo*light*(1-wear*.77)+wear*(157+k*4))*(.23+.77*ao),255)
    }
    surface[i]=255
    surface[i+1]=255*clamp(base[3]+(cloud-.5)*.12+(scratch-.5)*.15+grain*.09-wear*.1)
    surface[i+2]=255*clamp(base[4]+wear*.29)
  }
  padIslands([color,surface],paint)
  return resolution=>{
    const jpeg=(data,quality,chromaSubsampling)=>sharp(data,{raw:{width:size,height:size,channels:3}})
      .resize(resolution,resolution).jpeg({quality,chromaSubsampling}).toBuffer()
    return Promise.all([jpeg(color,94,'4:4:4'),jpeg(surface,79,'4:2:0')])
  }
}
