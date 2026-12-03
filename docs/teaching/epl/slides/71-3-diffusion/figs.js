// Figures of the diffusion deck (Part 8, lecture 2).  Each FIGS entry draws from one parameter
// object (see ../shared/deck.js).  The schedule (T = 1000, beta linear from 1e-4 to 0.02, Ho et al.)
// and every curve are computed here from their formulas; the 2-D DDPM's points, trajectories and
// score field come from data.js, written by make_data.py from chat_files/part8-deck-scripts/out.

Object.assign(MACROS, {
  '\\bbR': '\\mathbb{R}', '\\abar': '\\bar\\alpha', '\\KL': 'D_{\\mathrm{KL}}', '\\cL': '\\mathcal{L}',
  '\\eps': '\\varepsilon', '\\Lsimple': 'L_{\\text{simple}}',
  // role colours (## is a literal # inside a KaTeX macro)
  '\\cte': '\\textcolor{##087F80}{#1}', '\\cpd': '\\textcolor{##762A83}{#1}', '\\clk': '\\textcolor{##008000}{#1}',
  '\\cpr': '\\textcolor{##2354A8}{#1}', '\\cro': '\\textcolor{##B33362}{#1}', '\\cbr': '\\textcolor{##A0521B}{#1}',
  '\\cpo': '\\textcolor{##B30000}{#1}', '\\cml': '\\textcolor{##616161}{#1}'
});

// ---------------------------------------------------------------- shared pieces
const sm = (t, px = 18) => `<span style="font-size:${px}px">${t}</span>`;
const neg = s => String(s).replace(/^-/, '−');
const halo = { stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke', 'stroke-linejoin': 'round' };
// family hues (slides 25 to 27): four distinct hues, none of them a role colour of this deck except
// VAE teal (q) and diffusion purple (the model); brown stays the score's
const GAN = '#D06000';      // GAN family (orange)
const ARG = '#5A6A7A';      // autoregressive family (slate gray)
const FLOW = '#7A7400';     // flow family (olive)
const FAM = { ar: ARG, vae: C.teal, gan: GAN, diff: C.pred, flow: FLOW };

// Ho et al.'s schedule: BETA[t], ALPHA[t], ABAR[t] for t = 0..1000 (ABAR[0] = 1)
const TT = 1000;
const BETA = [0], ALPHA = [1], ABAR = [1];
for (let t = 1; t <= TT; t++) {
  BETA.push(1e-4 + (0.02 - 1e-4) * (t - 1) / (TT - 1));
  ALPHA.push(1 - BETA[t]);
  ABAR.push(ABAR[t - 1] * ALPHA[t]);
}
const abarAt = t => ABAR[clamp(Math.round(t), 0, TT)];

// linear interpolation between two snapshots of a point set
function mixPts(A, B, u) {
  if (u <= 0 || A === B) return A;
  if (u >= 1) return B;
  return A.map((q, i) => [q[0] + (B[i][0] - q[0]) * u, q[1] + (B[i][1] - q[1]) * u]);
}

// ---------------------------------------------------------------- slide 5: a digit through the forward chain
// st: 0 the clean digit, 1 also t = 25, 50, 100, 2 also t = 200, 400, 1000.
const STRIP_T = [0, 25, 50, 100, 200, 400, 1000];
FIGS.strip = {
  size: [1200, 196],
  draw(g, p) {
    const s = p.st ?? 2, w = 140, gap = (1200 - 7 * w) / 6;
    STRIP_T.forEach((t, k) => {
      const grp = k === 0 ? 0 : k <= 3 ? 1 : 2, op = grp === 0 ? 1 : clamp(s - grp + 1), x = k * (w + gap);
      g.el('image', { href: `img/fwd_t${String(t).padStart(4, '0')}.png`, x, y: 34, width: w, height: w,
        opacity: op, style: 'image-rendering:pixelated' });
      g.el('rect', { x, y: 34, width: w, height: w, fill: 'none', stroke: '#888', 'stroke-width': 1, opacity: op });
      g.label('st' + k, `$t=${t}$`, [x + 2, 30], 'bl', { opacity: op });
    });
  }
};

// ---------------------------------------------------------------- slide 6: signal and noise coefficients
FIGS.sched = {
  size: [520, 420],
  draw(g, p) {
    const B = box2d(64, 36, 420, 300, 0, 1090, 0, 1.08), P = g.plot(B);
    [0.25, 0.5, 0.75, 1].forEach(v => P.line([0, v], [1000, v], { stroke: C.grid, 'stroke-width': 1 }));
    [100, 400, 1000].forEach(t => P.line([t, 0], [t, 1.05], { stroke: '#bbb', 'stroke-width': 1.2, dash: '5 4' }));
    P.axes({ grid: false, xt: [0, 100, 400, 1000], yt: [0.5, 1], names: ['$t$', ''] });
    P.curve(t => Math.sqrt(abarAt(t)), { color: 'like', from: 0, to: 1000, n: 250 });
    P.curve(t => Math.sqrt(1 - abarAt(t)), { color: 'mle', from: 0, to: 1000, n: 250 });
    // each name in an empty corner beside its own curve: signal by its tail, noise under its plateau
    P.label('sg', 'signal $\\sqrt{\\abar_t}$', [640, 0.17], 'bl', { color: C.like });
    P.label('ns', 'noise $\\sqrt{1-\\abar_t}$', [520, 0.86], 'tl', { color: C.mle });
    const val = t => [Math.sqrt(abarAt(t)), Math.sqrt(1 - abarAt(t))];
    // marked values, each label beside its own dot
    const marks = [[100, 's', 'bl', 8, -4], [100, 'n', 'tl', 8, 6], [400, 's', 'tr', -8, 6], [400, 'n', 'br', -8, -6],
      [1000, 's', 'br', -8, -6], [1000, 'n', 'tr', -8, 8]];
    marks.forEach(([t, w, an, dx, dy]) => {
      const [sv, nv] = val(t), v = w === 's' ? sv : nv, col = w === 's' ? C.like : C.mle;
      P.dot([t, v], { r: 6, color: col });
      P.label(`v${t}${w}`, sm(v.toFixed(3), 18), [t, v], an, { color: col, dx, dy });
    });
  }
};

// ---------------------------------------------------------------- slides 7 and 8: two steps of noise
// st >= 3: the direct jump from x0 to x2 (part (c) of the solution).
FIGS.chain2 = {
  size: [330, 276],
  draw(g, p) {
    const st = p.st ?? 0, xs = [30, 165, 300], y = 120, r = 26;
    for (let k = 0; k < 2; k++) {
      g.arrow([xs[k] + r + 2, y], [xs[k + 1] - r - 3, y], { color: C.teal, w: 2.5, head: 12 });
      g.label('m' + k, sm('$\\times 0.8$', 20), [(xs[k] + xs[k + 1]) / 2, y - 10], 'b', { color: C.teal });
      g.label('e' + k, sm(`$+\\,0.6\\,\\eps_${k + 1}$`, 20), [(xs[k] + xs[k + 1]) / 2, y + 10], 't', { color: C.teal });
    }
    xs.forEach((x, k) => {
      g.el('circle', { cx: x, cy: y, r, fill: '#fff', stroke: k === 0 ? C.like : C.teal, 'stroke-width': 3 });
      g.label('n' + k, `$x_${k}$`, [x, y], 'c', { color: k === 0 ? C.like : C.teal });
    });
    const op = clamp(st - 2);
    g.el('path', { d: `M${xs[0]},${y + r + 4} C${xs[0] + 40},${y + 150} ${xs[2] - 40},${y + 150} ${xs[2]},${y + r + 4}`,
      fill: 'none', stroke: C.teal, 'stroke-width': 2.5, 'stroke-dasharray': '7 5', opacity: op });
    g.el('path', { d: arrowHeadD(xs[2] - 14, y + 70, xs[2], y + r + 4, 12), fill: C.teal, opacity: op });
    g.label('dj', sm('$\\times 0.64,\\ +\\sqrt{0.5904}\\,\\eps$', 20), [xs[1] - 87, y + 126], 'tl', { color: C.teal, opacity: op });   // left-anchored: a centred label's raw box would pass the figure's edge
  }
};

// Tick numbers of a frame2d plot, drawn after the data on a white halo, where axes() would put them
// (axes() draws them first, under the points).
function haloTicks(g, P, ticks = [-2, 2]) {
  const B = P.B;
  ticks.forEach(v => [[B.X(v) + 4, B.Y(0) + 20, 'start'], [B.X(0) - 7, B.Y(v) + 5, 'end']].forEach(([x, y, a]) => {
    const e = g.el('text', { x, y, 'text-anchor': a, 'font-size': 16, fill: '#555', stroke: '#fff', 'stroke-width': 5,
      'stroke-linejoin': 'round', 'paint-order': 'stroke' });
    if (e.textContent !== minus(v)) e.textContent = minus(v);
  }));
}

// ---------------------------------------------------------------- slide 9: the forward chain on the spiral
// k: index into DATA.fwdT (fractional between snapshots), n: the N(0, I) contours (0..1), tr: the traced paths (0..1).
const TRACE = [0, 400, 800];
FIGS.fwd2d = {
  size: [520, 520],
  duration: 1400,
  draw(g, p) {
    const P = g.plot(frame2d(15, 40, 470, 3.1)), K = DATA.fwdT.length - 1, k = clamp(p.k ?? 0, 0, K);
    const i = Math.floor(k), j = Math.min(K, i + 1), u = k - i;
    P.axes({ ticks: [], grid: 3 });
    const pts = mixPts(DATA.fwd[i], DATA.fwd[j], u);
    P.cloud(pts, { color: 'teal', r: 2.3, fo: 0.42 });
    const n = p.n ?? 0;
    if (n > 0) {
      P.ellipse(0, { r: 1, color: 'prior', w: 2.5, opacity: n });
      P.ellipse(0, { r: 2, color: 'prior', w: 2.5, dash: true, opacity: n });
      P.label('nl', '$\\mathcal N(0,I)$', [1.5, -1.9], 'l', { color: C.prior, opacity: n, dx: 4 });
      P.label('s1', sm('1 sd', 18), [Math.cos(0.6), Math.sin(0.6)], 'bl', { color: C.prior, opacity: n, dx: 3, dy: -2 });
      P.label('s2', sm('2 sd', 18), [2 * Math.cos(0.6), 2 * Math.sin(0.6)], 'bl', { color: C.prior, opacity: n, dx: 3, dy: -2 });
    }
    const tro = p.tr ?? 1;
    if (tro > 0) TRACE.forEach((ix, q) => {
      const path = [];
      for (let s = 0; s <= i; s++) path.push(DATA.fwd[s][ix]);
      path.push(pts[ix]);
      P.path(path, { stroke: '#04484a', 'stroke-width': 1.8, opacity: 0.85 * tro, join: 'round' });
      P.dot(DATA.fwd[0][ix], { r: 4, color: '#04484a', opacity: 0.9 * tro });
      P.dot(pts[ix], { r: 6, color: '#04484a', opacity: tro });
    });
    haloTicks(g, P);
    const t = Math.round(DATA.fwdT[i] + (DATA.fwdT[j] - DATA.fwdT[i]) * u);
    g.label('tt', `$t=${t}$`, [15, 14], 'l', { color: C.teal });
  }
};

// ---------------------------------------------------------------- slide 10: training on the spiral
// One clean point x0 (slide 9's middle trace). st 1: the jump, q(x_t | x0) = N(sqrt(abar) x0, (1 - abar) I),
// its 1- and 2-sd circles and 30 draws; st 2: one training pair, x_t and the noise that made it; st 3: the
// clean points that could have produced that x_t, weighted by q(x_t | x0_i), with an arrow to each and the
// weighted average xhat0 = E[x0 | x_t], which is what eps_theta learns. k: index into SPT, the step t.
const SPT = [10, 25, 50, 100, 200, 300, 400, 600, 1000];
const SP_I = 400, SP_E = [0.8, 0.9];
const SP_EPS = (() => {
  const r = mulberry32(17), out = [];
  for (let i = 0; i < 30; i++) { const u = r() || 1e-9, v = r(), R = Math.sqrt(-2 * Math.log(u)); out.push([R * Math.cos(2 * Math.PI * v), R * Math.sin(2 * Math.PI * v)]); }
  return out;
})();
FIGS.sptrain = {
  size: [520, 520],
  draw(g, p) {
    const P = g.plot(frame2d(15, 40, 470, 3.1)), B = P.B, st = p.st ?? 0;
    const t = SPT[clamp(Math.round(p.k ?? 4), 0, SPT.length - 1)], ab = abarAt(t), a = Math.sqrt(ab), s = Math.sqrt(1 - ab);
    const X = DATA.data, x0 = X[SP_I], c = [a * x0[0], a * x0[1]], xt = [c[0] + s * SP_E[0], c[1] + s * SP_E[1]];
    const px = v => [B.X(v[0]), B.Y(v[1])];
    P.axes({ ticks: [], grid: 3 });
    let W = null;
    if (st >= 3) {
      const lw = X.map(q => -((xt[0] - a * q[0]) ** 2 + (xt[1] - a * q[1]) ** 2) / (2 * (1 - ab)));
      const m = Math.max(...lw);
      W = lw.map(v => Math.exp(v - m));
      const Z = W.reduce((u, v) => u + v, 0);
      W = W.map(v => v / Z);
    }
    P.cloud(X, { color: 'teal', r: 2.3, fo: W ? 0.15 : 0.35 });
    if (st >= 1 && st < 3) {
      const circ = r => Array.from({ length: 121 }, (_, i) => [c[0] + r * Math.cos(i * Math.PI / 60), c[1] + r * Math.sin(i * Math.PI / 60)]);
      P.path(circ(s), { stroke: C.teal, 'stroke-width': 2 });
      P.path(circ(2 * s), { stroke: C.teal, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
      SP_EPS.forEach(e => P.dot([c[0] + s * e[0], c[1] + s * e[1]], { r: 3, color: '#04484a', opacity: st >= 2 ? 0.25 : 0.7 }));
      if (a < 0.995) g.arrow(px(x0), px(c), { color: '#888', w: 1.5 });
      P.dot(c, { r: 4, color: '#888' });
      g.label('qx', sm('$q(x_t\\mid x_0)$', 18), [B.X(c[0] + 2 * s * 0.71) + 6, B.Y(c[1] + 2 * s * 0.71) - 4], 'bl', { color: C.teal });
    }
    if (st === 2) {
      g.arrow(px(c), px(xt), { color: C.rose, w: 2.5 });
      g.label('ep', sm('$\\sqrt{1-\\abar_t}\\,\\eps$', 18), [(B.X(c[0]) + B.X(xt[0])) / 2 + 8, (B.Y(c[1]) + B.Y(xt[1])) / 2], 'l', { color: C.rose });
    }
    if (W) {
      const wm = Math.max(...W), idx = W.map((w, i) => [w, i]).sort((u, v) => v[0] - u[0]).slice(0, 60);
      idx.forEach(([w, i]) => { const u = w / wm; g.el('line', { x1: B.X(xt[0]), y1: B.Y(xt[1]), x2: B.X(X[i][0]), y2: B.Y(X[i][1]), stroke: C.like, 'stroke-width': 1, opacity: 0.08 + 0.5 * u }); });
      X.forEach((q, i) => { const u = W[i] / wm; if (u > 0.03) P.dot(q, { r: 1.5 + 4 * Math.sqrt(u), color: C.like, opacity: 0.3 + 0.7 * u }); });
      const m = X.reduce((acc, q, i) => [acc[0] + W[i] * q[0], acc[1] + W[i] * q[1]], [0, 0]);
      g.arrow(px(xt), px(m), { color: C.pred, w: 3.5 });
      P.dot(m, { r: 6, color: C.pred });
      g.label('mh', sm('$\\hat x_0=\\mathbb E[x_0\\mid x_t]$', 19), [B.X(m[0]) + 8, B.Y(m[1]) + 14], 'tl', { color: C.pred });
    }
    P.dot(x0, { r: 6, color: C.like });
    g.label('x0', sm('$x_0$', 20), [B.X(x0[0]) - 8, B.Y(x0[1]) - 6], 'br', { color: C.like });
    if (st >= 2) {
      P.dot(xt, { r: 6.5, color: C.ink });
      g.label('xt', sm('$x_t$', 20), [B.X(xt[0]) + 9, B.Y(xt[1]) - 6], 'bl', { color: C.ink });
    }
    haloTicks(g, P);
    g.label('tt', `$t=${t}$`, [15, 14], 'l', { color: C.teal });
  }
};

// ---------------------------------------------------------------- slide 14: running the chain backwards
// The forward chain run on SPR copies of the spiral's 1000 points (seeded), positions kept every SPDT steps.
// For slide 15's x_t (same x0 and eps), the SPK particles nearest to it at step t: st 1, their paths back to
// step 0 (green) and their clean points; st 2, the average of those paths (purple), which ends at their
// average clean point, an estimate of E[x0 | x_t], with an arrow along its first eighth (the backward step's
// direction). k: index into SPT, the step t.
const SPR = 6, SPDT = 5, SPK = 30;
const SPBG = (t, px) => `<span style="font-size:${px}px;background:rgba(255,255,255,0.85);padding:0 3px;border-radius:3px">${t}</span>`;
let SPSIM = null;
function spSim() {
  if (SPSIM) return SPSIM;
  const X = DATA.data, n = X.length * SPR, nc = TT / SPDT + 1, pos = new Float32Array(nc * n * 2), cur = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) { const q = X[i % X.length]; cur[2 * i] = q[0]; cur[2 * i + 1] = q[1]; }
  pos.set(cur, 0);
  const r = mulberry32(29);
  for (let t = 1; t <= TT; t++) {
    const a = Math.sqrt(ALPHA[t]), b = Math.sqrt(BETA[t]);
    for (let j = 0; j < 2 * n; j += 2) {
      const u = r() || 1e-12, v = r(), R = Math.sqrt(-2 * Math.log(u));
      cur[j] = a * cur[j] + b * R * Math.cos(2 * Math.PI * v);
      cur[j + 1] = a * cur[j + 1] + b * R * Math.sin(2 * Math.PI * v);
    }
    if (t % SPDT === 0) pos.set(cur, (t / SPDT) * n * 2);
  }
  SPSIM = { pos, n };
  return SPSIM;
}
FIGS.sppaths = {
  size: [520, 520],
  draw(g, p) {
    const P = g.plot(frame2d(15, 40, 470, 3.1)), B = P.B, st = p.st ?? 0;
    const t = SPT[clamp(Math.round(p.k ?? 4), 0, SPT.length - 1)], ab = abarAt(t), a = Math.sqrt(ab), s = Math.sqrt(1 - ab);
    const x0 = DATA.data[SP_I], xt = [a * x0[0] + s * SP_E[0], a * x0[1] + s * SP_E[1]];
    const S = spSim(), ct = t / SPDT, at = (c, i) => [S.pos[(c * S.n + i) * 2], S.pos[(c * S.n + i) * 2 + 1]];
    P.axes({ ticks: [], grid: 3 });
    P.cloud(DATA.data, { color: '#9a9a9a', r: 1.8, fo: 0.35 });
    const cl = [];
    for (let i = 0; i < S.n; i += 3) cl.push(at(ct, i));
    P.cloud(cl, { color: 'teal', r: 2, fo: st >= 1 ? 0.18 : 0.42 });
    if (st >= 1) {
      const d = [];
      for (let i = 0; i < S.n; i++) { const q = at(ct, i); d.push([(q[0] - xt[0]) ** 2 + (q[1] - xt[1]) ** 2, i]); }
      d.sort((u, v) => u[0] - v[0]);
      const sel = d.slice(0, SPK).map(v => v[1]), step = Math.max(1, Math.round(ct / 25));
      const cs = []; for (let c = ct; c > 0; c -= step) cs.push(c); cs.push(0);
      sel.forEach(i => {
        P.path(cs.map(c => at(c, i)), { stroke: C.like, 'stroke-width': 1, opacity: (st >= 2 ? 0.5 : 1) * (t >= 400 ? 0.3 : 0.45), join: 'round' });
        P.dot(at(0, i), { r: 3.5, color: C.like, opacity: 0.85 });
      });
      if (st >= 2) {
        const avg = cs.map(c => sel.reduce((acc, i) => { const q = at(c, i); return [acc[0] + q[0] / SPK, acc[1] + q[1] / SPK]; }, [0, 0]));
        P.path(avg, { stroke: C.pred, 'stroke-width': 3.5, join: 'round' });
        const j = Math.min(avg.length - 1, Math.max(1, Math.round(avg.length / 8)));
        g.arrow([B.X(xt[0]), B.Y(xt[1])], [B.X(avg[j][0]), B.Y(avg[j][1])], { color: C.pred, w: 4.5 });
        const m = avg[avg.length - 1];
        P.dot(m, { r: 6.5, color: C.pred });
        g.label('mh', SPBG('$\\mathbb E[x_0\\mid x_t]$', 19), [B.X(m[0]) + 8, B.Y(m[1]) + 14], 'tl', { color: C.pred });
      }
      P.dot(xt, { r: 6.5, color: C.ink });
      g.label('xt', SPBG('$x_t$', 20), [B.X(xt[0]) + 9, B.Y(xt[1]) - 6], 'bl', { color: C.ink });
    }
    haloTicks(g, P);
    g.label('tt', `$t=${t}$`, [15, 14], 'l', { color: C.teal });
  }
};

// ---------------------------------------------------------------- slides 11 and 13: the two chains
// hl: 0 none, 1 the term L_T, 2 a term L_{t-1}, 3 the term L_0 (slide 13); rev: the reverse arrows (0..1).
// L: the layout, full (slide 11: the digit and the noise above the ends, every label) or compact (slide 13).
function drawChains(g, p, L) {
  const hl = p.hl ?? 0, rev = p.rev ?? 1, y = L.y, r = L.r, fs = L.fs, X = L.X, H = L.arc;
  const names = ['x_0', 'x_1', 'dots', 'x_{t-1}', 'x_t', 'dots', 'x_T'], cols = [C.like, '#666', null, '#666', '#666', null, C.prior];
  const glow = (d, on) => { if (on) g.el('path', { d, fill: 'none', stroke: C.rose, 'stroke-width': 16, 'stroke-opacity': 0.22, 'stroke-linecap': 'round' }); };
  const end = k => names[k] === 'dots' ? 0.8 * r : r + 3;
  for (let k = 0; k < names.length - 1; k++) {
    const a = X[k] + end(k), b = X[k + 1] - end(k + 1), m = (a + b) / 2, h = Math.min(L.arc, 0.45 * (b - a) + 20);
    g.el('path', { d: `M${a},${y - 8} Q${m},${y - h} ${b},${y - 8}`, fill: 'none', stroke: C.teal, 'stroke-width': 2.5 });
    g.el('path', { d: arrowHeadD(m + (b - m) * 0.6, y - 8 - (h - 8) * 0.32, b, y - 8, 11), fill: C.teal });
    const dn = `M${b},${y + 8} Q${m},${y + h} ${a},${y + 8}`;
    glow(dn, (hl === 2 && k === 3) || (hl === 3 && k === 0));
    g.el('path', { d: dn, fill: 'none', stroke: C.pred, 'stroke-width': 2.5, opacity: rev });
    g.el('path', { d: arrowHeadD(a + (m - a) * 0.4, y + 8 + (h - 8) * 0.32, a, y + 8, 11), fill: C.pred, opacity: rev });
  }
  names.forEach((s, k) => {
    const x = X[k];
    if (s === 'dots') { g.label('d' + k, '$\\cdots$', [x, y], 'c', { color: '#555' }); return; }
    const on = (hl === 1 && s === 'x_T') || (hl === 2 && (s === 'x_t' || s === 'x_{t-1}')) || (hl === 3 && (s === 'x_0' || s === 'x_1'));
    if (on) g.el('circle', { cx: x, cy: y, r: r + 8, fill: C.rose, 'fill-opacity': 0.2, stroke: 'none' });
    g.el('circle', { cx: x, cy: y, r, fill: '#fff', stroke: cols[k], 'stroke-width': 3 });
    g.label('n' + k, `$${s}$`, [x, y], 'c', { color: cols[k] === '#666' ? C.ink : cols[k] });
  });
  const mid = (X[3] + X[4]) / 2;
  if (L.full) {
    g.el('image', { href: 'img/fwd_t0000.png', x: X[0] - 34, y: 4, width: 68, height: 68, style: 'image-rendering:pixelated' });
    g.el('image', { href: 'img/fwd_t1000.png', x: X[6] - 34, y: 4, width: 68, height: 68, style: 'image-rendering:pixelated' });
    g.label('fq', sm('$q(x_t\\mid x_{t-1})$, fixed', fs), [mid, y - H / 2 - 12], 'b', { color: C.teal });
    g.label('pT', sm('$p(x_T)=\\mathcal N(0,I)$', fs), [X[6], y + r + 6], 't', { color: C.prior });
    g.label('fw', sm('forward:<br>data to noise', 18), [X[6] + 96, y - 46], 'l', { color: C.teal });
    g.label('rv', sm('reverse:<br>noise to data', 18), [X[6] + 96, y + 46], 'l', { color: C.pred, opacity: rev });
  }
  g.label('fp', sm(L.full ? '$p_\\theta(x_{t-1}\\mid x_t)$, learned' : '$p_\\theta(x_{t-1}\\mid x_t)$', fs), [mid, y + H / 2 + 12], 't',
    { color: C.pred, opacity: rev * (L.full || hl === 2 ? 1 : 0) });
  // L_{t-1}: the forward posterior, which also conditions on x_0
  const op2 = hl === 2 ? 1 : 0;
  if (op2) {
    g.el('path', { d: `M${X[4] - r - 3},${y} L${X[3] + r + 8},${y}`, stroke: C.teal, 'stroke-width': 2.5, 'stroke-dasharray': '6 4', fill: 'none' });
    g.el('path', { d: arrowHeadD(X[4] - 40, y, X[3] + r + 3, y, 10), fill: C.teal });
    g.el('path', { d: `M${X[0]},${y - r - 2} C${X[0] + 40},${y - L.qy - 20} ${mid - 40},${y - L.qy - 20} ${mid},${y - 4}`,
      fill: 'none', stroke: C.teal, 'stroke-width': 1.8, 'stroke-dasharray': '2 4' });
  }
  g.label('qp', sm('$q(x_{t-1}\\mid x_t,x_0)$', fs), [mid, y - L.qy], 'b', { color: C.teal, opacity: op2 });
}
FIGS.chains = {
  size: [1160, 300],
  draw(g, p) { drawChains(g, p, { full: true, X: [60, 230, 350, 470, 640, 760, 880], y: 160, r: 30, arc: 64, fs: 19, qy: 110 }); }
};
FIGS.chainsS = {
  size: [690, 220],
  draw(g, p) { drawChains(g, p, { full: false, X: [36, 150, 245, 340, 480, 575, 660], y: 125, r: 24, arc: 56, fs: 18, qy: 92 }); }
};

// ---------------------------------------------------------------- slide 15: KL between two Gaussians
// m: the mean of p_theta; q has mean 0 (illustrative variances 0.5 and 1).
const KLV = [0.5, 1];
FIGS.kl1d = {
  size: [560, 400],
  draw(g, p) {
    const m = p.m ?? 1.5, B = box2d(20, 60, 470, 260, -3.6, 3.6, 0, 0.62), P = g.plot(B);
    P.line([-3.6, 0], [3.6, 0], { stroke: C.axis, 'stroke-width': 1.5 });
    P.density(x => phi(x, 0, KLV[0]), { color: 'teal' });
    P.density(x => phi(x, m, KLV[1]), { color: 'pred', w: 3 });
    P.line([0, 0], [0, phi(0, 0, KLV[0])], { stroke: C.teal, 'stroke-width': 1.5, dash: '5 4' });
    P.line([m, 0], [m, phi(0, 0, KLV[1])], { stroke: C.pred, 'stroke-width': 1.5, dash: '5 4' });
    const near = Math.abs(m) < 0.4, sgn = m < 0 ? -1 : 1;
    P.label('mq', '$\\tilde\\mu_t$', [0, 0], 't', { color: C.teal, dy: 6, dx: near ? -22 * sgn : 0 });
    P.label('mp', '$\\mu_\\theta$', [m, 0], 't', { color: C.pred, dy: 6, dx: near ? 22 * sgn : 0 });
    if (Math.abs(m) > 0.12) {
      const yy = 0.6;
      P.line([0, yy], [m, yy], { stroke: C.rose, 'stroke-width': 3 });
      P.label('gp', sm('$\\tilde\\mu_t-\\mu_\\theta$', 18), [m / 2, yy], 'b', { color: C.rose, dy: -4 });
    }
    // each name against its own curve: q's on its outer flank, away from p; p's on its outer flank while
    // the means are close, above its peak once they are apart (kept inside the figure)
    const lqS = sm('$q(x_{t-1}\\mid x_t,x_0)$', 18), lpS = sm('$p_\\theta(x_{t-1}\\mid x_t)$', 18);
    if (m >= -0.3) P.label('lq', lqS, [-0.9, phi(-0.9, 0, KLV[0])], 'br', { color: C.teal, dx: -6 });
    else P.label('lq', lqS, [0.9, phi(0.9, 0, KLV[0])], 'bl', { color: C.teal, dx: 6 });
    if (Math.abs(m) < 1) {
      const xs = m >= -0.3 ? m + 1.1 : m - 1.1;
      P.label('lp', lpS, [xs, phi(xs, m, KLV[1])], m >= -0.3 ? 'bl' : 'br', { color: C.pred, dx: m >= -0.3 ? 6 : -6 });
    } else g.label('lp', lpS, [clamp(P.X(m), 90, 560 - 90), P.Y(phi(0, 0, KLV[1])) - 6], 'b', { color: C.pred });
    const C0 = 0.5 * (KLV[0] / KLV[1] - 1 - Math.log(KLV[0] / KLV[1])), kl = m * m / (2 * KLV[1]) + C0;
    g.label('ro', `$\\KL(q\\,\\|\\,p_\\theta)=${kl.toFixed(2)}$`, [20, 18], 'l', { color: C.rose });
  }
};

// ---------------------------------------------------------------- slide 16: the noise and its prediction
// st: 0 the noisy point, 1 the network's guess of the noise and the error.
FIGS.noisepic = {
  size: [400, 400],
  draw(g, p) {
    // sqrt(abar) = 0.8 and sqrt(1 - abar) = 0.6; the guess is drawn back from x_t, so it lands left of the
    // true noise arrow and the error joins the two starting points
    const st = p.st ?? 1, P = g.plot(box2d(20, 30, 360, 340, -0.2, 3.4, -0.2, 3.0));
    P.axes({ grid: false, xt: [], yt: [], names: ['', ''] });
    const x0 = [3.0, 1.1], s0 = [0.8 * x0[0], 0.8 * x0[1]], e = [-1.6, 2.4], xt = [s0[0] + 0.6 * e[0], s0[1] + 0.6 * e[1]];
    const et = [-0.6, 2.9], gs = [xt[0] - 0.6 * et[0], xt[1] - 0.6 * et[1]];
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    P.line([0, 0], x0, { stroke: '#bbb', 'stroke-width': 1.2, dash: '4 4' });
    P.vec(x0, s0, { color: '#888', w: 2.5, head: 10, gap: 4 });
    P.dot(x0, { color: 'like' });
    P.label('x0', '$x_0$', x0, 'l', { color: C.like, dx: 10 });
    P.dot(s0, { r: 5, color: '#777' });
    P.label('s0', sm('$\\sqrt{\\abar_t}\\,x_0$', 19), s0, 'tl', { color: '#555', dx: 8, dy: 6 });
    P.vec(s0, xt, { color: 'teal', gap: 5 });
    P.label('ev', sm('$\\sqrt{1-\\abar_t}\\,\\eps$', 19), mid(s0, xt), 'l', { color: C.teal, dx: 12 });
    P.dot(xt, { color: 'teal' });
    P.label('xt', '$x_t$', xt, 'b', { color: C.teal, dy: -10 });
    const op = clamp(st), eo = clamp(p.er ?? st);   // er: the error segment and its label (0..1)
    g.group({ opacity: eo }, () => P.line(s0, gs, { stroke: C.rose, 'stroke-width': 4, cap: 'round' }));
    g.group({ opacity: op }, () => {
      P.vec(gs, xt, { color: 'pred', w: 3, dash: '7 5', gap: 7 });
      P.dot(gs, { r: 5, color: 'pred' });
    });
    P.label('et', sm('$\\sqrt{1-\\abar_t}\\,\\eps_\\theta(x_t,t)$', 19), mid(gs, xt), 'r', { color: C.pred, dx: -12, opacity: op });
    P.label('er', sm('error $\\sqrt{1-\\abar_t}\\,(\\eps-\\eps_\\theta)$', 18), gs, 'tl', { color: C.rose, dx: -10, dy: 16, opacity: eo });
  }
};

// ---------------------------------------------------------------- slide 17: the bound's weight on each step
// The weight of step t in the bound, beta_t^2 / (2 sigma_t^2 alpha_t (1 - abar_t)) with sigma_t^2 = beta_t,
// scaled to average 1 over t = 1..1000, against L_simple's equal weights; log scales on both axes.
const WTS = (() => {
  const w = [];
  for (let t = 1; t <= TT; t++) w.push(BETA[t] / (2 * ALPHA[t] * (1 - ABAR[t])));
  const m = w.reduce((a, b) => a + b, 0) / TT;
  return w.map(v => v / m);
})();
FIGS.wts = {
  size: [480, 380],
  // op: the bound's curve (0..1); the axes and L_simple's flat line show throughout
  draw(g, p) {
    const B = box2d(70, 44, 380, 266, 0, 3.25, Math.log10(0.3), 2), P = g.plot(B), op = p.op ?? 1;
    [1, 10, 100].forEach(v => P.line([0, Math.log10(v)], [3, Math.log10(v)], { stroke: C.grid, 'stroke-width': 1 }));
    [1, 2].forEach(v => P.line([v, B.ylo], [v, 2], { stroke: C.grid, 'stroke-width': 1 }));
    P.axes({ grid: false, ox: 0, oy: B.ylo, names: ['$t$', ''] });
    [[0, '1'], [1, '10'], [2, '100'], [3, '1000']].forEach(([v, s]) => P.text([v, B.ylo], s, { dy: 20 }));
    [[0, '1'], [1, '10'], [2, '100']].forEach(([v, s]) => P.text([0, v], s, { dx: -8, dy: 5, anchor: 'end' }));
    P.line([0, 0], [3, 0], { stroke: C.mle, 'stroke-width': 3.5 });
    g.group({ opacity: op }, () => {
      P.path(WTS.map((v, i) => [Math.log10(i + 1), Math.log10(v)]), { stroke: C.rose, 'stroke-width': 3.5, join: 'round' });
    });
    P.label('lb', 'bound $\\cL$', [0.55, Math.log10(WTS[3])], 'bl', { color: C.rose, dx: 6, dy: -4, opacity: op });
    P.label('ls', '$\\Lsimple$', [0.45, 0], 'b', { color: C.mle, dy: -6 });
    g.label('yl', sm('weight on step $t$ (average 1)', 17), [86, 14], 'l', { color: '#444' });
  }
};

// ---------------------------------------------------------------- slide 20: the reverse chain on the spiral
// k: index into DATA.revT (fractional between snapshots); tr: the traced paths (0..1).
const RTRAJ = [0, 2, 3, 4];
// pts[k] at step ts[k] (descending), from step t0; op scales the whole trace (0..1); lo: the faintest opacity
function drawTrace(g, P, pts, ts, t0, op = 1, lo = 0.08) {
  if (pts.length < 2) return;
  const ink = '#3d1446', n = pts.length, CH = 5;
  for (let a = 0; a < n - 1; a += CH) {
    const b = Math.min(n - 1, a + CH), tm = (ts[a] + ts[b]) / 2, f = 1 - tm / t0;
    P.path(pts.slice(a, b + 1), { stroke: ink, 'stroke-width': 1.2, opacity: op * (lo + (0.9 - lo) * f * f), join: 'round' });
  }
  const [x0, y0] = P.px(pts[0]);
  g.el('circle', { cx: x0, cy: y0, r: 5, fill: '#fff', stroke: ink, 'stroke-width': 2, opacity: op });
  P.dot(pts[n - 1], { r: 5.5, color: ink, opacity: op });
}
// the name of the training spiral, on a short leader from its outer tip (the label key 'ts' has a white
// background in index.html's CSS)
function spiralTag(P, at = [0.6, 2.62]) {
  P.line([0.26, 2.22], [at[0] - 0.03, at[1] - 0.05], { stroke: '#666', 'stroke-width': 1.3 });
  P.label('ts', sm('training spiral', 17), at, 'l', { color: '#555', dx: 2 });
}
FIGS.rev2d = {
  size: [460, 460],
  duration: 1400,
  draw(g, p) {
    const P = g.plot(frame2d(12, 34, 410, 3.1)), K = DATA.revT.length - 1, k = clamp(p.k ?? 0, 0, K);
    const i = Math.floor(k), j = Math.min(K, i + 1), u = k - i;
    P.axes({ ticks: [], grid: 3 });
    P.cloud(DATA.data, { color: '#9a9a9a', r: 1.8, fo: 0.32 });
    P.cloud(mixPts(DATA.rev[i], DATA.rev[j], u), { color: 'pred', r: 2.3, fo: 0.5 });
    const t = DATA.revT[i] + (DATA.revT[j] - DATA.revT[i]) * u;
    const tro = p.tr ?? 1;
    if (tro > 0) RTRAJ.forEach(ix => {
      const tr = DATA.traj[ix], pts = [], ts = [];
      for (let s = 0; s < tr.length && DATA.trajT[s] >= t - 1e-6; s++) { pts.push(tr[s]); ts.push(DATA.trajT[s]); }
      if (pts.length === 1) { pts.push(tr[0]); ts.push(DATA.trajT[0]); }
      drawTrace(g, P, pts, ts, DATA.trajT[0], tro);
    });
    haloTicks(g, P);
    spiralTag(P);
    g.label('tt', `$t=${Math.round(t)}$`, [15, 14], 'l', { color: C.pred });
  }
};

// ---------------------------------------------------------------- slide 21: the generated points at t = 0
FIGS.gen2d = {
  size: [330, 330],
  draw(g, p) {
    const P = g.plot(frame2d(10, 30, 276, 3.1));
    P.axes({ ticks: [], grid: 3 });
    P.cloud(DATA.data, { color: '#9a9a9a', r: 1.6, fo: 0.32 });
    P.cloud(DATA.rev[DATA.rev.length - 1], { color: 'pred', r: 2, fo: 0.5 });
    haloTicks(g, P);
    spiralTag(P);
  }
};

// ---------------------------------------------------------------- slides 22 and 23: the learned score field
// ti: 0, 1, 2 for t = 400, 100, 10 (rounded); pk: a DATA.revT index to overlay the generated points
// (-1: none); tr: the trajectories from t = 100 down to the points' t (0..1); off: the xi = 0 inset (0..1).
const SCORE_T = [400, 100, 10];
function drawScore(g, p, F) {
  {
    const P = g.plot(frame2d(F.x0, F.y0, F.S, 2.85)), ti = clamp(Math.round(p.ti ?? 0), 0, 2), T0 = SCORE_T[ti];
    P.axes({ ticks: [], grid: 2 });
    const pk = p.pk ?? -1;
    // slide 22: the noisy points x_t of the forward chain at the same t (q_t); slide 23: the training spiral
    if (pk < 0) P.cloud(DATA.fwd[DATA.fwdT.indexOf(T0)], { color: 'teal', r: 2, fo: 0.4 });
    else P.cloud(DATA.data, { color: '#9a9a9a', r: 1.8, fo: 0.3 });
    // every arrow the same length, so its direction reads near the arms too; its length as opacity
    // (log scale within each t)
    const S = DATA.score[String(T0)], G = DATA.grid, sp = G[1] - G[0], L = 0.78 * sp;
    const lm = S.map(v => Math.log(Math.hypot(v[0], v[1]) + 1e-9)), lo = Math.min(...lm), hi = Math.max(...lm);
    S.forEach((v, k) => {
      const x = G[k % 15], y = G[Math.floor(k / 15)], m = Math.hypot(v[0], v[1]);
      if (m < 1e-9) return;
      const op = 0.3 + 0.7 * (lm[k] - lo) / (hi - lo);
      P.vec([x - v[0] / m * L / 2, y - v[1] / m * L / 2], [x + v[0] / m * L / 2, y + v[1] / m * L / 2], { color: 'brown', w: 2, head: 7, opacity: op });
    });
    if (pk >= 0) {
      const pts = DATA.rev[pk], tp = DATA.revT[pk], trv = p.tr ?? 0;
      P.cloud(pts, { color: 'pred', r: 2.4, fo: 0.55 });
      if (trv > 0) RTRAJ.forEach(ix => {
        const tr = DATA.traj[ix], pts = [], ts = [];
        DATA.trajT.forEach((tt, s) => { if (tt <= 100 && tt >= tp) { pts.push(tr[s]); ts.push(tt); } });
        drawTrace(g, P, pts, ts, 100, trv, 0.3);
      });
      g.label('tp', `<div style="font-size:18px;line-height:20px">arrows: $t=${T0}$<br>points: $t=${tp}$</div>`, [15, 2], 'tl', { color: C.ink });
    } else g.label('tp', `$t=${T0}$`, [15, 14], 'l', { color: C.brown });
    haloTicks(g, P);
    if (pk >= 0) spiralTag(P);
    if (!F.inset) return;
    // inset (slide 23's alertblock), in its own strip under the plot: the sampler with xi = 0 at every
    // step, on the faint spiral
    const off = p.off ?? 0, y = F.y0 + F.S + 22;
    g.group({ opacity: off }, () => {
      g.el('rect', { x: F.x0, y, width: F.S, height: 96, rx: 6, fill: '#fff', stroke: '#999', 'stroke-width': 1.2 });
      const Q = g.plot(box2d(F.x0 + 8, y + 6, 84, 84, -2.3, 2.3, -2.2, 2.4));
      Q.cloud(DATA.data, { color: '#9a9a9a', r: 1, fo: 0.35 });
      Q.cloud(DATA.off, { color: 'pred', r: 1.3, fo: 0.6 });
      const [cx, cy] = Q.px([0.574, -0.211]);
      g.el('circle', { cx, cy, r: 7, fill: 'none', stroke: C.pred, 'stroke-width': 1.6 });
    });
    g.label('of', `<div style="font-size:15px;line-height:19px">$\\xi=0$ at every step, from the same<br>1,000 starting points at $t=1000$:<br>all end within 0.06 of one spot</div>`,
      [F.x0 + 104, y + 10], 'tl', { color: C.pred, opacity: off });
  }
}
FIGS.score2d = { size: [470, 470], draw: (g, p) => drawScore(g, p, { x0: 12, y0: 36, S: 424 }) };
FIGS.score2dOff = { size: [400, 510], draw: (g, p) => drawScore(g, p, { x0: 10, y0: 34, S: 354, inset: true }) };

// ---------------------------------------------------------------- slides 26 and 27: timelines
// To scale. An item is a flag: a stem from each of its dates on the axis to the label's near edge
// (joined by a bar when there are two dates), running on along the label's side, left of a label
// that begins at the stem or (right: true) right of one that ends at it. lv sets the label's
// level: A and B above the axis (A farther), C and D below (D farther). Levels are chosen so that
// no stem crosses another item's label. st: the build step that shows the item.
const TL_LV = { A: [-1, 100], B: [-1, 195], C: [1, 245], D: [1, 330] }, TL_LH = 20, TL_W = 320;
function timeline(g, p, o) {
  const X = y => o.x0 + (y - o.y0) * o.k, Y = o.axisY;
  g.arrow([X(o.y0) - 20, Y], [X(o.y1) + 24, Y], { color: '#666', w: 2 });
  const years = [];
  for (let y = Math.ceil(o.y0); y <= o.y1; y++) {
    g.line([X(y), Y - 5], [X(y), Y + 5], { stroke: '#666', 'stroke-width': 1.5 });
    years.push(y);
  }
  const dots = [];   // one dot for two items on (nearly) the same date
  o.items.forEach(it => {
    const xs = it.at.map(X), [dir, near] = TL_LV[it.lv], col = FAM[it.fam], op = clamp((p.st ?? 9) - (it.st ?? 0) + 1);
    const n = it.s.split('<br>').length, far = near + dir * (4 + n * TL_LH + 2), ax = it.right ? xs[xs.length - 1] : xs[0];
    g.group({ opacity: op }, () => {
      xs.forEach(x => g.line([x, Y + dir * 7], [x, near], { stroke: col, 'stroke-width': 1.6 }));
      if (xs.length > 1) g.line([xs[0], near], [xs[xs.length - 1], near], { stroke: col, 'stroke-width': 1.6 });
      g.line([ax, near], [ax, far], { stroke: col, 'stroke-width': 1.6 });
      xs.forEach(x => { if (dots.some(d => Math.abs(d - x) < 8)) return; dots.push(x);
        g.el('circle', { cx: x, cy: Y, r: 6, fill: col, stroke: '#fff', 'stroke-width': 1.5 }); });
    });
    const box = `font-size:16px;line-height:${TL_LH}px` + (it.right ? `;width:${TL_W}px;text-align:right` : '');
    g.label(it.key, `<div style="${box}">${it.s}</div>`, [it.right ? ax - 6 - TL_W : ax + 6, near + dir * 4],
      dir < 0 ? 'bl' : 'tl', { color: col, opacity: op });
  });
  // each year's number centred under its tick, on a white patch that a stem passing there runs behind
  years.forEach(y => {
    g.el('rect', { x: X(y) - 19, y: Y + 9, width: 38, height: 17, fill: '#fff' });
    const e = g.el('text', { x: X(y), y: Y + 22, 'text-anchor': 'middle', 'font-size': 15, fill: '#666' });
    if (e.textContent !== String(y)) e.textContent = y;
  });
}
FIGS.tl1 = {
  size: [1200, 430],
  draw(g, p) {
    timeline(g, p, { x0: 40, y0: 2013.5, y1: 2021, k: 150, axisY: 215, items: [
      { key: 'vae', at: [2013.96], lv: 'A', st: 1, fam: 'vae', s: '<b>Dec 2013</b> VAE (Kingma and Welling):<br>a reparameterized ELBO<br>and a learned encoder' },
      { key: 'gan', at: [2014.46], lv: 'D', st: 1, fam: 'gan', s: '<b>Jun 2014</b> GAN (Goodfellow et al.):<br>a generator trained against<br>a discriminator' },
      { key: 'dif', at: [2015.21], lv: 'B', st: 2, fam: 'diff', s: '<b>Mar 2015</b> diffusion (Sohl-Dickstein et al.):<br>destroy structure by a forward<br>diffusion, learn the reverse' },
      { key: 'pix', at: [2016.04], lv: 'C', st: 2, fam: 'ar', s: '<b>Jan 2016</b> PixelRNN (van den Oord et al.):<br>pixels predicted one at a time' },
      { key: 'vq', at: [2017.87], lv: 'B', st: 2, fam: 'vae', s: '<b>Nov 2017</b> VQ-VAE (van den Oord,<br>Vinyals and Kavukcuoglu):<br>discrete latent codes and a learned<br>autoregressive prior; high-quality<br>images from a VAE' },
      { key: 'sc', at: [2019.54], lv: 'A', st: 3, fam: 'diff', s: '<b>Jul 2019</b> score-based models<br>(Song and Ermon): Langevin<br>dynamics with scores estimated<br>by score matching' },
      { key: 'dd', at: [2020.46], lv: 'C', st: 3, fam: 'diff', right: true, s: '<b>Jun 2020</b> DDPM (Ho, Jain and Abbeel):<br>FID 3.17 on unconditional CIFAR-10,<br>against 3.26 for StyleGAN2 + ADA, the<br>best unconditional GAN in Ho et al.\'s table' },
      { key: 'di', at: [2020.79], lv: 'D', st: 3, fam: 'diff', right: true, s: '<b>Oct 2020</b> DDIM (Song, Meng and Ermon):<br>FID 4.16 in 100 steps on CIFAR-10,<br>against 3.17 for DDPM\'s 1,000' }
    ] });
  }
};
FIGS.tl2 = {
  size: [1200, 430],
  draw(g, p) {
    timeline(g, p, { x0: 40, y0: 2021, y1: 2024.5, k: 310, axisY: 215, items: [
      { key: 'de', at: [2021.12], lv: 'A', st: 1, fam: 'ar', s: '<b>Feb 2021</b> DALL·E (Ramesh et al.):<br>a transformer models text and<br>image tokens as one stream' },
      { key: 'dn', at: [2021.37], lv: 'D', st: 1, fam: 'diff', s: '<b>May 2021</b> diffusion beats GANs<br>(Dhariwal and Nichol): FID 4.59 with<br>classifier guidance, against 6.95 for<br>BigGAN-deep, on ImageNet 256 × 256' },
      { key: 'ld', at: [2021.96], lv: 'B', st: 2, fam: 'diff', right: true, s: '<b>Dec 2021</b> latent diffusion<br>(Rombach et al.): diffusion on<br>an autoencoder\'s latent vectors,<br>cross-attention for text' },
      { key: 'cf', at: [2022.54], lv: 'C', st: 2, fam: 'diff', right: true, s: '<b>Jul 2022</b> classifier-free guidance<br>(Ho and Salimans; workshop<br>version Dec 2021)' },
      { key: 'd2', at: [2022.29, 2022.37], lv: 'A', st: 2, fam: 'diff', s: '<b>Apr, May 2022</b> DALL·E 2<br>and Imagen: text-to-image<br>diffusion' },
      { key: 'rf', at: [2022.71, 2022.79], lv: 'B', st: 3, fam: 'flow', s: '<b>Sep, Oct 2022</b> rectified flow (Liu, Gong and Liu),<br>flow matching (Lipman et al.): learned velocity<br>fields along paths from noise to data' },
      { key: 'dt', at: [2022.96], lv: 'C', st: 3, fam: 'diff', s: '<b>Dec 2022</b> DiT (Peebles and Xie):<br>a transformer backbone; FID falls<br>as compute grows; 2.27 on<br>ImageNet 256 × 256' },
      { key: 'es', at: [2024.21], lv: 'A', st: 3, fam: 'flow', right: true, s: '<b>Mar 2024</b> rectified-flow<br>transformers for text<br>to image (Esser et al.)' }
    ] });
  }
};

// ---------------------------------------------------------------- slide 28: latent diffusion
// st: 1 the training row, 2 also the generation row.
const GRIDV = (() => { const r = mulberry32(71), v = []; for (let i = 0; i < 40; i++) v.push(r()); return v; })();
function latentGrid(g, x, y, noise, op, key) {
  const cw = 14, r = mulberry32(noise ? 9 : 3);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
    const v = noise ? r() : GRIDV[i * 5 + j];
    g.el('rect', { x: x + i * cw, y: y + j * cw, width: cw - 1, height: cw - 1, fill: noise ? `hsl(0,0%,${25 + 60 * v}%)` : `hsl(${200 + 80 * v},40%,${45 + 30 * v}%)`, opacity: op });
  }
  g.el('rect', { x: x - 2, y: y - 2, width: 8 * cw + 3, height: 5 * cw + 3, fill: 'none', stroke: '#777', 'stroke-width': 1.2, opacity: op });
}
FIGS.ldm = {
  size: [1200, 330],
  draw(g, p) {
    const st = p.st ?? 2, o1 = clamp(st), o2 = clamp(st - 1), y1 = 40, y2 = 200;
    const A = (a, b, col, op, s, key, below) => {
      g.group({ opacity: op }, () => g.arrow(a, b, { color: col, w: 2.5, head: 11 }));
      if (s) g.label(key, sm(s, 18), [(a[0] + b[0]) / 2, a[1] + (below ? 10 : -8)], below ? 't' : 'b', { color: col, opacity: op });
    };
    // training: image -> encoder -> latent vector -> forward chain -> noise
    g.el('image', { href: 'img/sd_pick3.jpg', x: 30, y: y1, width: 80, height: 80, opacity: o1 });
    g.label('im1', sm('image $x$', 17), [70, y1 + 84], 't', { color: '#444', opacity: o1 });
    A([136, y1 + 40], [176, y1 + 40], '#777', o1);
    g.el('path', { d: `M180,${y1 - 6} L260,${y1 + 14} L260,${y1 + 66} L180,${y1 + 86} Z`, fill: C.teal, 'fill-opacity': 0.12, stroke: C.teal, 'stroke-width': 2.5, opacity: o1 });
    g.label('enc', sm('encoder', 18), [220, y1 + 40], 'c', { color: C.teal, opacity: o1 });
    A([266, y1 + 40], [306, y1 + 40], '#777', o1);
    latentGrid(g, 312, y1 + 6, false, o1);
    g.label('z0a', sm('latent vector $z_0$', 17), [368, y1 + 84], 't', { color: '#444', opacity: o1 });
    A([440, y1 + 40], [700, y1 + 40], C.teal, o1, 'forward chain: add noise', 'fwa');
    latentGrid(g, 706, y1 + 6, true, o1);
    g.label('zTa', sm('$z_T$', 17), [762, y1 + 84], 't', { color: '#444', opacity: o1 });
    g.label('trn', sm('<b>training:</b> the noise predictor<br>learns on noisy latent vectors $z_t$, as on<br>slide 19', 18), [850, y1 + 40], 'l', { color: '#333', opacity: o1 });
    // generation: noise -> reverse chain -> latent vector -> decoder -> image
    latentGrid(g, 312, y2 + 6, true, o2);
    g.label('zTb', sm('$z_T\\sim\\mathcal N(0,I)$', 17), [368, y2 + 84], 't', { color: C.prior, opacity: o2 });
    A([440, y2 + 40], [700, y2 + 40], C.pred, o2, 'reverse chain $p_\\theta$: denoise', 'rva');
    latentGrid(g, 706, y2 + 6, false, o2);
    g.label('z0b', sm('new latent vector $z_0$', 17), [762, y2 + 84], 't', { color: '#444', opacity: o2 });
    A([830, y2 + 40], [870, y2 + 40], '#777', o2);
    g.el('path', { d: `M874,${y2 + 14} L954,${y2 - 6} L954,${y2 + 86} L874,${y2 + 66} Z`, fill: C.pred, 'fill-opacity': 0.12, stroke: C.pred, 'stroke-width': 2.5, opacity: o2 });
    g.label('dec', sm('decoder', 18), [914, y2 + 40], 'c', { color: C.pred, opacity: o2 });
    A([960, y2 + 40], [1000, y2 + 40], '#777', o2);
    g.el('image', { href: 'img/sd_fox.jpg', x: 1006, y: y2, width: 80, height: 80, opacity: o2 });
    g.label('im2', sm('new image', 17), [1046, y2 + 84], 't', { color: '#444', opacity: o2 });
    g.label('gen', sm('<b>generation</b>', 18), [10, y2 + 40], 'l', { color: '#333', opacity: o2 });
  }
};

// ---------------------------------------------------------------- slide 29: cross-attention inside the noise predictor
FIGS.xattn = {
  size: [500, 470],
  draw(g, p) {
    const box = (x, y, w, h, col, fo = 0.08, dash) => g.el('rect', { x, y, width: w, height: h, rx: 10, fill: col, 'fill-opacity': fo,
      stroke: col, 'stroke-width': 2.2, 'stroke-dasharray': dash || null });
    // the prompt and the text encoder
    const words = ['a', 'red', 'fox', 'reading', 'a', 'book', 'by', 'lamplight'];   // slide 2's prompt, shortened
    let x = 8;
    words.forEach((w, k) => {
      const ww = 12 + 9 * w.length;
      g.el('rect', { x, y: 8, width: ww, height: 30, rx: 6, fill: '#f1f1f1', stroke: '#888', 'stroke-width': 1.2 });
      g.label('w' + k, sm(w, 16), [x + ww / 2, 23], 'c', { color: '#333' });
      x += ww + 6;
    });
    g.label('pr', sm('prompt', 16), [x + 2, 23], 'l', { color: '#666' });
    g.arrow([200, 42], [200, 64], { color: '#666', w: 2 });
    box(40, 68, 320, 46, C.ink, 0.04);
    g.label('te', sm('transformer text encoder', 18), [200, 91], 'c', { color: C.ink });
    // token vectors
    for (let k = 0; k < 8; k++) g.el('rect', { x: 84 + k * 30, y: 130, width: 22, height: 22, rx: 4, fill: C.ink, 'fill-opacity': 0.55 });
    g.label('tv', sm('token vectors $c$', 17), [324, 141], 'l', { color: '#333' });
    // the noise predictor
    box(14, 176, 470, 280, C.pred, 0.05, '8 5');
    g.label('np', sm('noise predictor $\\eps_\\theta(x_t,t,c)$', 17), [262, 198], 'l', { color: C.pred });   // right of where the keys and values enter
    g.el('image', { href: 'img/fox_noisy.png', x: 30, y: 300, width: 76, height: 76, style: 'image-rendering:pixelated' });
    g.label('xt', sm('$x_t$', 18), [68, 382], 't', { color: '#333' });
    g.arrow([110, 338], [140, 338], { color: '#666', w: 2 });
    for (let k = 0; k < 4; k++) g.el('rect', { x: 146, y: 290 + k * 22, width: 40, height: 18, rx: 4, fill: C.pred, 'fill-opacity': 0.45 });
    g.label('if', sm('image<br>features', 16), [166, 384], 't', { color: C.pred });
    // ca: the cross-attention box, its two input arrows, its output and their labels (0..1)
    const ca = clamp(p.ca ?? 1);
    g.group({ opacity: ca }, () => {
      g.arrow([190, 338], [244, 338], { color: C.pred, w: 2.2 });
      box(250, 296, 120, 84, C.rose, 0.1);
      g.el('path', { d: 'M190,158 C190,240 300,230 310,292', fill: 'none', stroke: C.ink, 'stroke-width': 2.2 });
      g.el('path', { d: arrowHeadD(306, 270, 310, 292, 10), fill: C.ink });
      g.arrow([372, 338], [392, 338], { color: C.pred, w: 2.2 });
    });
    g.label('qq', sm('queries', 16), [217, 332], 'b', { color: C.pred, opacity: ca });
    g.label('ca', sm('cross-<br>attention', 18), [310, 338], 'c', { color: C.rose, opacity: ca });
    g.label('kv', sm('keys, values', 16), [212, 222], 'r', { color: C.ink, opacity: ca });   // left of the arrow
    g.label('out', sm('$\\eps_\\theta(x_t,t,c)$', 17), [396, 338], 'l', { color: C.pred, opacity: ca });
  }
};

// ---------------------------------------------------------------- slide 30: classifier-free guidance on a 1-D toy
// Three classes N(m, 0.6^2), m = -2, 0, 2, equal weights; c is the class at +2.  w: the guidance weight.
const CFG_M = [-2, 0, 2], CFG_V = 0.36;
const cfgPx = x => CFG_M.reduce((s, m) => s + phi(x, m, CFG_V), 0) / 3;
const cfgPc = x => phi(x, 2, CFG_V);
const CFG_CACHE = {};
function cfgTilt(w) {
  const key = w.toFixed(3);
  if (CFG_CACHE[key]) return CFG_CACHE[key];
  const xs = [], fs = [];
  for (let i = 0; i <= 2200; i++) { const x = -5 + 11 * i / 2200; xs.push(x); fs.push(Math.exp((1 + w) * Math.log(cfgPc(x)) - w * Math.log(cfgPx(x)))); }
  const dx = 11 / 2200, Z = fs.reduce((a, b) => a + b, 0) * dx;
  const f = fs.map(v => v / Z), mean = f.reduce((s, v, i) => s + v * xs[i], 0) * dx;
  const sd = Math.sqrt(f.reduce((s, v, i) => s + v * (xs[i] - mean) ** 2, 0) * dx);
  return (CFG_CACHE[key] = { f: x => f[clamp(Math.round((x + 5) / dx), 0, 2200)], mean, sd });
}
FIGS.cfg = {
  size: [470, 400],
  draw(g, p) {
    const w = Math.max(0, p.w ?? 0), tl = clamp(p.tl ?? 1), B = box2d(16, 56, 430, 266, -4.4, 4.6, 0, 0.92), P = g.plot(B), T = cfgTilt(w);
    P.line([-4.4, 0], [4.6, 0], { stroke: C.axis, 'stroke-width': 1.5 });
    P.curve(cfgPx, { color: 'prior', w: 2.5, dash: '7 5' });
    P.density(cfgPc, { color: 'post', w: 2.5, fo: 0.1 });
    g.group({ opacity: tl }, () => P.density(T.f, { color: 'pred', w: 3.5, fo: 0.16 }));   // tl: the tilted density and its readout
    CFG_M.forEach((m, k) => P.text([m, 0], ['class 1', 'class 2', 'class 3 = c'][k], { dy: 22, size: 16, color: '#555' }));
    P.label('px', sm('$p(x)$', 19), [-2, cfgPx(-2)], 'b', { color: C.prior, dy: -4 });
    P.label('pc', sm('$p(x\\mid c)$', 19), [2.9, cfgPc(2.9)], 'bl', { color: C.post, dx: 6 });
    P.label('pt', sm('$p(x\\mid c)^{1+w}\\,p(x)^{-w}$,<br>normalized', 18), [1.5, T.f(1.5)], 'br', { color: C.pred, dx: -6, opacity: tl });
    g.label('ro', `$w=${fmt(w, 1)}$: mean ${T.mean.toFixed(2)}, standard deviation ${T.sd.toFixed(2)}`, [20, 20], 'l', { color: C.pred, opacity: tl });
  }
};

// ---------------------------------------------------------------- icons: the four families (slide 25), the three advances (slide 31), the summary
const ink = '#444';
const iconBox = (svg, x, y, w, h, col, label) => {
  el(svg, 'rect', { x, y, width: w, height: h, rx: 6, fill: col, 'fill-opacity': 0.12, stroke: col, 'stroke-width': 1.8 });
  if (label) el(svg, 'text', { x: x + w / 2, y: y + h / 2 + 5, 'text-anchor': 'middle', 'font-size': 14, fill: col }).textContent = label;
};
const iconArrow = (svg, x1, y1, x2, y2, col = ink) => { el(svg, 'line', { x1, y1, x2, y2, stroke: col, 'stroke-width': 1.8 }); el(svg, 'path', { d: arrowHeadD(x1, y1, x2, y2, 8), fill: col }); };
const noiseSq = (svg, x, y, s, seed) => { const r = mulberry32(seed), n = 5, c = s / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) el(svg, 'rect', { x: x + i * c, y: y + j * c, width: c, height: c, fill: `hsl(0,0%,${30 + 55 * r()}%)` }); };
const imgSq = (svg, x, y, s) => { el(svg, 'rect', { x, y, width: s, height: s, fill: '#fff', stroke: ink, 'stroke-width': 1.5 });
  el(svg, 'path', { d: `M${x + s * 0.3},${y + s * 0.25} Q${x + s * 0.75},${y + s * 0.2} ${x + s * 0.5},${y + s * 0.5} Q${x + s * 0.8},${y + s * 0.75} ${x + s * 0.3},${y + s * 0.78}`,
    fill: 'none', stroke: ink, 'stroke-width': 2.2, 'stroke-linecap': 'round' }); };
Object.assign(ICONS, {
  famAR(svg) {   // pixels filled one at a time, in raster order
    const c = 15, col = FAM.ar;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
      const k = j * 6 + i, done = k < 15;
      el(svg, 'rect', { x: 40 + i * c, y: 8 + j * c, width: c - 2, height: c - 2, fill: done ? col : '#fff', 'fill-opacity': done ? 0.55 : 1, stroke: k === 15 ? col : '#bbb', 'stroke-width': k === 15 ? 2.5 : 1 });
    }
  },
  famVAE(svg) { const col = FAM.vae; el(svg, 'circle', { cx: 30, cy: 38, r: 13, fill: '#fff', stroke: C.prior, 'stroke-width': 2 });
    el(svg, 'text', { x: 30, y: 43, 'text-anchor': 'middle', 'font-size': 15, 'font-style': 'italic', fill: C.prior }).textContent = 'z';
    iconArrow(svg, 45, 38, 70, 38); iconBox(svg, 74, 22, 70, 32, C.pred, 'decoder'); iconArrow(svg, 146, 38, 170, 38); imgSq(svg, 174, 20, 36); },
  famGAN(svg) { noiseSq(svg, 8, 24, 28, 5); iconArrow(svg, 38, 38, 54, 38); iconBox(svg, 56, 22, 32, 32, FAM.gan, 'G');
    iconArrow(svg, 90, 38, 106, 38); imgSq(svg, 108, 22, 32); iconArrow(svg, 142, 38, 158, 38); iconBox(svg, 160, 22, 32, 32, ink, 'D');
    el(svg, 'text', { x: 196, y: 34, 'font-size': 12, fill: ink }).textContent = 'real?'; },
  famDiff(svg) { noiseSq(svg, 8, 22, 32, 7); [0, 1, 2].forEach(k => iconArrow(svg, 44 + k * 52, 38, 84 + k * 52, 38, FAM.diff));
    el(svg, 'text', { x: 116, y: 30, 'text-anchor': 'middle', 'font-size': 13, fill: FAM.diff }).textContent = 'denoise, many steps';
    imgSq(svg, 200, 22, 32); },
  ddim(svg) {   // a chain of 1000 steps above, a few long jumps below
    for (let k = 0; k < 12; k++) el(svg, 'circle', { cx: 14 + k * 17, cy: 16, r: 3, fill: C.pred });
    el(svg, 'line', { x1: 14, y1: 16, x2: 201, y2: 16, stroke: C.pred, 'stroke-width': 1.2 });
    [14, 76, 139, 201].forEach(x => el(svg, 'circle', { cx: x, cy: 50, r: 5, fill: C.pred }));
    [[14, 76], [76, 139], [139, 201]].forEach(([a, b]) => el(svg, 'path', { d: `M${a},50 Q${(a + b) / 2},30 ${b},50`, fill: 'none', stroke: C.pred, 'stroke-width': 2 })); },
  dit(svg) { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) el(svg, 'rect', { x: 8 + i * 12, y: 12 + j * 12, width: 10, height: 10, fill: C.pred, 'fill-opacity': 0.3 + 0.15 * ((i + j) % 3) });
    iconArrow(svg, 60, 30, 84, 30); iconBox(svg, 88, 12, 110, 36, ink, 'transformer'); },
  rflow(svg) { noiseSq(svg, 6, 6, 26, 11); imgSq(svg, 182, 30, 28);
    el(svg, 'path', { d: 'M32,20 C80,70 120,-10 182,44', fill: 'none', stroke: '#aaa', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' });
    el(svg, 'line', { x1: 32, y1: 20, x2: 180, y2: 44, stroke: FAM.flow, 'stroke-width': 2.6 });
    el(svg, 'path', { d: arrowHeadD(32, 20, 181, 44, 9), fill: FAM.flow }); },
  sumFwd(svg) {   // a digit through fixed noising steps to noise
    imgSq(svg, 2, 20, 24);
    [0, 1, 2].forEach(k => { const x1 = 30 + k * 22, x2 = 50 + k * 22;
      el(svg, 'path', { d: `M${x1},30 Q${(x1 + x2) / 2},18 ${x2},30`, fill: 'none', stroke: C.teal, 'stroke-width': 1.8 });
      el(svg, 'path', { d: arrowHeadD((x1 + x2) / 2 + 4, 23, x2, 30, 6), fill: C.teal }); });
    noiseSq(svg, 98, 20, 24, 3); },
  sumELBO(svg) {   // forward and reverse chains, one reverse step singled out as a KL term
    const xs = [12, 46, 80, 114], y = 32;
    for (let k = 0; k < 3; k++) {
      const a = xs[k] + 9, b = xs[k + 1] - 9, m = (a + b) / 2;
      if (k === 1) el(svg, 'path', { d: `M${b},${y + 4} Q${m},${y + 20} ${a},${y + 4}`, fill: 'none', stroke: C.rose, 'stroke-width': 9, 'stroke-opacity': 0.25, 'stroke-linecap': 'round' });
      el(svg, 'path', { d: `M${a},${y - 4} Q${m},${y - 20} ${b},${y - 4}`, fill: 'none', stroke: C.teal, 'stroke-width': 1.8 });
      el(svg, 'path', { d: `M${b},${y + 4} Q${m},${y + 20} ${a},${y + 4}`, fill: 'none', stroke: C.pred, 'stroke-width': 1.8 });
    }
    xs.forEach((x, k) => el(svg, 'circle', { cx: x, cy: y, r: 8, fill: '#fff', stroke: k === 0 ? C.like : k === 3 ? C.prior : '#666', 'stroke-width': 2 })); },
  sumScore(svg) {   // score arrows pointing to an arm of the data
    el(svg, 'path', { d: 'M14,52 Q64,2 116,40', fill: 'none', stroke: '#9a9a9a', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-opacity': 0.6 });
    [[20, 14, 30, 30], [52, 6, 56, 20], [96, 10, 92, 24], [40, 58, 38, 42], [78, 56, 76, 40], [112, 60, 112, 48]].forEach(([x1, y1, x2, y2]) => iconArrow(svg, x1, y1, x2, y2, C.brown)); },
  sumT2I(svg) {   // prompt tokens, read by the noise predictor, to an image
    for (let k = 0; k < 3; k++) el(svg, 'rect', { x: 2, y: 14 + k * 13, width: 18, height: 10, rx: 2, fill: C.ink, 'fill-opacity': 0.5 });
    iconArrow(svg, 24, 32, 38, 32); iconBox(svg, 40, 18, 46, 28, C.pred, '');
    noiseSq(svg, 49, 23, 18, 9); iconArrow(svg, 88, 32, 100, 32); imgSq(svg, 102, 20, 24); }
});
