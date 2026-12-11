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

const RAD = Math.PI / 180;
const FS3 = 12.8;
const FS4 = 10.56;
const LH = 15;
const CAM_H = 2;
const D_MAX = 7.5;
const FOV = 60;
const PITCH = 20;
const TOP = PITCH - FOV / 2;
const TREE = { top: 14, trunk: 4.6, trunkHalf: 0.8, crownC: 9.2, crownR: 4.8 };

const cv = document.getElementById("cv");
const rt = document.getElementById("rt");
const sPsi = document.getElementById("s-psi");
const sD = document.getElementById("s-d");
const oPsi = document.getElementById("o-psi");
const oD = document.getElementById("o-d");
const oOff = document.getElementById("o-off");
const oHit = document.getElementById("o-hit");
const sw = document.getElementById("sw");

const state = { psi: Number(sPsi.value), d: Number(sD.value) };

function reflect(ix, iy, nx, ny) {
  const k = 2 * (ix * nx + iy * ny);
  return [ix - k * nx, iy - k * ny];
}

function seen(elev) {
  return elev >= 0 && elev <= TREE.top ? "tree" : "sky";
}

const vOfElev = (e) => (e - TOP) / FOV;
const elevOfV = (v) => TOP + v * FOV;

function derive(s) {
  const len = Math.hypot(s.d, CAM_H);
  const ix = s.d / len, iy = -CAM_H / len;
  const alpha = Math.atan2(CAM_H, s.d) / RAD;
  const calm = reflect(ix, iy, 0, 1);
  const n = [-Math.sin(s.psi * RAD), Math.cos(s.psi * RAD)];
  const tilt = reflect(ix, iy, n[0], n[1]);
  const eCalm = Math.atan2(calm[1], calm[0]) / RAD;
  const eTilt = Math.atan2(tilt[1], tilt[0]) / RAD;
  const turn = eTilt - eCalm;
  const u0 = vOfElev(alpha);
  const up = u0 + turn / FOV;
  const hitRay = seen(eTilt);
  const hitTex = seen(elevOfV(up));
  return { alpha, calm, tilt, n, eCalm, eTilt, turn, u0, up, offset: up - u0, hitRay, hitTex };
}

const signed = (v, digits = 0) => {
  const t = Math.abs(v).toFixed(digits);
  if (Number(t) === 0) return (0).toFixed(digits);
  return v > 0 ? `+${t}` : `−${t}`;
};

function hex(c) {
  const m = c.replace("#", "");
  const f = m.length === 3 ? m.split("").map((x) => x + x).join("") : m;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
}

function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((x, i) => Math.round(x * t + B[i] * (1 - t))).join(", ")})`;
}

function skyColor() {
  return mix(token("--muted"), token("--card-2"), 0.55);
}

function hitColor(kind) {
  return kind === "tree" ? token("--tree") : skyColor();
}

const NAME = { tree: "樹", sky: "天空" };

function syncControls() {
  const d = derive(state);
  oPsi.value = `${signed(state.psi)}°`;
  oD.value = `${state.d.toFixed(1)} m`;
  oOff.value = Math.abs(d.offset).toFixed(2);
  oHit.value = NAME[d.hitTex];
  oHit.classList.toggle("is-tree", d.hitTex === "tree");
  document.documentElement.style.setProperty("--sky", skyColor());
  sw.style.setProperty("--hit", d.hitTex === "tree" ? "var(--tree)" : "var(--sky)");
}

function font(ctx, size, weight, kind) {
  ctx.font = `${weight} ${size}px ${token(kind === "num" ? "--num" : "--sans")}`;
}

function label(ctx, text, x, y, { color, align = "center", kind = "sans", size = FS3, weight = 500, base = "alphabetic" } = {}) {
  font(ctx, size, weight, kind);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(text, x, y);
}

function textW(ctx, text, size = FS3, weight = 500, kind = "sans") {
  font(ctx, size, weight, kind);
  return ctx.measureText(text).width;
}

function line(ctx, x0, y0, x1, y1, color, width = 1.2, dash = []) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
}

function ring(ctx, x, y, r, fill, stroke, width = 1.6) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function arrowHead(ctx, x, y, ang, color, size = 7) {
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.moveTo(x, y);
  ctx.lineTo(x - size * Math.cos(ang - 0.42), y - size * Math.sin(ang - 0.42));
  ctx.lineTo(x - size * Math.cos(ang + 0.42), y - size * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();
}

function rayLen(x, y, dx, dy, w, h, pad) {
  const tx = dx > 0 ? (w - pad - x) / dx : dx < 0 ? (pad - x) / dx : Infinity;
  const ty = dy < 0 ? (pad - y) / dy : dy > 0 ? (h - pad - y) / dy : Infinity;
  return Math.max(0, Math.min(tx, ty));
}

function layout(w, h) {
  const rects = [];
  const pts = [];
  const hit = (x, y, rw, strict) => {
    const r = [x - 2, y - 2, x + rw + 2, y + LH + 2];
    if (r[0] < 2 || r[1] < 2 || r[2] > w - 2 || r[3] > h - 2) return true;
    if (rects.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return true;
    return strict && pts.some(([px, py]) => px > r[0] && px < r[2] && py > r[1] && py < r[3]);
  };
  const search = (rw, cands, strict) => {
    let spot = cands.find(([x, y]) => !hit(x, y, rw, strict));
    for (let r = 6; !spot && r <= 150; r += 6) {
      for (let k = 0; k < 24 && !spot; k++) {
        const a = (k / 24) * Math.PI * 2;
        const q = [cands[0][0] + Math.cos(a) * r, cands[0][1] + Math.sin(a) * r];
        if (!hit(q[0], q[1], rw, strict)) spot = q;
      }
    }
    return spot;
  };
  return {
    block(x0, y0, x1, y1) { rects.push([x0, y0, x1, y1]); },
    seg(x0, y0, x1, y1) {
      const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
      for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
    },
    tryPlace(rw, cands) {
      const spot = cands.find(([x, y]) => !hit(x, y, rw, true));
      if (spot) rects.push([spot[0], spot[1], spot[0] + rw, spot[1] + LH]);
      return spot;
    },
    place(rw, cands) {
      let spot = search(rw, cands, true) || search(rw, cands, false);
      if (!spot) {
        const [x, y] = cands[0];
        spot = [Math.min(Math.max(x, 4), w - 4 - rw), Math.min(Math.max(y, 4), h - 4 - LH)];
      }
      rects.push([spot[0], spot[1], spot[0] + rw, spot[1] + LH]);
      return spot;
    },
  };
}

function drawStage() {
  const f = fitCanvas(cv);
  if (!f) return;
  const { ctx, w, h } = f;
  const d = derive(state);
  const C = {
    text: token("--text"), muted: token("--muted"), line: token("--line"), card: token("--card"),
    nrm: token("--nrm"), ray: token("--ray"), tree: token("--tree"), hit: hitColor(d.hitRay),
  };
  ctx.clearRect(0, 0, w, h);

  const left = 30;
  const s = Math.max(8, Math.min((w * 0.6 - left) / D_MAX, (h - 56) / (CAM_H + 1.3)));
  const wy = h - 38;
  const cx = left;
  const cy = wy - CAM_H * s;
  const px = cx + state.d * s;
  const py = wy;
  const xR = w - 1;

  const tTop = Math.tan(TREE.top * RAD);
  const wedgeY = wy - (xR - px) * tTop;
  ctx.beginPath();
  ctx.moveTo(px, wy);
  ctx.lineTo(xR, wy);
  ctx.lineTo(xR, wedgeY);
  ctx.closePath();
  ctx.fillStyle = C.tree;
  ctx.globalAlpha = 0.12;
  ctx.fill();
  ctx.globalAlpha = 1;
  line(ctx, px, wy, xR, wedgeY, C.tree, 1.2, [4, 3]);

  ctx.fillStyle = C.line;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, wy, w, h - wy);
  ctx.globalAlpha = 1;
  line(ctx, 0, wy, w, wy, C.muted, 1.4);
  label(ctx, "水面", 6, wy + 16, { color: C.muted, align: "left" });

  const dimY = wy + 26;
  line(ctx, cx, dimY, px, dimY, C.muted, 1);
  line(ctx, cx, dimY - 4, cx, dimY + 4, C.muted, 1);
  line(ctx, px, dimY - 4, px, dimY + 4, C.muted, 1);
  line(ctx, cx, cy, cx, wy, C.muted, 1, [2, 3]);
  const dt = `${state.d.toFixed(1)} m`;
  const dtw = textW(ctx, dt, FS3, 600, "num");
  const dtx = Math.min(Math.max((cx + px) / 2 - dtw / 2, 44), w - 4 - dtw);
  ctx.fillStyle = C.card;
  ctx.fillRect(dtx - 3, dimY - 8, dtw + 6, 14);
  label(ctx, dt, dtx, dimY + 4, { color: C.text, align: "left", kind: "num", weight: 600 });

  line(ctx, cx, cy, px, py, C.muted, 1.6);

  const lCalm = rayLen(px, py, d.calm[0], -d.calm[1], w, h, 4);
  const lTilt = rayLen(px, py, d.tilt[0], -d.tilt[1], w, h, 4);
  line(ctx, px, py, px + d.calm[0] * lCalm, py - d.calm[1] * lCalm, C.muted, 1.6, [6, 4]);
  line(ctx, px, py, px + d.tilt[0] * lTilt, py - d.tilt[1] * lTilt, C.ray, 2.4);
  arrowHead(ctx, px + d.tilt[0] * lTilt, py - d.tilt[1] * lTilt, Math.atan2(-d.tilt[1], d.tilt[0]), C.ray, 9);

  const same = Math.abs(d.turn) < 0.05;
  const rA = Math.min(54, 0.4 * Math.min(lCalm, lTilt));
  const aC = Math.atan2(-d.calm[1], d.calm[0]);
  const aT = Math.atan2(-d.tilt[1], d.tilt[0]);
  if (!same) {
    ctx.beginPath();
    ctx.strokeStyle = C.ray;
    ctx.lineWidth = 1.4;
    ctx.arc(px, py, rA, Math.min(aC, aT), Math.max(aC, aT));
    ctx.stroke();
  }

  const nL = Math.min(58, Math.max(30, (wy - 30) * 0.4));
  line(ctx, px, py, px, py - nL, C.muted, 1, [2, 3]);
  const half = 22;
  const tdx = Math.cos(state.psi * RAD) * half, tdy = Math.sin(state.psi * RAD) * half;
  line(ctx, px - tdx, py + tdy, px + tdx, py - tdy, C.nrm, 3.2);
  const nx = px + d.n[0] * nL, ny = py - d.n[1] * nL;
  line(ctx, px, py, nx, ny, C.nrm, 2);
  arrowHead(ctx, nx, ny, Math.atan2(-d.n[1], d.n[0]), C.nrm, 7);

  const lay = layout(w, h);
  lay.block(cx - 26, cy - 28, cx + 56, cy + 8);
  lay.block(px - 20, py - 8, px + 8, py + 20);
  lay.seg(cx, cy, px, py);
  lay.seg(px, py, px + d.calm[0] * lCalm, py - d.calm[1] * lCalm);
  lay.seg(px, py, px + d.tilt[0] * lTilt, py - d.tilt[1] * lTilt);
  lay.seg(px, py, nx, ny);
  lay.seg(px, py, px, py - nL);
  lay.seg(px - tdx, py + tdy, px + tdx, py - tdy);
  lay.seg(px, wy, xR, wedgeY);
  lay.seg(0, wy, w, wy);
  lay.block(0, wy + 3, w, h);
  const tipX = px + d.tilt[0] * lTilt, tipY = py - d.tilt[1] * lTilt;
  lay.block(tipX - 12, tipY - 12, tipX + 12, tipY + 12);

  const trT = "很遠的樹";
  const trW = textW(ctx, trT, FS3, 600);
  const trX = Math.max(px + 4, xR - trW - 6);
  const trY = wy - (trX + trW / 2 - px) * tTop;
  const pTree = lay.place(trW, [
    [trX, wy - LH - 3], [trX, trY - LH - 4], [trX - 30, wy - LH - 3], [trX, trY - LH - 22],
  ]);
  label(ctx, trT, pTree[0], pTree[1] + LH - 3, { color: C.tree, align: "left", weight: 600 });

  const nText = w < 360 ? "" : "normal";
  const nVal = `ψ = ${signed(state.psi)}°`;
  const nw = textW(ctx, nText, FS3, 600);
  const vw = textW(ctx, nVal, FS3, 600, "num");
  const nAll = (nText ? nw + 6 : 0) + vw;
  const nSpot = lay.place(nAll, [
    [nx - nAll - 8, ny - 8], [nx + 8, ny - 8], [nx - nAll / 2, ny - 22],
    [nx - nAll - 8, ny + 8], [nx + 8, ny + 10],
  ]);
  label(ctx, nText, nSpot[0], nSpot[1] + LH - 3, { color: C.nrm, align: "left", weight: 600 });
  label(ctx, nVal, nSpot[0] + (nText ? nw + 6 : 0), nSpot[1] + LH - 3, { color: C.nrm, align: "left", weight: 600, kind: "num" });

  const along = (v, L, frac, side, tw) => {
    const r = L * frac;
    const ox = -v[1] * side, oy = -v[0] * side;
    const hx = tw / 2, hy = LH / 2;
    const k = 6 + hx * Math.abs(ox) + hy * Math.abs(oy);
    return [px + v[0] * r + ox * k - hx, py - v[1] * r + oy * k - hy];
  };
  const fr = [0.62, 0.48, 0.76, 0.36, 0.88];
  const cands = (v, L, side, tw) => [...fr.map((q) => along(v, L, q, side, tw)), ...fr.map((q) => along(v, L, q, -side, tw))];
  const up = d.turn >= 0;

  if (same) {
    const t = "反彈的視線";
    const tw = textW(ctx, t, FS3, 600);
    const p0 = lay.place(tw, cands(d.tilt, lTilt, 1, tw));
    label(ctx, t, p0[0], p0[1] + LH - 3, { color: C.ray, align: "left", weight: 600 });
  } else {
    const angText = `2ψ = ${signed(d.turn)}°`;
    const aw = textW(ctx, angText, FS3, 600, "num");
    const lower = up ? d.calm : d.tilt;
    const upper = up ? d.tilt : d.calm;
    const lLow = up ? lCalm : lTilt, lUp = up ? lTilt : lCalm;
    const aMid = (aC + aT) / 2;
    const angC = [];
    for (const r of [rA + 14, rA + 30, rA + 50]) {
      const mx = px + Math.cos(aMid) * r, my = py + Math.sin(aMid) * r;
      angC.push([mx + 4, my - LH / 2], [mx - aw - 4, my - LH / 2]);
    }
    for (const q of [0.3, 0.42, 0.55]) angC.push(along(upper, Math.max(lUp, 1), q, 1, aw));
    for (const q of [0.3, 0.42, 0.55]) angC.push(along(lower, Math.max(lLow, 1), q, -1, aw));
    const pa = lay.place(aw, angC);
    label(ctx, angText, pa[0], pa[1] + LH - 3, { color: C.ray, align: "left", weight: 600, kind: "num" });

    const t1 = "傾斜後";
    const t1w = textW(ctx, t1, FS3, 600);
    const p1 = lay.place(t1w, cands(d.tilt, lTilt, up ? 1 : -1, t1w));
    label(ctx, t1, p1[0], p1[1] + LH - 3, { color: C.ray, align: "left", weight: 600 });
    const t2 = "平靜時";
    const t2w = textW(ctx, t2);
    const p2 = lay.place(t2w, cands(d.calm, lCalm, up ? -1 : 1, t2w));
    label(ctx, t2, p2[0], p2[1] + LH - 3, { color: C.muted, align: "left" });
  }

  const skyT = "天空";
  const skyW = textW(ctx, skyT, FS3, 600);
  const skyC = [];
  for (let y = 6; y < wy - LH; y += 8) {
    for (let x = w - skyW - 8; x > px; x -= 12) skyC.push([x, y]);
  }
  const aboveWedge = ([x, y]) => y + LH + 4 < wy - (x + skyW - px) * tTop;
  const pSky = lay.tryPlace(skyW, skyC.filter(aboveWedge));
  if (pSky) label(ctx, skyT, pSky[0], pSky[1] + LH - 3, { color: C.muted, align: "left", weight: 600 });

  ring(ctx, px, py, 5.5, C.hit, C.text, 1.6);
  label(ctx, "P", px - 11, py + 17, { color: C.text, weight: 700 });

  ctx.beginPath();
  ctx.fillStyle = C.text;
  ctx.roundRect ? ctx.roundRect(cx - 9, cy - 6, 14, 12, 2) : ctx.rect(cx - 9, cy - 6, 14, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 10, cy - 5);
  ctx.lineTo(cx + 10, cy + 5);
  ctx.closePath();
  ctx.fill();
  label(ctx, "攝影機", Math.max(4, cx - 22), Math.max(14, cy - 12), { color: C.text, align: "left" });

  cv.setAttribute("aria-label", `側視圖：攝影機在水面上 2 公尺，看向 ${state.d.toFixed(1)} 公尺外水面上的點 P；水面傾斜 ${signed(state.psi)} 度，反彈的視線從平靜時的仰角 ${d.eCalm.toFixed(1)} 度轉 ${signed(d.turn)} 度到 ${d.eTilt.toFixed(1)} 度，打到${NAME[d.hitRay]}；很遠的樹佔仰角 0 到 ${TREE.top} 度`);
}

function drawRT() {
  const f = fitCanvas(rt);
  if (!f) return;
  const { ctx, w, h } = f;
  const d = derive(state);
  const C = {
    text: token("--text"), muted: token("--muted"), line: token("--line"), card: token("--card"),
    off: token("--off"), tree: token("--tree"), sky: skyColor(), hit: hitColor(d.hitTex),
  };
  ctx.clearRect(0, 0, w, h);

  const ML = 30, MR = 4, MT = 4, MB = 4;
  const rh = h - MT - MB;
  const avail = w - ML - MR;
  const rw = Math.min(avail, rh * 2.4);
  const x0 = ML + (avail - rw) / 2;
  const y0 = MT;
  const ppd = rh / FOV;
  const yOf = (e) => y0 + vOfElev(e) * rh;
  const mid = x0 + rw / 2;
  const yHz = yOf(0);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x0, y0, rw, rh, 4) : ctx.rect(x0, y0, rw, rh);
  ctx.clip();
  ctx.fillStyle = C.sky;
  ctx.fillRect(x0, yHz, rw, y0 + rh - yHz);
  ctx.fillStyle = C.card;
  ctx.fillRect(x0, y0, rw, yHz - y0);
  ctx.fillStyle = C.tree;
  ctx.fillRect(mid - TREE.trunkHalf * ppd, yHz, TREE.trunkHalf * 2 * ppd, yOf(TREE.trunk) - yHz);
  ring(ctx, mid, yOf(TREE.crownC), TREE.crownR * ppd, C.tree, null);
  ctx.restore();

  ctx.beginPath();
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 1;
  ctx.roundRect ? ctx.roundRect(x0 + 0.5, y0 + 0.5, rw - 1, rh - 1, 4) : ctx.rect(x0 + 0.5, y0 + 0.5, rw - 1, rh - 1);
  ctx.stroke();
  line(ctx, x0, yHz, x0 + rw, yHz, C.muted, 1, [3, 3]);
  const hzT = "地平線";
  if (yHz - y0 >= 13) label(ctx, hzT, x0 + rw - 6, yHz - 3, { color: C.muted, align: "right", size: FS4 });

  for (const e of [0, 15, 30, 45]) {
    const y = yOf(e);
    line(ctx, x0 - 4, y, x0, y, C.muted, 1);
    label(ctx, `${e}°`, x0 - 6, y, { color: C.muted, align: "right", size: FS4, kind: "num", base: "middle" });
  }

  const y0m = y0 + d.u0 * rh;
  const ypm = y0 + d.up * rh;
  const gap = Math.abs(ypm - y0m);
  if (gap >= 3 && gap < 26) {
    const sg = ypm < y0m ? -1 : 1;
    const ax = mid - 13;
    line(ctx, ax, y0m, ax, ypm - sg * 3, C.off, 2.4);
    line(ctx, ax - 4, y0m, ax + 4, y0m, C.off, 1.6);
    arrowHead(ctx, ax, ypm, sg < 0 ? -Math.PI / 2 : Math.PI / 2, C.off, 6);
  } else if (gap >= 26) {
    const sg = ypm < y0m ? -1 : 1;
    const ys = y0m + sg * 7, ye = ypm - sg * 8;
    line(ctx, mid, ys, mid, ye, C.card, 5.5);
    line(ctx, mid, ys, mid, ye, C.off, 2.6);
    ctx.save();
    ctx.strokeStyle = C.card;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    const ang = sg < 0 ? -Math.PI / 2 : Math.PI / 2;
    const ax = mid, ay = ye + sg * 1;
    const sz = 9;
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - sz * Math.cos(ang - 0.42), ay - sz * Math.sin(ang - 0.42));
    ctx.lineTo(ax - sz * Math.cos(ang + 0.42), ay - sz * Math.sin(ang + 0.42));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    arrowHead(ctx, ax, ay, ang, C.off, 9);
  }
  ring(ctx, mid, y0m, 5.5, C.card, C.text, 1.6);
  ring(ctx, mid, ypm, 5.5, C.hit, C.text, 1.8);

  const sub = (x, y, main, s, color) => {
    font(ctx, FS3, 700, "sans");
    const mw = ctx.measureText(main).width;
    font(ctx, FS4, 600, "sans");
    const sw2 = ctx.measureText(s).width;
    const tw = mw + sw2 + 1;
    ctx.fillStyle = C.card;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - 3, y - 8, tw + 6, 16, 4) : ctx.rect(x - 3, y - 8, tw + 6, 16);
    ctx.fill();
    ctx.globalAlpha = 1;
    label(ctx, main, x, y + 4, { color, align: "left", weight: 700 });
    label(ctx, s, x + mw + 1, y + 7, { color, align: "left", size: FS4, weight: 600 });
    return tw;
  };
  const lx = mid + 11;
  let l0 = y0m, lp = ypm;
  if (Math.abs(l0 - lp) < 18) {
    const m = (l0 + lp) / 2, sg = lp < l0 ? -1 : 1;
    l0 = m - sg * 9;
    lp = m + sg * 9;
  }
  const clampY = (y) => Math.min(Math.max(y, y0 + 9), y0 + rh - 9);
  if (gap < 1) {
    const w0 = sub(lx, clampY(y0m), "u", "0", C.text);
    sub(lx + w0 + 10, clampY(y0m), "= u", "p", C.text);
  } else {
    sub(lx, clampY(l0), "u", "0", C.text);
    sub(lx, clampY(lp), "u", "p", C.text);
  }

  const dir = d.offset < -1e-6 ? "往上" : d.offset > 1e-6 ? "往下" : "";
  rt.setAttribute("aria-label", `Render Texture：鏡射攝影機拍的畫面，上下顛倒，樹的倒影在地平線下方 (仰角 0 到 ${TREE.top} 度)，其餘是天空；P 在畫面上的位置 u0 ${dir ? `${dir}移 ${Math.abs(d.offset).toFixed(2)} 個畫面高到 up` : "就是 up"}，取到的顏色是${NAME[d.hitTex]}`);
}

function draw() {
  syncControls();
  drawStage();
  drawRT();
}

sPsi.addEventListener("input", () => {
  state.psi = Number(sPsi.value);
  draw();
});
sD.addEventListener("input", () => {
  state.d = Number(sD.value);
  draw();
});

draw();
onRedraw(draw);
