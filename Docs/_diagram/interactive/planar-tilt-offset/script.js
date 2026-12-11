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
const D_MAX = 9;
const FOV = 60;
const PITCH = 28;
const SCR_TOP = PITCH - FOV / 2;

const cv = document.getElementById("cv");
const sc = document.getElementById("sc");
const sPsi = document.getElementById("s-psi");
const sD = document.getElementById("s-d");
const oPsi = document.getElementById("o-psi");
const oD = document.getElementById("o-d");
const oOff = document.getElementById("o-off");

const state = { psi: Number(sPsi.value), d: Number(sD.value) };

function reflect(ix, iy, nx, ny) {
  const k = 2 * (ix * nx + iy * ny);
  return [ix - k * nx, iy - k * ny];
}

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
  const fovRad = FOV * RAD;
  const offset = (turn * RAD) / fovRad;
  return { alpha, calm, tilt, n, eCalm, eTilt, turn, fovRad, offset, from: alpha + turn };
}

const signed = (v, digits = 0) => {
  const t = Math.abs(v).toFixed(digits);
  if (Number(t) === 0) return (0).toFixed(digits);
  return v > 0 ? `+${t}` : `−${t}`;
};

function syncControls() {
  const d = derive(state);
  oPsi.value = `${signed(state.psi)}°`;
  oD.value = `${state.d.toFixed(1)} m`;
  oOff.value = Math.abs(d.offset).toFixed(2);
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

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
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
    text: token("--text"), muted: token("--muted"), line: token("--line"),
    nrm: token("--nrm"), ray: token("--ray"), tree: token("--tree"),
  };
  ctx.clearRect(0, 0, w, h);

  const treeW = 34;
  const left = 30;
  const span = D_MAX + 0.6;
  const s = Math.max(8, Math.min((w - left - treeW - 24) / span, (h - 70) / (CAM_H + 1.2)));
  const wy = h - 40;
  const cx = left;
  const cy = wy - CAM_H * s;
  const px = cx + state.d * s;
  const py = wy;

  ctx.fillStyle = C.line;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, wy, w, h - wy);
  ctx.globalAlpha = 1;
  line(ctx, 0, wy, w, wy, C.muted, 1.4);
  label(ctx, "水面", 6, wy + 16, { color: C.muted, align: "left" });

  const tx = w - treeW / 2 - 8;
  const tH = Math.min(wy - 18, Math.max(60, (wy - 10) * 0.55));
  line(ctx, tx, wy, tx, wy - tH * 0.35, C.tree, 3);
  ctx.beginPath();
  ctx.fillStyle = C.tree;
  ctx.globalAlpha = 0.85;
  ctx.moveTo(tx, wy - tH);
  ctx.lineTo(tx - treeW / 2, wy - tH * 0.3);
  ctx.lineTo(tx + treeW / 2, wy - tH * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  const tl = "很遠的樹";
  const tlw = textW(ctx, tl);
  label(ctx, tl, Math.min(tx + treeW / 2, w - 4) - tlw, wy - tH - 6, { color: C.tree, align: "left" });
  const bx = tx - treeW / 2 - 10;
  line(ctx, bx - 4, wy + 5, bx, wy - 5, C.muted, 1.2);
  line(ctx, bx + 1, wy + 5, bx + 5, wy - 5, C.muted, 1.2);

  const dimY = wy + 26;
  line(ctx, cx, dimY, px, dimY, C.muted, 1);
  line(ctx, cx, dimY - 4, cx, dimY + 4, C.muted, 1);
  line(ctx, px, dimY - 4, px, dimY + 4, C.muted, 1);
  line(ctx, cx, cy, cx, wy, C.muted, 1, [2, 3]);
  const dt = `${state.d.toFixed(1)} m`;
  const dtw = textW(ctx, dt, FS3, 600, "num");
  const dtx = Math.min(Math.max((cx + px) / 2 - dtw / 2, 44), w - 4 - dtw);
  ctx.fillStyle = token("--card");
  ctx.fillRect(dtx - 3, dimY - 8, dtw + 6, 14);
  label(ctx, dt, dtx, dimY + 4, { color: C.text, align: "left", kind: "num", weight: 600 });

  line(ctx, cx, cy, px, py, C.muted, 1.6);

  const lCalm = rayLen(px, py, d.calm[0], -d.calm[1], w, h, 6);
  const lTilt = rayLen(px, py, d.tilt[0], -d.tilt[1], w, h, 6);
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

  const nL = Math.min(58, Math.max(34, (wy - 30) * 0.4));
  line(ctx, px, py, px, py - nL, C.muted, 1, [2, 3]);
  const half = 22;
  const tdx = Math.cos(state.psi * RAD) * half, tdy = Math.sin(state.psi * RAD) * half;
  line(ctx, px - tdx, py + tdy, px + tdx, py - tdy, C.nrm, 3.2);
  const nx = px + d.n[0] * nL, ny = py - d.n[1] * nL;
  line(ctx, px, py, nx, ny, C.nrm, 2);
  arrowHead(ctx, nx, ny, Math.atan2(-d.n[1], d.n[0]), C.nrm, 7);

  const lay = layout(w, h);
  lay.block(Math.min(tx - treeW / 2, Math.min(tx + treeW / 2, w - 4) - tlw) - 2, wy - tH - 22, w, wy);
  lay.block(cx - 26, cy - 28, cx + 56, cy + 8);
  lay.block(px - 18, py - 4, px + 6, py + 20);
  lay.seg(cx, cy, px, py);
  lay.seg(px, py, px + d.calm[0] * lCalm, py - d.calm[1] * lCalm);
  lay.seg(px, py, px + d.tilt[0] * lTilt, py - d.tilt[1] * lTilt);
  lay.seg(px, py, nx, ny);
  lay.seg(px, py, px, py - nL);
  lay.seg(px - tdx, py + tdy, px + tdx, py - tdy);
  lay.seg(0, wy, w, wy);
  lay.block(0, wy + 3, w, h);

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
  const cands = (v, L, side, tw) => [...fr.map((f) => along(v, L, f, side, tw)), ...fr.map((f) => along(v, L, f, -side, tw))];
  const up = d.turn >= 0;

  if (same) {
    const t = "反彈的視線";
    const tw = textW(ctx, t, FS3, 600);
    const p0 = lay.place(tw, cands(d.tilt, lTilt, 1, tw));
    label(ctx, t, p0[0], p0[1] + LH - 3, { color: C.ray, align: "left", weight: 600 });
  } else {
    const t1 = "傾斜後";
    const t1w = textW(ctx, t1, FS3, 600);
    const p1 = lay.place(t1w, cands(d.tilt, lTilt, up ? 1 : -1, t1w));
    label(ctx, t1, p1[0], p1[1] + LH - 3, { color: C.ray, align: "left", weight: 600 });
    const t2 = "平靜時";
    const t2w = textW(ctx, t2);
    const p2 = lay.place(t2w, cands(d.calm, lCalm, up ? -1 : 1, t2w));
    label(ctx, t2, p2[0], p2[1] + LH - 3, { color: C.muted, align: "left" });
  }

  const angText = `2ψ = ${signed(d.turn)}°`;
  const aw = textW(ctx, angText, FS3, 600, "num");
  const lower = up ? d.calm : d.tilt;
  const aMid = (aC + aT) / 2;
  const angC = [];
  for (const r of [rA + 14, rA + 30, rA + 50]) {
    const mx = px + Math.cos(aMid) * r, my = py + Math.sin(aMid) * r;
    angC.push([mx + 4, my - LH / 2], [mx - aw - 4, my - LH / 2]);
  }
  for (const f of [0.3, 0.42, 0.55]) {
    const lw = lower === d.calm ? lCalm : lTilt;
    angC.push(along(lower, Math.max(lw, 1), f, -1, aw));
  }
  const pa = lay.place(aw, angC);
  label(ctx, angText, pa[0], pa[1] + LH - 3, { color: C.ray, align: "left", weight: 600, kind: "num" });

  dot(ctx, px, py, 4, C.text);
  label(ctx, "P", px - 9, py + 16, { color: C.text, weight: 700 });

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

  const dir = d.turn > 0.05 ? "往上" : d.turn < -0.05 ? "往下" : "不";
  cv.setAttribute("aria-label", `側視圖：攝影機在水面上 2 公尺，看向 ${state.d.toFixed(1)} 公尺外水面上的點 P；水面傾斜 ${signed(state.psi)} 度，反彈的視線從平靜時的仰角 ${d.eCalm.toFixed(1)} 度轉到 ${d.eTilt.toFixed(1)} 度，轉了 ${signed(d.turn)} 度，射向很遠的樹`);
  sc.setAttribute("aria-label", `畫面：倒影${dir === "不" ? "不動" : `${dir}移 ${Math.abs(d.offset).toFixed(2)} 個畫面高`}，等於 2ψ 除以垂直視野 1.05 弧度`);
}

function drawScreen() {
  const f = fitCanvas(sc);
  if (!f) return;
  const { ctx, w, h } = f;
  const d = derive(state);
  const C = { text: token("--text"), muted: token("--muted"), line: token("--line"), off: token("--off"), card2: token("--card-2") };
  ctx.clearRect(0, 0, w, h);

  const rw = Math.min(46, Math.max(28, w * 0.4));
  const rx = 2;
  const top = 4, bot = h - 4;
  const H = bot - top;
  ctx.fillStyle = C.card2;
  ctx.strokeStyle = C.muted;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(rx, top, rw, H, 4) : ctx.rect(rx, top, rw, H);
  ctx.fill();
  ctx.stroke();

  const yOf = (dep) => top + ((dep - SCR_TOP) / FOV) * H;
  const yh = yOf(0);
  line(ctx, rx, yh, rx + rw, yh, C.line, 1, [3, 3]);

  const yP = yOf(d.alpha);
  const yF = yOf(d.from);
  const mx = rx + rw / 2;
  const lx = rx + rw + 6;

  if (Math.abs(yF - yP) >= 3) {
    ctx.beginPath();
    ctx.strokeStyle = C.off;
    ctx.lineWidth = 1.4;
    ctx.arc(mx, yF, 4, 0, Math.PI * 2);
    ctx.stroke();
    const end = yP + (yF > yP ? 6 : -6);
    line(ctx, mx, yF + (yF > yP ? -5 : 5), mx, end, C.off, 2.2);
    arrowHead(ctx, mx, yP + (yF > yP ? 4 : -4), yF > yP ? -Math.PI / 2 : Math.PI / 2, C.off, 7);
  }
  dot(ctx, mx, yP, 4, C.text);

  const gap = 14;
  let lyP = yP + 4, lyF = yF + 4;
  if (Math.abs(lyP - lyF) < gap) {
    const m = (lyP + lyF) / 2, sg = yF > yP ? 1 : -1;
    lyP = m - (sg * gap) / 2;
    lyF = m + (sg * gap) / 2;
  }
  const clampY = (y) => Math.min(Math.max(y, 12), h - 2);
  label(ctx, "P", lx, clampY(lyP), { color: C.text, align: "left", weight: 700 });
  if (Math.abs(yF - yP) >= 3) label(ctx, "平靜時", lx, clampY(lyF), { color: C.off, align: "left", size: FS4 });
}

function draw() {
  drawStage();
  drawScreen();
}

sPsi.addEventListener("input", () => {
  state.psi = Number(sPsi.value);
  syncControls();
  draw();
});
sD.addEventListener("input", () => {
  state.d = Number(sD.value);
  syncControls();
  draw();
});

syncControls();
onRedraw(draw);
