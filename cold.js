// Stylized section of a cryogenic optical chamber, in scene units.
// Local origin: table centre. The excitation axis follows +X at y = 1.55.
window.makeCold = function makeCold(T) {
  const group = new T.Group(), sample = new T.Group(), shell = new T.Group();
  group.name = 'Cryostat'; sample.name = 'Silicon chip and carrier'; shell.name = 'Cutaway enclosure and optical port';
  sample.position.set(0, 1.55, 0);
  group.add(shell, sample);
  const pi = Math.PI, turn = 2*pi, V = T.Vector3;
  const metal = (color, metalness=.74, roughness=.29) => new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
  const frost = metal(0xcad4de), satin = metal(0x8999ab,.69,.35), edge = metal(0xe3ecf3,.81,.2);
  const steel = metal(0x465467,.74,.31), gasket = metal(0x162232,.15,.58);
  const blue = metal(0x2058bb,.48,.29), navy = metal(0x12396d,.48,.37);
  const copper = metal(0xd67f45,.72,.3), gold = metal(0xf2b74b,.66,.24);
  const wire = metal(0x142533,.15,.43), teal = metal(0x0c9fbe,.37,.27);
  const wafer = metal(0x283f88,.45,.16), indigo = metal(0x486acc,.49,.28);
  const glass = metal(0x4abece,.22,.16);
  glass.transparent = true; glass.opacity = .30; glass.depthWrite = false;
  const lamp = new T.MeshBasicMaterial({color:0x74edec});
  // Keep distinct moving/removable parts, batch stationary solids by finish.
  const batches = new Map();
  function add(part, geom, mat, x, y, z, axis) {
    if (axis==='X') geom.rotateZ(-pi/2);
    if (axis==='Z') geom.rotateX(pi/2);
    geom.translate(x,y,z);
    const g = geom.index ? geom.toNonIndexed() : geom;
    if(!g.attributes.normal) g.computeVertexNormals();
    if(!batches.has(part)) batches.set(part, new Map());
    const byMat = batches.get(part);
    if(!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat).push(g);
    if(g!==geom) geom.dispose();
  }
  const box = (p,m,x,y,z,w,h,d) => add(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  const pin = (p,m,x,y,z,r,h,axis,n=20) => add(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z,axis);
  function ring(p,m,x,y,z,r,h,i=0,axis='Y',b=.01,n=64,theta=0,len=turn) {
    const k=Math.min(h*.36,(r-i)*.32,b), a=h/2;
    let profile=[[i,-a],[r-k,-a],[r,-a+k],[r,a-k],[r-k,a],[i,a]];
    if(i) profile.push([i,-a]);
    const shape = profile.map(v=>new T.Vector2(...v));
    add(p,new T.LatheGeometry(shape,n,theta,len),m,x,y,z,axis);
  }
  const band = (m,y,r,h,i=0,b=.015) => ring(group,m,0,y,0,r,h,i,'Y',b);
  function path(p,m,r,pts,steps=24) {
    const curve=new T.CatmullRomCurve3(pts.map(v=>new V(...v)));
    add(p,new T.TubeGeometry(curve,steps,r,8,false),m,0,0,0);
  }
  function bolts(p,rad,y,num,r=.048,off=0) {
    for(let j=0;j<num;j++){
      const t=turn*(j+off)/num, x=rad*Math.sin(t), z=rad*Math.cos(t);
      pin(p,steel,x,y+.008,z,r*1.33,.016,'Y',12);
      pin(p,edge,x,y+.033,z,r,.043,'Y',12);
      pin(p,gasket,x,y+.055,z,r*.53,.003,'Y',6);
    }
  }
  // Vacuum base, clamping rings, cold plate and thermally isolated supports.
  band(gasket,.036,1.174,.072);
  band(satin,.128,1.255,.15,0,.032);
  band(edge,.193,1.238,.035);
  band(steel,.224,1.042,.036);
  band(blue,.299,1.097,.129);
  band(navy,.345,1.099,.017);
  band(frost,.421,1.136,.122);
  band(steel,.47,.984,.036);
  band(copper,.493,.867,.045);
  band(gold,.524,.729,.045);
  bolts(group,1.159,.21,12,.043,.5);
  bolts(group,.619,.548,8,.031,.5);
  // Back and sides of the jacket. The rectangular window section has
  // a circular bore aligned to the radial collection flange.
  const R=1.057, I=.996, bottom=.482, top=2.57, yc=1.55;
  const frontStart=pi*.32, frontEnd=turn-pi*.303;
  const phi=pi*1.5, range=.478;
  function wall(t1,t2) {
    ring(shell,frost,0,(top+bottom)/2,0,R,top-bottom,I,'Y',.008,Math.max(4,Math.ceil((t2-t1)*14)),t1,t2-t1);
  }
  wall(frontStart,phi-range); wall(phi+range,frontEnd);
  // Front cut faces.
  for(const angle of [frontStart,frontEnd]){
    let cap=new T.BoxGeometry(.024,top-bottom,R-I+.005);
    cap.rotateY(angle);
    add(shell,cap,edge,Math.sin(angle)*(R+I)*.5,(top+bottom)*.5,Math.cos(angle)*(R+I)*.5);
  }
  const bore=.33, verts=[];
  function quad(a,b,c,d){ verts.push(...a,...b,...c,...a,...c,...d); }
  function cell(t,r,side) {
    const u=t-phi;
    return [r*Math.sin(t),yc+side*Math.sqrt(Math.max(0,bore*bore-Math.pow(r*Math.sin(u),2))),r*Math.cos(t)];
  }
  for(let k=0;k<48;k++){
    const a=phi-range+range*k/24,b=phi-range+range*(k+1)/24;
    for(const sign of [-1,1]){
      for(const depth of [R,I]){
        const l=cell(a,depth,sign),r=cell(b,depth,sign),end=sign>0?top:bottom;
        quad(l,r,[r[0],end,r[2]],[l[0],end,l[2]]);
      }
      if(Math.abs((a+b)*.5-phi)<=Math.asin(bore/I))quad(cell(a,I,sign),cell(b,I,sign),cell(b,R,sign),cell(a,R,sign));
    }
  }
  const boreGeo = new T.BufferGeometry();
  boreGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));boreGeo.computeVertexNormals();
  add(shell,boreGeo,frost,0,0,0);
  for(const y of [.53,.59,2.47,2.52])ring(shell,steel,0,y,0,R+.003,.015,I,'Y',.002,54,frontStart,frontEnd-frontStart);
  // Optical viewport. The central bore remains open even at the inner lip.
  const port=(m,x,r,h,i)=>ring(shell,m,x,yc,0,r,h,i,'X',.009,48);
  port(satin,-1.022,.407,.23,.328);
  port(steel,-1.144,.411,.037,.328);
  port(frost,-1.24,.543,.17,.318);
  port(edge,-1.33,.49,.021,.313);
  port(navy,-1.35,.377,.034,.31);
  port(blue,-1.374,.35,.02,.298);
  port(gasket,-1.356,.31,.023,.286);
  pin(shell,glass,-1.354,yc,0,.29,.012,'X',56);
  for(let j=0;j<10;j++){
    const t=turn*(j+.5)/10,y=yc+.436*Math.cos(t),z=.436*Math.sin(t);
    pin(shell,steel,-1.367,y,z,.044,.056,'X',12);
    pin(shell,gasket,-1.396,y,z,.022,.004,'X',6);
  }
  // The cold finger passes behind the substrate, leaving the left face exposed.
  band(steel,.591,.404,.088);
  band(copper,.655,.365,.05);
  box(group,copper,.145,.94,0,.341,.55,.423);
  for(let j=0;j<5;j++) box(group,gold,.145,.737+j*.087,0,.397,.033,.48);
  box(group,copper,.181,yc,0,.332,.739,.693);
  box(group,gold,.084,yc,0,.143,.686,.733);
  box(group,steel,.033,yc,0,.068,.579,.563);
  box(sample,gold,.011,0,0,.03,.485,.467);
  box(sample,wafer,-.009,0,0,.012,.369,.369);
  for(let j=0;j<4;j++) for(let k=0;k<4;k++)
    box(sample,(j+k)%3?indigo:wafer,-.016,(k-1.5)*.088,(j-1.5)*.088,.003,.081,.081);
  for(let i of [-1,1]){
    for(let j of [-1,1]) {
      pin(group,steel,-.005,yc+i*.296,j*.309,.032,.046,'X',12);
      pin(group,gasket,-.03,yc+i*.296,j*.309,.016,.006,'X',6);
    }
    for(let j=0;j<10;j++)box(sample,edge,-.008,(j-4.5)*.04,i*.208,.012,.02,.027);
    for(let k=0;k<3;k++){
      const z=.415+.024*k;
      path(group,[teal,gold,wire][k],.01,[[.09,yc-.18+k*.043,i*.351],[.21,1.35,i*z],[.37,.97,i*(z+.054)],[.46,.58,i*.308]]);
    }
    path(group,copper,.05,[[.25,1.78,i*.232],[.32,1.96,i*.361],[.37,2.25,i*.26],[.24,2.56,i*.12]]);
  }
  // Lid and two-stage cryocooler.
  band(copper,2.505,.434,.121);
  band(satin,2.592,1.157,.118);
  band(gasket,2.664,1.134,.032);
  band(frost,2.765,1.217,.176,0,.024);
  band(edge,2.842,1.208,.029);
  bolts(group,1.079,2.858,16,.051,.5);
  band(steel,2.89,.93,.078);
  band(satin,2.966,.871,.101);
  band(blue,3.222,.819,.468,0,.024);
  for(let j=0;j<3;j++)band(navy,3.059+j*.048,.822,.016);
  band(navy,3.451,.822,.04);
  band(frost,3.526,.899,.134,0,.022);
  band(steel,3.601,.68,.042);
  band(blue,3.656,.615,.096);
  band(satin,3.709,.408,.03);
  bolts(group,.777,3.593,12,.039);
  // Two insulated supply lines terminate at compression fittings.
  for(let i of [-1,1]) {
    let x=.239*i;
    pin(group,steel,x,3.738,.044,.132,.08,'Y',20);
    pin(group,gold,x,3.824,.044,.124,.108,'Y',6);
    pin(group,steel,x,3.9,.044,.092,.079,'Y',16);
    pin(group,i===1?teal:blue,x,3.939,.044,.097,.032,'Y',16);
    let route=[[x,3.936,.044],[x,4.068,.044],[x+.064*i,4.237,-.135],[.49*i,4.235,-.524],[.681*i,3.92,-.724],[.696*i,3.042,-.71]];
    path(group,wire,.071,route,32);
    pin(group,frost,.696*i,2.965,-.71,.092,.221,'Y',6);
    pin(group,navy,.696*i,3.076,-.71,.089,.04);
  }
  // Small instrument status mark on the front anodized neck.
  box(group,navy,-.012,3.314,.819,.351,.084,.018);
  box(group,lamp,-.106,3.314,.835,.069,.024,.016);
  for(let [part,byMat] of batches){
    for(let [mat,geoms] of byMat) {
      let merged = new T.BufferGeometry(), count = geoms.reduce((s,g)=>s+g.attributes.position.count,0);
      for(let attr of ['position','normal','uv']){
        const size = attr==='uv'?2:3, buf = new Float32Array(count*size);
        let offset=0;
        for(const g of geoms) {
          if(g.attributes[attr]) buf.set(g.attributes[attr].array,offset);
          offset+=g.attributes.position.count*size;
        }
        merged.setAttribute(attr,new T.BufferAttribute(buf,size));
      }
      geoms.forEach(g=>g.dispose());
      const obj=new T.Mesh(merged,mat);
      obj.castShadow=obj.receiveShadow=!mat.transparent && mat!==lamp;
      part.add(obj);
    }
  }
  return {group,sample,shell};
};
