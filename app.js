'use strict';
const $=id=>document.getElementById(id);
function icon(name) {
 return '<i data-i="'+name+'" aria-hidden="true"><svg viewBox="0 0 56 56">'+symbols[name]+'</svg></i>';
}
document.querySelectorAll('i[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const {W,H,N,START,BIAS,REF}=PL,defaultIndex=24*W+56,comparison=36*W+26;
const knobs=['power','dwell','focus'],dialog=$('modal'),v=PL.check();
let frame,sel=defaultIndex,spec,corrected=false,pass=0,job=0,raster=1,hot=-1,scene,toastTimer;
function show(title,content){
 $('modtitle').textContent=title;$('body').innerHTML=content;if(!dialog.open)dialog.showModal();dialog.scrollTop=0;$('body').scrollTop=0;
}
$('close').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
function notify(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').style.display='block';toastTimer=setTimeout(()=>$('toast').style.display='',3100)}
function metrics(rows) {
 return '<dl class="metrics">'+rows.map(([label,value])=>'<div class="item"><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
}
function inspect(title,rows,j){
 const current=j===0?[...rows,['Power', $('pv').value]]:rows;
 show(title,metrics(current))
}
$('labels').onclick=()=>{
 const isOn=$('labels').getAttribute('aria-pressed')==='true';
 $('labels').setAttribute('aria-pressed',!isOn);
 $('pins').classList.toggle('invisible',isOn);$('pins').inert=isOn;
 if(isOn)window.refreshBenchGlass?.();
 $('labels').innerHTML=icon(isOn?'tag':'tagFill');
};
function full(on){
 $('scene').classList.toggle('maximized',on);$('expand').innerHTML=icon(on?'collapse':'expand');$('expand').title=on?'Collapse':'Expand';$('expand').setAttribute('aria-label',$('expand').title);$('expand').setAttribute('aria-expanded',String(on));
 document.querySelectorAll('.nav,.settings,.readouts,.bottom').forEach(el=>el.inert=on)
}
$('expand').onclick=()=>full(!$('scene').classList.contains('maximized'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)full(false)});
document.querySelectorAll('.p-segmented').forEach(group=>{
 group.addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
  const choices=[...group.querySelectorAll('button:not(:disabled)')],i=choices.indexOf(e.target);
  if(i<0)return;
  e.preventDefault();
  const next=e.key==='Home'?0:e.key==='End'?choices.length-1:(i+(e.key==='ArrowRight'?1:-1)+choices.length)%choices.length;
  choices[next].focus();choices[next].click()
 })
});
try{scene=instrument(THREE,inspect)}catch(err){console.error(err);$('hint').hidden=false;$('hint').textContent='3D unavailable';$('labels').disabled=true;
 document.querySelectorAll('.sceneTop,.sceneBase').forEach(el=>el.hidden=true)}
const map=$('map'),plot=$('plot'),scratch=document.createElement('canvas');scratch.width=W;scratch.height=H;
const lut=['0c1241','351e86','7f32ad','ca3988','fa724a','ffca48','fffbb2'].map(s=>s.match(/../g).map(v=>parseInt(v,16)));
function setup(canvas){
 const {width:w,height:h}=canvas.getBoundingClientRect(),scale=Math.min(3,Math.max(1.5,window.devicePixelRatio||1));
 if(w<1||h<1)return null;
 // The scanned field has the same pitch on both axes, even at fractional CSS sizes.
 const k=Math.max(1,Math.round(w*scale/16));
 const px=canvas===map?16*k:Math.round(w*scale),py=canvas===map?9*k:Math.round(h*scale);
 if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py}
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
  c.fillStyle=sel===index?'#291c62':'#ffffff';c.font='650 10px -apple-system,Inter,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(letter,px+14,py-13.3)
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
 c.font='11.5px -apple-system,Inter,sans-serif';c.lineWidth=1;c.fillStyle='#666c79';c.strokeStyle='#e9eaf0';c.textAlign='right';c.textBaseline='middle';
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
 const shade=c.createLinearGradient(0,top,0,base);shade.addColorStop(0,'#7553ff80');shade.addColorStop(1,'#7553ff09');c.fillStyle=shade;c.fill(fill);c.strokeStyle='#7046e9';c.lineWidth=2.05;c.lineJoin='round';c.stroke(curve);
 if(spec.peak!==null){
  for(let [at,txt] of [[49,'ZPL'],[152,'E-line']]){
   if(at===152&&spec.snr<3)continue;
   const xx=x(lambda(at)),yy=y(Math.max(...spec.rates.slice(at-3,at+4)));
   c.font='580 11px -apple-system,Inter, sans-serif';c.fillStyle='#633bd0';c.textAlign='left';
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
 $('xyz').textContent='X '+x.toFixed(2)+'  ·  Y '+y.toFixed(2)+' µm';$('counts').innerHTML=frame.rates[sel].toFixed(2)+' <span class="unit">kc/s</span>';
 $('wave').innerHTML=spec.peak===null?'—':(spec.peak-(corrected?v.offset:0)).toFixed(2)+' <span class="unit">nm</span>';
 $('snr').textContent=spec.snr.toFixed(1);
 const seen=spec.peak!==null&&spec.snr>=3;
 $('detstatus').textContent=spec.peak===null?'Low signal':seen?'E-line · Resolved':'E-line · Unresolved';$('detstatus').className=seen?'ok':'';
 $('cal').setAttribute('aria-pressed',String(corrected));
 $('cal').title=corrected?'Restore raw axis':'Wavelength correction';
 $('cal').innerHTML=icon(corrected?'check':'tune')+(corrected?'Calibrated':'Calibrate');
 drawMap();drawPlot()
}
function choose(i){sel=i;read()}
$('pickA').onclick=()=>choose(defaultIndex);
$('pickB').onclick=()=>choose(comparison);
map.onclick=ev=>{const r=map.getBoundingClientRect();choose(Math.min(H-1,Math.max(0,Math.floor((ev.clientY-r.top)/r.height*H)))*W+Math.min(W-1,Math.max(0,Math.floor((ev.clientX-r.left)/r.width*W))))};
map.onkeydown=ev=>{
 let d={ArrowUp:-W,ArrowDown:W,ArrowLeft:-1,ArrowRight:1}[ev.key];if(!d)return;ev.preventDefault();
 if(d===1&&sel%W===W-1||d===-1&&sel%W===0||sel+d<0||sel+d>=W*H)return;choose(sel+d)
};
plot.onpointermove=e=>{const b=plot.getBoundingClientRect();hot=Math.min(N-1,Math.max(0,Math.round((e.clientX-b.left-38)*204/(b.width-47)+1230-lambda(0))));$('tip').style.display='block';drawPlot()};
plot.onblur=plot.onpointerleave=()=>{hot=-1;$('tip').style.display='none';drawPlot()};
plot.onkeydown=e=>{
 if(e.key==='Escape'){plot.onblur();return}
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();
 hot=e.key==='Home'?0:e.key==='End'?N-1:hot<0?49:Math.max(0,Math.min(N-1,hot+(e.key==='ArrowRight'?1:-1)));
 $('tip').style.display='block';drawPlot()
};
function settings(){return Object.fromEntries(knobs.map(n=>[n,+$(n).value]))}
function status(label,cls=''){$('scanstate').textContent=label;$('scanstate').className='mapstatus '+cls}
function busy(on) {
 $('run').classList.toggle('abort',on);
 for(const id of ['export','python'])$(id).disabled=on;
 knobs.forEach(k=>$(k).disabled=on);
}
function stop(){
 if(job)cancelAnimationFrame(job);job=0;raster=1;$('progress').style.width='0%';$('run').innerHTML=icon('play')+'Run Scan';busy(false)
}
function update(){
 stop();let {power,dwell,focus}=settings();frame=PL.field(settings());pass=0;
 $('pv').value=power+' µW';$('dv').value=dwell+' ms';$('fv').value=(focus>0?'+':'')+focus+' µm';
 for(const k of knobs){let n=$(k),f=(n.value-n.min)/(n.max-n.min);n.style.setProperty('--pos','calc('+100*f+'% + '+(11.5-23*f)+'px)');n.setAttribute('aria-valuetext',$(k==='power'?'pv':k==='focus'?'fv':'dv').value)}
 scene?.power(power);status('Preview');heat();read();
}
for(const k of knobs)$(k).oninput=update;
$('run').onclick=()=>{
 if(job){stop();frame=PL.field(settings(),--pass);heat();read();status(pass?'Complete':'Preview',pass?'done':'');return}
 const t0=performance.now(),d=2400+settings().dwell*42;
 frame=PL.field(settings(),++pass);raster=0;heat();read();busy(true);
 $('run').innerHTML=icon('stop')+'Cancel';
 function tick(t){
  raster=Math.max(0,Math.min(1,(t-t0)/d));let pct=Math.floor(raster*100)+'%';
  status(pct,'running');$('progress').style.width=pct;drawMap();
  if(raster<1)job=requestAnimationFrame(tick);else{
   stop();status('Scan '+String(pass).padStart(2,'0'),'done');
   notify('5,184 pixels · '+(W*H*settings().dwell/1000).toFixed(1)+' s nominal')
  }
 }
 job=requestAnimationFrame(tick)
};
$('reset').onclick=()=>{sel=defaultIndex;corrected=false;knobs.forEach(k=>$(k).value=$(k).defaultValue);scene?.view('3d');update();$('pins').classList.remove('invisible');$('pins').inert=false;$('labels').setAttribute('aria-pressed','true');$('labels').innerHTML=icon('tagFill');notify('Reset')};
update();
const charts=new ResizeObserver(()=>{drawMap();drawPlot()});charts.observe(map);charts.observe(plot);document.fonts.ready.then(()=>{drawMap();drawPlot()});

