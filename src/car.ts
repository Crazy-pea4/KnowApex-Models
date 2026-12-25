import * as THREE from 'three'

// Profile coordinates are in the same reference system as the skin. Each
// assembly has its own depth, bevel, cutouts and material on its machined edges.
type Profile = number[][]
export function buildCar(skin: THREE.Texture) {
  const group = new THREE.Group()
  const metal = (color: number, roughness = 0.52) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.54 })
  const steel = metal(0x54585d), black = metal(0x17191c), rubber = metal(0x232529, .85)
  const silver = metal(0x969da4, .36), orange = metal(0xff8715), cavity = metal(0x08090a, .95)
  const paint = new THREE.MeshStandardMaterial({
    map: skin, bumpMap: skin, bumpScale: 1.45, roughness: .64, metalness: .28,
  })
  const place = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[],
    x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(834 - x, 267 - y, z)
    group.add(mesh)
    return mesh
  }
  function plate(profile: Profile, depth: number, edge = black, bevel = 3, holes: Profile[] = []) {
    const points = (line: Profile) => line.map(([x,y]) => new THREE.Vector2(-x,-y))
    const shape = new THREE.Shape(points(profile))
    shape.holes = holes.map(hole => new THREE.Path(points(hole)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth * 2 - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2,
    })
    const {position,uv} = geo.attributes
    for(let i=0; i<position.count; i++){
      uv.setXY(i, -position.getX(i)/1669, 1 + position.getY(i)/535)
    }
    place(geo,[paint,edge],0,0,bevel-depth)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, material = black) {
    return place(new THREE.BoxGeometry(w,h,d),material,x,y,z)
  }
  function tube(x: number, y: number, r: number, length: number, material = steel, inside = 0) {
    const cross = new THREE.Shape()
    cross.absarc(0,0,r,0,Math.PI*2,false)
    if (inside) {
      const hole = new THREE.Path()
      hole.absarc(0,0,inside,0,Math.PI*2,true)
      cross.holes.push(hole)
    }
    const part = new THREE.ExtrudeGeometry(cross,{depth:length,bevelSegments:1,bevelThickness:1,bevelSize:1})
    place(part, material, x+length/2,y,0).rotation.y = Math.PI/2
  }
  // Skeleton stock, shoulder pad, grip and trigger guard
  plate([[1095,88],[1215,88],[1251,121],[1624,121],[1644,155],[1624,380],[1566,380],
    [1346,304],[1305,313],[1268,342],[1238,378],[1260,440],[1241,469],[1186,505],
    [1172,492],[1092,367],[935,367],[902,338],[902,230],[1076,199]],40,rubber,5,[
    [[1366,197],[1375,172],[1522,172],[1572,196],[1569,310],[1546,341],[1498,338],[1372,293]],
    [[1161,265],[1237,266],[1246,286],[1220,326],[1195,329],[1168,303]],
    [[924,261],[1058,261],[1080,297],[1071,338],[1044,355],[961,355],[923,315]]
  ])
  plate([[1011,262],[1035,259],[1044,292],[1037,316],[1019,341],[1016,339],[1023,301]],12,steel,2)
  plate([[1576,124],[1636,125],[1652,142],[1665,173],[1642,370],[1626,386],[1563,380],
    [1530,366],[1574,329],[1585,196]],56,rubber,6)
  for(let i=0;i<6;i++) box(1656-i*3.5,180+i*32,0,12,17,89,rubber)
  plate([[1107,270],[1162,270],[1167,303],[1242,419],[1240,445],[1187,488],[1098,351]],47,black,4)
  plate([[1096,123],[1227,123],[1255,157],[1244,226],[1181,239],[1175,258],[916,258],
    [894,215],[968,160]],50,steel)
  // Magazine well and lower frame
  plate([[385,190],[742,205],[903,190],[909,385],[891,391],[886,421],[704,434],[683,395],
    [636,310],[393,305]],51,black,5)
  plate([[623,261],[759,255],[906,256],[900,385],[702,398]],56,steel)
  plate([[687,419],[741,417],[758,393],[889,393],[908,463],[886,490],[712,489]],57,black,4)
  plate([[690,421],[747,418],[758,398],[881,398],[897,459],[880,481],[726,484]],61,rubber,2)
  plate([[721,453],[882,453],[888,462],[879,476],[728,478]],64,orange,1)
  // Upper receiver and orange inset trim
  plate([[109,101],[127,94],[989,94],[1001,76],[1111,76],[1121,104],[1153,137],
    [1070,226],[928,222],[890,205],[769,206],[739,258],[454,263],[410,216],[108,206]],61,steel,5)
  plate([[108,159],[373,163],[428,188],[579,192],[578,225],[433,225],[408,207],[108,202]],65,orange,2)
  plate([[748,194],[978,193],[1058,126],[1220,126],[1232,188],[1093,190],
    [1088,224],[985,222],[975,204],[759,204]],64,orange,2)
  plate([[511,104],[780,103],[780,151],[513,151]],65,black,2)
  plate([[585,180],[595,171],[733,171],[744,182],[744,238],[587,238]],72,steel,3)
  plate([[850,99],[861,101],[950,99],[946,125],[924,143],[923,183],[888,184],[888,143],[850,120]],70,steel,2)
  for (const side of [-1,1]) {
    box(513,134,side*71,16,38,18,metal(0xdc3020))
    for(let i=0;i<5;i++)box(931+27*i,205,side*65,9,35,4,black)
    box(1270,175,side*41,94,14,3,black)
  }
  // Front housing, vertical foregrip, barrel liner and barrel shroud
  plate([[96,208],[402,210],[450,255],[446,318],[122,318],[96,286]],60,black,4)
  plate([[96,243],[413,241],[449,269],[449,315],[118,315],[96,282]],66,steel,2)
  plate([[219,322],[344,322],[338,347],[324,360],[325,466],[311,505],[282,531],
    [248,529],[248,351],[220,347]],39,rubber,5)
  plate([[249,349],[326,348],[323,469],[307,500],[280,529],[249,527]],43,rubber,3)
  for(let i=0;i<7;i++) box(248,382+i*21,0,14,11,75,rubber)
  tube(58,183,30,118,black,19)
  tube(96,183,34,14,silver,21)
  tube(-7,183,31,18,steel,19)
  tube(-19,183,35,10,black,21)
  tube(52,183,17,136,cavity,12)
  tube(58,183,13,119,cavity)
  tube(119,132,10,66,black)
  for (let i=0;i<3;i++) {
    for(let j=0;j<8;j++) {
      const angle = Math.PI/4*j
      const port = place(new THREE.CylinderGeometry(7,7,3,12),cavity,16+i*28,
        183-Math.cos(angle)*30,Math.sin(angle)*30)
      port.rotation.x = angle
    }
  }
  // Rails, raised front and rear sights
  plate([[70,94],[81,80],[1047,78],[1047,95],[120,96],[101,110],[71,110]],34,black,2)
  for(let i=0;i<29;i++) box(300+i*24.5,74,0,17,12,75,steel)
  for(let i=0;i<13;i++) box(135+i*24.5,323,0,17,13,90,black)
  plate([[227,86],[237,62],[237,4],[251,4],[268,39],[291,67],[291,90]],24,black,2)
  plate([[991,87],[998,54],[1050,32],[1055,13],[1092,13],[1116,38],[1115,65],[1050,66],[1048,91]],39,black,3)
  box(238,17,0,8,24,18,orange)
  tube(1083,40,16,78,black,10)
  for (const side of [-1,1]) {
    box(1084,18,side*29,51,7,7,orange)
    box(247,10,side*24,15,6,4,orange)
    box(1158,110,side*42,92,22,9,rubber)
  }
  // Inset fasteners with machined rims and hex sockets
  const bolt = (x: number,y: number,z: number,r: number) => {
    for(const side of [-1,1]) {
      for(const [radius,offset,material,segments] of [[r,0,black,16],[r*.79,2,silver,16],[r*.48,3,black,6]] as const) {
        const head = place(new THREE.CylinderGeometry(radius,radius,3,segments),material,x,y,(z+offset)*side)
        head.rotation.x = Math.PI/2
      }
    }
  }
  for (const args of [[135,184,66,14],[121,104,61,6],[500,104,61,6],[524,105,66,9],
    [769,105,66,9],[793,106,62,6],[1196,144,65,14],[1069,218,65,9],[880,259,56,17],
    [306,355,45,20],[736,466,65,8],[872,465,65,8],[730,260,57,9],[142,263,67,12],
    [192,263,67,12],[1616,174,57,7],[1605,362,57,7],[1197,376,47,6],[1019,78,40,11],
    [246,78,25,11],[691,257,56,6],[433,204,66,6],[405,224,60,13],[1133,213,51,12]]) {
    bolt(args[0],args[1],args[2],args[3])
  }
  return group
}
