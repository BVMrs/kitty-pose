# usage: python3 -I stoprule.py WORKDIR
import sys, json, collections
W = sys.argv[1]
NONE = {"four","little_finger","middle_finger","ok","peace","peace_inverted","rock","three","three2","three3","three_gun","two_up","two_up_inverted"}
def load(f): return [(r["c"], r["r"], r["q"]) for r in map(json.loads, open(f"{W}/{f}"))]
def pct(rows, cls, k, pred):
    s = [x for x in rows if x[0] in cls]
    return 100 * sum(pred(x[k]) for x in s) / len(s) if s else float("nan")
def line(name, rows, k):
    o = lambda p: p == "openPalm"; a = lambda p: p != "none"
    v = [pct(rows, {c}, k, o) for c in ("palm", "stop")] + [pct(rows, {"four"}, k, o), pct(rows, NONE, k, a), pct(rows, {"no_gesture"}, k, a), pct(rows, {"holy"}, k, o), pct(rows, {"timeout"}, k, o)]
    print(f"{name:22s}" + "".join(f"{x:9.1f}" for x in v))
for split in ["val", "test", "model"]:
    print(f"\n== {split}\n{'':22s}" + "".join(f"{h:>9s}" for h in ["palm","stop","four>palm","distinct","no_gest","holy","timeout"]))
    line("master", load(f"sr-{split}-or.5.jsonl"), 1)
    M3 = [json.loads(l) for l in open(f"{W}/{split}.jsonl")]
    line("M3 patch", [(r["c"], r["r"], r["q"]) for r in M3], 2)
    for v in ["or.5","or.6","or.7","or.8","only.6","only.7"]: line("M3 + " + v.replace(".", " tp>0."), load(f"sr-{split}-{v}.jsonl"), 2)
