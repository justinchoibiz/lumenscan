'use strict';
(() => {
  let worker, request = 0;
  const digits = (n, places=4) => n === null ? 'Low signal' : n.toFixed(places);
  const button = $('python');
  function openCheck() {
    if (job) return notify('Finish the scan before checking its spectrum.');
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
    show('Python analysis',
      '<p>Recalculate this spectrum and check the calibration against 50 held-out readings. All inputs are synthetic. Calculations run in your browser.</p>'+
      '<h3>'+ (frame.run ? 'Scan '+frame.run : 'Preview')+' · ('+location+')</h3>'+
      '<div id="pyout" aria-live="polite"><div class="flag">Loading Python locally…</div></div>'+
      '<div class="pytools"><a class="outlined" download="analysis.py" href="analysis.py">Download .py</a><button class="outlined" id="pyinput">Input JSON</button><button class="primary" id="rerun">Run again</button></div>'+
      '<div class="pyfoot">To reproduce with standard Python, save both files together.<code>python3 analysis.py LumenScan_measurement.json</code></div>');
    const target=$('pyout');
    $('pyinput').onclick=()=>save(JSON.stringify(snapshot,null,2),'measurement.json','application/json');
    $('rerun').onclick=openCheck;
    function error() {
      if (id!==request) return;
      clearTimeout(timer);
      if (worker) worker.terminate();
      worker=null;
      target.innerHTML='<div class="flag warn">Python could not start. Try again or run the downloaded files locally.</div>';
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
        target.innerHTML='<div class="flag '+(ok?'ok':'warn')+'">Python '+data.version+' · '+passes.filter(Boolean).length+' of '+rows.length+' checks match</div>'+
          '<table><thead><tr><th>Metric</th><th>Workbench</th><th>Python</th></tr></thead><tbody>'+
          rows.map(([name,a,b,d],i)=>'<tr><td>'+name+(passes[i]?'':' *')+'</td><td>'+digits(a,d)+'</td><td>'+digits(b,d)+'</td></tr>').join('')+
          '</tbody></table><p>Offset standard error from 50 training readings: <strong>'+digits(p.offset_sem_nm)+' nm</strong>. The corrected peak is '+
          (p.peak_corrected_nm===null?'unavailable at this signal level.':'<strong>'+digits(p.peak_corrected_nm)+' nm</strong>.')+'</p>'+
          '<div class="pyfoot">Tolerance &lt; 10⁻⁸ in each listed unit. Both implementations use the same simulated inputs. Agreement tests the calculation only.</div>';
      };
      worker.postMessage({id,snapshot});
    } catch { error() }
  }
  button.addEventListener('click',openCheck);
})();
