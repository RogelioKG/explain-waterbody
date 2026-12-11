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

const VIEW_L = -0.08;
const VIEW_R = 0.32;
const EPS = 1e-9;
const PINES = [
  [0.012, 0.12, 0.03, 6], [0.05, 0.07, 0.017], [0.088, 0.115, 0.024], [0.132, 0.08, 0.018],
  [0.175, 0.1, 0.022], [0.222, 0.065, 0.016], [0.262, 0.11, 0.024], [0.31, 0.075, 0.018],
  [0.352, 0.1, 0.022], [0.4, 0.07, 0.017], [0.445, 0.105, 0.023], [0.495, 0.08, 0.018],
  [0.54, 0.1, 0.022],
];

const cv = document.getElementById("cv");
const sB = document.getElementById("s-b");
const sK = document.getElementById("s-k");
const sN = document.getElementById("s-n");
const oB = document.getElementById("o-b");
const oK = document.getElementById("o-k");
const oN = document.getElementById("o-n");
const bOff = document.getElementById("beta-off");
const bOn = document.getElementById("beta-on");
const btnPlay = document.getElementById("play");
const status = document.getElementById("status");

const state = { on: false, b: Number(sB.value), k: Number(sK.value), n: Number(sN.value), t: 0 };

const f3 = (v) => v.toFixed(3);
const beta = (s, u) => (s.on ? Math.min(1, Math.max(0, u / s.b)) : 1);

function field(u, v, t, nMax) {
  const th = 1.2 * Math.sin(u * 9 + v * 7 + t * 0.9) + 0.9 * Math.sin(v * 13 - u * 5 - t * 0.7) + 2.2;
  const a = 0.65 + 0.35 * Math.sin(u * 11 - v * 9 + t * 1.3);
  return [nMax * a * Math.cos(th), nMax * a * Math.sin(th)];
}

function scene(u, v) {
  const shore = 0.018 + 0.004 * Math.sin(u * 61) + 0.002 * Math.sin(u * 173);
  if (v < shore) return 0.24;
  for (const [c, len, wd, tn = 4] of PINES) {
    if (Math.abs(u - c) > wd + 0.002) continue;
    const dd = (v - shore) / len;
    if (dd < 0 || dd > 1) continue;
    const tier = (dd * tn) % 1;
    const hw = wd * (1 - dd) * (0.35 + 0.65 * (1 - tier)) + 0.0015;
    if (Math.abs(u - c) < hw) return 0.04;
  }
  const sky = 0.5 + 0.3 * Math.min(1, Math.max(0, (v - 0.04) / 0.2));
  const cy = v - 0.17 - 0.008 * Math.sin(u * 40);
  const cloud = Math.exp(-(cy * cy) / 0.0003) * (0.5 + 0.5 * Math.sin(u * 37 + 1.3));
  return Math.min(1, sky + 0.25 * cloud);
}

function derive(s) {
  const M = s.k * s.n;
  const risk = M > EPS && (!s.on || M > s.b + EPS);
  return { M, risk };
}

const probe = document.createElement("canvas");
probe.width = probe.height = 1;
const pctx = probe.getContext("2d", { willReadFrequently: true });
const rgbCache = new Map();

function rgb(name) {
  const v = token(name);
  if (rgbCache.has(v)) return rgbCache.get(v);
  pctx.clearRect(0, 0, 1, 1);
  pctx.fillStyle = v;
  pctx.fillRect(0, 0, 1, 1);
  const d = pctx.getImageData(0, 0, 1, 1).data;
  const c = [d[0], d[1], d[2]];
  rgbCache.set(v, c);
  return c;
}

const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

function palette() {
  const a = rgb("--bg"), b = rgb("--text");
  const dark = lum(a) < lum(b) ? a : b;
  const light = dark === a ? b : a;
  const isDark = theme() === "dark";
  return {
    dark, light,
    lo: isDark ? 0.06 : 0.3,
    span: isDark ? 0.52 : 0.62,
    bad: rgb("--bad"),
    beta: rgb("--beta"),
  };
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

function line(ctx, x1, y1, x2, y2, color, width, dash = []) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function geom(w, h) {
  const { s3, s4 } = sizes();
  const topH = Math.round(s3 + 8);
  const axisH = Math.round(s4 + 9);
  const rulerH = 22;
  const iy0 = topH;
  const iy1 = h - axisH - rulerH - 6;
  const S = w / (VIEW_R - VIEW_L);
  const X = (u) => (u - VIEW_L) * S;
  return { s3, s4, w, h, iy0, iy1, ih: iy1 - iy0, ry0: iy1 + 6, ry1: iy1 + 6 + rulerH, S, X };
}

const buf = document.createElement("canvas");
const bctx = buf.getContext("2d");
let img = null;

function renderImage(ctx, g, P) {
  const x0 = g.X(0), wpx = g.X(VIEW_R) - x0;
  const cell = (wpx / 2) * (g.ih / 2) > 40000 ? 3 : 2;
  const cols = Math.max(1, Math.ceil(wpx / cell)), rows = Math.max(1, Math.ceil(g.ih / cell));
  if (!img || buf.width !== cols || buf.height !== rows) {
    buf.width = cols;
    buf.height = rows;
    img = bctx.createImageData(cols, rows);
  }
  const data = img.data;
  const { k, n, t } = state;
  const { dark, light, lo, span, bad } = P;
  let out = 0, p = 0;
  for (let j = 0; j < rows; j++) {
    const py = (j + 0.5) * cell;
    const vv = py / g.S;
    for (let i = 0; i < cols; i++) {
      const u0 = ((i + 0.5) * cell) / g.S;
      const [nx, nz] = field(u0, vv, t, n);
      const be = beta(state, u0);
      const up = u0 + be * k * nx;
      const m = lo + span * scene(Math.max(0, up), vv + be * k * nz);
      let r = dark[0] + (light[0] - dark[0]) * m;
      let gg = dark[1] + (light[1] - dark[1]) * m;
      let bb = dark[2] + (light[2] - dark[2]) * m;
      if (up < -EPS) {
        out++;
        r += (bad[0] - r) * 0.42;
        gg += (bad[1] - gg) * 0.42;
        bb += (bad[2] - bb) * 0.42;
      }
      data[p++] = r;
      data[p++] = gg;
      data[p++] = bb;
      data[p++] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, g.iy0, wpx, g.ih);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buf, 0, 0, cols, rows, x0, g.iy0, cols * cell, rows * cell);
  ctx.restore();
  return out;
}

function arrows(g) {
  const sp = 0.015 * g.S >= 16 ? 0.015 : 0.03;
  const yRow = g.iy0 + g.ih * 0.5, vv = (g.ih * 0.5) / g.S;
  const list = [];
  for (let u0 = sp / 2; u0 < VIEW_R; u0 += sp) {
    const [nx, nz] = field(u0, vv, state.t, state.n);
    const be = beta(state, u0);
    const up = u0 + be * state.k * nx;
    list.push({ x: g.X(u0), y: yRow, tx: g.X(up), ty: yRow + be * state.k * nz * g.S, out: up < -EPS });
  }
  return list;
}

function arrowPath(ctx, a) {
  const dx = a.tx - a.x, dy = a.ty - a.y, len = Math.hypot(dx, dy);
  if (len < 4) return false;
  const hs = Math.min(6, len * 0.45), ux = dx / len, uy = dy / len;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(a.tx - ux * hs * 0.8, a.ty - uy * hs * 0.8);
  ctx.moveTo(a.tx, a.ty);
  ctx.lineTo(a.tx - ux * hs - uy * hs * 0.55, a.ty - uy * hs + ux * hs * 0.55);
  ctx.lineTo(a.tx - ux * hs + uy * hs * 0.55, a.ty - uy * hs - ux * hs * 0.55);
  ctx.closePath();
  return true;
}

function dot(ctx, x, y, r, color, halo) {
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.fillStyle = halo;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawArrows(ctx, g, C) {
  const list = arrows(g);
  const x0 = g.X(0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, g.iy0, g.w, g.ih);
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const a of list) {
    if (!a.out) continue;
    line(ctx, a.tx, a.ty, x0, a.ty, C.card, 4);
    line(ctx, a.tx, a.ty, x0, a.ty, C.bad, 1.5, [3, 3]);
  }
  for (const a of list) {
    if (!arrowPath(ctx, a)) continue;
    ctx.strokeStyle = C.card;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
  for (const a of list) {
    if (!arrowPath(ctx, a)) continue;
    const c = a.out ? C.bad : C.off;
    ctx.strokeStyle = c;
    ctx.fillStyle = c;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fill();
  }
  for (const a of list) dot(ctx, a.x, a.y, 2.6, a.out ? C.bad : C.off, C.card);
  for (const a of list) if (a.out) dot(ctx, x0, a.ty, 3.2, C.bad, C.card);
  ctx.restore();
  return list.filter((a) => a.out).length;
}

function badge(ctx, text, cx, y, g, C) {
  const { total } = measure(ctx, [text], { size: g.s4, weight: 600 });
  const bw = total + 12, bh = g.s4 + 6;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, y - bh / 2, bw, bh, bh / 2);
  ctx.fillStyle = C.bad;
  ctx.fill();
  rich(ctx, [text], cx, y + g.s4 * 0.36, { size: g.s4, color: C.onTone, align: "center", weight: 600 });
}

function drawRuler(ctx, g, C, P) {
  const x0 = g.X(0), xr = g.X(VIEW_R);
  const Yb = (v) => g.ry1 - v * (g.ry1 - g.ry0);
  const mid = (g.ry0 + g.ry1) / 2;
  line(ctx, x0, Yb(0), xr, Yb(0), C.line, 1);
  rich(ctx, ["β"], 4, mid + g.s3 * 0.36, { size: g.s3, color: C.beta, weight: 700 });
  rich(ctx, ["1"], x0 - 6, Yb(1) + g.s4 * 0.74, { size: g.s4, color: C.muted, align: "right", num: true });
  rich(ctx, ["0"], x0 - 6, Yb(0), { size: g.s4, color: C.muted, align: "right", num: true });
  if (!state.on) {
    line(ctx, x0, Yb(1), xr, Yb(1), C.muted, 1.2, [4, 4]);
    rich(ctx, ["不乘 β：處處當成 1"], x0 + 6, Yb(0) - 3, { size: g.s4, color: C.muted });
    return;
  }
  const pts = [];
  for (let i = 0; i <= 80; i++) {
    const u = (VIEW_R * i) / 80;
    pts.push([g.X(u), Yb(beta(state, u))]);
  }
  if (state.b < VIEW_R) pts.push([g.X(state.b), Yb(1)]);
  pts.sort((p, q) => p[0] - q[0]);
  ctx.beginPath();
  ctx.moveTo(x0, Yb(0));
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(xr, Yb(0));
  ctx.closePath();
  ctx.fillStyle = rgba(P.beta, 0.12);
  ctx.fill();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = C.beta;
  ctx.lineWidth = 2;
  ctx.stroke();
  rich(ctx, ["b"], g.X(state.b) + 5, mid + g.s3 * 0.36 + 2, { size: g.s3, color: C.beta, weight: 700 });
}

function drawAxis(ctx, g, C) {
  const step = 0.05 * g.S >= 44 ? 0.05 : 0.1;
  const y = g.h - 3;
  for (let i = 0; i * step <= VIEW_R + EPS; i++) {
    const u = i * step, x = g.X(u);
    line(ctx, x, g.ry1, x, g.ry1 + 3, C.muted, 1);
    rich(ctx, [u === 0 ? "0" : u.toFixed(step < 0.1 ? 2 : 1)], x, y, { size: g.s4, color: C.muted, align: "center", num: true });
  }
}

function draw() {
  const f = fitCanvas(cv);
  if (!f) return;
  const { ctx, w, h } = f;
  const g = geom(w, h);
  ctx.clearRect(0, 0, w, h);
  if (g.ih < 20) return;
  const P = palette();
  const C = {
    text: token("--text"), muted: token("--muted"), line: token("--line"),
    card: token("--card"), card2: token("--card-2"), onTone: token("--on-tone"),
    beta: token("--beta"), off: token("--off"), bad: token("--bad"),
  };
  const x0 = g.X(0);

  ctx.fillStyle = C.card2;
  ctx.fillRect(0, g.iy0, x0, g.ih);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, g.iy0, x0, g.ih);
  ctx.clip();
  for (let s = -g.ih; s < x0; s += 7) line(ctx, s, g.iy1, s + g.ih, g.iy0, C.line, 1);
  ctx.restore();

  const outPx = renderImage(ctx, g, P);

  if (state.on) {
    const xb = g.X(state.b);
    const grad = ctx.createLinearGradient(x0, 0, xb, 0);
    grad.addColorStop(0, rgba(P.beta, 0));
    grad.addColorStop(1, rgba(P.beta, 0.4));
    ctx.fillStyle = grad;
    ctx.fillRect(x0, g.iy0, xb - x0, g.ih);
    line(ctx, xb, g.iy0, xb, g.ry1, C.beta, 1.2, [4, 4]);
  }

  line(ctx, x0, g.iy0 - 3, x0, g.ry1, C.text, 2);
  drawArrows(ctx, g, C);
  if (outPx > 0) badge(ctx, "出界", x0 / 2, g.iy1 - g.s4, g, C);

  const ty = g.iy0 - 7;
  rich(ctx, ["畫面外"], x0 / 2, ty, { size: g.s4, color: C.muted, align: "center" });
  rich(ctx, ["畫面左緣"], x0 + 6, ty, { size: g.s4, color: C.muted });
  rich(ctx, ["偏移 u", ["0"], " → u", ["p"]], w, ty, { size: g.s3, color: C.off, align: "right", weight: 600 });

  drawRuler(ctx, g, C, P);
  drawAxis(ctx, g, C);
}

let lastStatus = "", lastLabel = "";

function syncStatus() {
  const d = derive(state);
  const kn = `k<sub>p</sub>·|n| = <span class="v">${f3(d.M)}</span>`;
  let html;
  if (d.M <= EPS) html = `<span class="ok">不出界</span>沒有偏移`;
  else if (!state.on) html = `<em class="badge">出界</em>離邊緣不到 ${kn} 的像素往外偏，取到畫面外；Clamp 取最邊緣那一排，拉成條紋`;
  else if (d.risk) html = `<em class="badge">出界</em>${kn} 大於 b = <span class="v">${f3(state.b)}</span>：偏移可能比離邊緣的距離還大，仍會出界，由 Clamp 接住`;
  else html = `<span class="ok">不出界</span>${kn} ≤ b：離邊緣 ℓ 處偏移最多 (ℓ / b)·k<sub>p</sub>·|n| ≤ ℓ，到邊緣剛好是 0`;
  if (html !== lastStatus) {
    lastStatus = html;
    status.innerHTML = html;
  }
  const mode = state.on ? `乘上 β，b = ${f3(state.b)}` : "不乘 β";
  const label = `畫面左緣的放大圖：倒影、一列取樣點與偏移箭頭。${mode}，kp·|n| = ${f3(d.M)}，${d.risk ? "有取樣點取到畫面外，Clamp 拉成條紋" : "取樣點都在畫面內"}`;
  if (label !== lastLabel) {
    lastLabel = label;
    cv.setAttribute("aria-label", label);
  }
}

function syncControls() {
  oB.value = state.b.toFixed(2);
  oK.value = state.k.toFixed(2);
  oN.value = state.n.toFixed(2);
  bOn.setAttribute("aria-pressed", String(state.on));
  bOff.setAttribute("aria-pressed", String(!state.on));
  sB.disabled = !state.on;
  syncStatus();
}

function pickStart() {
  const s = { on: false, b: state.b, k: state.k, n: state.n };
  let best = 0, bestT = 0;
  for (let t = 0; t < 30; t += 0.05) {
    let c = 0;
    for (let u0 = 0.0025; u0 < 0.05; u0 += 0.005) {
      for (let v = 0.005; v < 0.135; v += 0.01) {
        const [nx] = field(u0, v, t, s.n);
        if (u0 + s.k * nx < 0) c++;
      }
      for (const v of [0.0675, 0.12]) {
        const [nx] = field(u0, v, t, s.n);
        if (u0 + s.k * nx < 0) c += 3;
      }
    }
    if (c > best) { best = c; bestT = t; }
  }
  return bestT;
}

function update() {
  syncControls();
  if (!anim.playing) draw();
}

function syncPlay(playing) {
  btnPlay.textContent = playing ? "暫停" : "播放";
  btnPlay.setAttribute("aria-pressed", String(playing));
  btnPlay.setAttribute("aria-label", playing ? "波紋：暫停" : "波紋：播放");
}

state.t = pickStart();
const anim = animate((dt) => { state.t += dt * 0.8; draw(); }, { onChange: syncPlay });
syncPlay(anim.playing);

sB.addEventListener("input", () => { state.b = Number(sB.value); update(); });
sK.addEventListener("input", () => { state.k = Number(sK.value); update(); });
sN.addEventListener("input", () => { state.n = Number(sN.value); update(); });
bOn.addEventListener("click", () => { state.on = true; update(); });
bOff.addEventListener("click", () => { state.on = false; update(); });
btnPlay.addEventListener("click", () => anim.toggle());

syncControls();
onRedraw(draw);
