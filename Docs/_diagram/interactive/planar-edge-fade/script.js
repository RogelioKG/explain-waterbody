const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const theme = (() => {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  let fixed = false;
  const set = (t) => {
    if (document.documentElement.dataset.theme === t) return;
    document.documentElement.dataset.theme = t;
    document.dispatchEvent(new Event("themechange"));
  };
  set(query.matches ? "dark" : "light");
  query.addEventListener("change", (e) => { if (!fixed) set(e.matches ? "dark" : "light"); });
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== window.parent || !d || d.type !== "theme" || (d.theme !== "light" && d.theme !== "dark")) return;
    fixed = true;
    set(d.theme);
  });
  return () => document.documentElement.dataset.theme;
})();

function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function fitCanvas(canvas) {
  const r = canvas.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

function onRedraw(fn) {
  let queued = false;
  const run = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fn(); });
  };
  new ResizeObserver(run).observe(document.body);
  document.addEventListener("themechange", run);
  if (document.fonts) document.fonts.ready.then(run);
}

function animate(frame, { playing = !REDUCED, onChange = () => {} } = {}) {
  let visible = true, last = 0, id = 0, t = 0;
  const tick = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    frame(dt, t);
    id = requestAnimationFrame(tick);
  };
  const sync = () => {
    const run = ctl.playing && visible && !document.hidden;
    if (run && !id) { last = 0; id = requestAnimationFrame(tick); }
    if (!run && id) { cancelAnimationFrame(id); id = 0; }
  };
  const ctl = {
    playing,
    play() { ctl.playing = true; sync(); onChange(true); },
    pause() { ctl.playing = false; sync(); onChange(false); },
    toggle() { ctl.playing ? ctl.pause() : ctl.play(); },
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(document.body);
  document.addEventListener("visibilitychange", sync);
  sync();
  return ctl;
}

const U_MAX = 0.5;
const Y_STEPS = [0.1, 0.2, 0.5, 1, 2.5];
const N = 600;
const EPS = 1e-6;

const cv = document.getElementById("cv");
const sB = document.getElementById("s-b");
const sK = document.getElementById("s-k");
const sN = document.getElementById("s-n");
const oB = document.getElementById("o-b");
const oK = document.getElementById("o-k");
const oN = document.getElementById("o-n");
const bOff = document.getElementById("beta-off");
const bOn = document.getElementById("beta-on");
const status = document.getElementById("status");

const state = { on: true, b: Number(sB.value), k: Number(sK.value), n: Number(sN.value) };

const beta = (s, u) => (s.on ? Math.min(1, Math.max(0, u / s.b)) : 1);
const f3 = (v) => v.toFixed(3);

function derive(s) {
  const M = s.k * s.n;
  const us = [];
  for (let i = 0; i <= N; i++) us.push((U_MAX * i) / N);
  if (s.on && s.b < U_MAX) us.push(s.b);
  if (M < U_MAX) us.push(M);
  if (1 - M > 0 && 1 - M < U_MAX) us.push(1 - M);
  us.sort((a, b) => a - b);
  const pts = us.map((u) => {
    const off = beta(s, u) * M;
    return { u, off, outLo: -off < -u - EPS, outHi: off > 1 - u + EPS };
  });
  const outLo = pts.some((p) => p.outLo);
  const outHi = pts.some((p) => p.outHi);
  const runs = [];
  let start = null;
  pts.forEach((p, i) => {
    const out = p.outLo || p.outHi;
    if (out && start === null) start = i <= 1 ? 0 : p.u;
    if (!out && start !== null) { runs.push([start, p.u]); start = null; }
  });
  if (start !== null) runs.push([start, U_MAX]);
  const Y = Y_STEPS.find((y) => y >= M * 1.5) ?? Y_STEPS[Y_STEPS.length - 1];
  return { M, pts, outLo, outHi, runs, Y };
}

function where(d) {
  if (d.runs.length === 1 && d.runs[0][0] === 0 && d.runs[0][1] >= U_MAX) return "畫面上每個像素";
  if (d.runs.length === 1 && d.runs[0][0] === 0) return `離邊緣 <span class="v">${f3(d.runs[0][1])}</span> 以內的像素`;
  return "圖中標出的像素";
}

function syncControls() {
  oB.value = f3(state.b);
  oK.value = state.k.toFixed(2);
  oN.value = state.n.toFixed(2);
  bOn.setAttribute("aria-pressed", String(state.on));
  bOff.setAttribute("aria-pressed", String(!state.on));
  sB.disabled = !state.on;
}

let lastStatus = "";
function setStatus(html) {
  if (html === lastStatus) return;
  lastStatus = html;
  status.innerHTML = html;
}

function syncStatus(d) {
  const kn = `k<sub>p</sub>·|n| = <span class="v">${f3(d.M)}</span>`;
  if (d.runs.length) {
    setStatus(`<em class="badge">出界</em>${where(d)}取到畫面外：Clamp 取最邊緣的像素，拉成條紋`);
  } else if (d.M <= EPS) {
    setStatus(`<span class="ok">不出界</span>沒有偏移`);
  } else {
    setStatus(`<span class="ok">不出界</span>${kn}，不超過 b = <span class="v">${f3(state.b)}</span>：離邊緣 ℓ 處偏移最多 (ℓ / b)·k<sub>p</sub>·|n| ≤ ℓ`);
  }
  const mode = state.on ? `乘上 β，b = ${f3(state.b)}` : "不乘 β";
  cv.setAttribute("aria-label", `上：β 隨畫面橫向位置 u0 的變化；下：每個 u0 的偏移範圍與畫面左緣。${mode}，kp·|n| = ${f3(d.M)}，${d.runs.length ? "有像素出界" : "沒有像素出界"}`);
}

function sizes() {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return { s3: parseFloat(token("--fs-3")) * rem, s4: parseFloat(token("--fs-4")) * rem };
}

function measure(ctx, parts, { size, weight = 500, num = false }) {
  const fam = token(num ? "--num" : "--sans");
  const segs = parts.map((p) => (typeof p === "string" ? { t: p, s: size, dy: 0 } : { t: p[0], s: size * 0.72, dy: size * 0.26 }));
  let total = 0;
  for (const g of segs) {
    ctx.font = `${weight} ${g.s}px ${fam}`;
    g.w = ctx.measureText(g.t).width;
    total += g.w;
  }
  return { fam, segs, total };
}

function rich(ctx, parts, x, y, { size, color, align = "left", weight = 500, num = false }) {
  const { fam, segs, total } = measure(ctx, parts, { size, weight, num });
  let cx = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  for (const g of segs) {
    ctx.font = `${weight} ${g.s}px ${fam}`;
    ctx.fillText(g.t, cx, y + g.dy);
    cx += g.w;
  }
  return total;
}

function stroke(ctx, pts, color, width, dash = []) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function fill(ctx, pts, color, alpha) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
}

const fmtY = (v) => (v === 0 ? "0" : `${v > 0 ? "+" : "−"}${Math.abs(v) < 1 ? Math.abs(v).toFixed(1) : String(Math.abs(v))}`);

function draw() {
  const f = fitCanvas(cv);
  if (!f) return;
  const { ctx, w, h } = f;
  const d = derive(state);
  syncStatus(d);
  const C = {
    text: token("--text"), muted: token("--muted"), line: token("--line"),
    beta: token("--beta"), off: token("--off"), bad: token("--bad"),
  };
  const { s3, s4 } = sizes();
  ctx.clearRect(0, 0, w, h);

  const x0 = 44, x1 = w - 14;
  const titleH = s3 + 10;
  const gap = 10;
  const axisH = s4 * 2 + 18;
  const avail = Math.max(80, h - 2 * titleH - gap - axisH - 4);
  const hb = Math.min(76, Math.max(34, avail * 0.26));
  const bTop = titleH, bBot = bTop + hb;
  const oTop = bBot + gap + titleH, oBot = h - axisH;
  const X = (u) => x0 + (u / U_MAX) * (x1 - x0);
  const YB = (v) => bBot - v * hb;
  const Y = d.Y;
  const YO = (v) => oTop + (1 - (v + Y) / (2 * Y)) * (oBot - oTop);

  rich(ctx, ["β"], x0, bTop - 8, { size: s3, color: C.beta, weight: 700 });
  rich(ctx, [state.on ? "畫面中間是 1，離邊緣 b 以內降到 0" : "關掉：處處當成 1"], x0 + s3 + 6, bTop - 8, { size: s3, color: C.muted });
  for (const v of [0, 1]) {
    stroke(ctx, [[x0, YB(v)], [x1, YB(v)]], C.line, 1);
    rich(ctx, [String(v)], x0 - 8, YB(v) + s4 * 0.36, { size: s4, color: C.muted, align: "right", num: true });
  }
  stroke(ctx, d.pts.map((p) => [X(p.u), YB(beta(state, p.u))]), C.beta, 2.2);

  if (state.on && state.b <= U_MAX) {
    stroke(ctx, [[X(state.b), YB(1)], [X(state.b), oBot]], C.beta, 1, [3, 4]);
    const lx = X(state.b) + 5;
    rich(ctx, ["b"], Math.min(lx, x1 - s3), YB(1) + s3 + 2, { size: s3, color: C.beta, weight: 700 });
  }

  rich(ctx, state.on ? ["偏移 ±β·k", ["p"], "·|n|"] : ["偏移 ±k", ["p"], "·|n|"], x0, oTop - 8, { size: s3, color: C.off, weight: 600 });
  rich(ctx, ["k", ["p"], "·|n| = "], x1 - measure(ctx, [f3(d.M)], { size: s3, weight: 600, num: true }).total, oTop - 8, { size: s3, color: C.off, align: "right" });
  rich(ctx, [f3(d.M)], x1, oTop - 8, { size: s3, color: C.off, align: "right", weight: 600, num: true });

  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, oTop, x1 - x0, oBot - oTop);
  ctx.clip();

  const BIG = Y * 4 + 2;
  fill(ctx, [[X(0), YO(0)], [X(U_MAX), YO(-U_MAX)], [X(U_MAX), YO(-BIG)], [X(0), YO(-BIG)]], C.muted, 0.13);
  fill(ctx, [[X(0), YO(1)], [X(U_MAX), YO(1 - U_MAX)], [X(U_MAX), YO(BIG)], [X(0), YO(BIG)]], C.muted, 0.13);

  for (const v of [-Y, 0, Y]) stroke(ctx, [[x0, YO(v)], [x1, YO(v)]], C.line, 1);

  const top = d.pts.map((p) => [X(p.u), YO(p.off)]);
  const bot = d.pts.map((p) => [X(p.u), YO(-p.off)]);
  fill(ctx, [...top, ...bot.slice().reverse()], C.off, 0.24);
  stroke(ctx, top, C.off, 1.8);
  stroke(ctx, bot, C.off, 1.8);

  if (d.outLo) {
    const a = d.pts.map((p) => [X(p.u), YO(-p.u)]);
    const b = d.pts.map((p) => [X(p.u), YO(Math.min(-p.off, -p.u))]);
    fill(ctx, [...a, ...b.reverse()], C.bad, 0.8);
  }
  if (d.outHi) {
    const a = d.pts.map((p) => [X(p.u), YO(1 - p.u)]);
    const b = d.pts.map((p) => [X(p.u), YO(Math.max(p.off, 1 - p.u))]);
    fill(ctx, [...a, ...b.reverse()], C.bad, 0.8);
  }

  stroke(ctx, [[X(0), YO(0)], [X(U_MAX), YO(-U_MAX)]], C.text, 1.4);
  stroke(ctx, [[X(0), YO(1)], [X(U_MAX), YO(1 - U_MAX)]], C.text, 1.4);
  ctx.restore();

  for (const v of [-Y, 0, Y]) rich(ctx, [fmtY(v)], x0 - 8, YO(v) + s4 * 0.36, { size: s4, color: C.muted, align: "right", num: true });

  const edgeLabel = ["u", ["p"], " = 0 (取到左緣)"];
  if (Y < U_MAX) {
    rich(ctx, edgeLabel, X(Y) + 6, oBot - 6, { size: s4, color: C.text });
  } else {
    rich(ctx, edgeLabel, x1 - 4, YO(-U_MAX) - 6, { size: s4, color: C.text, align: "right" });
  }
  if (Y > U_MAX) rich(ctx, ["u", ["p"], " = 1 (取到右緣)"], x1 - 4, YO(1 - U_MAX) + s4 + 6, { size: s4, color: C.text, align: "right" });

  if (d.outLo) rich(ctx, ["出界"], x0 + 5, oBot - 6, { size: s3, color: C.bad, weight: 700 });
  else rich(ctx, ["畫面外"], x0 + 5, oBot - 6, { size: s4, color: C.muted });
  if (d.outHi) rich(ctx, ["出界"], x1 - 4, oTop + s3 + 2, { size: s3, color: C.bad, weight: 700, align: "right" });

  stroke(ctx, [[x0, oBot], [x1, oBot]], C.line, 1);
  const ty = oBot + s4 + 5;
  for (let i = 0; i <= 5; i++) {
    const u = (U_MAX * i) / 5;
    stroke(ctx, [[X(u), oBot], [X(u), oBot + 4]], C.muted, 1);
    rich(ctx, [u === 0 ? "0" : u.toFixed(1)], X(u), ty, { size: s4, color: C.muted, align: "center", num: true });
  }
  rich(ctx, ["u", ["0"]], x0 - 14, ty, { size: s4, color: C.muted, align: "right" });
  rich(ctx, ["畫面左緣"], x0, ty + s4 + 7, { size: s4, color: C.muted });
  rich(ctx, ["畫面中間"], x1, ty + s4 + 7, { size: s4, color: C.muted, align: "right" });
}

function update() {
  syncControls();
  draw();
}

sB.addEventListener("input", () => { state.b = Number(sB.value); update(); });
sK.addEventListener("input", () => { state.k = Number(sK.value); update(); });
sN.addEventListener("input", () => { state.n = Number(sN.value); update(); });
bOn.addEventListener("click", () => { state.on = true; update(); });
bOff.addEventListener("click", () => { state.on = false; update(); });

syncControls();
onRedraw(draw);
