"""LumenScan. Independent reduction of one synthetic spectrum and a reference run.

Run with Python 3: python3 analysis.py measurement.json
All wavelengths are in nm. No third-party packages or external I/O are needed.
"""
import json
import math
import sys
from statistics import mean, stdev


def feature(counts, center):
    """Seven line bins and fourteen background bins on the nominal 1 nm grid."""
    window = range(-3, 4)
    line = sum(counts[center + d] for d in window)
    background = sum(counts[center + d] + counts[center - d] for d in range(6, 13))
    signal = line - 0.5 * background
    # Independent Poisson approximation. The squared background weight is 1/4.
    score = signal / math.sqrt(max(1, line + 0.25 * background))
    moment = sum(d * counts[center + d] for d in window)
    return score, moment / max(1, signal)


def statistics_nm(values, reference):
    errors = [x - reference for x in values]
    return {"bias": mean(errors), "sd": stdev(errors),
            "rmse": math.sqrt(mean(x * x for x in errors))}


def analyse(data):
    counts = data["events"]
    fit, test = data["training_nm"], data["holdout_nm"]
    if len(counts) != 201 or any(type(n) is not int or n < 0 for n in counts):
        raise ValueError("Expected 201 nonnegative integer counts")
    if len(fit) != 50 or len(test) != 50 or not all(map(math.isfinite, fit + test)):
        raise ValueError("Expected two independent sets of 50 reference readings")
    reference = data["reference_nm"]
    offset = mean(fit) - reference
    raw = statistics_nm(test, reference)
    corrected = statistics_nm([x - offset for x in test], reference)
    z_score, delta_nm = feature(counts, 1279 - 1230)
    e_score, _ = feature(counts, 1382 - 1230)
    peak = 1279 + data["axis_bias_nm"] + delta_nm if z_score >= 5 else None
    return {
        "events": sum(counts), "e_snr": e_score, "zpl_snr": z_score,
        "peak_raw_nm": peak,
        "peak_corrected_nm": None if peak is None else peak - offset,
        "e_resolved": z_score >= 5 and e_score >= 3,
        "offset_nm": offset, "offset_sem_nm": stdev(fit) / math.sqrt(len(fit)),
        "raw": raw, "corrected": corrected,
    }


if __name__ == "__main__" and "browser_input" not in globals():
    if len(sys.argv) != 2:
        sys.exit("Usage: python3 analysis.py measurement.json")
    with open(sys.argv[1], encoding="utf-8") as source:
        print(json.dumps(analyse(json.load(source)), indent=2, allow_nan=False))
