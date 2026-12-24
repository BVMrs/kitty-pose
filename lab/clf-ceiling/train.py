# usage: python3 -I train.py WORKDIR     (WORKDIR holds val.jsonl, test.jsonl, model.jsonl from extract.mjs)
# Tiny numpy classifiers on 21 landmarks vs the real hand-written rules (master and the M3 thumb patch).
# Train on HaGRID val users (85 % fit, 15 % to pick the reject threshold), score on the test split.
import sys, json, zlib, subprocess, numpy as np
W = sys.argv[1]
G = ["none", "thumbsUp", "shaka", "fist", "pointing", "openPalm"]
MAPPED = {"like": "thumbsUp", "call": "shaka", "fist": "fist", "one": "pointing", "palm": "openPalm", "stop": "openPalm"}
NONE = ["four", "little_finger", "middle_finger", "ok", "peace", "peace_inverted", "rock", "three", "three2", "three3",
        "three_gun", "two_up", "two_up_inverted"]

def load(name):
    rows = [json.loads(l) for l in open(f"{W}/{name}.jsonl")]
    P = np.array([r["lm"] for r in rows], np.float32)
    P[:, :, 0] *= np.array([r["a"] for r in rows], np.float32)[:, None]
    d = dict(P=P, c=np.array([r["c"] for r in rows]), u=[r["u"] for r in rows])
    for k in "rq": d[k] = np.array([G.index(r[k]) for r in rows])
    return d

def feats(P):
    P = P - P[:, :1]
    size = np.linalg.norm(P[:, [5, 9, 13, 17]], axis=2).mean(1)
    return (P / np.maximum(size, 1e-6)[:, None, None]).reshape(len(P), -1).astype(np.float32)

def rotate(P, deg, rng=None, mirror=False):
    t = np.radians(deg) if np.isscalar(deg) else np.radians(deg)[:, None]
    q = P - P[:, :1]
    x, y = q[:, :, 0], q[:, :, 1]
    return np.stack([x * np.cos(t) - y * np.sin(t), x * np.sin(t) + y * np.cos(t)], 2)

def probs(net, X):
    h = X
    for w, b in net[:-1]: h = np.maximum(h @ w + b, 0)
    z = h @ net[-1][0] + net[-1][1]
    z -= z.max(1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(1, keepdims=True)

def train(P, y, hidden, seed, epochs=30, rot=10, noise=0.02):
    rng = np.random.default_rng(seed)
    dims = [42, *hidden, 6]
    net = [[(rng.standard_normal((a, b)) * np.sqrt(2 / a)).astype(np.float32), np.zeros(b, np.float32)] for a, b in zip(dims, dims[1:])]
    params = [p for l in net for p in l]
    m, v = [np.zeros_like(p) for p in params], [np.zeros_like(p) for p in params]
    cw = (len(y) / np.maximum(np.bincount(y, minlength=6), 1)) ** 0.5
    cw = (cw / cw[y].mean()).astype(np.float32)
    B, step, T = 256, 0, epochs * (len(y) // 256)
    for ep in range(epochs):
        order = rng.permutation(len(y))
        for s in range(0, len(y) - B + 1, B):
            i = order[s:s + B]
            X = feats(rotate(P[i], rng.uniform(-rot, rot, B)))
            X *= np.tile(np.stack([rng.choice([-1, 1], B), np.ones(B)], 1), 21).astype(np.float32)  # mirror
            X += rng.normal(0, noise, X.shape).astype(np.float32)
            hs = [X]
            for w, b in net[:-1]: hs.append(np.maximum(hs[-1] @ w + b, 0))
            z = hs[-1] @ net[-1][0] + net[-1][1]
            z -= z.max(1, keepdims=True)
            g = np.exp(z); g /= g.sum(1, keepdims=True)
            g[np.arange(B), y[i]] -= 1
            g *= cw[y[i]][:, None] / B
            grads = []
            for k in range(len(net) - 1, -1, -1):
                w, b = net[k]
                grads = [hs[k].T @ g + 1e-4 * w, g.sum(0)] + grads
                if k: g = (g @ w.T) * (hs[k] > 0)
            step += 1
            lr = 3e-3 * 0.5 * (1 + np.cos(np.pi * step / T))
            for j, (p, gr) in enumerate(zip(params, grads)):
                m[j] = 0.9 * m[j] + 0.1 * gr; v[j] = 0.999 * v[j] + 0.001 * gr * gr
                p -= lr * (m[j] / (1 - 0.9 ** step)) / (np.sqrt(v[j] / (1 - 0.999 ** step)) + 1e-8)
    return net

def predict(net, P, tau):
    p = probs(net, feats(P))
    k = 1 + p[:, 1:].argmax(1)
    return np.where(p[np.arange(len(k)), k] > tau, k, 0)

def score(pred, c):
    out = {k: (pred[c == k] == G.index(g)).mean() for k, g in MAPPED.items() if (c == k).any()}
    out["distinct"] = (pred[np.isin(c, NONE)] != 0).mean() if np.isin(c, NONE).any() else np.nan
    out["no_gest"] = (pred[c == "no_gesture"] != 0).mean() if (c == "no_gesture").any() else np.nan
    return out

COLS = ["like", "call", "fist", "one", "palm", "stop", "distinct", "no_gest"]
def show(name, s): print(f"{name:34s}" + "".join(f"{100 * s[k]:8.1f}" if k in s else "       -" for k in COLS))
def header(t): print(f"\n== {t}\n{'':34s}" + "".join(f"{k:>8s}" for k in COLS))

val, test, model = load("val"), load("test"), load("model")
assert not ({*val["u"]} & {*test["u"]}), "user overlap val/test"
print("val hands", len(val["c"]), "test hands", len(test["c"]), "model-output hands", len(model["c"]))
tune = np.array([zlib.crc32(u.encode()) % 100 < 15 for u in val["u"]])
y = np.array([G.index(MAPPED[c]) if c in MAPPED else (0 if c in NONE or c == "no_gesture" else -1) for c in val["c"]])
target = score(val["q"][tune], val["c"][tune])["distinct"]
print(f"reject threshold chosen on tune users so that distinct false triggers <= M3 rules ({100 * target:.2f} %)")

def pick_tau(net):
    c = val["c"][tune]
    for tau in np.r_[np.arange(0, .99, .01), .99, .995, .999, .9999]:
        if score(predict(net, val["P"][tune], tau), c)["distinct"] <= target: return float(tau)
    return 0.9999

nets = {}
header("test split, offline landmarks (% recall; last two = false triggers)")
show("rules: master", score(test["r"], test["c"])); show("rules: M3 thumb patch", score(test["q"], test["c"]))
for name, hidden, ng in [("linear (258 params)", [], True), ("mlp 16 (790)", [16], True), ("mlp 64x64 (7.3k)", [64, 64], True),
                         ("mlp 64x64, no no_gesture in fit", [64, 64], False)]:
    fit = ~tune & (y >= 0) & (ng | (val["c"] != "no_gesture"))
    runs = []
    for seed in range(3 if hidden else 1):
        net = train(val["P"][fit], y[fit], hidden, seed)
        tau = pick_tau(net)
        runs.append((score(predict(net, test["P"], tau), test["c"]), tau, net))
    s = {k: np.mean([r[0][k] for r in runs]) for k in COLS}
    show(name, s)
    print(f"{'':34s}tau {[round(r[1], 3) for r in runs]}; seed spread (max-min, pts) " + " ".join(f"{100 * np.ptp([r[0][k] for r in runs]):.1f}" for k in COLS))
    nets[name] = (runs[0][2], runs[0][1])
main = nets["mlp 64x64 (7.3k)"]

header("test split, look-alike classes: share firing any gesture")
for c in sorted(set(test["c"]) - set(MAPPED) - set(NONE) - {"no_gesture"}):
    k = test["c"] == c
    print(f"  {c:16s} rules M3 {100 * (test['q'][k] != 0).mean():5.1f}   mlp {100 * (predict(main[0], test['P'][k], main[1]) != 0).mean():5.1f}")

header("app's real hand model output (v1/v2 stills, %d hands)" % len(model["c"]))
show("rules: master", score(model["r"], model["c"])); show("rules: M3 thumb patch", score(model["q"], model["c"]))
for n, (net, tau) in nets.items(): show(n, score(predict(net, model["P"], tau), model["c"]))

# rotation: same 1000 test hands per mapped class + distinct hands, rotated about the wrist; rules re-run by node
rng = np.random.default_rng(1)
idx = np.concatenate([rng.choice(np.flatnonzero(test["c"] == c), 1000, replace=False) for c in MAPPED] +
                     [rng.choice(np.flatnonzero(np.isin(test["c"], NONE)), 2000, replace=False)])
wide = train(val["P"][~tune & (y >= 0)], y[~tune & (y >= 0)], [64, 64], 0, rot=45)
wtau = pick_tau(wide)
for deg in [-60, -30, 30, 60, 90]:
    P = rotate(test["P"][idx], deg)
    json.dump([dict(cls=str(c), aspect=1, lm=[p.tolist()]) for c, p in zip(test["c"][idx], P)], open(f"{W}/rot.json", "w"))
    subprocess.run(["node", "extract.mjs", f"{W}/memes.master.mjs", f"{W}/memes.patched.mjs", f"{W}/rot.jsonl", f"rows:{W}/rot.json"], check=True)
    r = load("rot")
    header(f"test hands rotated {deg:+d} deg")
    show("rules: M3 thumb patch", score(r["q"], r["c"]))
    show("mlp 64x64 (rot aug +-10)", score(predict(main[0], r["P"], main[1]), r["c"]))
    show("mlp 64x64 (rot aug +-45)", score(predict(wide, r["P"], wtau), r["c"]))
header("mlp with +-45 aug, unrotated test")
show("mlp 64x64 (rot aug +-45)", score(predict(wide, test["P"], wtau), test["c"]))
