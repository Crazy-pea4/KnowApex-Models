// Three.js display model. Drawing coordinates follow the side elevation in
// public/weapons/car.webp, in arbitrary artwork units. No internal mechanism.
import * as T from 'three'

export function carParts(){
  const parts=[]
  let section='Front'
  const add=(geometry,paint)=>{
    const geo=geometry.index?geometry.toNonIndexed():geometry
    if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
    parts.push({geo,paint,section})
    return geo
  }
  function prism(outline,holes,depth,b){
    const path=poly=>poly.map(([x,y])=>new T.Vector2(x,y))
    const shape=new T.Shape(path(outline))
    shape.holes=holes.map(h=>new T.Path(path(h)))
    const bevel=Math.min(b,depth*.4)
    return new T.ExtrudeGeometry(shape,{
      depth:depth-2*bevel,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1
    }).translate(0,0,bevel)
  }
  const cut=(x,y,w,h,r=0)=>r?[
    [x+r,y],[x+w-r,y],[x+w,y+r],[x+w,y+h-r],
    [x+w-r,y+h],[x+r,y+h],[x,y+h-r],[x,y+r]
  ]:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
  const disc=(x,y,r,n=16)=>Array.from({length:n},(_,i)=>{
    const t=i*2*Math.PI/n
    return [x+Math.cos(t)*r,y+Math.sin(t)*r]
  })
  function plate(poly,z1,z2,paint,b=1.5,holes=[]){
    return add(prism(poly,holes,Math.abs(z2-z1),b).translate(0,0,Math.min(z1,z2)),paint)
  }
  const body=(poly,d,paint,b=2,holes=[])=>plate(poly,-d,d,paint,b,holes)
  const rail=(x1,x2,y1,y2,d,r,paint,b=1.5,holes=[])=>{
    const geo=prism(cut(y1,-d,y2-y1,2*d,r),holes,x2-x1,b)
    geo.applyMatrix4(new T.Matrix4().set(0,0,1,x1, 1,0,0,0, 0,1,0,0, 0,0,0,1))
    return add(geo,paint)
  }
  const box=(x,y,z,w,h,d,paint)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),paint)
  const ring=(x1,x2,y,r,hole,paint,b=1,n=24)=>{
    const shape=prism(disc(y,0,r,n),hole?[disc(y,0,hole,n)]:[],x2-x1,b)
    return add(shape.applyMatrix4(new T.Matrix4().set(0,0,1,x1, 1,0,0,0, 0,1,0,0, 0,0,0,1)),paint)
  }
  const sides=[1,-1]
  const flank=(side)=>(poly,a,b,paint,bevel=1,holes=[])=>plate(poly,side*a,side*b,paint,bevel,holes)
  // Shallow, stepped sockets. Keep the back caps inside their parent panels.
  function pin(x,y,z,r,side=0){
    for(const s of side?[side]:sides){
      const face=flank(s)
      face(disc(x,y,r,12),z-6,z+.9,'seam',0)
      face(disc(x,y,r*.71,12),z+.7,z+3,'nickel',.75)
      face(disc(x,y,r*.41,6),z+2.7,z+3.3,'seam',0)
    }
  }

  // A rolled annular grille. Each cell bridges the gap between its round
  // window and four neighbours. The inner lip stays visible in oblique views.
  function grille(){
    const triangles=[]
    const rows=8, count=12
    const onShell=(x,t,r)=>[x,183+Math.cos(t)*r,Math.sin(t)*r]
    function quad(a,b,c,d){triangles.push(...a,...b,...c,...a,...c,...d)}
    for(let j=0;j<rows;j++)for(let col=0;col<3;col++){
      const a=j*2*Math.PI/rows, x0=3+30*col
      const point=(i,k,l)=>{
        const t=2*Math.PI*i/count+Math.PI/4, u=Math.cos(t),v=Math.sin(t)
        const fraction=k/Math.max(Math.abs(u),Math.abs(v))
        const dx=l?u*15*fraction:u*8.7
        const dt=l?v*Math.PI/rows*fraction:v*.235
        return [x0+dx,a+dt]
      }
      for(let i=0;i<count;i++){
        const p=point(i,1,true), q=point(i+1,1,true), f=point(i,1,false), g=point(i+1,1,false)
        quad(onShell(...p,34),onShell(...f,34),onShell(...g,34),onShell(...q,34))
        quad(onShell(...g,34),onShell(...f,34),onShell(...f,26),onShell(...g,26))
      }
    }
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(triangles,3))
    mesh.computeVertexNormals()
    add(mesh,'steel')
  }
  grille()
  ring(-23,99,183,24,17,'seam',.6)
  ring(-24,-13,183,34,22,'iron',1.6)
  ring(-25,-22,183,23,17,'nickel',.7)
  ring(77,92,183,35,21,'iron',2)
  ring(93,106,183,40,17,'nickel',1)
  ring(105,118,183,42,0,'seam',1)
  for(let i=0;i<6;i++){
    const t=i*Math.PI/3
    const geo=new T.BoxGeometry(9,7,10).translate(-25,30.5,0).rotateX(t).translate(0,183,0)
    add(geo,'iron')
  }
  ring(80,115,132,10,0,'steel',.8,12)

  // Floating upper shell over a darker inner layer, with cut-through slots.
  section='Housing'
  rail(114,1118,104,204,46,13,'dark',4)
  rail(115,1090,95,116,56,7,'steel',2)
  rail(114,1104,185,204,52,6,'iron')
  rail(105,122,103,206,54,10,'steel',2,[disc(183,0,42,20)])
  const slots=[]
  for(let row=0;row<2;row++)for(let i=0;i<3-row;i++)
    slots.push(cut(199+85*i+42*row,128+15*row,54,11,4))
  for(const side of sides){
    const face=flank(side)
    face([[114,103],[121,96],[500,96],[500,182],[421,182],[366,156],[114,156]],43,61,'alloy',1.6,slots)
    face([[109,162],[366,162],[421,189],[577,189],[577,213],[452,213],[427,226],[409,203],[109,203]],48,64,'amber',2.3)
    face(cut(121,108,47,11,3),60,62,'iron',0)
    face(cut(128,111,20,4),61,63,'ivory',0)
    for(let n=0;n<3;n++)face(cut(156+n*5,111,2,4),61,63,'ivory',0)
    face([[499,157],[781,157],[781,96],[1051,96],[1048,119],[982,184],[504,184]],44,61,'alloy',1.5)
    // The two faces have different covers, switches and paintwork.
    face(cut(506,102,269,50,8),44,52,'seam',2)
    face(cut(515,110,249,35,7),51,54,'dark',1)
    if(side===1){
      face([[525,116],[543,116],[575,133],[673,133],[700,118],[774,118],[774,136],[525,136]],53,57,'steel')
      face(cut(514,142,257,9,3),52,57,'red',1)
      face(cut(505,113,17,40,4),49,72,'red',2)
      face(cut(525,139,28,12,4),54,66,'red')
      face(cut(550,104,143,12,4),53,57,'iron')
    }else{
      face(cut(512,108,221,37,6),51,61,'iron',2)
      face(cut(533,117,151,21,3),60,64,'steel')
      face(cut(743,110,18,37,4),52,73,'amber',1.5)
      for(let i=0;i<4;i++)face(cut(697+i*8,115,3,21),61,62,'seam',0)
    }
    const vents=Array.from({length:5},(_,i)=>cut(922+27*i,191,13,32,5))
    face([[759,191],[914,191],[919,183],[985,183],[1053,127],[1220,127],[1228,179],[1218,192],[1189,192],[1172,228],[921,228],[881,207],[765,207]],44,64,'amber',2,vents)
    face([[854,105],[869,101],[891,113],[939,113],[950,103],[950,137],[925,161],[925,180],[889,180],[889,159],[854,132]],56,72,'steel',3)
    face(cut(896,122,23,52,4),71,75,'seam')
    face(cut(900,124,15,25,3),74,78,'nickel',1)
    for(let n=0;n<3;n++)face(cut(901,155+5*n,13,2),74,76,'metal',0)
    face(cut(1087,192,84,37,5),56,69,'steel')
    face(cut(1092,199,46,11,3),68,74,side===1?'ivory':'red')
    face(cut(1090,205,33,6,2),69,76,'iron',0)
    face(cut(1154,164,68,20,3),63,66,'metal')
  }
  for(const [x,y,z,r] of [[135,182,64,13],[124,105,61,6],[495,104,61,6],[434,204,64,7],[819,142,61,13],[791,106,61,6],[1196,144,64,14],[1128,209,74,12],[1069,217,64,8]])pin(x,y,z,r)

  section='Spine'
  rail(67,1102,81,95,39,4,'iron',1)
  rail(82,995,75,84,31,4,'seam',1)
  for(let i=0;i<28;i++){
    const x=76+33*i
    rail(x,x+23,68,78,40,4,i%6===0?'steel':'metal',.95)
  }
  for(const s of sides){
    const face=flank(s)
    face([[70,85],[82,79],[223,79],[223,91],[106,92],[94,109],[70,109]],23,42,'metal',1.5)
    face([[225,84],[235,64],[235,9],[243,5],[253,6],[267,42],[289,71],[290,86]],21,31,'iron',2)
    face([[240,12],[248,12],[257,44],[240,44]],30,32,'amber',.5)
    face([[985,89],[993,63],[1030,52],[1054,21],[1104,40],[1116,63],[1092,69],[1053,69],[1050,89]],23,40,'metal',1.3)
    face(cut(1062,56,44,9,2),39,43,'seam')
  }
  body(cut(224,68,66,21,4),36,'steel',1.2)
  rail(239,253,24,76,4,2,'iron',1)
  box(246,24,0,10,10,7,'marker')
  rail(1046,1114,10,64,39,12,'iron',1.8,[cut(17,-30,38,60,9)])
  rail(1108,1118,10,65,39,12,'steel',1.2,[cut(17,-30,38,60,9)])
  rail(1117,1120,11,14,27,1,'amber',0)
  body([[995,69],[1001,49],[1042,30],[1050,32],[1050,71]],25,'dark',1.2)
  for(let i=0;i<4;i++)rail(999+11*i,1005+11*i,46-i*5,62,22,2,'steel',.7)
  pin(247,77,36,10)
  pin(282,77,36,6)
  pin(1018,78,40,10)
  pin(1096,36,40,9)

  section='Handguard'
  rail(96,450,235,314,47,14,'dark',4)
  rail(108,451,237,246,59,3,'metal')
  rail(116,448,308,318,57,4,'metal')
  rail(113,436,211,237,36,9,'iron')
  rail(98,121,237,311,51,13,'steel',2)
  rail(83,260,209,231,49,5,'steel',2)
  for(const s of sides){
    const face=flank(s)
    const open=[]
    for(let i=0;i<6;i++){
      for(let j=0;j<2;j++){
        const x=121+i*53,y=249+j*35
        open.push(cut(x,y,39,24,7))
        face(cut(x-1,y-1,41,26,7),46,49,'seam',0)
        face(cut(x+6,y+4,27,14,4),48,50,'iron',0)
      }
      face(disc(114+i*53,280,5,8),64,67,'seam',.8)
    }
    face([[94,242],[427,242],[450,258],[450,311],[114,311],[94,284]],44,65,'steel',2,open)
    face(cut(342,210,72,24,3),34,57,'metal',2)
    face(cut(100,213,84,12,4),48,53,'iron',1)
  }
  pin(142,262,55,13)
  pin(192,262,55,13)
  pin(404,223,57,11)
  rail(113,445,316,327,32,4,'dark')
  for(let i=0;i<12;i++)rail(119+i*27,137+i*27,321,335,42,6,'iron',1)
  rail(217,347,318,347,55,7,'metal',2)
  body([[244,349],[330,349],[325,467],[314,506],[280,530],[249,528]],33,'rubber',7)
  for(let i=0;i<7;i++){
    rail(242,277,382+21*i,392+21*i,34,4,'dark',1.8)
    rail(240,257,383+21*i,389+21*i,31,2,'rubber',.8)
  }
  for(const s of sides){
    const face=flank(s)
    face([[284,379],[317,379],[314,460],[301,499],[283,510]],30,37,'grip',2)
    face(cut(245,333,88,38,5),29,45,'iron',2)
    face(disc(305,353,20),34,48,'metal',1)
  }
  pin(305,353,48,16)
  pin(267,359,45,7)
  pin(231,332,55,6)
  pin(335,332,55,6)

  section='Chassis'
  body([[398,195],[906,193],[932,239],[924,380],[890,389],[886,409],[695,413],[628,311],[455,310],[449,262],[398,233]],44,'dark',5)
  body([[452,216],[885,213],[909,242],[905,375],[885,386],[747,382],[677,265],[455,265]],49,'metal',3)
  for(const s of sides){
    const face=flank(s)
    face([[454,268],[663,268],[724,374],[714,406],[696,406],[632,309],[618,304],[454,304]],40,49,'rubber',3)
    face([[456,269],[667,269],[726,373],[719,380],[653,283],[456,283]],47,51,'iron',1.4)
    face([[429,230],[452,212],[573,211],[595,234],[751,234],[768,205],[892,205],[906,217],[906,279],[820,279],[798,262],[454,260]],48,57,'steel',1.8)
    face([[572,232],[580,180],[593,171],[729,171],[742,180],[744,231],[736,239],[584,239]],48,68,'iron',2)
    face(cut(587,178,149,54,7),66,71,'metal',1.5)
    face(cut(592,179,139,9,3),70,73,'amber',1)
    face(cut(609,192,107,33,5),69,74,'dark',1)
    if(s===1){
      for(const x of [611,663]){
        face([[x,195],[x+12,195],[x+47,222],[x+35,222]],73,78,'steel',.7)
        face([[x+35,195],[x+47,195],[x+12,222],[x,222]],73,78,'steel',.7)
      }
    }else{
      for(let i=0;i<5;i++)face(cut(621+18*i,196,7,25,3),73,78,i===0?'amber':'steel',1)
    }
    face(cut(461,218,104,33,4),56,62,'iron',1)
    face(cut(466,221,94,26,2),61,64,'nickel',1)
    face(cut(471,224,6,20),64,65,'red',0)
    face([[681,270],[707,270],[769,379],[757,386],[744,378]],49,60,'metal',2)
    face([[711,253],[738,253],[779,296],[803,294],[811,309],[779,309],[812,369],[877,369],[884,384],[782,384]],47,58,'steel',2)
    face([[737,248],[760,239],[807,239],[816,254],[797,272],[766,272]],53,61,'iron',1)
    face([[788,284],[841,284],[879,350],[819,350]],48,65,'iron',2)
    for(let i=0;i<8;i++)face(cut(794+4.3*i,287+7.5*i,45,3),64,68,'steel',.9)
    face(cut(763,213,96,16,3),56,60,'seam',1)
    face(cut(777,217,55,7,2),59,62,'metal',.65)
    face(cut(s>0?815:766,209,18,22,3),58,67,s>0?'nickel':'red',1)
    face(disc(878,257,18),56,65,'seam',1.7)
    face(disc(878,257,12),64,70,'rubber',1.8)
    for(let j=0;j<6;j++)face(cut(870,249+3*j,16,1),69,71,'iron',0)
    for(const [x,y,z,r] of [[598,220,72,7],[728,220,72,7],[592,256,57,9],[686,256,57,6],[730,259,61,8],[838,319,69,7],[892,296,49,6],[891,365,49,7],[792,374,59,8],[882,219,57,6],[758,369,60,6]]){
      pin(x,y,z,r,s)
    }
  }

  section='Magazine'
  rail(716,890,387,432,50,8,'seam',2)
  body([[687,420],[741,420],[747,401],[761,394],[883,394],[897,401],[907,459],[882,487],[710,487]],57,'steel',4)
  for(const s of sides){
    const face=flank(s)
    face([[694,426],[745,426],[754,403],[884,403],[898,460],[878,480],[720,480]],56,62,'dark',1.7)
    face(cut(719,451,167,28,11),61,66,'metal',1.2)
    face(cut(722,454,161,22,9),65,68,'amber',1)
    face(cut(783,411,72,13,2),62,64,'rubber',0)
  }
  for(let i=0;i<6;i++)rail(723+26*i,739+26*i,487,492,45,2,'rubber',.9)
  for(const x of [736,870])pin(x,465,68,8)
  for(const x of [768,870])pin(x,416,62,7)

  section='Grip'
  // The guard and the grip form a frame around open space on both sides.
  body([[901,223],[1217,222],[1235,256],[1182,263],[1165,285],[1172,308],[1250,422],[1240,459],[1184,499],[1091,367],[961,367],[924,386],[902,386]],36,'dark',6,[
    [[920,261],[1045,261],[1069,276],[1078,309],[1065,340],[1031,354],[967,354],[942,331],[920,293]]
  ])
  body([[1011,254],[1042,254],[1035,294],[1012,339],[1019,303]],10,'metal',2)
  body([[1026,261],[1036,261],[1026,299],[1014,326],[1022,295]],12,'steel',1)
  body([[1091,261],[1171,261],[1166,308],[1249,428],[1233,464],[1182,496],[1096,369],[1085,335]],42,'rubber',5)
  body([[1162,482],[1230,435],[1246,415],[1259,436],[1249,464],[1185,505]],46,'iron',3)
  for(let i=0;i<5;i++){
    const x=1188+12*i,y=502-7.6*i
    body([[x-6,y-6],[x+2,y-11],[x+6,y-1],[x-2,y+4]],35,'rubber',1.3)
  }
  for(const s of sides){
    const face=flank(s)
    face([[1096,264],[1173,264],[1161,288],[1172,311],[1243,424],[1233,452],[1185,485],[1093,351],[1104,307]],41,46,'dark',2)
    face([[1103,271],[1164,271],[1155,291],[1166,316],[1237,425],[1227,450],[1187,475],[1101,349],[1111,306]],45,50,'grip',2)
    face([[917,241],[958,231],[1209,232],[1212,254],[946,255],[919,266]],34,49,'iron',1.7)
    face([[904,257],[916,257],[928,310],[968,355],[934,377],[909,377]],34,45,'metal',2)
  }
  pin(1197,376,50,8)
  pin(929,365,45,8)

  section='Stock'
  body([[1080,108],[1197,109],[1245,122],[1616,122],[1639,167],[1613,376],[1566,376],[1349,301],[1326,306],[1281,322],[1254,350],[1234,389],[1196,340],[1231,323],[1247,300],[1245,277],[1215,261],[1114,254]],37,'rubber',5,[
    [[1369,192],[1378,168],[1551,168],[1583,192],[1570,338],[1552,353],[1381,292]]
  ])
  body([[1099,88],[1216,88],[1248,116],[1292,118],[1284,142],[1113,133]],43,'iron',4)
  body([[989,99],[1086,84],[1115,94],[1132,119],[1046,123],[979,183],[951,180]],54,'alloy',3)
  body([[1230,123],[1580,123],[1602,143],[1575,162],[1375,164],[1357,189],[1243,190]],42,'dark',3)
  rail(1270,1540,115,128,35,6,'iron',1.5)
  rail(1276,1532,113,121,27,3,'rubber',1.3)
  for(const x of [1296,1308,1320,1484,1496,1508])
    rail(x,x+6,110,116,27,2,'dark',.7)
  rail(1367,1550,192,201,19,4,'nickel',1.4)
  rail(1530,1581,176,210,29,5,'steel')
  body([[1575,123],[1627,123],[1640,135],[1664,178],[1641,375],[1629,387],[1565,381],[1523,366],[1574,348],[1587,196]],48,'rubber',5)
  body([[1628,130],[1648,143],[1665,181],[1643,375],[1628,386],[1616,382],[1630,186]],56,'dark',3)
  for(let i=0;i<6;i++){
    rail(1643-2.4*i,1669-3.25*i,170+34*i,184+34*i,54,5,'iron',1)
    rail(1666-3.25*i,1671-3.25*i,172+34*i,181+34*i,42,3,'rubber',.8)
  }
  for(const s of sides){
    const face=flank(s)
    face([[1243,149],[1343,149],[1367,166],[1367,274],[1380,294],[1232,251]],34,43,'iron',2)
    face([[1579,133],[1619,133],[1630,167],[1616,371],[1575,371],[1592,350],[1605,174]],44,51,'metal',2.2)
    face([[1579,133],[1619,133],[1631,172],[1626,251],[1603,251],[1606,175]],51,54,'amber',1)
    face(cut(1249,146,17,55,7),42,49,'metal',1)
    face(cut(1253,151,9,43,4),48,50,'seam',0)
    for(let i=0;i<3;i++)face([[1155+i*20,92],[1165+i*20,92],[1188+i*20,117],[1178+i*20,117]],42,46,'metal',1)
    face(disc(1310,221,25,24),42,45,'metal',1)
    face(disc(1310,221,22,24),44,46,'ivory',0)
    for(let i=0;i<3;i++){
      const t=i*Math.PI*2/3
      face([[0,6],[-12,12],[-6,18],[5,17],[8,10],[10,2]].map(([x,y])=>[1310+x*Math.cos(t)-y*Math.sin(t),221+x*Math.sin(t)+y*Math.cos(t)]),45,47,'red',.4)
    }
  }
  for(const [x,y,z,r] of [[1151,114,46,6],[1194,219,37,8],[1334,172,43,5],[1616,175,54,7],[1605,362,51,7],[1094,104,54,6]])pin(x,y,z,r)
  return parts
}
