import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, RotateCcw, Rotate3D, ZoomIn, ZoomOut } from 'lucide-react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadWeaponModel, disposeWeapon, type WeaponModel } from './model'
import { familyId, isAkimbo } from './data'

const initialYaw = -.42
const initialPitch = .23
const resetDelay = 2000

export default function Viewer({id, name, children}: {id: string, name: string, children?:React.ReactNode}) {
  const host = useRef<HTMLDivElement>(null)
  const [expanded,setExpanded] = useState(false)
  const [loaded,setLoaded] = useState('')
  const ready = loaded===id
  const loadWeapon = useRef((_id:string)=>{})
  const [fallback,setFallback] = useState(false)
  const [compact,setCompact] = useState(false)
  const [turned,setTurned] = useState(false)
  const actions = useRef({reset:()=>{}, zoom:(_delta: number)=>{}})

  useEffect(() => {
    if (!expanded) return
    const close = (e: KeyboardEvent) => { if(e.key==='Escape') setExpanded(false) }
    document.body.style.overflow='hidden'
    document.addEventListener('keydown',close)
    return () => {
      document.body.style.overflow=''
      actions.current.zoom(0)
      document.removeEventListener('keydown',close)
    }
  },[expanded])

  useEffect(() => {
    const el = host.current!
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2',{antialias:true,alpha:true})
    if(!gl){setFallback(true);return}
    const renderer = new THREE.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true})
    renderer.toneMapping=THREE.ReinhardToneMapping
    renderer.toneMappingExposure=1.22
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
    el.append(canvas)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26,1,.1,30)
    const room = new RoomEnvironment()
    const pmrem = new THREE.PMREMGenerator(renderer)
    const environment = pmrem.fromScene(room, .04)
    scene.environment = environment.texture
    scene.environmentIntensity = .9
    room.dispose()
    pmrem.dispose()
    const key = new THREE.DirectionalLight(0xfff6ed,2.1)
    key.position.set(-1,3,2)
    const rim = new THREE.DirectionalLight(0xdce8ff,3.5)
    rim.position.set(2,1,-3)
    scene.add(key,rim)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let model: WeaponModel | undefined
    let yaw = initialYaw, pitch = initialPitch, goalYaw = yaw, goalPitch = pitch
    let resetTimer: number | undefined
    function cancelReset() {
      window.clearTimeout(resetTimer)
      resetTimer=undefined
    }
    function scheduleReset() {
      cancelReset()
      resetTimer=window.setTimeout(reset,resetDelay)
    }
    let zoom = 1, targetZoom = 1, dragging = false, moved = false, previousX = 0, previousY = 0
    let visible = true, frame = 0, start = 0, last = 0
    let distance = 2, roll = .23
    const viewPoint = new THREE.Vector3()
    function resize(){
      const {clientWidth:w,clientHeight:h} = el
      if(!w || !h || !model) return
      renderer.setSize(w,h,false)
      camera.aspect = w/h
      camera.updateProjectionMatrix()
      const ratio = model.aspect
      roll = ratio>2.3 ? .235 : .14
      const length = Math.min(1,ratio), height = Math.min(1,1/ratio)
      const vertical = height + length * Math.sin(roll) * .78
      distance = Math.max(vertical/.88, (length+height*.085)/camera.aspect/.957) / (2*Math.tan(13*Math.PI/180))
      request()
    }
    function request() {
      if(!frame && visible && model) frame = requestAnimationFrame(draw)
    }
    function draw(time: number) {
      frame=0
      if(!model) return
      const dt = Math.min(50,time-last)
      last=time
      const t=(time-start)/1000
      const smooth = reduced ? 1 : 1-Math.exp(-dt*.017)
      yaw+=(goalYaw-yaw)*smooth
      pitch+=(goalPitch-pitch)*smooth
      zoom+=(targetZoom-zoom)*smooth
      const idle = !reduced && !moved
      const entrance = reduced ? 0 : Math.max(0,1-t/.72)**3
      model.pivot.rotation.set(pitch,yaw + (idle ? Math.sin(t*.75)*.032 : 0) - entrance*.44,roll+entrance*.09,'ZXY')
      model.pivot.position.y = idle ? Math.sin(t*1.32)*.005 : 0
      // A long weapon can turn across the short side of the viewport.
      // Fit the visible extremities at each angle before applying user zoom.
      let fit = distance
      const slope = Math.tan(13*Math.PI/180)
      for(const point of model.support) {
        viewPoint.copy(point).applyQuaternion(model.pivot.quaternion)
        const required = Math.max(Math.abs(viewPoint.x)/camera.aspect,Math.abs(viewPoint.y))
        fit = Math.max(fit,viewPoint.z + required/(slope*.94))
      }
      camera.position.z=fit/zoom + entrance*.55
      renderer.render(scene,camera)
      if(idle || dragging || entrance || Math.abs(goalYaw-yaw)+Math.abs(goalPitch-pitch)+Math.abs(targetZoom-zoom)>.0002)request()
    }
    let pending:AbortController | undefined
    loadWeapon.current=async(weaponId:string)=>{
      cancelReset()
      dragging=false
      pending?.abort()
      pending=new AbortController()
      const {signal}=pending
      try{
        const next=await loadWeaponModel(familyId(weaponId),isAkimbo(weaponId),signal)
        if(signal.aborted){
          disposeWeapon(next)
          return
        }
        if(model) {
          scene.remove(model.pivot)
          disposeWeapon(model)
        }
        model=next
        scene.add(model.pivot)
        setCompact(model.aspect<2.2)
        setTurned(false)
        setFallback(false)
        yaw=goalYaw=initialYaw
        pitch=goalPitch=initialPitch
        zoom=targetZoom=1
        moved=dragging=false
        start=performance.now()
        setLoaded(weaponId)
        resize()
      }catch(error){
        if(!signal.aborted){
          console.warn('Unable to load weapon preview',error)
          setFallback(true)
        }
      }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    const visibility = new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      if(visible)request()
    })
    visibility.observe(el)
    function reset() {
      cancelReset()
      // Return by the shorter arc even after several complete turns.
      goalYaw=initialYaw
      goalPitch=initialPitch
      yaw=goalYaw+THREE.MathUtils.euclideanModulo(yaw-goalYaw+Math.PI,2*Math.PI)-Math.PI
      pitch=goalPitch+THREE.MathUtils.euclideanModulo(pitch-goalPitch+Math.PI,2*Math.PI)-Math.PI
      targetZoom=1
      moved=false
      setTurned(false)
      request()
    }
    const adjustZoom = (delta: number) => {
      if(resetTimer!==undefined)scheduleReset()
      targetZoom=delta===0 ? 1 : THREE.MathUtils.clamp(targetZoom+delta,.65,2.4)
      request()
    }
    actions.current={reset,zoom:adjustZoom}
    canvas.onpointerdown=e=>{
      if(dragging)return
      cancelReset()
      canvas.setPointerCapture(e.pointerId)
      dragging=true
      moved=true
      setTurned(true)
      previousX=e.clientX
      previousY=e.clientY
      request()
    }
    canvas.onpointermove=e=>{
      if(!dragging || !canvas.hasPointerCapture(e.pointerId))return
      goalYaw+=(e.clientX-previousX)*.011
      goalPitch+=(e.clientY-previousY)*.011
      previousX=e.clientX
      previousY=e.clientY
    }
    canvas.onlostpointercapture=()=>{
      if(!dragging)return
      dragging=false
      scheduleReset()
    }
    canvas.onwheel=e=>{
      if(!el.closest('.expanded') && !e.ctrlKey)return
      e.preventDefault()
      adjustZoom(-e.deltaY*.002)
    }
    el.onkeydown=e=>{
      const step = .22
      switch(e.key){
        case 'ArrowLeft':goalYaw-=step;break
        case 'ArrowRight':goalYaw+=step;break
        case 'ArrowUp':goalPitch-=step;break
        case 'ArrowDown':goalPitch+=step;break
        case 'Home':reset();return
        default:return
      }
      if(resetTimer!==undefined)scheduleReset()
      moved=true
      setTurned(true)
      e.preventDefault()
      request()
    }
    return ()=>{
      cancelReset()
      pending?.abort()
      el.onkeydown=null
      observer.disconnect()
      visibility.disconnect()
      cancelAnimationFrame(frame)
      if(model)disposeWeapon(model)
      environment.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    }
  },[])

  useEffect(()=>{loadWeapon.current(id)},[id])
  return <div className={'viewer'+(expanded?' expanded':'')+(compact?' compact':'')+(turned?' turned':'')}>
    <div ref={host} className={'render'+(ready?' ready':'')} tabIndex={0}
      aria-label={name+' 三维模型，可按方向键旋转，Home 键复位'}>
      {!ready && <img className={isAkimbo(id)?'paired-first':''} alt={name} src={'/weapons/'+familyId(id)+'.webp'}/>}
      {!ready && isAkimbo(id) && <img className="paired-second" alt="" src={'/weapons/'+familyId(id)+'.webp'}/>}
    </div>
    {expanded&&children}
    <div className="view-tools">
      {!fallback && <><span className="drag"><Rotate3D size={22} strokeWidth={2.5}/>拖动旋转</span>
        {expanded && <>
          <button aria-label="缩小" onClick={()=>actions.current.zoom(-.2)}><ZoomOut/></button>
          <button aria-label="放大" onClick={()=>actions.current.zoom(.2)}><ZoomIn/></button>
        </>}
        <button aria-label="重置视角" title="重置视角" onClick={()=>actions.current.reset()}><RotateCcw /></button>
      </>}
      <button aria-label={expanded?'退出全屏':'全屏查看'} title={expanded?'退出全屏':'全屏查看'} onClick={()=>setExpanded(!expanded)}>
        {expanded?<Minimize/>:<Maximize/>}
      </button>
    </div>
  </div>
}
