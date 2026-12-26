// Validation protocol, provenance and portable exports.
function validation(){
 const rows=[['bias','Mean error'],['sd','Repeatability σ'],['rmse','RMSE']].map(([key,name])=>'<tr><td>'+name+'</td><td>'+v.before[key].toFixed(3)+'</td><td>'+v.after[key].toFixed(3)+'</td></tr>').join('');
 show('Wavelength validation',
 '<p>A reliable instrument can still be consistently off target. This simulated check separates a fixed wavelength offset from measurement scatter.</p>'+
 '<h3>Estimate the offset</h3><p>Measure a synthetic 1280.00 nm reference 50 times. The mean is '+(REF+v.offset).toFixed(3)+' nm. Subtract '+v.offset.toFixed(3)+' nm from the wavelength axis.</p>'+
 '<h3>Verify on 50 independent readings</h3><canvas id="trace" aria-label="Blue points are raw wavelength errors. Green points are corrected errors for the same fifty observations."></canvas>'+
 '<table><thead><tr><th>Metric (nm)</th><th>Raw</th><th>Corrected</th></tr></thead><tbody>'+rows+'</tbody></table>'+
 '<p>The mean error moves closer to zero. Subtracting a constant leaves the sample standard deviation unchanged. This checks one wavelength only.</p>'+
 '<div class="note">The reference uses a fixed +1.60 nm bias and Gaussian noise (σ = 0.145 nm). Its settings are independent of the sample scan. No physical instrument has been calibrated.</div>'+
 '<div class="btns"><button class="outlined" id="checksCSV">'+icon('down')+'Validation CSV</button><button id="apply" class="primary">'+(corrected?'Restore raw axis':'Apply correction')+'</button></div>');
 $('apply').onclick=()=>{corrected=!corrected;dialog.close();read();notify(corrected?'Wavelength correction applied · −'+v.offset.toFixed(3)+' nm':'Raw wavelength axis restored')};
 $('checksCSV').onclick=checkCSV;
 function trace(){
  const canvas=$('trace');if(!canvas)return;const {c,w}=setup(canvas);
  c.font='11px Inter,sans-serif';c.fillStyle='#61758c';let y=z=>90-z*30;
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
 show('Method & sources',
 '<p><strong>JeongEui (Justin) Choi</strong> · Computer Engineering</p>'+
 '<p>I wanted to bring a habit from ultrasonic inspection to optical measurements. Before interpreting a bright spot, check how the signal was acquired and whether the wavelength axis is trustworthy.</p>'+
 '<h3>Try a 30-second comparison</h3><p>Use the A and B buttons above the map to compare two sites. They have a similar zero-phonon line (ZPL) near 1279 nm. Only one was assigned an extra feature near 1382 nm. Move focus away from zero, then inspect the noise and run Validation.</p>'+
 '<div class="btns"><button class="primary" id="siteA">A · 28.25, 14.75 µm</button><button class="outlined" id="siteB">B · 13.25, 8.75 µm</button></div>'+
 '<h3>Optical path</h3><p>A 532 nm beam passes through a dichroic to the objective. Near-infrared emission returns through the objective and is reflected toward the spectrometer. Beam colors and offsets aid visibility. The 3D layout is illustrative, with no ray tracing or manufacturing dimensions. The scan represents an ideal position index and has no motion-control or hardware interface.</p>'+
 '<h3>From a position to a spectrum</h3><p>Each 0.5 µm pixel contains a synthetic mixture of Gaussian spots on a background. Signal scales with P/(P + 8 µW). Defocus broadens spots and reduces peak intensity. The intensity color scale uses a square-root stretch. One kc/s is 1,000 counts per second.</p>'+
 '<p>Pixel counts use Poisson noise with a normal approximation above 28 expected counts. Individual events are allocated to 201 spectral bins of 1 nm. The spectrum sums to the selected pixel rate. Run scan generates a new seeded field and replays the raster at accelerated speed. The preview and all positions remain inspectable during replay.</p>'+
 '<h3>Detection rule</h3><p>For each nominal feature let L count events within ±3 bins and B count events 6–12 bins away on each side. The local signal-to-noise estimate is (L − B/2) / √max(1, L + B/4). Peak λ uses a background-corrected centroid. A ZPL score below 5 is low signal. An E-line score of at least 3 is marked resolved when the ZPL is detected.</p>'+
 '<p>These are illustrative thresholds, sensitive to the local background. A missing E-line alone cannot establish defect identity. The model does not simulate a spin qubit or reproduce experimental measurements.</p>'+
 '<h3>References</h3><p><a target="_blank" rel="noopener noreferrer" href="https://arxiv.org/abs/2402.07705">Durand et al. · Genuine and faux single G centers in carbon-implanted silicon</a><br>Figure 1 motivates the pair of spectral features. Intensities, linewidths, positions, noise and calibration values are invented for this study.</p>'+
 '<p><a target="_blank" rel="noopener noreferrer" href="https://www.imec-int.com/en/work-at-imec/job-opportunities/photo-luminescence-characterization-testbench-development">Photoluminescence testbench · internship 2026-INT-194</a><br>The public project brief inspired the emphasis on automation and measurement validation.</p>'+
 '<p class="note">Independent portfolio project. No affiliation or endorsement implied. All data are synthetic. Built with <a href="vendor/THREE-LICENSE.txt" target="_blank">Three.js</a> and <a href="vendor/INTER-LICENSE.txt" target="_blank">Inter</a>.</p>');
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
 const files=[['map','PL intensity map','5,184 pixels · CSV'],['spectrum','Selected spectrum','201 bins · '+(corrected?'Corrected':'Raw')+' wavelength axis · CSV'],['checks','Calibration & repeatability','50 training and 50 verification readings · CSV']];
 if(scene)files.push(['glb','3D optical bench','Visible geometry and materials · GLB']);
 show('Export','<p>All measurements are synthetic. Files are generated locally in your browser.</p>'+files.map(([k,t,info])=>'<button class="file" id="save'+k+'">'+icon(k==='glb'?'cube':'grid')+'<span>'+t+'<small>'+info+'</small></span>'+icon('down')+'</button>').join('')+'<div class="note">The GLB is a concept mesh. Beam overlays and panel graphics are omitted. Use Cutaway before exporting to expose the sample.</div>');
 $('savemap').onclick=()=>dataExport('map');$('savespectrum').onclick=()=>dataExport('spectrum');$('savechecks').onclick=checkCSV;
 if(scene)$('saveglb').onclick=()=>{try{save(buildGLB(scene.root),'concept.glb')}catch(e){$('saveglb').textContent='Export failed. Please reload and retry.';console.error(e)}}
};
