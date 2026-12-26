'use strict';
(() => {
  let worker, request = 0;
  const digits = (n, places=4) => n === null ? 'Low signal' : n.toFixed(places);
  const button = $('python');
  function openCheck() {
    if (job) return notify('Scan in progress');
    const id = ++request;
    const snapshot = {
      kind:'LumenScan synthetic spectrum', scan:frame.run, position_um:PL.xy(sel),
      settings:frame.settings, events:Array.from(spec.bins), axis_bias_nm:BIAS,
      reference_nm:REF, training_nm:v.fit, holdout_nm:v.test
    };
    const ref = {
      events:Math.round(frame.rates[sel]*frame.settings.dwell),
      peak_raw_nm:spec.peak, e_snr:spec.snr, offset_nm:v.offset,
      raw:v.before, corrected:v.after
    };
    const location = snapshot.position_um.join(', ')+' µm';
    show('Python Analysis',
      '<div class="note meta">'+ (frame.run ? 'Scan '+frame.run : 'Preview')+' · '+location+' · Synthetic</div>'+
      '<div id="pyout" aria-live="polite"><div class="flag loading">Python · Loading…</div></div>'+
      '<div class="pytools"><a class="outlined" download="analysis.py" href="analysis.py">'+icon('down')+'Python</a><button class="outlined" id="pyinput">'+icon('down')+'JSON</button><button class="primary" id="rerun">'+icon('play')+'Run Again</button></div>'+
      '<div class="pyfoot"><code>python3 analysis.py LumenScan_measurement.json</code></div>');
    const target=$('pyout');
    $('pyinput').onclick=()=>save(JSON.stringify(snapshot,null,2),'measurement.json','application/json');
    $('rerun').onclick=openCheck;
    function error() {
      if (id!==request) return;
      clearTimeout(timer);
      if (worker) worker.terminate();
      worker=null;
      target.innerHTML='<div class="flag warn">Python unavailable · Local CLI</div>';
    }
    const timer=setTimeout(error,60000);
    try {
      if (!worker) worker=new Worker('python-worker.js');
      worker.onerror=error;
      worker.onmessage=({data})=>{
        if (data.id!==request || id!==request) return;
        clearTimeout(timer);
        if (data.failed) return error();
        const p=data.result;
        const rows=[
          ['Photon count',ref.events,p.events,0],
          ['Raw peak (nm)',ref.peak_raw_nm,p.peak_raw_nm],
          ['E-line SNR',ref.e_snr,p.e_snr],
          ['Offset (nm)',ref.offset_nm,p.offset_nm],
          ['Raw bias (nm)',ref.raw.bias,p.raw.bias],
          ['Residual bias (nm)',ref.corrected.bias,p.corrected.bias],
          ['Corrected SD (nm)',ref.corrected.sd,p.corrected.sd],
          ['Corrected RMSE (nm)',ref.corrected.rmse,p.corrected.rmse]
        ];
        const passes=rows.map(([,a,b])=>a===b || (a!==null && b!==null && Math.abs(a-b)<1e-8));
        const ok=passes.every(Boolean);
        target.innerHTML='<div class="flag '+(ok?'ok':'warn')+'">'+icon(ok?'done':'info')+'Python '+data.version+'<b>'+passes.filter(Boolean).length+' / '+rows.length+' · '+(ok?'Match':'Mismatch')+'</b></div>'+
          '<table><thead><tr><th>Metric</th><th>Workbench</th><th>Python</th></tr></thead><tbody>'+
          rows.map(([name,a,b,d],i)=>'<tr><td>'+name+(passes[i]?'':' *')+'</td><td>'+digits(a,d)+'</td><td>'+digits(b,d)+'</td></tr>').join('')+
          '</tbody></table>'+metrics([['Offset SEM · n = 50',digits(p.offset_sem_nm)+' nm'],['Corrected peak',p.peak_corrected_nm===null?'—':digits(p.peak_corrected_nm)+' nm']])+
          '<div class="note">Tolerance &lt; 10⁻⁸ · Identical inputs</div>';
      };
      worker.postMessage({id,snapshot});
    } catch { error() }
  }
  button.addEventListener('click',openCheck);
})();
