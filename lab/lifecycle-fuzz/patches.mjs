// Two patched variants of app.js, as string edits on master's text. Every edit must match, else we throw.
const edit = (s, a, b) => { if (!s.includes(a)) throw new Error("patch miss: " + a); return s.replace(a, () => b); };
const chain = (s, pairs) => pairs.reduce((acc, [a, b]) => edit(acc, a, b), s);
const between = (s, from, to) => { const i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0) throw new Error("range miss: " + from); return s.slice(i, j); };

const LOOP_GEN = [["function loop() {\n  if (!running) return;", "let gen = 0;\nfunction loop(g = ++gen) {\n  if (!running || g !== gen) return;"],
  ["video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop);", "video.requestVideoFrameCallback(() => loop(g)); else requestAnimationFrame(() => loop(g));"]];
const LOOP_TRY = [["    lastTs = now;\n", "    lastTs = now;\n    try {\n"], ["frames = 0; fpsT = now; }\n", "frames = 0; fpsT = now; }\n    } catch (e) { console.warn(e); }\n"]];
const RETRY_LOAD = [["const modelsReady = (async () => {", "let modelsReady = null;\nconst loadModels = () => modelsReady ??= (async () => {"],
  ['throw new Error("could not load the models");\n})();\nmodelsReady.catch(() => {});', 'throw new Error("could not load the models");\n})().catch((e) => { modelsReady = null; got = 0; throw e; });\nloadModels().catch(() => {});'],
  ["const delegate = await modelsReady;", "const delegate = await loadModels();"],
  ["modelsReady.catch(() => {}).finally(", "loadModels().catch(() => {}).finally("],
  ['} catch (e) { console.warn("delegate", delegate, e); }', '} catch (e) { console.warn("delegate", delegate, e); face?.close?.(); hand?.close?.(); face = hand = null; }']];
const RELEASE = ['  } catch (e) {\n    $("#intro").hidden = false;', '  } catch (e) {\n    stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null;\n    $("#intro").hidden = false;'];

// 1) "stacked": the candidate fixes exactly as the lab notes wrote them (loop-throw, double-loop, hidden-start, track-ended,
//    flip-camera, model-fail, delegate-leak, camera-lifecycle's wake re-request). hidden-start and track-ended edit the
//    same two lines, so those two are merged by hand here.
export function stacked(src) {
  let s = chain(src, [...LOOP_GEN, ...LOOP_TRY, ...RETRY_LOAD, RELEASE]);
  s = edit(s, between(s, "async function startCamera() {", "async function start() {"), `let camSeq = 0;
async function startCamera(want = facing) {
  const my = ++camSeq;
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: want, width: { ideal: 1280 }, height: { ideal: 720 } } });
  if (my !== camSeq) { s.getTracks().forEach((t) => t.stop()); return; }
  stream?.getTracks().forEach((t) => t.stop());
  stream = s; facing = want;
  video.srcObject = stream;
  await video.play();
  document.body.classList.toggle("mirror", facing === "user");
}

`);
  s = chain(s, [
    ["    running = true; loop();\n    try { await navigator.wakeLock?.request(\"screen\"); } catch {}",
     `    stream.getVideoTracks?.()[0]?.addEventListener("ended", () => { running = false; $("#intro").hidden = false; $("#introErr").textContent = "camera stopped"; $("#start").disabled = false; $("#start").textContent = "Start the camera"; });
    if (document.hidden) stream.getTracks().forEach((t) => (t.enabled = false)); else { running = true; loop(); }
    try { await navigator.wakeLock?.request("screen"); } catch {}`],
    ["if (face && !running) { running = true; loop(); } }", 'if (ready && !running) { running = true; loop(); } navigator.wakeLock?.request("screen").catch(() => {}); }'],
    ['$("#flip").addEventListener("click", async () => { facing = facing === "user" ? "environment" : "user"; if (running) await startCamera(); });',
     '$("#flip").addEventListener("click", async () => { const w = facing === "user" ? "environment" : "user"; if (running) { try { await startCamera(w); } catch (e) { setStatus("no camera"); } } else facing = w; });'],
  ]);
  return s;
}

// 2) "integrated": one owner for running / tracks / wake lock (sync), one for tearing the camera down (release).
export function integrated(src) {
  let s = chain(src, [...LOOP_GEN, ...LOOP_TRY, ...RETRY_LOAD]);
  s = edit(s, between(s, "async function startCamera() {", "async function start() {"), `let camSeq = 0, started = false;
function sync() {
  stream?.getTracks().forEach((t) => (t.enabled = !document.hidden));
  const run = started && ready && !!stream && !document.hidden;
  if (run && !running) { running = true; loop(); }
  else if (!run) running = false;
  if (run) navigator.wakeLock?.request("screen").catch(() => {});
}
function release() {                                    // also cancels any getUserMedia still pending
  camSeq++; started = false;
  stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null;
  sync();
}
function showIntro(message) {
  const btn = $("#start");
  $("#intro").hidden = false; setStatus(""); btn.disabled = false; btn.textContent = "Start the camera";
  $("#introErr").textContent = message;
}
// false: a newer call (or release) took over, so this one must not touch anything
async function startCamera(want = facing) {
  const my = ++camSeq;
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: want, width: { ideal: 1280 }, height: { ideal: 720 } } });
  if (my !== camSeq) { s.getTracks().forEach((t) => t.stop()); return false; }
  stream?.getTracks().forEach((t) => t.stop());
  stream = s; facing = want;
  s.getTracks()[0].addEventListener?.("ended", () => { if (stream === s) { release(); showIntro("⚠️ the camera stopped. Tap to start it again."); } });
  video.srcObject = stream;
  document.body.classList.toggle("mirror", facing === "user");
  sync();
  await video.play();
  return my === camSeq;
}

`);
  s = edit(s, between(s, "    await startCamera();\n    $(\"#intro\")", "// ---------- snap"), `    if (!(await startCamera())) return;
    $("#intro").hidden = true;                          // the camera is on: get out of the way now
    $("#introErr").textContent = "";
    render(chooser.current, false);
    if (!ready) { wantStatus = true; progress(); }
    const delegate = await loadModels();
    wantStatus = false;
    setStatus(delegate === "CPU" ? "running on CPU (slower)" : "");
    started = true; sync();
  } catch (e) {
    release();
    showIntro("⚠️ " + (e.name === "NotAllowedError" ? "camera access was blocked. Allow it in Settings → Safari → Camera, then try again." : (e.message || e)));
  }
}

`);
  s = chain(s, [
    ['$("#flip").addEventListener("click", async () => { facing = facing === "user" ? "environment" : "user"; if (running) await startCamera(); });',
     '$("#flip").addEventListener("click", async () => { if (!stream) return; try { await startCamera(facing === "user" ? "environment" : "user"); } catch { setStatus("could not switch camera"); } });'],
    [between(s, 'document.addEventListener("visibilitychange"', "// Registered once"), 'document.addEventListener("visibilitychange", sync);\n\n'],
  ]);
  return s;
}
