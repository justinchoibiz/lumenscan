# LumenScan

An interactive, synthetic photoluminescence testbench by JeongEui (Justin) Choi.

**Quick check** — Select sites A and B with the default settings. Both show a feature near 1279 nm on the corrected axis. Their signals near 1382 nm differ. Open **Validation** to examine the wavelength offset, then **Python** to cross-check eight results for the selected pixel.

## Reproduce a measurement

Run the sample in a terminal with standard Python 3.

```sh
python3 analysis.py examples/measurement.json
```

To test a different scan, choose **Python → Input JSON** and **Download .py**. Save both files in one folder, then run `python3 analysis.py LumenScan_measurement.json` there. The bundled example is the default preview at site A. It contains 2,841 events and gives an E-line score of 13.1089.

To view the interactive bench locally, serve this folder with `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000/. Opening index.html directly from disk may block the worker.

## What the check establishes

- The simulator produces a 96 × 54 field and 201 spectral bins per selected point. The JavaScript and Python implementations reduce the same counts. A low signal can suppress the peak estimate.
- A 1280 nm synthetic reference is sampled 50 times to estimate a constant wavelength shift. A second set of 50 readings tests the correction. The residual mean error is −0.0158 nm. Correcting an offset leaves the sample standard deviation of 0.1371 nm unchanged.
- The offset standard error describes the training mean under the simulation assumptions. It excludes real instrument and reference uncertainties. A single wavelength cannot characterize scale error or wavelength-dependent drift.
- Agreement checks numerical implementation. The model cannot establish defect identity, qubit performance, instrument sensitivity or hardware accuracy.

The optical path and simulated features are illustrative. Figure 1 of [Durand et al.](https://arxiv.org/abs/2402.07705) motivates the comparison. The simulation contains no laboratory measurements, proprietary equipment software or employer data.

## Implementation

JavaScript runs the 3D workbench, acquisition model and export controls. Selecting Python loads a local copy of Pyodide in a dedicated worker and runs the same file available for download. There is no application backend, file upload, analytics script or external inference service. The host serves the assets and may log ordinary page requests.

Dependencies are distributed with their notices under `vendor/`. [Pyodide 0.27.7](https://github.com/pyodide/pyodide/tree/0.27.7) is bundled unmodified from npm with CPython 3.12.7. [Three.js](https://github.com/mrdoob/three.js) renders the scene and [Inter](https://github.com/rsms/inter) supplies the typeface.
