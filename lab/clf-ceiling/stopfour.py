# usage: python3 -I stopfour.py WORKDIR : is HaGRID `stop` really separable from `four`? (per-hand check of train.py's result)
import sys, numpy as np
sys.path.insert(0, sys.path[0] or ".")
src = open(__file__.replace("stopfour.py", "train.py")).read().split("val, test, model = load")[0]
exec(src)
val, test, model = load("val"), load("test"), load("model")
def two(d):
    k = np.isin(d["c"], ["stop", "four"]); return d["P"][k], (d["c"][k] == "stop").astype(int)
(Pv, yv), (Pt, yt), (Pm, ym) = two(val), two(test), two(model)
for name, hidden in [("linear", []), ("mlp16", [16]), ("mlp64x64", [64, 64])]:
    net = train(Pv, yv, hidden, 0)
    for label, P, y in [("test", Pt, yt), ("app model", Pm, ym)]:
        p = probs(net, feats(P)).argmax(1)
        print(f"{name:9s} {label:9s} stop as stop {100 * (p[y == 1] == 1).mean():.1f}  four as stop {100 * (p[y == 0] == 1).mean():.1f}  n={(y == 1).sum()}/{(y == 0).sum()}")
# 1-nearest-neighbour on raw normalised landmarks: no training at all
rng = np.random.default_rng(0)
i = rng.choice(len(yt), 2000, replace=False)
A, B = feats(Pt[i]), feats(Pv)
nn = ((A ** 2).sum(1)[:, None] + (B ** 2).sum(1)[None] - 2 * A @ B.T).argmin(1)
print(f"1-NN on val, 2000 test hands: accuracy {100 * (yv[nn] == yt[i]).mean():.1f}")
# interpretable cues, medians in palm sizes
def cues(P):
    s = np.linalg.norm(P[:, [5, 9, 13, 17]] - P[:, :1], axis=2).mean(1)
    d = lambda a, b: np.linalg.norm(P[:, a] - P[:, b], axis=1) / s
    return {"thumb tip-pinky MCP": d(4, 17), "thumb tip-ring MCP": d(4, 13), "thumb tip-index MCP": d(4, 5),
            "index tip-pinky tip": d(8, 20), "index tip-middle tip": d(8, 12)}
for k, x in cues(Pt).items():
    a, b = x[yt == 1], x[yt == 0]
    r = np.concatenate([a, b]).argsort().argsort()
    auc = (r[:len(a)].sum() - len(a) * (len(a) - 1) / 2) / (len(a) * len(b))
    print(f"{k:22s} stop median {np.median(a):.2f}  four median {np.median(b):.2f}  AUC {max(auc, 1 - auc):.3f}")
