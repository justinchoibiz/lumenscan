/* Optical head and InGaAs spectrograph, original concept geometry.
   Local axes +X for pump and +Z for detection, beam height 1.55. */
window.makeLaser=function(T){
  const V=T.Vector3, pi=Math.PI;
  const laser=new T.Group(),detector=new T.Group();
  laser.name='532 nm excitation head';detector.name='NIR spectrograph';
  function mat(name,color,metalness,roughness,extra={}){
    const m=new T.MeshStandardMaterial({color,metalness,roughness,...extra});m.name=name;return m
  }
  const cobalt=mat('Anodized cobalt',0x2058bb,.53,.29),
    bright=mat('Edge anodization',0x4386dd,.48,.27),
    navy=mat('Blue anodized grooves',0x123165,.55,.44),
    grey=mat('Satin aluminum',0xbcc9d3,.68,.35),
    white=mat('Powder coated aluminum',0xd6dfe6,.29,.38),
    edge=mat('Turned stainless steel',0xcbd6e0,.84,.21),
    gun=mat('Gunmetal',0x526371,.58,.33),
    coal=mat('Graphite',0x222c39,.41,.36),
    rubber=mat('Rubber',0x121c27,.07,.65),
    hole=mat('Aperture',0x060d18,.01,.79),
    led=mat('Emission indicator',0x8effcb,.07,.18,{emissive:0x29f894,emissiveIntensity:1.35}),
    ar=mat('NIR entrance window',0x151748,.18,.09,{emissive:0x5f2ab4,emissiveIntensity:.34}),
    optic=mat('Pump exit window',0x006c5b,.12,.11,{emissive:0x08ff8b,emissiveIntensity:.6}),
    amber=mat('Interlock',0xe29b37,.26,.31);
  let batches=new Map();
  function add(m,g,x,y,z,axis='z'){
    if(axis==='x')g.rotateY(pi/2);
    if(axis==='-x')g.rotateY(-pi/2);
    if(axis==='y')g.rotateX(-pi/2);
    g.translate(x,y,z);
    if(g.index)g=g.toNonIndexed();
    let a=batches.get(m);
    if(!a){a=[[],[],[]];batches.set(m,a)}
    ['position','normal','uv'].forEach((s,i)=>{const t=g.attributes[s].array;for(let j=0;j<t.length;j++)a[i].push(t[j])});
  }
  function bake(root){
    batches.forEach((data,m)=>{
      const g=new T.BufferGeometry();
      ['position','normal','uv'].forEach((s,i)=>g.setAttribute(s,new T.Float32BufferAttribute(data[i],i===2?2:3)));
      const mesh=new T.Mesh(g,m);mesh.name=root.name+' / '+m.name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
    });
    batches=new Map()
  }
  // Analytic edge normals keep highlights continuous along machined corners.
  function box(m,x,y,z,w,h,d,r=0){
    if(!r)return add(m,new T.BoxGeometry(w,h,d),x,y,z);
    r=Math.min(w/2,h/2,d/2,r);
    const g=new T.BoxGeometry(w,h,d,5,5,5),p=g.attributes.position,n=g.attributes.normal;
    const ext=[w/2,h/2,d/2],q=[0,0,0],a=[0,0,0];
    for(let k=0;k<p.count;k++){
      for(let j=0;j<3;j++){
        const t=p.array[k*3+j]/ext[j];q[j]=Math.sign(t)*(ext[j]-r);
        a[j]=Math.sign(t)*Math.max(0,Math.round((Math.abs(t)-.2)*2.5))*.5;
      }
      let f=1/Math.hypot(...a);
      for(let j=0;j<3;j++){n.array[k*3+j]=a[j]*f;p.array[k*3+j]=q[j]+a[j]*f*r}
    }
    add(m,g,x,y,z)
  }
  function disk(m,x,y,z,r,h,axis='y',seg=24){
    add(m,new T.CylinderGeometry(r,r,h,seg).rotateX(pi/2),x,y,z,axis)
  }
  function rim(m,x,y,z,r,t,axis){
    add(m,new T.TorusGeometry(r,t,6,32),x,y,z,axis)
  }
  function screw(x,y,z,axis='y',r=.042){
    let dx=axis==='x'?1:axis==='-x'?-1:0,dy=axis==='y'?1:0,dz=axis==='z'?1:0;
    disk(gun,x,y,z,r*1.16,.009,axis,12);
    disk(edge,x+dx*.005,y+dy*.005,z+dz*.005,r,.013,axis,12);
    disk(hole,x+dx*.012,y+dy*.012,z+dz*.012,r*.48,.003,axis,6);
  }
  function label(x,y,z,w,h,axis,kind){
    if(typeof document==='undefined')return;
    const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);
    const ctx=c.getContext('2d');if(!ctx)return;
    const b=c.height;
    ctx.fillStyle=kind==='warning'?'#ffce3d':kind==='spec'?'#192c3d':'#13315b';
    ctx.fillRect(0,0,768,b);ctx.fillStyle=kind==='warning'?'#151914':'#edf5ff';
    if(kind==='warning'){
      ctx.lineWidth=14;ctx.strokeStyle='#171b23';ctx.beginPath();ctx.moveTo(384,30);ctx.lineTo(50,b-38);ctx.lineTo(718,b-38);ctx.closePath();ctx.stroke();
      ctx.lineWidth=9;for(let j=0;j<12;j++){
        let theta=j*pi/6;ctx.beginPath();ctx.moveTo(316,.637*b);ctx.lineTo(316+(j===0?266:91)*Math.cos(theta),.637*b+91*Math.sin(theta));ctx.stroke()
      }
    }else{
      ctx.fillStyle=kind==='spec'?'#b9c9fc':'#8cffc2';ctx.fillRect(28,28,13,b-56);
      ctx.font='700 '+Math.round(.345*b)+'px sans-serif';ctx.fillText(kind==='spec'?'InGaAs   /   NIR':'532 nm   /   CW',69,.46*b,654);
      ctx.fillStyle='white';ctx.font='500 '+Math.round(.194*b)+'px sans-serif';ctx.fillText(kind==='spec'?'GRATING SPECTROMETER':'EXCITATION SOURCE',70,.80*b,656);
    }
    let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    add(mat(kind,0xffffff,0,.55,{map:tex}),new T.PlaneGeometry(w,h),x,y,z,axis)
  }

  // Pump module, translation platform and two kinematic adjusters.
  box(grey,-.18,.074,0,2.36,.148,1.52,.033);
  box(coal,-.18,.226,0,2.02,.165,1.18,.029);
  box(gun,-.18,.336,0,1.93,.068,1.09,.013);
  box(grey,-.18,.427,0,1.99,.122,1.20,.017);
  for(let x of [-1.17,.81])for(let z of [-.617,.617]){
    disk(coal,x,.148,z,.111,.007);screw(x,.154,z,'y',.068)
  }
  for(let x of [-.97,.61]){
    box(coal,x,.708,0,.235,.45,1.02,.025);
    box(gun,x,.70,.509,.17,.35,.022,.01);
    disk(edge,x,.69,.543,.094,.072,'z');
    disk(rubber,x,.69,.627,.111,.11,'z');
    disk(edge,x,.69,.69,.090,.019,'z');
    disk(coal,x,.69,.701,.038,.006,'z',6)
  }
  box(navy,-.18,.718,0,1.38,.422,.89,.035);
  box(gun,-.18,.98,0,2.09,.12,1.34,.027);
  box(cobalt,-.185,1.55,0,1.99,1.03,1.29,.069);
  for(let z of [-1,1]){
    for(let j=0;j<3;j++) box(navy,-.18,1.18+j*.066,z*.644,1.9,.028,.009);
    box(bright,-.18,1.955,z*.643,1.94,.031,.009)
  }
  box(coal,-1.248,1.55,0,.14,1.04,1.30,.048);
  box(gun,.806,1.55,0,.042,1.036,1.306,.018);
  box(coal,.87,1.55,0,.106,1.016,1.29,.038);
  for(let y of [1.16,1.94])for(let z of [-.527,.527]){
    screw(.924,y,z,'x',.046);screw(-1.318,y,z,'-x',.043)
  }
  box(navy,-.18,2.072,0,1.87,.025,1.036);
  for(let j=0;j<14;j++)box(coal,-1.047+j*.131,2.156,0,.068,.16,1.013,.012);
  for(let z of [-.561,.561])box(cobalt,-.18,2.122,z,1.897,.125,.099,.021);
  for(let x of [-1.06,.704])for(let z of [-.56,.56])screw(x,2.185,z,'y',.031);
  for(let [m,start,end,r] of [[edge,.92,.965,.39],[gun,.965,1.08,.335],[coal,1.08,1.15,.347],[edge,1.15,1.19,.309],[hole,1.19,1.197,.266],[optic,1.197,1.2,.177]]){
    disk(m,(start+end)*.5,1.55,0,r,end-start,'x',40)
  }
  rim(navy,1.183,1.55,0,.235,.015,'x');
  for(let x of [.985,1.017,1.05])rim(edge,x,1.55,0,.334,.008,'x');
  disk(edge,-1.357,1.50,0,.176,.091,'x');
  disk(coal,-1.423,1.50,0,.146,.044,'x');
  for(let a=0;a<4;a++)disk(amber,-1.447,1.5+Math.sin(a*pi/2)*.075,Math.cos(a*pi/2)*.075,.018,.004,'x',10);
  label(-.505,1.643,.647,1.05,.38,'z','pump');
  label(.46,1.649,.648,.423,.371,'z','warning');
  disk(gun,-1.25,1.63,.653,.053,.036,'z');disk(led,-1.25,1.63,.678,.031,.018,'z');
  bake(laser);

  // Monochromator and detector package.
  for(let x of [-1.04,1.04])for(let z of [-.818,.54]){
    disk(rubber,x,.072,z,.14,.144);disk(edge,x,.159,z,.13,.044)
  }
  box(coal,0,.288,-.152,2.49,.251,1.775,.049);
  box(gun,0,.542,-.158,2.395,.31,1.64,.049);
  box(coal,0,.698,-.159,2.407,.048,1.645,.01);
  for(let k=0;k<19;k++)box(hole,-1.04+k*.076,.545,.663,.038,.163,.006);
  box(rubber,.807,.55,.68,.63,.185,.039,.018);
  for(let j=0;j<3;j++)disk([led,amber,gun][j],.605+j*.156,.55,.702,.036,.018,'z',14);
  box(white,0,1.365,-.157,2.405,1.309,1.641,.085);
  box(cobalt,0,.831,-.157,2.43,.213,1.665,.047);
  box(gun,0,2.014,-.157,2.368,.06,1.601,.024);
  box(grey,0,2.069,-.157,2.413,.098,1.65,.045);
  for(let x of [-1.067,1.067])for(let z of [-.842,-.157,.528])screw(x,2.118,z);
  box(white,0,2.126,-.157,1.875,.026,1.381,.012);
  for(let i=0;i<9;i++){box(gun,-.583+i*.144,2.142,-.445,.071,.012,.41)}
  label(0,2.145,.147,1.33,.341,'y','spec');
  box(gun,0,1.55,.679,.827,.828,.072,.034);
  for(let x of [-.337,.337])for(let y of [1.222,1.878])screw(x,y,.716,'z',.032);
  for(let [m,start,end,r] of [[edge,.714,.75,.35],[coal,.75,.855,.315],[cobalt,.855,.926,.33],[edge,.926,.971,.299],[coal,.971,.988,.266],[hole,.988,.995,.201],[ar,.995,1,.16]]){
    disk(m,0,1.55,(start+end)*.5,r,end-start,'z',40)
  }
  rim(gun,0,1.55,.79,.32,.009,'z');
  rim(gun,0,1.55,.825,.32,.009,'z');
  for(let sign of [-1,1]){
    box(coal,sign*.803,1.45,.671,.48,.76,.045,.022);
    for(let j=0;j<9;j++)box(gun,sign*.803,1.136+j*.078,.697,.416,.031,.028);
    for(let y of [1.048,1.895])screw(sign*1.073,y,.665,'z');
    box(gun,sign*1.201,1.460,-.26,.039,.819,1.078,.017);
    for(let j=0;j<12;j++)box(coal,sign*1.244,1.455,-.74+j*.089,.069,.774,.043);
    for(let z of [-.861,.515])for(let y of [1.061,1.894])screw(sign*1.204,y,z,sign===1?'x':'-x')
  }
  bake(detector);
  return {laser,detector}
};
