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

const WORLD = {
  clip: 0.05,
  near: 0.9,
  fov: 13 * Math.PI / 180,
  rays: 9,
  shore: 13,
  bed: [[-40, -6], [7.5, -6], [13, 0]],
  bank: [[13, 0], [14.2, 0.6], [60, 0.6]],
  rock: [[3.0, -6], [3.3, -2.4], [3.8, -1.2], [4.3, -0.8], [4.9, -1.0], [5.4, -2.2], [5.8, -6]],
  trunk: [[16.35, 0.6], [16.65, 0.6], [16.65, 3.1], [16.35, 3.1]],
  crown: { x: 16.5, y: 4.4, r: 1.4 },
  box: { x0: -3.8, x1: 20.3, y0: -5.1, y1: 6.2 },
  far: 80,
};

const KINDS = {
  rock: { name: "石頭", cls: "bad" },
  bed: { name: "湖底", cls: "bad" },
  tree: { name: "樹", cls: "tree" },
  bank: { name: "湖岸", cls: "bank" },
  sky: { name: "天空", cls: "sky" },
};

const dirOf = (a) => [Math.cos(a), Math.sin(a)];
const along = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t];

function segT(o, d, a, b) {
  const ex = b[0] - a[0], ey = b[1] - a[1];
  const den = d[0] * ey - d[1] * ex;
  if (Math.abs(den) < 1e-12) return Infinity;
  const ax = a[0] - o[0], ay = a[1] - o[1];
  const t = (ax * ey - ay * ex) / den, u = (ax * d[1] - ay * d[0]) / den;
  return u >= 0 && u <= 1 ? t : Infinity;
}

function polyTs(o, d, pts, closed) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) out.push(segT(o, d, pts[i], pts[(i + 1) % n]));
  return out;
}

function circleTs(o, d, c) {
  const fx = o[0] - c.x, fy = o[1] - c.y;
  const b = fx * d[0] + fy * d[1], q = fx * fx + fy * fy - c.r * c.r;
  const disc = b * b - q;
  if (disc < 0) return [];
  const s = Math.sqrt(disc);
  return [-b - s, -b + s];
}

function castRay(o, a, t0) {
  const d = dirOf(a);
  let best = { t: WORLD.far, kind: "sky" };
  const take = (kind, ts) => { for (const t of ts) if (t > t0 && t < best.t) best = { t, kind }; };
  take("rock", polyTs(o, d, WORLD.rock, true));
  take("bed", polyTs(o, d, WORLD.bed, false));
  take("bank", polyTs(o, d, WORLD.bank, false));
  take("tree", polyTs(o, d, WORLD.trunk, true));
  take("tree", circleTs(o, d, WORLD.crown));
  return { a, d, t0, t: best.t, kind: best.kind, end: along(o, d, best.t) };
}

function clipHalf(poly, keepAbove, y) {
  const inside = (p) => (keepAbove ? p[1] >= y : p[1] <= y);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const pi = inside(p), qi = inside(q);
    if (pi) out.push(p);
    if (pi !== qi) {
      const s = (y - p[1]) / (q[1] - p[1]);
      out.push([p[0] + (q[0] - p[0]) * s, y]);
    }
  }
  return out;
}

function derive(st) {
  const W = WORLD;
  const cam = [0, st.h];
  const mir = [0, -st.h];
  const axis = Math.atan2(W.crown.y + st.h, W.crown.x);
  const lo = axis - W.fov, hi = axis + W.fov;
  const farLo = along(mir, dirOf(lo), W.far), farHi = along(mir, dirOf(hi), W.far);
  const edgeT = W.near / Math.cos(W.fov);
  const nearLo = along(mir, dirOf(lo), edgeT), nearHi = along(mir, dirOf(hi), edgeT);
  const water = st.mode === "water";
  const frustum = [mir, farLo, farHi];
  let drawn, cut = null, np;
  if (water) {
    drawn = clipHalf(frustum, true, W.clip);
    cut = clipHalf(frustum, false, W.clip);
    const x = (a) => (W.clip + st.h) / Math.tan(a);
    np = [[x(hi), W.clip], [x(lo), W.clip]];
  } else {
    drawn = [nearLo, farLo, farHi, nearHi];
    np = [nearLo, nearHi];
  }
  const rays = [];
  for (let i = 0; i < W.rays; i++) {
    const a = lo + (hi - lo) * (i + 0.5) / W.rays;
    const t0 = water ? (W.clip + st.h) / Math.sin(a) : W.near / Math.cos(a - axis);
    rays.push(castRay(mir, a, t0));
  }
  const counts = {};
  for (const r of rays) counts[r.kind] = (counts[r.kind] || 0) + 1;
  const nearDepth = st.h - W.near * Math.sin(axis);
  return { cam, mir, axis, lo, hi, drawn, cut, np, rays, counts, water, nearDepth, rockHit: !!counts.rock };
}

function sceneSVG(st, dv, w, h) {
  const B = WORLD.box;
  const s = Math.min(w / (B.x1 - B.x0), h / (B.y1 - B.y0));
  const ox = (w - (B.x1 - B.x0) * s) / 2 - B.x0 * s;
  const oy = (h - (B.y1 - B.y0) * s) / 2 + B.y1 * s;
  const X = (x) => ox + x * s, Y = (y) => oy - y * s;
  const P = (p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`;
  const line = (pts) => "M" + pts.map(P).join(" L");
  const poly = (pts) => pts.map(P).join(" ");
  const short = w < 520;
  const out = [];
  const add = (str) => out.push(str);
  const text = (x, y, str, cls, anchor = "start") =>
    add(`<text class="lbl ${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${str}</text>`);

  add(`<defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)"><path class="hatch-l" d="M0,0 V7"/></pattern></defs>`);
  add(`<polygon class="view" points="${poly(dv.drawn)}"/>`);
  if (dv.cut && dv.cut.length > 2) add(`<polygon class="cut" points="${poly(dv.cut)}"/>`);

  add(`<path class="ground" d="${line(WORLD.bed)}"/>`);
  add(`<path class="ground" d="${line(WORLD.bank)}"/>`);
  add(`<path class="water" d="M${X(-60).toFixed(1)},${Y(0).toFixed(1)} H${X(WORLD.shore).toFixed(1)}"/>`);
  add(`<polygon class="rock${!dv.water && dv.rockHit ? " on" : ""}" points="${poly(WORLD.rock)}"/>`);
  add(`<polygon class="tree" points="${poly(WORLD.trunk)}"/>`);
  add(`<circle class="tree" cx="${X(WORLD.crown.x).toFixed(1)}" cy="${Y(WORLD.crown.y).toFixed(1)}" r="${(WORLD.crown.r * s).toFixed(1)}"/>`);
  add(`<path class="mirror" d="${line([dv.cam, dv.mir])}"/>`);

  for (const r of dv.rays) {
    const start = along(dv.mir, r.d, r.t0);
    add(`<path class="ray-off" d="${line([dv.mir, start])}"/>`);
    add(`<path class="ray" d="${line([start, r.end])}"/>`);
  }
  add(`<path class="edge" d="${line([dv.mir, along(dv.mir, dirOf(dv.lo), WORLD.far)])}"/>`);
  add(`<path class="edge" d="${line([dv.mir, along(dv.mir, dirOf(dv.hi), WORLD.far)])}"/>`);
  for (const r of dv.rays) {
    if (r.kind === "sky") continue;
    const c = KINDS[r.kind].cls;
    add(`<circle class="d-${c}" cx="${X(r.end[0]).toFixed(1)}" cy="${Y(r.end[1]).toFixed(1)}" r="3.2"/>`);
  }
  add(`<path class="np" d="${line(dv.np)}"/>`);
  add(`<circle class="p-cam" cx="${X(dv.cam[0]).toFixed(1)}" cy="${Y(dv.cam[1]).toFixed(1)}" r="5"/>`);
  add(`<circle class="p-mir" cx="${X(dv.mir[0]).toFixed(1)}" cy="${Y(dv.mir[1]).toFixed(1)}" r="5"/>`);

  text(X(B.x0) + 2, Y(0) - 6, "水面", "");
  text(X(0) - 10, Y(dv.cam[1]) + 4, short ? "C" : "攝影機 C", "l-cam b", "end");
  text(X(0) - 10, Y(dv.mir[1]) + 4, short ? "C′" : "鏡射攝影機 C′", "l-mir b", "end");
  text(X(WORLD.crown.x + WORLD.crown.r) + 6, Y(WORLD.crown.y) + 4, "樹", "l-tree b");
  text(X(18.3), Y(0.6) + 13, "湖岸", "s");
  text(X(9.6), Y(-4.4), "湖底", "s");
  if (dv.water) {
    text(X(5.9), Y(-3.4), short ? "石頭" : "石頭：不畫", "s");
    const a = Math.max(dv.np[0][0], 4.5), b = Math.min(dv.np[1][0], WORLD.shore - 1);
    text(X((a + b) / 2), Y(0) - 8, "near plane", "s l-near", "middle");
  } else {
    text(X(5.9), Y(-3.4), dv.rockHit ? (short ? "石頭擋住" : "石頭擋住視線") : "石頭", dv.rockHit ? "l-bad" : "s");
    text(X(dv.np[1][0]) + 2, Y(dv.np[1][1]) - 7, "near plane", "s l-near", "end");
  }
  return { svg: out.join(""), s };
}

const $ = (id) => document.getElementById(id);
const st = { mode: "normal", h: 2.5 };
const ui = {
  sv: $("sv"), plot: $("plot"), bar: $("bar"), onear: $("onear"), hits: $("hits"), badge: $("badge"),
  normal: $("mNormal"), water: $("mWater"), h: $("h"), oh: $("oh"),
};

function readouts(dv) {
  ui.onear.textContent = dv.water ? "水面上 5 cm" : `水面下 ${dv.nearDepth.toFixed(1)} m`;
  const order = ["rock", "bed", "tree", "bank", "sky"];
  ui.hits.innerHTML = order.filter((k) => dv.counts[k]).map((k) => {
    const c = KINDS[k].cls;
    return `<span class="hit t-${c}"><i class="dot"></i>${KINDS[k].name}<span class="num">${dv.counts[k]}</span>條</span>`;
  }).join("");
  ui.badge.hidden = !(dv.counts.rock || dv.counts.bed);
  ui.oh.textContent = `${st.h.toFixed(1)} m`;
  ui.normal.setAttribute("aria-pressed", String(!dv.water));
  ui.water.setAttribute("aria-pressed", String(dv.water));
  const list = order.filter((k) => dv.counts[k]).map((k) => `${KINDS[k].name} ${dv.counts[k]} 條`).join("、");
  ui.sv.setAttribute("aria-label", dv.water
    ? `側面看：near plane 換成水面上 5 cm，鏡射攝影機 C′ 視野裡水面下的部分不畫，石頭不畫；C′ 的 ${WORLD.rays} 條視線先碰到：${list}`
    : `側面看：一般 near plane 在 C′ 前方、水面下 ${dv.nearDepth.toFixed(1)} m，水面下的石頭也被畫；C′ 的 ${WORLD.rays} 條視線先碰到：${list}`);
}

function draw() {
  const dv = derive(st);
  readouts(dv);
  const r = ui.plot.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  ui.sv.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
  const { svg, s } = sceneSVG(st, dv, r.width, r.height);
  ui.sv.innerHTML = svg;
  ui.bar.style.width = `${s.toFixed(1)}px`;
}

ui.normal.addEventListener("click", () => { st.mode = "normal"; draw(); });
ui.water.addEventListener("click", () => { st.mode = "water"; draw(); });
ui.h.addEventListener("input", () => { st.h = Number(ui.h.value); draw(); });
onRedraw(draw);
draw();
