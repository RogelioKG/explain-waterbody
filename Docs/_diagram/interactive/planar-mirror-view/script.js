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

const D2R = Math.PI / 180;
const HALF = 22 * D2R;
const TOP = 6;
const CROWN = 1.4;
const WORLD = { xmin: -9, xmax: 17, ymin: -5.8, ymax: 7 };

const S = { h: 2, pitch: -10, tx: 14 };

const cv = document.getElementById("cv");
const view = document.getElementById("view");
const statusEl = document.getElementById("status");
const inputs = { h: document.getElementById("in-h"), pitch: document.getElementById("in-p"), tx: document.getElementById("in-x") };
const outs = { h: document.getElementById("o-h"), pitch: document.getElementById("o-p"), tx: document.getElementById("o-x") };
const L = {
  c: document.getElementById("l-c"),
  m: document.getElementById("l-m"),
  cv: document.getElementById("l-cv"),
  mv: document.getElementById("l-mv"),
  seg: document.getElementById("l-seg"),
  w: document.getElementById("l-w"),
  t: document.getElementById("l-t"),
  q: document.getElementById("l-q"),
  r: document.getElementById("l-r"),
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function setTree(x) {
  let v = Math.round(clamp(x, -8, 16) * 2) / 2;
  if (Math.abs(v) < 1) v = v < 0 || (v === 0 && S.tx < 0) ? -1 : 1;
  S.tx = v;
}

function derive() {
  const th = S.pitch * D2R;
  const lo = th - HALF, hi = th + HALF;
  const C = { x: 0, y: S.h }, M = { x: 0, y: -S.h }, T = { x: S.tx, y: TOP };
  const Q = { x: S.tx * S.h / (S.h + TOP), y: 0 };
  const ang = (p) => Math.atan2(p.y - C.y, p.x - C.x);
  const inside = (a) => a >= lo - 1e-9 && a <= hi + 1e-9;
  const aQ = ang(Q), aT = ang(T);
  const qIn = inside(aQ), tIn = inside(aT);
  const why = qIn ? "in" : Q.x < 0 ? "behind" : aQ < lo ? "near" : "far";
  const wa = S.h / Math.tan(-lo);
  const wb = hi < 0 ? S.h / Math.tan(-hi) : Infinity;
  return { th, lo, hi, C, M, T, Q, qIn, tIn, why, wa, wb };
}

function statusHtml(d) {
  const C = '<b class="k-cam">C</b>', M = '<b class="k-mir">C′</b>', T = '<b class="k-tree">樹頂 T</b>';
  if (d.qIn && !d.tIn) return `${T} 在 ${C} 的畫面外，但 Q 在畫面內：${M} 經 Q 的直線射到 T，<b class="ok">倒影畫得出來</b>。`;
  if (d.qIn) return `Q 在 ${C} 的畫面內：<b class="ok">倒影畫得出來</b>。${T} 也在畫面上，但倒影只看 Q。`;
  if (d.why === "behind") return `樹在 ${C} 背後：Q 落在 ${C} 背後的水面，T 也在 ${M} 背後，<b class="ng">畫面上沒有這個倒影</b>。`;
  if (d.why === "near") return `Q 離 ${C} 太近，在視野下緣之外：T 也不在 ${M} 的視野裡，<b class="ng">畫面上沒有這個倒影</b>。`;
  return `Q 太遠，在 ${C} 的視野上緣之外：T 也不在 ${M} 的視野裡，<b class="ng">畫面上沒有這個倒影</b>。`;
}

let geo = null;
let lastStatus = "";

function render() {
  const f = fitCanvas(cv);
  if (!f) return;
  const { ctx, w, h } = f;
  const d = derive();
  const WW = WORLD.xmax - WORLD.xmin, WH = WORLD.ymax - WORLD.ymin;
  const s = Math.min(w / WW, h / WH);
  const ox = w / 2 - (WORLD.xmin + WW / 2) * s;
  const oy = h / 2 + (WORLD.ymin + WH / 2) * s;
  const X = (x) => ox + x * s, Y = (y) => oy - y * s;
  const wx = (px) => (px - ox) / s, wy = (py) => (oy - py) / s;
  geo = { X, Y, wx, wy, s, d };

  const col = { cam: token("--cam"), mir: token("--mir"), tree: token("--tree"), ray: token("--ray"), text: token("--text"), muted: token("--muted"), line: token("--line"), card2: token("--card-2"), card: token("--card") };
  const far = 200;
  const at = (p, a, r) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
  const seg = (a, b) => { ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(b.x), Y(b.y)); ctx.stroke(); };
  const wy0 = Y(0);
  const clipAbove = () => { ctx.beginPath(); ctx.rect(0, 0, w, wy0); ctx.clip(); };

  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.fillStyle = col.card2;
  ctx.fillRect(0, wy0, w, h - wy0);

  const wedge = (p, a0, a1) => {
    const e0 = at(p, a0, far), e1 = at(p, a1, far);
    ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(e0.x), Y(e0.y)); ctx.lineTo(X(e1.x), Y(e1.y)); ctx.closePath();
  };

  ctx.save(); clipAbove();
  ctx.globalAlpha = 0.13; ctx.fillStyle = col.mir; wedge(d.M, -d.hi, -d.lo); ctx.fill();
  ctx.globalAlpha = 0.13; ctx.fillStyle = col.cam; wedge(d.C, d.lo, d.hi); ctx.fill();
  ctx.globalAlpha = 0.7; ctx.strokeStyle = col.cam; ctx.lineWidth = 1.2;
  seg(d.C, at(d.C, d.lo, far)); seg(d.C, at(d.C, d.hi, far));
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.7; ctx.strokeStyle = col.mir; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]);
  seg(d.M, at(d.M, -d.lo, far)); seg(d.M, at(d.M, -d.hi, far));
  ctx.restore();

  ctx.strokeStyle = col.muted; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, wy0); ctx.lineTo(w, wy0); ctx.stroke();
  const segEnd = Math.min(d.wb, wx(w) + 1);
  ctx.strokeStyle = col.cam; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(X(d.wa), wy0); ctx.lineTo(X(segEnd), wy0); ctx.stroke();

  const tx = d.T.x;
  ctx.save();
  ctx.fillStyle = col.tree; ctx.strokeStyle = col.tree; ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(X(tx - 0.15), Y(TOP - 2 * CROWN + 0.2), 0.3 * s, (TOP - 2 * CROWN + 0.2) * s);
  ctx.beginPath(); ctx.arc(X(tx), Y(TOP - CROWN), CROWN * s, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeRect(X(tx - 0.15), Y(TOP - 2 * CROWN + 0.2), 0.3 * s, (TOP - 2 * CROWN + 0.2) * s);
  ctx.beginPath(); ctx.arc(X(tx), Y(TOP - CROWN), CROWN * s, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = col.muted; ctx.globalAlpha = 0.8; ctx.lineWidth = 1.2;
  const tick = (x0, y0, dx, dy) => {
    const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n;
    const ex = x0 + dx, ey = y0 + dy;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(ex, ey);
    ctx.moveTo(ex - ux * 3 - uy * 3, ey - uy * 3 + ux * 3); ctx.lineTo(ex, ey); ctx.lineTo(ex - ux * 3 + uy * 3, ey - uy * 3 - ux * 3);
    ctx.stroke();
  };
  const ax = X(0) + 13, ay = Y(d.C.y);
  tick(ax, ay - 3, 0, -7); tick(ax, ay + 3, 0, 7);
  const bx = X(tx), by = wy0 + 9;
  tick(bx - 3, by, -7, 0); tick(bx + 3, by, 7, 0);
  ctx.restore();

  ctx.save();
  if (!d.qIn) { ctx.globalAlpha = 0.55; ctx.setLineDash([6, 4]); }
  ctx.strokeStyle = col.ray; ctx.lineWidth = 3.5;
  seg(d.C, d.Q); seg(d.Q, d.T);
  ctx.setLineDash([]);
  const aT = Math.atan2(Y(d.T.y) - Y(d.Q.y), X(d.T.x) - X(d.Q.x));
  ctx.fillStyle = col.ray;
  ctx.beginPath();
  ctx.moveTo(X(d.T.x) - Math.cos(aT) * 5, Y(d.T.y) - Math.sin(aT) * 5);
  ctx.lineTo(X(d.T.x) - Math.cos(aT) * 15 - Math.sin(aT) * 5, Y(d.T.y) - Math.sin(aT) * 15 + Math.cos(aT) * 5);
  ctx.lineTo(X(d.T.x) - Math.cos(aT) * 15 + Math.sin(aT) * 5, Y(d.T.y) - Math.sin(aT) * 15 - Math.cos(aT) * 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = col.mir; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
  if (!d.qIn) ctx.globalAlpha = 0.7;
  seg(d.M, d.T);
  ctx.restore();

  const dot = (p, r, fill, stroke) => {
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  };
  dot(d.C, 7, col.cam, col.card);
  dot(d.M, 6, col.card, col.mir);
  dot(d.Q, 4.5, col.text, null);
  dot(d.T, 4.5, col.tree, col.card);

  placeLabels(d, { X, Y, s, w, h, wx });

  const st = statusHtml(d);
  if (st !== lastStatus) { statusEl.innerHTML = st; lastStatus = st; }
}

function placeLabels(d, g) {
  const { X, Y, s, w, h, wx } = g;
  const placed = [];
  const pad = 3;
  const hit = (r) => placed.some((p) => r.x < p.x + p.w + pad && r.x + r.w + pad > p.x && r.y < p.y + p.h + pad && r.y + r.h + pad > p.y);
  const inView = (r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
  const mark = (px, py, r) => placed.push({ x: px - r, y: py - r, w: 2 * r, h: 2 * r });
  mark(X(d.C.x), Y(d.C.y), 9); mark(X(d.M.x), Y(d.M.y), 8); mark(X(d.Q.x), Y(d.Q.y), 6); mark(X(d.T.x), Y(d.T.y), 6);

  const put = (el, cands, opts = {}) => {
    el.hidden = false;
    const bw = el.offsetWidth, bh = el.offsetHeight;
    let best = null;
    for (const c of cands) {
      const r = { x: c(bw, bh)[0], y: c(bw, bh)[1], w: bw, h: bh };
      if (opts.check && !opts.check(r)) continue;
      if (inView(r) && !hit(r)) { best = r; break; }
    }
    if (!best) {
      if (opts.optional) { el.hidden = true; return; }
      const [x0, y0] = cands[0](bw, bh);
      best = { x: clamp(x0, 0, Math.max(0, w - bw)), y: clamp(y0, 0, Math.max(0, h - bh)), w: bw, h: bh };
    }
    placed.push(best);
    el.style.transform = `translate(${Math.round(best.x)}px, ${Math.round(best.y)}px)`;
  };
  const around = (px, py, order, gap = 9) => order.map((k) => (bw, bh) => ({
    r: [px + gap, py - bh / 2], l: [px - gap - bw, py - bh / 2], a: [px - bw / 2, py - gap - bh], b: [px - bw / 2, py + gap],
    ar: [px + gap * 0.6, py - gap * 0.6 - bh], al: [px - gap * 0.6 - bw, py - gap * 0.6 - bh],
    br: [px + gap * 0.6, py + gap * 0.6], bl: [px - gap * 0.6 - bw, py + gap * 0.6],
  })[k]);

  const qBadge = d.qIn ? '<em class="badge b-ok">倒影畫得出來</em>' : '<em class="badge b-ng">C 看不到這片水面</em>';
  L.q.innerHTML = `Q ${qBadge}`;
  put(L.q, around(X(d.Q.x), Y(d.Q.y), ["br", "bl", "b"], 10));

  L.t.innerHTML = d.tIn ? "樹頂 T" : '樹頂 T <em class="badge b-off">C 的畫面外</em>';
  put(L.t, around(X(d.T.x), Y(d.T.y), ["ar", "al", "a", "r", "l"], 8));

  put(L.c, around(X(d.C.x), Y(d.C.y), ["al", "l", "a", "bl"], 12));
  put(L.m, around(X(d.M.x), Y(d.M.y), ["bl", "l", "b", "al"], 12));

  const treeBox = { x: X(d.T.x) - CROWN * s - 4, y: Y(TOP) - 4, w: 2 * CROWN * s + 8, h: TOP * s + 8 };
  placed.push(treeBox);

  const midT = { x: (d.Q.x + d.T.x) / 2, y: d.T.y / 2 };
  const len = Math.hypot(X(d.T.x) - X(d.Q.x), Y(d.T.y) - Y(d.Q.y));
  L.r.innerHTML = '<b class="k-ray">反彈的視線</b><span class="eq">=</span><b class="k-mir"><span class="long">C′ 經 Q 的直線</span><span class="short">C′ 的直線</span></b>';
  if (len > 60) {
    const px = X(midT.x), py = Y(midT.y);
    const ang = Math.atan2(Y(d.T.y) - Y(d.Q.y), X(d.T.x) - X(d.Q.x));
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const sideA = (k) => (bw, bh) => [px + nx * k * (bw / 2 * Math.abs(nx) + bh / 2 * Math.abs(ny) + 6) - bw / 2, py + ny * k * (bw / 2 * Math.abs(nx) + bh / 2 * Math.abs(ny) + 6) - bh / 2];
    const along = (t, k) => (bw, bh) => {
      const qx = X(d.Q.x) + (X(d.T.x) - X(d.Q.x)) * t, qy = Y(d.Q.y) + (Y(d.T.y) - Y(d.Q.y)) * t;
      const off = bw / 2 * Math.abs(nx) + bh / 2 * Math.abs(ny) + 6;
      return [qx + nx * k * off - bw / 2, qy + ny * k * off - bh / 2];
    };
    put(L.r, [sideA(1), sideA(-1), along(0.35, 1), along(0.35, -1), along(0.65, 1), along(0.65, -1)], { optional: true });
  } else L.r.hidden = true;

  const wl = Y(0);
  put(L.w, [(bw, bh) => [6, wl - bh - 4], (bw, bh) => [6, wl + 6], (bw, bh) => [w - bw - 6, wl + 6]]);

  const xr = Math.min(d.wb, wx(w));
  const segX = (t, bw) => clamp(X(d.wa + (xr - d.wa) * t) - bw / 2, X(d.wa), X(xr) - bw);
  const segC = [0.5, 0.3, 0.7, 0.15, 0.85, 1].map((t) => (bw, bh) => [segX(t, bw), wl + 8])
    .concat([0.5, 0.75, 1, 0.25].map((t) => (bw, bh) => [segX(t, bw), wl - bh - 5]));
  if (X(xr) - X(d.wa) > 40) put(L.seg, segC, { optional: true }); else L.seg.hidden = true;

  const cvC = [3.5, 5, 6.5, 2.5, 8, 10].map((r) => (bw, bh) => {
    const p = { x: d.C.x + Math.cos(d.th) * r, y: d.C.y + Math.sin(d.th) * r };
    return [X(p.x) - bw / 2, Y(p.y) - bh / 2];
  });
  put(L.cv, cvC, { optional: true, check: (r) => r.y + r.h < wl - 2 });

  const mv = [9, 7, 11, 5, 13, 4, 15].map((x) => (bw, bh) => {
    const yC = d.C.y + Math.tan(d.hi) * x;
    const yMl = d.M.y + Math.tan(-d.hi) * x;
    const yMu = d.M.y + Math.tan(-d.lo) * x;
    const bot = Math.max(0, yC, yMl), top = Math.min(yMu, WORLD.ymax);
    if (top - bot < (bh + 4) / s) return [-9999, -9999];
    return [X(x) - bw / 2, Y((bot + top) / 2) - bh / 2];
  });
  const edge = -d.lo - 5 * D2R;
  const mvEdge = [7, 9, 11, 5, 13].map((r) => (bw, bh) => {
    const p = { x: d.M.x + Math.cos(edge) * r, y: d.M.y + Math.sin(edge) * r };
    if (p.y < (bh / 2 + 6) / s) return [-9999, -9999];
    return [X(p.x) - bw / 2, Y(p.y) - bh / 2];
  });
  put(L.mv, mv.concat(mvEdge), { optional: true });
}

function sync() {
  inputs.h.value = S.h; inputs.pitch.value = S.pitch; inputs.tx.value = S.tx;
  outs.h.textContent = `${S.h.toFixed(1)} m`;
  outs.pitch.textContent = S.pitch === 0 ? "水平" : `${S.pitch < 0 ? "俯" : "仰"} ${Math.abs(S.pitch)}°`;
  outs.tx.textContent = `${S.tx < 0 ? "C 背後" : "C 前方"} ${Math.abs(S.tx).toFixed(1)} m`;
  render();
}

inputs.h.addEventListener("input", () => { S.h = +inputs.h.value; sync(); });
inputs.pitch.addEventListener("input", () => { S.pitch = +inputs.pitch.value; sync(); });
inputs.tx.addEventListener("input", () => { setTree(+inputs.tx.value); sync(); });

let drag = null;
function pick(e) {
  if (!geo) return null;
  const r = cv.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  const { X, Y, s, d } = geo;
  if (Math.hypot(px - X(d.C.x), py - Y(d.C.y)) < 16) return { kind: "c" };
  if (Math.hypot(px - X(d.M.x), py - Y(d.M.y)) < 16) return { kind: "m" };
  const tx = X(d.T.x);
  if (Math.abs(px - tx) < CROWN * s + 6 && py > Y(TOP) - 6 && py < Y(0) + 16) return { kind: "t", off: geo.wx(px) - d.T.x };
  return null;
}
const cursorOf = (k) => (k === "t" ? "ew-resize" : k ? "ns-resize" : "");
cv.addEventListener("pointerdown", (e) => {
  const p = pick(e);
  if (!p) return;
  drag = p;
  cv.setPointerCapture(e.pointerId);
  cv.style.cursor = cursorOf(p.kind);
  e.preventDefault();
});
cv.addEventListener("pointermove", (e) => {
  if (!drag) { const p = pick(e); cv.style.cursor = cursorOf(p && p.kind); return; }
  const r = cv.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  if (drag.kind === "c") S.h = Math.round(clamp(geo.wy(py), 1, 5) * 10) / 10;
  if (drag.kind === "m") S.h = Math.round(clamp(-geo.wy(py), 1, 5) * 10) / 10;
  if (drag.kind === "t") setTree(geo.wx(px) - drag.off);
  sync();
});
const end = (e) => { if (!drag) return; drag = null; if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId); };
cv.addEventListener("pointerup", end);
cv.addEventListener("pointercancel", end);

onRedraw(render);
sync();
