// Original illustrative layout. World axes are schematic and not a mechanical drawing.
window.instrument=function(T,inspect){
 const $=id=>document.getElementById(id),V=T.Vector3,PI=Math.PI;
 const scene=new T.Scene(),root=new T.Group(),cam=new T.OrthographicCamera(-7,7,5,-5,.1,90),canvas=$('bench');
 scene.add(root);root.name='LumenScan';
 const metal=(color,metalness=.66,roughness=.31)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const black=metal(0x152132,.24,.37),dark=metal(0x36485d),blue=metal(0x2357af),rim=metal(0xe2edf5,.74,.22),silver=metal(0xb8c8d9,.74,.37),brass=metal(0xe59241),plate=metal(0xafbcca,.51,.52);
 const glass=metal(0x42bfb5,.12,.18);glass.transparent=true;glass.opacity=.58;glass.depthWrite=false;
 const mesh=(geom,mat,x,y,z,axis)=>{
  const m=new T.Mesh(geom,mat);m.position.set(x,y,z);root.add(m);m.castShadow=m.receiveShadow=!mat.transparent;
  if(axis==='x')m.rotation.z=-PI/2;if(axis==='z')m.rotation.x=PI/2;return m
 };
 const box=(m,x,y,z,w,h,d)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(m,x,y,z,r,h,a,n=32)=>mesh(new T.CylinderGeometry(r,r,h,n),m,x,y,z,a);
 function sleeve(m,x,y,z,r,h,inner,a){
  const k=Math.min(.01,h*.15),s=h/2,p=[[inner,-s],[r-k,-s],[r,-s+k],[r,s-k],[r-k,s],[inner,s],[inner,-s]].map(v=>new T.Vector2(...v));
  return mesh(new T.LatheGeometry(p,40),m,x,y,z,a);
 }
 function slab(m,y,w,h,d,r){
  const s=new T.Shape(),a=w/2,b=d/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const g=new T.ExtrudeGeometry(s,{depth:h-.024,bevelSize:.012,bevelThickness:.012,bevelSegments:2,curveSegments:5});g.rotateX(-PI/2);g.center();return mesh(g,m,0,y,0)
 }
 slab(plate,-.081,12,.162,7.2,.15);slab(dark,-.307,11.98,.29,7.18,.14);slab(silver,-.497,12,.09,7.2,.15);
 for(let x of [-5.18,5.18])for(let z of [-2.94,2.94]){
  cyl(black,x,-.686,z,.424,.278);cyl(silver,x,-.61,z,.427,.075);cyl(dark,x,-.795,z,.462,.065)
 }
 function repeat(geo,m,positions){
  const ob=new T.InstancedMesh(geo,m,positions.length);positions.forEach((p,i)=>ob.setMatrixAt(i,new T.Matrix4().makeTranslation(...p)));root.add(ob);ob.receiveShadow=true;return ob
 }
 let holes=[];for(let i=-16;i<=16;i++)for(let j=-9;j<=9;j++)holes.push([i*.35,.002,j*.35]);
 repeat(new T.CylinderGeometry(.049,.057,.008,12),dark,holes);
 repeat(new T.CylinderGeometry(.036,.039,.012,12),black,holes);
 for(let j of [-1,1])repeat(new T.CylinderGeometry(.029,.029,.009,8).rotateX(PI/2),black,[-5.55,-3,-1.5,0,1.5,3,5.55].map(x=>[x,-.301,j*3.59]));
 const {laser,detector}=makeLaser(T),cold=makeCold(T);
 laser.position.set(-4.15,0,.85);detector.position.set(0,0,-2.15);cold.group.position.set(3.2,0,.85);root.add(laser,detector,cold.group);
 function post(x,z,y=1.09){
  box(dark,x,.064,z,.77,.125,.73);box(black,x,.135,z,.72,.04,.7);
  for(let i of [-1,1])for(let j of [-1,1]){cyl(silver,x+i*.279,.166,z+j*.245,.047,.029);cyl(black,x+i*.279,.182,z+j*.245,.026,.006,null,6)}
  cyl(black,x,.25,z,.24,.185);cyl(blue,x,.555,z,.185,.49);cyl(rim,x,.793,z,.198,.074);cyl(silver,x,.783+(y-.783)/2,z,.12,y-.783);
  cyl(dark,x,.617,z+.214,.076,.162,'z');cyl(rim,x,.617,z+.301,.06,.013,'z');
 }
 function mount(x,z,axis,r){
  post(x,z,1.59-r);let ring=(m,d,sz,w,ri)=>sleeve(m,x+(axis==='x'?d:0),1.55,z+(axis==='z'?d:0),sz,w,ri,axis);
  ring(black,0,r,.22,r*.67);ring(silver,-.12,r*.96,.031,r*.66);ring(dark,.13,r*.96,.068,r*.66);ring(rim,.159,r*.77,.024,r*.65);
  cyl(glass,x,1.55,z,r*.67,.035,axis)
 }
 mount(-1.96,.85,'x',.455);mount(0,-.385,'z',.362);
 post(0,.85,1.23);const prism=box(glass,0,1.55,.85,.065,.75,.94);prism.rotation.y=PI/4;
 for(let y of [1.157,1.948]){const p=box(dark,0,y,.85,.162,.075,1.024);p.rotation.y=PI/4}
 for(let j of [-1,1]){box(dark,j*.342,1.55,.85+j*.342,.068,.77,.068).rotation.y=PI/4;cyl(rim,j*.311,1.994,.85+j*.311,.04,.024)}
 mount(1.128,.85,'x',.427);
 for(let [x,r,h,m] of [[.82,.315,.365,black],[.645,.31,.037,silver],[.924,.341,.031,blue],[1.38,.335,.225,rim],[1.526,.297,.086,dark],[1.604,.238,.08,brass],[1.68,.19,.086,black]])sleeve(m,x,1.55,.85,r,h,.14,'x');
 for(let j=0;j<6;j++)sleeve(dark,.713+j*.034,1.55,.85,.321,.016,.14,'x');
 function cable(m,r,points){
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));mesh(new T.TubeGeometry(path,48,r,9,false),m,0,0,0)
 }
 cable(black,.053,[[-5.3,1.36,.68],[-5.67,1.26,.49],[-5.68,.38,-.6],[-5.23,.09,-1.24],[-4.28,.075,-1.41],[-3,.075,-1.88],[-1.33,.15,-2.7],[-1.11,.67,-2.6]]);
 cable(blue,.041,[[-5.22,1.24,.52],[-5.46,.55,-.48],[-5.22,.12,-1.73],[-4.08,.07,-2.41],[-3.14,.07,-2.45],[-1.48,.26,-2.92],[-1.1,1.19,-2.8]]);
 cable(black,.065,[[3.62,3.8,.62],[4.17,3.96,.12],[4.78,3.37,-.21],[5.03,.77,-1.01],[4.63,.114,-1.85],[3,.1,-2.73],[1.66,.24,-2.58],[1.18,1.42,-2.54]]);
 const rays=[];
 function ray(x,y,z,len,axis,color){
  for(const [r,alpha] of [[.078,.15],[.044,.28],[.023,1]]){
   const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false});
   const line=cyl(mat,x,y,z,r,len,axis,12);line.renderOrder=5;line.userData.skipExport=true;rays.push([line,alpha])
  }
 }
 ray(.109,1.55,.85,6.12,'x',0x00f572);ray(1.58,1.61,.891,3.16,'x',0xff2478);ray(0,1.61,-.13,2.02,'z',0xff2478);
 const spot=mesh(new T.SphereGeometry(.072,14,10),new T.MeshBasicMaterial({color:0xff7db1}),3.15,1.55,.85);spot.userData.skipExport=true;
 let renderer,soft,dirty=true,width=0,height=0;
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true});
 if(gl){
  renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const studio=new T.Scene();studio.background=new T.Color(0xd2ddec);
  function panel(x,y,z,w,h,d,lum){
   const light=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color().setRGB(lum,lum,lum*1.035)}));light.position.set(x,y,z);studio.add(light)
  }
  panel(0,-7,0,32,.1,32,.23);panel(-7,2,0,.1,3,18,.085);panel(0,1,8,22,1.6,.1,.095);panel(7,1,0,.1,1.1,18,.055);panel(0,4,-8,20,4,.1,3.6);panel(-4,6,0,4,.1,16,4);
  const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(studio,.04).texture;pm.dispose();
  scene.add(new T.HemisphereLight(0xe4f0ff,0xf3e5dc,.55));let key=new T.DirectionalLight(0xfff9f0,2.16);
  key.position.set(-4,10,5);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:36});key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.009;key.shadow.bias=-.00012;scene.add(key);
  const fill=new T.DirectionalLight(0xcde2ff,.81);fill.position.set(5,4,-6);scene.add(fill);
  let g=document.createElement('canvas');g.width=g.height=128;let ctx=g.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#112847bd');grad.addColorStop(.53,'#11284792');grad.addColorStop(1,'#11284700');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);const tex=new T.CanvasTexture(g);
  function shadow(x,y,z,w,d,f){
   const p=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:f,depthWrite:false}));p.rotation.x=-PI/2;p.position.set(x,y,z);scene.add(p)
  }
  shadow(.15,-.84,-.14,16,10.6,.54);
  for(let [x,z,w,d] of [[3.2,.85,4.8,4.8],[-4.15,.85,4,2.97],[0,-2.15,4.3,3.38],[-1.96,.85,1.61,1.61],[0,.85,1.62,1.62],[1.128,.85,1.56,1.56],[0,-.385,1.48,1.48]])shadow(x,.012,z,w,d,.93);
 }else soft=makeSoft(canvas);
 const labels=[
  ['532 nm laser',[-4.28,2.02,.92],[-.065,-.167],'532 nm laser','A green continuous-wave beam excites the silicon sample. Raise the laser power and compare the map and spectrum. The model uses a saturating response, so doubling power does not double the photon rate.'],
  ['Spectrometer',[-.2,2.09,-2.53],[.01,-.144],'Near-infrared spectrometer','The return arm redirects longer wavelengths through a filter to a spectrometer. The synthetic detector collects photons in 1 nm bins. A reference line lets you measure and correct an offset in the wavelength axis.'],
  ['Dichroic',[0,1.49,.89],[-.055,.222],'Dichroic beamsplitter','The model transmits green excitation and reflects the returning near-infrared signal by 90°. The pink return path is offset and shown in false color so you can distinguish it from the incident beam.'],
  ['Cryostat',[3.24,3.24,1.33],[.11,-.12],'Cryostat · 30 K','The chamber holds a silicon sample at a fixed temperature in this simulation. Use Cutaway to see the chip, cold finger and optical port. The map represents a magnified 48 × 27 µm area, independent of the drawing scale.']
 ].map(([name,at,delta,title,content],j)=>{
  const b=document.createElement('button');b.className='pin';b.textContent=name;b.onclick=()=>inspect(title,content,j);
  const make=type=>document.createElementNS('http://www.w3.org/2000/svg',type);
  let line=make('path'),dot=make('circle');line.style.cssText='fill:none;stroke:#6482a6;stroke-width:1.15;filter:drop-shadow(0 1px 0 white)';dot.setAttribute('r','3.9');dot.style.cssText='fill:#2962e9;stroke:white;stroke-width:1.65';$('leaders').append(line,dot);$('pins').append(b);
  return {b,line,dot,pos:new V(...at),delta}
 });
 const clamp=(x,m,M)=>Math.min(Math.max(x,m),M);
 let a=-.43,e=.50,zoom=1,mode='3d',req=0;
 function draw(){
  req=0;if(width<2||height<2)return;
  cam.position.set(22*Math.sin(a)*Math.cos(e),22*Math.sin(e),22*Math.cos(a)*Math.cos(e));cam.lookAt(0,0,0);cam.updateMatrixWorld();
  let bounds=new T.Box3();
  for(let x of [-6,6])for(let z of [-3.6,3.6])for(let y of [-.68,0])bounds.expandByPoint(new V(x,y,z).applyMatrix4(cam.matrixWorldInverse));
  for(const [x,y,z,r] of [[3.2,4.36,.85,.69],[-4.14,2.11,.85,1.39],[0,2.13,-2.15,1.42],[4.25,3.95,.14,.45]])for(let i=0;i<16;i++)bounds.expandByPoint(new V(x+r*Math.cos(i*PI/8),y,z+r*Math.sin(i*PI/8)).applyMatrix4(cam.matrixWorldInverse));
  let center=bounds.getCenter(new V()),size=bounds.getSize(new V()),scale=zoom*Math.min((width-(width<520?22:40))/size.x,(height-(height<380?89:109))/size.y);
  cam.left=center.x-width/scale*.5;cam.right=center.x+width/scale*.5;cam.top=center.y+(height/2+3)/scale;cam.bottom=center.y-(height/2-3)/scale;cam.updateProjectionMatrix();root.updateMatrixWorld();
  if(renderer){renderer.shadowMap.needsUpdate=dirty;renderer.render(scene,cam);dirty=false}else soft(root,cam);
  const placed=[];
  for(const {pos,b,line,dot,delta} of labels){
   const vec=pos.clone().project(cam),x=(1+vec.x)*width/2,y=(1-vec.y)*height/2;
   let w=b.offsetWidth/2+6,h=b.offsetHeight/2+4;
   let u=clamp(x+width*delta[0],w,width-w),v=clamp(y+height*delta[1],(height<380?48:61)+h,height-h-51);
   for(let n=0;n<4;n++){let overlap=placed.find(p=>Math.abs(p[0]-u)<p[2]+w&&Math.abs(p[1]-v)<h*2);if(!overlap)break;v=overlap[1]+h*2+2}
   let visible=x>4&&x<width-4&&y>15&&y<height-12&&v<height-41&&zoom<1.6;
   b.style.visibility=line.style.visibility=dot.style.visibility=visible?'visible':'hidden';if(!visible)continue;
   placed.push([u,v,w]);b.style.left=u+'px';b.style.top=v+'px';line.setAttribute('d','M'+u+' '+v+' L'+x+' '+y);dot.setAttribute('cx',x);dot.setAttribute('cy',y)
  }
 }
 function request(){if(!req)req=requestAnimationFrame(draw)}
 function resize(){
  let w=$('viewport').clientWidth,h=$('viewport').clientHeight;if(!w||!h)return;
  width=w;height=h;let d=renderer?Math.min(devicePixelRatio||1,2):Math.min(1.4,1200/w);
  if(renderer)renderer.setSize(Math.round(w*d),Math.round(h*d),false);else{canvas.width=w*d;canvas.height=h*d}
  request()
 }
 function view(v){
  mode=v;cold.shell.visible=v!=='cut';a=v==='top'?0:v==='cut'?-.88:-.43;e=v==='top'?PI/2-.0001:v==='cut'?.335:.50;zoom=1;
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));dirty=true;request()
 }
 function orbit(dx,dy){a-=dx*.008;e=clamp(e+dy*.008,.09,PI/2-.0001);if(mode==='top'){mode='3d';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===mode))}request()}
 function magnify(x){zoom=clamp(zoom*x,.64,2.5);request()}
 const viewport=$('viewport');let drag=null;
 viewport.onpointerdown=ev=>{if(drag)return;drag=[ev.clientX,ev.clientY,ev.pointerId];viewport.setPointerCapture(ev.pointerId)};
 viewport.onpointermove=ev=>{if(drag&&drag[2]===ev.pointerId){orbit(ev.clientX-drag[0],ev.clientY-drag[1]);drag[0]=ev.clientX;drag[1]=ev.clientY}};
 viewport.onlostpointercapture=()=>drag=null;
 viewport.addEventListener('wheel',ev=>{ev.preventDefault();magnify(Math.exp(-.00135*ev.deltaY))},{passive:false});
 viewport.onkeydown=ev=>{let xy={ArrowLeft:[20,0],ArrowRight:[-20,0],ArrowUp:[0,20],ArrowDown:[0,-20]}[ev.key];if(xy){ev.preventDefault();orbit(...xy)}if(ev.key==='+'||ev.key==='=')magnify(1.2);if(ev.key==='-')magnify(1/1.2)};
 $('less').onclick=()=>magnify(1/1.2);$('more').onclick=()=>magnify(1.2);$('home').onclick=()=>view('3d');
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
 new ResizeObserver(resize).observe(viewport);resize();document.fonts.ready.then(request);
 return {view,root,renderer,power:p=>{for(let [obj,f] of rays)obj.material.opacity=f*(.47+.53*Math.sqrt(p/30));request()}};
};
