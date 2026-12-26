// Single-purpose worker. The only executable Python is the bundled analysis source.
'use strict';
let ready;
async function initialise() {
  const indexURL = new URL('./vendor/pyodide/', self.location.href).href;
  importScripts(indexURL + 'pyodide.js');
  const [runtime, source] = await Promise.all([
    loadPyodide({indexURL}),
    fetch('analysis.py').then(r => { if (!r.ok) throw Error('Source unavailable'); return r.text() })
  ]);
  runtime.globals.set('browser_input', '');
  runtime.runPython(source);
  return runtime;
}
self.onmessage = async ({data}) => {
  try {
    const py = await (ready ||= initialise());
    py.globals.set('browser_input', JSON.stringify(data.snapshot));
    const result = py.runPython('json.dumps(analyse(json.loads(browser_input)), allow_nan=False)');
    self.postMessage({id:data.id, result:JSON.parse(result), version:py.runPython("sys.version.split()[0]")});
  } catch(err) {
    ready = null;
    console.error('Python analysis unavailable',err);
    self.postMessage({id:data.id, failed:true});
  }
};
