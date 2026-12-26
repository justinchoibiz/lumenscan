// Validation protocol, provenance and portable exports.
function validation(){
 const rows=[['bias','Mean error'],['sd','Repeatability σ'],['rmse','RMSE']].map(([key,name])=>'<tr><td>'+name+'</td><td>'+v.before[key].toFixed(4)+'</td><td>'+v.after[key].toFixed(4)+'</td></tr>').join('');
 show('Wavelength Calibration',
 metrics([['Reference','1280.00 nm'],['Training mean',(REF+v.offset).toFixed(4)+' nm'],['Offset','+'+v.offset.toFixed(4)+' nm'],['Training / Holdout','50 / 50']])+
 '<h3>Holdout · 50</h3><canvas id="trace" aria-label="Raw / corrected · wavelength error (nm)"></canvas>'+
 '<table><thead><tr><th>Metric (nm)</th><th>Raw</th><th>Corrected</th></tr></thead><tbody>'+rows+'</tbody></table>'+
 '<div class="note">Synthetic reference · +1.60 nm · σ 0.145 nm</div>'+
 '<div class="btns"><button class="outlined" id="checksCSV">'+icon('down')+'CSV</button><button id="apply" class="primary">'+(corrected?'Restore Raw Axis':'Apply Correction')+'</button></div>');
 $('apply').onclick=()=>{corrected=!corrected;dialog.close();read();notify(corrected?'Calibration · −'+v.offset.toFixed(4)+' nm':'Raw axis')};
 $('checksCSV').onclick=checkCSV;
 function trace(){
  const canvas=$('trace');if(!canvas)return;const {c,w}=setup(canvas);
  c.font='12px -apple-system,Inter,sans-serif';c.fillStyle='#61758c';let y=z=>90-z*30;
  c.fillText('Error (nm)',0,12);
  for(let n=0;n<3;n++){
   c.strokeStyle=n?'#e2e7f0':'#9aacc1';c.beginPath();c.moveTo(25,y(n));c.lineTo(w-4,y(n));c.stroke();c.fillStyle='#61758c';c.fillText(n,5,y(n)+4)
  }
  for(let [arr,color,name,x] of [[v.test,'#285aee','Raw',w-142],[v.corrected,'#00916e','Corrected',w-83]]){
   c.fillStyle=color;c.fillText('●  '+name,x,12);
   arr.forEach((p,i)=>{c.beginPath();c.arc(29+i*(w-37)/49,y(p-REF),2.35,0,7);c.fill()})
  }
 }
 trace();const observer=new ResizeObserver(trace);observer.observe($('trace'));dialog.addEventListener('close',()=>observer.disconnect(),{once:true})
}
$('cal').onclick=$('valid').onclick=validation;
$('method').onclick=()=>{
 const links=[
  ['Durand et al. · Fig. 1','arXiv:2402.07705','https://arxiv.org/abs/2402.07705'],
  ['imec · PL testbench','2026-INT-194','https://www.imec-int.com/en/work-at-imec/job-opportunities/photo-luminescence-characterization-testbench-development'],
  ['LumenScan','GitHub','https://github.com/justinchoibiz/lumenscan']
 ];
 show('Method',
 '<div class="note meta">JeongEui (Justin) Choi · Independent simulation</div>'+
 '<h3>Sites · X, Y (µm)</h3><div class="btns compact"><button class="tint" id="siteA">A · 28.25, 14.75</button><button class="tint" id="siteB">B · 13.25, 8.75</button></div>'+
 '<h3>Acquisition</h3>'+metrics([['Optics','532 nm → Si → NIR'],['Field','48 × 27 µm · 0.5 µm/px'],['Bins','201 × 1 nm'],['Response','P / (P + 8 µW)'],['Noise','Poisson · Gaussian ≥ 28'],['PL map','√Intensity'],['Scan','Accelerated replay']])+
 '<h3>Detection</h3>'+metrics([['ZPL','1279 nm · SNR ≥ 5'],['E-line','1382 nm · SNR ≥ 3 + ZPL'],['Signal L','±3 bins'],['Background B','±6–12 bins'],['SNR','(L − B/2) / √max(1, L + B/4)'],['Peak λ','Net centroid']])+
 '<h3>Sources</h3>'+links.map(([a,b,url])=>'<a class="linkrow" href="'+url+'" target="_blank" rel="noopener noreferrer"><span>'+a+'</span><small>'+b+'</small>'+icon('arrow')+'</a>').join('')+
 '<div class="credits"><a href="vendor/THREE-LICENSE.txt" target="_blank" rel="noopener">Three.js</a><a href="vendor/INTER-LICENSE.txt" target="_blank" rel="noopener">Inter</a><a href="https://github.com/codedgar/Puppertino" target="_blank" rel="noopener noreferrer">Puppertino</a><a href="https://framework7.io/icons/" target="_blank" rel="noopener noreferrer">Framework7 Icons</a><a href="vendor/pyodide/LICENSE.txt" target="_blank" rel="noopener">Pyodide</a></div>');
 $('siteA').onclick=()=>{dialog.close();choose(defaultIndex)};$('siteB').onclick=()=>{dialog.close();choose(comparison)}
};
function save(data,file,type='text/csv;charset=utf-8;'){
 const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download='LumenScan_'+file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function csv(file,arr){save(arr.map(row=>row.join(',')).join('\r\n')+'\r\n',file+'.csv')}
function checkCSV(){
 csv('synthetic_validation',[['repeat','reference_nm','training_nm','holdout_nm','offset_nm','corrected_holdout_nm'],...v.test.map((t,j)=>[j+1,REF,v.fit[j].toFixed(6),t.toFixed(6),v.offset.toFixed(6),v.corrected[j].toFixed(6)])])
}
function dataExport(kind){
 const {power,dwell,focus}=frame.settings;
 const head=['synthetic_scan','power_uW','integration_ms','focus_um','temperature_K','x_um','y_um'],pre=[frame.run,power,dwell,focus,30];
 if(kind==='map')csv('synthetic_map_'+frame.run,[[...head,'events','rate_kcps'],...Array.from(frame.rates,(rate,i)=>[...pre,...PL.xy(i),Math.round(rate*dwell),rate.toFixed(5)])]);
 else csv('synthetic_spectrum_'+frame.run+'_'+sel,[[...head,'bin','raw_nm','offset_applied_nm','display_nm','events','rate_kcps'],...spec.rates.map((rate,j)=>[...pre,...PL.xy(sel),j,(START+j+BIAS).toFixed(4),corrected?v.offset.toFixed(4):0,lambda(j).toFixed(4),spec.bins[j],rate.toFixed(6)])])
}
$('export').onclick=()=>{
 const files=[['map','PL Intensity','5,184 px · CSV','map'],['spectrum','Emission Spectrum','201 bins · '+(corrected?'Corrected':'Raw')+' · CSV','wave'],['checks','Wavelength Calibration','50 + 50 · CSV','check']];
 if(scene)files.push(['glb','3D Optical Bench','Geometry & materials · GLB','cube']);
 show('Export','<div class="note meta">Synthetic data · Local export</div>'+files.map(([k,t,info,i])=>'<button class="file" id="save'+k+'">'+icon(i)+'<span>'+t+'<small>'+info+'</small></span>'+icon('down')+'</button>').join(''));
 $('savemap').onclick=()=>dataExport('map');$('savespectrum').onclick=()=>dataExport('spectrum');$('savechecks').onclick=checkCSV;
 if(scene)$('saveglb').onclick=()=>{try{save(buildGLB(scene.root),'concept.glb')}catch(e){$('saveglb').textContent='Export error';console.error(e)}}
};
