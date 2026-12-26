'use strict';
const $=id=>document.getElementById(id);
const paths={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',check:'M12 2l8 3v6q0 6-8 11-8-5-8-11V5z M8.5 11.5l2.5 2.6 4.9-5',
 book:'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 play:'M6 3.9q0-1.4 1.3-.6l12 7.9q1.15.8 0 1.6l-12 7.9q-1.3.8-1.3-.6Z',stop:'M5 5h14v14H5Z',reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',collapse:'M4 9h5V4m6 0v5h5M9 20v-5H4m11 5v-5h5',home:'M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10',minus:'M5 12h14',plus:'M5 12h14M12 5v14',cross:'M12 2v6m0 8v6M2 12h6m8 0h6M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
 snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m12 0-1 4 4 2M3 13l4 2-1 4m12 0-1-4 4-2',
 tune:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z',x:'M6 6l12 12M18 6 6 18',
 pointer:'M5 3l15 10-7 1 4 6-3 2-4-7-4 5z'};
function icon(name){return '<i data-i="'+name+'"><svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg></i>'}
document.querySelectorAll('i[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const {W,H,N,START,BIAS,REF}=PL,defaultIndex=24*W+56,comparison=36*W+26;
const knobs=['power','dwell','focus'],dialog=$('modal'),v=PL.check();
let frame,sel=defaultIndex,spec,corrected=false,pass=0,job=0,raster=1,hot=-1,scene,toastTimer;
function show(title,content){
 $('modtitle').textContent=title;$('body').innerHTML=content;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
$('close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
function notify(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').style.display='block';toastTimer=setTimeout(()=>$('toast').style.display='',3100)}
function inspect(title,content,j){
 let actions=['Adjust power','Check calibration','View from above','Show cutaway'];
 show(title,'<p>'+content+'</p><div class="btns"><button id="go" class="primary">'+actions[j]+'</button></div>');
 $('go').onclick=()=>{if(j===1)return validation();dialog.close();if(j===0){full(false);$('power').focus()}else scene.view(j===2?'top':'cut')}
}
function full(on){
 $('scene').classList.toggle('maximized',on);$('expand').innerHTML=icon(on?'collapse':'expand');$('expand').title=on?'Exit expanded view':'Expand 3D view';$('expand').setAttribute('aria-label',$('expand').title);$('workspace').classList.toggle('expanded',on)
}
$('expand').onclick=()=>full(!$('scene').classList.contains('maximized'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)full(false)});
try{scene=instrument(THREE,inspect)}catch(err){console.error(err);$('hint').textContent='The 3D renderer could not start. Data tools remain available.'}
const map=$('map'),plot=$('plot'),scratch=document.createElement('canvas');scratch.width=W;scratch.height=H;
const lut=['0a1038','3b2089','8132b4','ce3b83','f87645','fec948','ffffb5'].map(s=>s.match(/../g).map(v=>parseInt(v,16)));
function setup(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,scale=Math.min(3,Math.max(1.5,window.devicePixelRatio||1));
 if(w<1||h<1)return null;
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)}
 const c=canvas.getContext('2d');c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);c.clearRect(0,0,w,h);return {c,w,h}
}
function heat(){
 const c=scratch.getContext('2d'),img=c.createImageData(W,H),max=Math.ceil(Math.max(...frame.rates)/10)*10;
 $('max').textContent=max;
 // The color scale uses square-root-spaced ticks to keep dim spots visible.
 for(let i=0;i<frame.rates.length;i++){
  const val=Math.sqrt(Math.min(frame.rates[i]/max,1))*6,a=Math.min(Math.floor(val),5),u=val-a;
  for(let k=0;k<3;k++)img.data[i*4+k]=Math.round((1-u)*lut[a][k]+u*lut[a+1][k]);
  img.data[i*4+3]=255
 }
 c.putImageData(img,0,0);drawMap()
}
function drawMap(){
 const dim=setup(map);if(!dim)return;
 const {w,h,c}=dim;c.imageSmoothingEnabled=true;c.drawImage(scratch,0,0,w,h);
 if(raster<1){
  const y=h*raster;c.fillStyle='#091630be';c.fillRect(0,y,w,h-y);
  c.fillStyle='#93fbff';c.fillRect(0,y,w,1.8);
 }
 for(let [index,letter] of [[defaultIndex,'A'],[comparison,'B']]){
  let px=(index%W+.5)*w/W,py=((index/W|0)+.5)*h/H;
  c.beginPath();c.arc(px+14,py-14,7.6,0,Math.PI*2);c.fillStyle=sel===index?'#ffffff':'#160e4fa6';c.fill();
  c.fillStyle=sel===index?'#291c62':'#ffffff';c.font='625 10px Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(letter,px+14,py-13.3)
 }
 let x=(sel%W+.5)*w/W,y=((sel/W|0)+.5)*h/H;
 c.save();c.translate(x,y);c.strokeStyle='white';c.lineWidth=1.45;c.shadowBlur=4;c.shadowColor='#11062c';c.beginPath();c.arc(0,0,9,0,Math.PI*2);c.stroke();
 for(let j=0;j<4;j++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(5,0);c.lineTo(16,0);c.stroke()}c.restore()
}
function lambda(j){return START+j+BIAS-(corrected?v.offset:0)}
function drawPlot(){
 const dim=setup(plot);if(!dim||!spec)return;const {c,w,h}=dim;
 const left=38,top=10,right=w-9,base=h-33,range=right-left,high=base-top;
 if(high<12)return;
 const max=Math.max(...spec.rates),unit=Math.max(.05,max>3?1:max>1?.5:max>.35?.1:.05),ceil=Math.max(.1,Math.ceil((max*1.07)/unit)*unit);
 const x=z=>left+range*(z-1230)/204,y=rate=>base-high*rate/ceil;
 c.font='11px Inter, sans-serif';c.lineWidth=1;c.fillStyle='#62738c';c.strokeStyle='#e5ebf3';c.textAlign='right';c.textBaseline='middle';
 const step=high<105?2:3;
 for(let j=0;j<=step;j++){
  const level=ceil*j/step,yy=y(level);c.beginPath();c.moveTo(left,yy);c.lineTo(right,yy);c.stroke();
  c.fillText(+level.toFixed(ceil<1?2:1)+'',left-6,yy)
 }
 c.textAlign='center';c.textBaseline='top';
 for(let z=1250;z<=1425;z+=range<310?50:25){
  let xx=x(z);c.fillText(z,xx,base+5);c.beginPath();c.moveTo(xx,top);c.lineTo(xx,base);c.stroke()
 }
 c.fillText('Wavelength (nm)',(left+right)/2,h-12);c.save();c.translate(0,top+high/2);c.rotate(-Math.PI/2);c.fillText('kc/s',0,0);c.restore();
 const curve=new Path2D();spec.rates.forEach((rate,j)=>curve[j?'lineTo':'moveTo'](x(lambda(j)),y(rate)));
 let fill=new Path2D(curve);fill.lineTo(x(lambda(N-1)),base);fill.lineTo(x(lambda(0)),base);fill.closePath();
 const shade=c.createLinearGradient(0,top,0,base);shade.addColorStop(0,'#7849fb80');shade.addColorStop(1,'#7849fb12');c.fillStyle=shade;c.fill(fill);c.strokeStyle='#7348ee';c.lineWidth=1.8;c.lineJoin='round';c.stroke(curve);
 if(spec.peak!==null){
  for(let [at,txt] of [[49,'ZPL'],[152,'E-line']]){
   if(at===152&&spec.snr<3)continue;
   const xx=x(lambda(at)),yy=y(Math.max(...spec.rates.slice(at-3,at+4)));
   c.font='550 10.5px Inter, sans-serif';c.fillStyle='#633bd0';c.textAlign='left';
   const labY=Math.max(top-2,yy-28);c.fillText(txt,xx+6,labY);if(yy>labY+11){c.strokeStyle='#9567fa';c.lineWidth=1;c.setLineDash([3,3]);c.beginPath();c.moveTo(xx,labY+4);c.lineTo(xx,yy);c.stroke();c.setLineDash([])}
  }
 }
 if(hot>=0){
  const xx=x(lambda(hot));c.strokeStyle='#637691';c.lineWidth=1;c.beginPath();c.moveTo(xx,top);c.lineTo(xx,base);c.stroke();
  c.beginPath();c.arc(xx,y(spec.rates[hot]),3.6,0,7);c.fillStyle='#603dde';c.fill();c.strokeStyle='white';c.stroke();
  $('tip').style.left=Math.min(w-147,Math.max(0,xx-66))+'px';$('tip').textContent=lambda(hot).toFixed(2)+' nm · '+spec.rates[hot].toFixed(3)+' kc/s'
 }
}
function read(){
 $('pickA').setAttribute('aria-pressed',sel===defaultIndex);$('pickB').setAttribute('aria-pressed',sel===comparison);
 spec=PL.spectrum(frame,sel);let [x,y]=PL.xy(sel);
 $('xyz').textContent='X '+x.toFixed(2)+'  ·  Y '+y.toFixed(2)+' µm';$('counts').textContent=frame.rates[sel].toFixed(2)+' kc/s';
 $('wave').textContent=spec.peak===null?'—':(spec.peak-(corrected?v.offset:0)).toFixed(2)+' nm';
 $('snr').textContent=spec.snr.toFixed(1);
 const seen=spec.peak!==null&&spec.snr>=3;
 $('detstatus').textContent=spec.peak===null?'Low signal':seen?'E-line resolved':'Unresolved';$('detstatus').className=seen?'ok':'';
 $('cal').innerHTML=icon(corrected?'check':'tune')+(corrected?'Calibrated':'Calibrate');
 drawMap();drawPlot()
}
function choose(i){sel=i;read()}
$('pickA').onclick=()=>choose(defaultIndex);
$('pickB').onclick=()=>choose(comparison);
map.onclick=ev=>{const r=map.getBoundingClientRect();choose(Math.min(H-1,Math.max(0,Math.floor((ev.clientY-r.top)/r.height*H)))*W+Math.min(W-1,Math.max(0,Math.floor((ev.clientX-r.left)/r.width*W))))};
map.onkeydown=ev=>{
 let d={ArrowUp:-W,ArrowDown:W,ArrowLeft:-1,ArrowRight:1}[ev.key];if(!d)return;ev.preventDefault();
 if(d===1&&sel%W===W-1||d===-1&&sel%W===0)return;choose(Math.min(W*H-1,Math.max(0,sel+d)))
};
plot.onpointermove=e=>{const b=plot.getBoundingClientRect();hot=Math.min(N-1,Math.max(0,Math.round((e.clientX-b.left-38)*204/(b.width-47)+1230-lambda(0))));$('tip').style.display='block';drawPlot()};
plot.onpointerleave=()=>{hot=-1;$('tip').style.display='none';drawPlot()};
function settings(){return Object.fromEntries(knobs.map(n=>[n,+$(n).value]))}
function status(label,cls=''){$('scanstate').textContent=label;$('scanstate').className='mapstatus '+cls}
function stop(){
 if(job)cancelAnimationFrame(job);job=0;raster=1;$('progress').style.width='0%';$('run').innerHTML=icon('play')+'Run scan';$('export').disabled=false;knobs.forEach(k=>$(k).disabled=false)
}
function update(){
 stop();let {power,dwell,focus}=settings();frame=PL.field(settings());pass=0;
 $('pv').value=power+' µW';$('dv').value=dwell+' ms';$('fv').value=(focus>0?'+':'')+focus+' µm';
 for(const k of knobs){let n=$(k);n.style.setProperty('--pos',100*(n.value-n.min)/(n.max-n.min)+'%')}
 scene?.power(power);status('Preview');heat();read();
}
for(const k of knobs)$(k).oninput=update;
$('run').onclick=()=>{
 if(job){stop();frame=PL.field(settings(),--pass);heat();read();status(pass?'Complete':'Preview',pass?'done':'');return}
 const t0=performance.now(),d=2400+settings().dwell*42;
 frame=PL.field(settings(),++pass);raster=0;heat();read();knobs.forEach(k=>$(k).disabled=true);
 $('run').innerHTML=icon('stop')+'Cancel';$('export').disabled=true;
 function tick(t){
  raster=Math.max(0,Math.min(1,(t-t0)/d));let pct=Math.floor(raster*100)+'%';
  status('Scanning '+pct,'running');$('progress').style.width=pct;drawMap();
  if(raster<1)job=requestAnimationFrame(tick);else{
   stop();status('Scan '+String(pass).padStart(2,'0')+' complete','done');
   notify('5,184 pixels · '+(W*H*settings().dwell/1000).toFixed(1)+' s nominal integration · accelerated replay')
  }
 }
 job=requestAnimationFrame(tick)
};
$('reset').onclick=()=>{sel=defaultIndex;corrected=false;knobs.forEach(k=>$(k).value=$(k).defaultValue);scene?.view('3d');update();notify('Workbench reset')};
$('work').onclick=()=>{full(false);window.scrollTo({top:0,behavior:'smooth'})};
update();
new ResizeObserver(()=>{drawMap();drawPlot()}).observe($('workspace'));document.fonts.ready.then(()=>{drawMap();drawPlot()});

