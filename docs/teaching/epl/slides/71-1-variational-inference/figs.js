// Figures of the variational inference deck (Part 8, lecture 1, Dec 1 2026).  Each FIGS entry
// draws from one parameter object (see ../shared/deck.js).  The numbers come from data.js, which
// make_data.py writes from chat_files/part8-deck-scripts/out/ (NUMBERS.md there says how each was
// computed); the smiley, its scratch noise and ICM are ported from ../40-1-graphical-models/figs.js
// so that slide 26's pictures match Ch. 8's, and CAVI on it is computed here.

Object.assign(MACROS, {
  '\\cL': '\\mathcal{L}', '\\cD': '\\mathcal{D}', '\\cQ': '\\mathcal{Q}', '\\bbR': '\\mathbb{R}',
  '\\KL': 'D_{\\mathrm{KL}}', '\\Ber': '\\operatorname{Ber}', '\\Gam': '\\operatorname{Gamma}',
  '\\diag': '\\operatorname{diag}', '\\sign': '\\operatorname{sign}', '\\ceq': '\\overset{c}{=}',
  // role colours (## is a literal # inside a KaTeX macro)
  '\\cpr': '\\textcolor{##2354A8}{#1}', '\\clk': '\\textcolor{##008000}{#1}', '\\cpo': '\\textcolor{##B30000}{#1}',
  '\\cpd': '\\textcolor{##762A83}{#1}', '\\cro': '\\textcolor{##B33362}{#1}', '\\cte': '\\textcolor{##087F80}{#1}',
  '\\col': '\\textcolor{##7D7D00}{#1}', '\\cvi': '\\textcolor{##6C4AB3}{#1}',
  // computability: green can be computed, red cannot; data blue (the prior's blue, \cpr)
  '\\cyes': '\\textcolor{##008000}{#1}', '\\cno': '\\textcolor{##B30000}{#1}', '\\cdat': '\\textcolor{##2354A8}{#1}'
});
C.data = '#2354A8';     // observed data, in the prior's blue
C.olive = '#7D7D00';    // the second fit when two are compared (the KL(p||q) fit): a non-role hue
C.violet = '#6C4AB3';   // a KL divergence between q and p, its gap and its integrands; between red p and teal q

// ---------------------------------------------------------------- shared pieces
const neg = s => String(s).replace(/^-/, '−');
const fx = (v, d) => neg((Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d));
const sm = (t, px = 20) => `<span style="font-size:${px}px">${t}</span>`;
const span = (t, c) => `<span style="color:${colorOf(c)}">${t}</span>`;
const npdf = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
// A label beside the edge p -> q, t of the way along it, on the left of someone walking from p to
// q (left = true) or on the right, off px clear of it (house rule: values on the left, derivatives
// on the right).
function edgeLab(g, key, s, p, q, t, left, off, st) {
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
  let nx = dy / len, ny = -dx / len;            // the walker's left, in screen coordinates
  if (!left) { nx = -nx; ny = -ny; }
  const x = p[0] + dx * t + nx * off, y = p[1] + dy * t + ny * off;
  const anchor = Math.abs(ny) >= Math.abs(nx) ? (ny < 0 ? 'b' : 't') : (nx < 0 ? 'r' : 'l');
  g.label(key, s, [x, y], anchor, st);
}
// A trapezoid for a network, centred at (cx, cy): left and right heights hl and hr, width w.
function trap(g, cx, cy, w, hl, hr, color, st = {}) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  return g.path([[x0, cy - hl / 2], [x1, cy - hr / 2], [x1, cy + hr / 2], [x0, cy + hl / 2]],
    Object.assign({ close: true, stroke: color, w: 2.5, fill: color, fo: 0.12, join: 'round' }, st));
}
// the same, standing: top and bottom widths wt and wb, height h
function trapV(g, cx, cy, h, wt, wb, color, st = {}) {
  const y0 = cy - h / 2, y1 = cy + h / 2;
  return g.path([[cx - wt / 2, y0], [cx + wt / 2, y0], [cx + wb / 2, y1], [cx - wb / 2, y1]],
    Object.assign({ close: true, stroke: color, w: 2.5, fill: color, fo: 0.12, join: 'round' }, st));
}
const img = (g, href, x, y, w, h, st = {}) => {
  g.el('image', Object.assign({ href, x, y, width: w, height: h, preserveAspectRatio: 'none', style: 'image-rendering:pixelated' }, st));
  return g.el('rect', { x, y, width: w, height: h, fill: 'none', stroke: '#888', 'stroke-width': 1, opacity: st.opacity ?? 1 });
};

// ---------------------------------------------------------------- slide 5: EM on the ELBO
// EM run on a model small enough to compute every quantity: z ~ N(theta, 1), x | z ~ N(z, 1), x = 2,
// theta^(0) = -2.  The posterior is N((theta + x)/2, 1/2), the M-step sets theta to the mean of q, and
// ln p(x; theta) = ln p(x; theta*) - (x - theta)^2/4 with theta* = x.  The starting q is N(-1.5, 0.4^2).
// States k = 0..6: the start, then the E-step and the M-step in turn, up to theta^(3).  s = 0, 1, 2 are
// states 0, 1, 2; s from 2 to 3 runs states 2 to 6.  Top: q and the posterior in the current state.
// Bottom: one bar per state reached, each as long as ln p(x; theta*), measured from 9 below it (a
// schematic: no axis), and filled up to ln p(x; theta^(t)) with L (teal) and the gap (violet).
FIGS.elboBar = { size: [500, 392],
  duration: (a, b) => Math.max(a.s ?? 0, b.s ?? 0) > 2.01 ? 3400 : 900,
  draw(g, p) {
  const s = clamp(p.s ?? 0, 0, 3), K = s <= 2 ? s : 2 + 4 * (s - 2);
  const X = 2, PV = 0.5, PS = Math.sqrt(PV), TH = [-2, 0, 1, 1.5];
  const th = k => TH[Math.floor(k / 2)], pmOf = k => (th(k) + X) / 2;
  const qOf = k => k === 0 ? [-1.5, 0.4] : [(TH[Math.floor((k - 1) / 2)] + X) / 2, PS];
  const kl = (m1, s1, m2) => Math.log(PS / s1) + (s1 * s1 + (m1 - m2) ** 2) / (2 * PV) - 0.5;
  const lp = k => -((X - th(k)) ** 2) / 4;          // ln p(x; theta) - ln p(x; theta*)
  const k0 = Math.min(5, Math.floor(K)), f = K - k0, k1 = k0 + 1, kk = f > 0.97 ? k1 : k0;
  const pm = lerp(pmOf(k0), pmOf(k1), f), m = lerp(qOf(k0)[0], qOf(k1)[0], f), sd = lerp(qOf(k0)[1], qOf(k1)[1], f);
  // top: the densities
  const B = box2d(20, 8, 440, 118, -3, 4.2, 0, 1.08), P = g.plot(B);
  g.arrow([B.X(-3), B.Y(0)], [B.X(4.2) + 14, B.Y(0)]);
  g.label('zx', '$z$', [B.X(4.2) + 20, B.Y(0)], 'l', { color: '#444' });
  P.density(z => npdf(z, pm, PS), { color: 'post' });
  const eq = Math.abs(m - pm) < 0.03 && Math.abs(sd - PS) < 0.01;
  P.density(z => npdf(z, m, sd), { color: 'teal', dash: eq ? '10 8' : null, fo: eq ? 0 : 0.18 });
  P.label('lp', sm(`$p(z\\mid x;\\theta^{(${Math.floor(kk / 2)})})$`, 21), [pm + 0.55, npdf(pm, pm, PS) * 0.92], 'l', { color: 'post' });
  P.label('lq', sm(kk === 0 ? '$q(z)$' : `$q^{(${Math.floor((kk - 1) / 2)})}(z)$`, 21), [m - 0.55, npdf(m, m, sd) * 0.92], 'r', { color: 'teal' });
  // bottom: one bar per state
  const X0 = 118, W = 362, Y0 = 180, h = 20, px = v => X0 + W * (v + 9) / 9;
  g.path([[X0, Y0 - 6], [X0, Y0 - 14], [X0 + W, Y0 - 14], [X0 + W, Y0 - 6]], { stroke: '#444', w: 1.5 });
  g.label('lt', sm('$\\ln p(\\cdat{x};\\theta^*)$', 21), [X0 + W / 2, Y0 - 18], 'b');
  for (let j = 0; j <= 6; j++) {
    const op = j === 0 ? 1 : clamp(K - (j - 1));
    if (op <= 0) continue;
    const y = Y0 + 30 * j, [qm, qs] = qOf(j), gap = kl(qm, qs, pmOf(j)), xp = px(lp(j)), xl = px(lp(j) - gap);
    g.el('rect', { x: X0, y, width: W, height: h, fill: '#fff', stroke: '#999', 'stroke-width': 1.2, opacity: op });
    g.el('rect', { x: X0, y, width: xl - X0, height: h, fill: C.teal, 'fill-opacity': 0.75, opacity: op });
    if (xp - xl > 0.3) g.el('rect', { x: xl, y, width: xp - xl, height: h, fill: C.violet, 'fill-opacity': 0.75, opacity: op });
    const name = j === 0 ? 'start, $\\theta^{(0)}$' : j % 2 ? 'E-step' : `M-step, $\\theta^{(${j / 2})}$`;
    g.label('r' + j, sm(name, 17), [X0 - 8, y + h / 2], 'r', { color: '#333', opacity: op });
    if (j === 0) {
      [['ELBO', (X0 + xl) / 2], ['gap', (xl + xp) / 2]].forEach(([t, x]) => {
        g.el('text', { x, y: y + h / 2 + 1, fill: '#fff', 'font-size': 15, 'font-weight': 600,
          'text-anchor': 'middle', 'dominant-baseline': 'middle' }).textContent = t; });
    }
  }
} };

// ---------------------------------------------------------------- slide 8: inference as optimization
// A schematic: the family Q as a region of the space of distributions, the posterior outside it, an
// optimization path from a starting q to the member q* nearest the posterior (path: 0 -> 1).
FIGS.qspace = { size: [440, 300], draw(g, p) {
  const t = clamp(p.path ?? 0);
  g.el('rect', { x: 3, y: 3, width: 434, height: 294, rx: 14, fill: '#f8f8f8', stroke: '#bbb', 'stroke-width': 1.5 });
  g.label('sp', sm('space of distributions', 18), [18, 14], 'tl', { color: '#666' });
  const cx = 160, cy = 172;
  const pts = Array.from({ length: 121 }, (_, k) => { const th = 2 * Math.PI * k / 120;
    return [cx + Math.cos(th) * (100 + 14 * Math.sin(2 * th) + 8 * Math.cos(3 * th)), cy + Math.sin(th) * (80 + 10 * Math.cos(2 * th))]; });
  g.path(pts, { close: true, stroke: C.teal, w: 2, fill: C.teal, fo: 0.12 });
  g.label('Q', '$\\cQ$', [cx - 45, cy - 18], 'c', { color: 'teal' });
  const P0 = [372, 100];
  let qs = pts[0], db = Infinity;
  for (const q of pts) { const d = Math.hypot(q[0] - P0[0], q[1] - P0[1]); if (d < db) { db = d; qs = q; } }
  const S = [100, 222], K = [190, 250];
  const bz = v => [(1 - v) ** 2 * S[0] + 2 * (1 - v) * v * K[0] + v * v * qs[0], (1 - v) ** 2 * S[1] + 2 * (1 - v) * v * K[1] + v * v * qs[1]];
  g.el('circle', { cx: S[0], cy: S[1], r: 6, fill: '#fff', stroke: C.teal, 'stroke-width': 2.5 });
  g.label('st', sm('start', 18), [S[0], S[1] + 10], 't', { color: 'teal' });
  if (t > 0.01) {
    const n = 40, path = Array.from({ length: n + 1 }, (_, k) => bz(0.95 * t * k / n));
    g.path(path, { stroke: C.teal, w: 3 });
    const a = path[n - 1], b = path[n];
    g.el('path', { d: arrowHeadD(a[0], a[1], b[0], b[1], 13), fill: C.teal });
  }
  const done = clamp((t - 0.85) / 0.15);
  g.line(qs, P0, { stroke: C.violet, w: 2.5, dash: '7 5', opacity: done });
  g.el('circle', { cx: qs[0], cy: qs[1], r: 7, fill: C.teal, stroke: '#fff', 'stroke-width': 1.5, opacity: done });
  g.label('qs', '$q^*$', [qs[0] + 8, qs[1] + 8], 'tl', { color: 'teal', opacity: done });
  g.label('gp', sm('$\\KL(\\cte{q^*}\\,\\|\\,\\cpo{p})$', 20), [(qs[0] + P0[0]) / 2 + 8, (qs[1] + P0[1]) / 2 + 8], 'tl', { color: 'violet', opacity: done });
  g.el('circle', { cx: P0[0], cy: P0[1], r: 7, fill: C.post, stroke: '#fff', 'stroke-width': 1.5 });
  g.label('pp', '$p(\\cdot\\mid x)$', [P0[0], P0[1] - 12], 'b', { color: 'post' });
} };

// ---------------------------------------------------------------- slides 10 and 11: two fits to a two-mode target
const KLD = DATA.kl;
const pK = z => KLD.w[0] * npdf(z, KLD.means[0], KLD.sd) + KLD.w[1] * npdf(z, KLD.means[1], KLD.sd);
const qRev = z => npdf(z, KLD.rev.mean, KLD.rev.sd), qFwd = z => npdf(z, KLD.fwd.mean, KLD.fwd.sd);
FIGS.klfit = { size: [620, 330], draw(g, p) {
  const s = clamp(p.s ?? 0), B = box2d(50, 24, 540, 256, -6, 6, 0, 0.6), P = g.plot(B);
  P.axes({ grid: false, xt: [-4, -2, 0, 2, 4], yt: [0.2, 0.4], ox: -6, names: ['$z$', sm('density', 18)] });
  P.density(pK, { color: 'post' });
  P.label('p', sm('$p(z\\mid x)$', 22), [-2, 0.305], 'b', { color: 'post' });
  if (s > 0) {
    P.density(qFwd, { color: 'olive', opacity: s, fo: 0.12 });
    P.density(qRev, { color: 'teal', opacity: s });
    P.label('lr', sm('minimizes<br>$\\KL(q\\,\\|\\,p)$', 20), [2.75, 0.46], 'l', { color: 'teal', opacity: s });
    P.line([-4.3, 0.07], [-4.3, qFwd(-4.3) + 0.006], { stroke: C.olive, w: 1.5, opacity: s });
    P.label('lf', sm('minimizes<br>$\\KL(p\\,\\|\\,q)$', 20), [-4.3, 0.075], 'b', { color: 'olive', opacity: s });
  }
} };
// Slide 11: what each divergence charges, its integrand (violet) under the fit that did NOT minimize it,
// so that the penalty shows: q ln(q/p) under the wide fit ('qp'), p ln(p/q) under the one-mode fit
// ('pq').  Both panels share one scale; the one-mode fit's p ln(p/q) runs far above it and is cut
// off at the top, with its peak written beside it.
function klPanel(dir) {
  const qp = dir === 'qp', q = qp ? qFwd : qRev, col = qp ? 'olive' : 'teal';
  const f = qp ? z => { const a = q(z); return a > 1e-300 ? a * Math.log(a / pK(z)) : 0; } : z => pK(z) * Math.log(pK(z) / q(z));
  const area = qp ? KLD.fwd.KL_q_p : KLD.rev.KL_p_q, YT = 0.62;
  const title = qp
    ? `${span('$\\col{q}\\ln(\\col{q}/\\cpo{p})$', 'violet')} under the ${span('wide fit', 'olive')}: integral ${fx(area, 2)}`
    : `${span('$\\cpo{p}\\ln(\\cpo{p}/\\cte{q})$', 'violet')} under the ${span('one-mode fit', 'teal')}: integral ${fx(area, 2)}`;
  let zm = 0, fm = -Infinity;
  for (let z = -6; z <= 6; z += 0.005) { const v = f(z); if (v > fm) { fm = v; zm = z; } }
  return { size: [560, 262], draw(g) {
    const B = box2d(46, 56, 490, 160, -6, 6, -0.24, YT), P = g.plot(B), fc = z => Math.min(f(z), YT);
    P.axes({ grid: false, xt: [], yt: [0.2, 0.4], ox: -6, oy: 0, names: ['$z$', sm('densities and the integrand', 16)] });
    P.area(fc, { color: 'violet', fo: 0.3, base: 0, n: 600 });
    P.curve(pK, { color: 'post', w: 2.5 });
    P.curve(q, { color: col, w: 3 });
    P.curve(fc, { color: 'violet', w: 2, n: 600 });
    P.label('p', sm('$p(z\\mid x)$', 20), [-2, 0.3], 'b', { color: 'post' });
    // A tick number goes above the axis where the integrand dips visibly below it.
    for (const v of [-4, -2, 0, 2, 4]) g.text([B.X(v), f(v) < -0.02 ? B.Y(0) - 6 : B.Y(0) + 20], minus(v));
    if (qp) {
      P.line([-4.3, 0.16], [-3.85, qFwd(-3.85) + 0.012], { color: col, w: 1.5 });
      P.label('q', sm('$q$', 21), [-4.3, 0.16], 'br', { color: col });
    } else P.label('q', sm('$q$', 21), [KLD.rev.mean + 0.5, qRev(KLD.rev.mean) - 0.02], 'l', { color: col });
    if (fm > YT) g.label('pk', sm(`&uarr; to ${fx(fm, 1)}`, 17), [B.X(zm), B.Y(YT) + 4], 't', { color: 'violet' });
    g.label('t', sm(title, 20), [B.X(0), 4], 't');
  } };
}
FIGS.klintL = klPanel('qp');
FIGS.klintR = klPanel('pq');

// ---------------------------------------------------------------- slides 13, 16 and 17: mean-field fit of a correlated Gaussian
// p = N(0, Sigma), standard deviations 2 and 1, correlation 0.9.  q = N(m, diag(v)) after k CAVI
// updates (a fractional k is part-way along the next update): it starts at m = (-1.6, 1.4) with
// standard deviation 0.6 in both coordinates, and the first two updates set the variances to 0.76
// and 0.19; conv: 0 -> 1 runs the remaining updates, to the 55th, after which both means are below
// 0.01; the path has a dot at every update; fwd shows the factorized q minimizing KL(p || q), the marginals N(0, 4) and N(0, 1).  The
// readout is the closed-form KL(q || p) = (tr(Lambda S) + <m, Lambda m> - 2 + ln(det Sigma / det S)) / 2.
const MF = DATA.mf, LAM = MF.Lambda;
const mfKL = (m, v) => 0.5 * (LAM[0][0] * v[0] + LAM[1][1] * v[1]
  + LAM[0][0] * m[0] * m[0] + 2 * LAM[0][1] * m[0] * m[1] + LAM[1][1] * m[1] * m[1]
  - 2 + Math.log(MF.detSigma / (v[0] * v[1])));
function mfAt(A, k) {
  const K = clamp(k, 0, A.length - 1), i = Math.min(A.length - 2, Math.floor(K)), u = K - i;
  return [lerp(A[i][0], A[i + 1][0], u), lerp(A[i][1], A[i + 1][1], u)];
}
FIGS.mfgauss = { size: [540, 368], draw(g, p) { mfDraw(g, p, box2d(16, 60, 497, 281, -4.6, 4.6, -2.6, 2.6)); } };
// slides 16 and 17, where mf3d sits under it
FIGS.mfgaussS = { size: [470, 318], draw(g, p) { mfDraw(g, p, box2d(14, 52, 432, 244, -4.6, 4.6, -2.6, 2.6)); } };
function mfDraw(g, p, B) {
  const P = g.plot(B);
  P.axes({ step: 1, xt: [-4, -2, 2, 4], yt: [-2, 2], names: ['$z_1$', '$z_2$'] });
  P.ellipse(MF.Sigma, { r: 1, color: 'post', w: 2.5 });
  P.ellipse(MF.Sigma, { r: 2, color: 'post', w: 2.5 });
  P.label('p', sm('$p(z\\mid x)$', 21), [3.4, 2.12], 'br', { color: 'post' });
  const last = MF.m.length - 1, conv = clamp(p.conv ?? 0), fwd = clamp(p.fwd ?? 0);
  const k = lerp(Math.min(p.k ?? 0, last), last, conv);
  const c = mfAt(MF.m, k), v = mfAt(MF.var, k);
  if (p.path) {
    const M = MF.m, kk = Math.min(M.length - 1, Math.floor(clamp(k, 0, M.length - 1)));
    const pts = M.slice(0, kk + 1).concat([c]);
    P.path(pts, { stroke: C.teal, w: 2, dash: '5 4', opacity: 0.8 });
    M.slice(0, kk + 1).forEach(q => P.dot(q, { r: 3.5, color: 'teal', outline: false, opacity: 0.8 }));
  }
  if (p.band && conv < 0.01 && k > 0 && k < 3) {
    // the band of the factor held fixed in the update in progress (or just done): q2's for the
    // first update, q1's for the second, fading out during the third
    const M = MF.m, V = MF.var;
    if (k <= 1) {
      const c2 = M[0][1], d2 = Math.sqrt(V[0][1]);
      g.el('rect', { x: B.X(B.xlo), y: B.Y(c2 + d2), width: B.X(B.xhi) - B.X(B.xlo), height: B.Y(c2 - d2) - B.Y(c2 + d2),
        fill: C.teal, 'fill-opacity': 0.13, opacity: clamp(4 * k) });
    } else {
      const c1 = M[1][0], d1 = Math.sqrt(V[1][0]);
      g.el('rect', { x: B.X(c1 - d1), y: B.Y(B.yhi), width: B.X(c1 + d1) - B.X(c1 - d1), height: B.Y(B.ylo) - B.Y(B.yhi),
        fill: C.teal, 'fill-opacity': 0.13, opacity: k <= 2 ? 1 : 3 - k });
    }
  }
  P.ellipse([[4, 0], [0, 1]], { r: 1, color: 'olive', w: 3, opacity: fwd });
  P.line([1.414, -0.707], [2.5, -1.5], { stroke: C.olive, w: 1.5, opacity: fwd });
  P.label('f', sm('minimizes<br>$\\KL(p\\,\\|\\,q)$', 20), [2.53, -1.52], 'tl', { color: 'olive', opacity: fwd });
  P.ellipse([[v[0], 0], [0, v[1]]], { at: c, color: 'teal', w: 3.5 });
  P.dot(c, { r: 5, color: 'teal' });
  // the label sits up and to the left of q, except while the updates run (slide 16), when the
  // dashed path is there and the label goes down and to the right
  const lr = k >= 1 && conv < 0.5 ? 1 : -1, dx = 0.75 * Math.sqrt(v[0]) + 0.3, dy = 0.75 * Math.sqrt(v[1]) + 0.3;
  P.label('q', sm('$q$', 22), [c[0] + dx * lr, c[1] - dy * lr], 'c', { color: 'teal' });
  if (p.ro) {
    const kr = Math.round(k), what = kr === 0 ? 'start' : `after ${kr} update${kr > 1 ? 's' : ''}`;
    g.label('ro', sm(`${what}: $\\cvi{\\KL(\\cte{q}\\,\\|\\,\\cpo{p})}=${fx(mfKL(c, v), 2)}$`, 21), [B.X(0), 6], 't');
  }
}

// ---------------------------------------------------------------- slide 15: CAVI's first update, read as a slice
// The same p and starting q as slide 16.  Top: the factor q1 on the z1 axis; right: q2 on the z2 axis.
// s = 1: q2's band, m2 -/+ one standard deviation, across the plot.  s = 2: the line z2 = m2 and, in
// the top panel, the update's target, proportional to exp E_q2[ln p(z1, z2 | x)] (for this Gaussian the
// slice p(z1 | z2 = m2, x) = N(2.52, 0.76)), beside the marginal p(z1 | x) = N(0, 4).  s from 2 to 3:
// q1 moves onto the target (the first CAVI update).
FIGS.mfslice = { size: [500, 380], draw(g, p) {
  const s = clamp(p.s ?? 0, 0, 3), band = clamp(s), sl = clamp(s - 1), u = clamp(s - 2);
  const m2 = MF.m[0][1], s2 = Math.sqrt(MF.var[0][1]), slm = 0.9 * 2 * m2, slv = 4 * (1 - 0.81);
  const m1 = lerp(MF.m[0][0], slm, u), s1 = lerp(Math.sqrt(MF.var[0][0]), Math.sqrt(slv), u);
  const B = box2d(14, 118, 400, 226, -4.6, 4.6, -2.6, 2.6), P = g.plot(B);
  const T = box2d(14, 4, 400, 84, -4.6, 4.6, 0, 0.8), PT = g.plot(T);
  const zt = m2 + 3 * s2, R = box2d(442, 118 - 226 / 5.2 * (zt - 2.6), 56, 226 / 5.2 * (zt + 2.6), 0, 0.7, -2.6, zt);
  // the band of q2 and the slice line, under everything else
  g.el('rect', { x: B.X(-4.6), y: B.Y(m2 + s2), width: B.X(4.6) - B.X(-4.6), height: B.Y(m2 - s2) - B.Y(m2 + s2),
    fill: C.teal, 'fill-opacity': 0.13, opacity: band });
  P.axes({ step: 1, xt: [-4, -2, 2, 4], yt: [-2, 2], names: ['$z_1$', '$z_2$'] });
  P.ellipse(MF.Sigma, { r: 1, color: 'post', w: 2.5 });
  P.ellipse(MF.Sigma, { r: 2, color: 'post', w: 2.5 });
  P.label('p', sm('$p(z\\mid x)$', 21), [2.4, -1.7], 'l', { color: 'post' });
  P.line([-4.6, m2], [4.6, m2], { stroke: C.post, w: 2, dash: '7 5', opacity: sl });
  P.ellipse([[s1 * s1, 0], [0, s2 * s2]], { at: [m1, m2], color: 'teal', w: 3.5, opacity: band });
  P.dot([m1, m2], { r: 5, color: 'teal', opacity: band });
  // top panel: q1, and the slice's profile against the marginal
  g.line([T.X(-4.6), T.Y(0)], [T.X(4.6), T.Y(0)], { stroke: '#999', w: 1 });
  PT.curve(z => npdf(z, 0, 2), { color: 'post', w: 2, dash: '4 4', opacity: sl });
  PT.label('pm', sm('$p(z_1\\mid x)$', 18), [0.6, 0.28], 'b', { color: 'post', opacity: sl });
  PT.density(z => npdf(z, slm, Math.sqrt(slv)), { color: 'post', opacity: sl });
  PT.label('ps', sm('$\\propto\\exp\\E_{q_2}\\big[\\ln p(z_1,z_2\\mid x)\\big]$', 18), [1.9, 0.6], 'b', { color: 'post', opacity: sl });
  const on = u > 0.98;
  PT.density(z => npdf(z, m1, s1), { color: 'teal', dash: on ? '9 7' : null, fo: on ? 0 : 0.18, opacity: band });
  if (u < 0.5) PT.label('q1', sm('$q_1$', 20), [m1 - 0.5, npdf(m1, m1, s1) * 0.85], 'r', { color: 'teal', opacity: band });
  else PT.label('q1', sm('$q_1$', 20), [m1 + 1.5, 0.26], 'l', { color: 'teal' });
  // right panel: q2 on its side
  g.line([R.X(0), R.Y(-2.6)], [R.X(0), R.Y(zt)], { stroke: '#999', w: 1, opacity: band });
  const zs = Array.from({ length: 121 }, (_, i) => -2.6 + (zt + 2.6) * i / 120);
  const curve = zs.map(z => [R.X(npdf(z, m2, s2)), R.Y(z)]);
  g.path([[R.X(0), R.Y(-2.6)], ...curve, [R.X(0), R.Y(zt)]], { close: true, stroke: 'none', fill: C.teal, fo: 0.18, opacity: band });
  g.path(curve, { stroke: C.teal, w: 2.5, opacity: band });
  g.label('q2', sm('$q_2$', 20), [R.X(npdf(m2, m2, s2)) - 6, R.Y(m2 + s2 + 0.35)], 'b', { color: 'teal', opacity: band });
} };

// ---------------------------------------------------------------- slides 18 and 19: two CAVI updates at rho = 0.5
FIGS.cavi05 = { size: [510, 440], draw(g, p) {
  const B = frame2d(20, 20, 400, 2.5), P = g.plot(B), part = p.part ?? 0, sd = Math.sqrt(0.75);
  P.axes({ grid: 2, ticks: [], names: ['$z_1$', '$z_2$'] });
  g.text([B.X(-2) - 4, B.Y(0) + 20], minus(-2), { anchor: 'end' }); g.text([B.X(2) + 4, B.Y(0) + 20], '2', { anchor: 'start' });
  g.text([B.X(0) - 7, B.Y(2) - 6], '2', { anchor: 'end' }); g.text([B.X(0) - 7, B.Y(-2) + 5], minus(-2), { anchor: 'end' });
  P.ellipse(0.5, { r: 1, color: 'post', w: 2.5 });
  P.ellipse(0.5, { r: 2, color: 'post', w: 2.5 });
  P.label('p', sm('$p(z\\mid x)$', 21), [1.75, -1.0], 'l', { color: 'post' });
  P.line([-2.5, 2], [2.5, 2], { stroke: C.teal, w: 1.5, dash: '6 5' });
  P.label('m2', sm('$m_2=2$', 20), [-2.4, 2.08], 'bl', { color: 'teal' });
  const a = clamp(part), b = clamp(part - 1), c = clamp(part - 2);
  P.line([-1.25, -2.5], [1.25, 2.5], { stroke: '#888', w: 1.5, dash: '3 4', opacity: a });
  P.label('l1', sm('$m_1=\\rho\\,m_2$', 19), [1.3, 2.42], 'l', { color: '#666', opacity: a });
  P.line([-2.5, -1.25], [2.5, 1.25], { stroke: '#888', w: 1.5, dash: '3 4', opacity: b });
  P.label('l2', sm('$m_2=\\rho\\,m_1$', 19), [2.56, 1.28], 'l', { color: '#666', opacity: b });
  if (c > 0) {
    let m = [1, 0.5];
    const z = [m];
    for (let k = 0; k < 8; k++) { m = k % 2 ? [m[0], 0.5 * m[0]] : [0.5 * m[1], m[1]]; z.push(m); }
    P.path(z, { stroke: C.teal, w: 1.5, dash: '4 4', opacity: c });
    P.ellipse([[0.75, 0], [0, 0.75]], { color: 'teal', w: 3, opacity: c });
    P.line([-0.64, 0.64], [-1.1, 1.1], { stroke: C.teal, w: 1.5, opacity: c });
    P.label('qc', sm('converged $q$', 19), [-1.12, 1.12], 'br', { color: 'teal', opacity: c });
  }
  if (a > 0) {
    P.line([1 - sd, 2], [1 + sd, 2], { stroke: C.teal, w: 4, opacity: a, cap: 'round' });
    P.dot([1, 2], { color: 'teal', r: 6, opacity: a });
    P.label('q1', sm('$q_1$', 21), [0.8, 2.08], 'br', { color: 'teal', opacity: a });
  }
  if (b > 0) {
    P.vec([1, 2], [1, 0.5], { color: 'teal', w: 2.5, gap: 6, opacity: b });
    P.line([1, 0.5 - sd], [1, 0.5 + sd], { stroke: C.teal, w: 4, opacity: b, cap: 'round' });
    P.dot([1, 0.5], { color: 'teal', r: 6, opacity: b });
    P.label('q2', sm('$q_2$', 21), [1.12, 0.5], 'l', { color: 'teal', opacity: b });
  }
} };

// ---------------------------------------------------------------- slides 20 to 24: Bayesian linear regression
// The running example: y_i | w, lambda ~ N(w x_i, 1/lambda), w ~ N(0, 1/kappa0), lambda ~ Gamma(a0, b0).
// Contours at 0.15, 0.5 and 0.85 of each density's maximum, drawn exactly: for each lambda, both
// densities are Gaussian in w, so a contour is w = centre(lambda) +- sqrt(2 h(lambda) / precision(lambda)),
// where h is the log of the density's largest value at that lambda over the level, between the two
// lambdas where h = 0.  Exact posterior: given lambda, w has precision kappa0 + lambda Sxx and centre
// lambda Sxy / (kappa0 + lambda Sxx), both changing with lambda.  q = N(nu, 1/tau) Gamma(alpha, beta) has the
// same centre and precision in the slope at every lambda.  In the code, w is the slope (a on the slides) and
// q.a, q.b are the Gamma's shape and rate (alpha, beta on the slides).
const BR = DATA.br, BRE = BR.exact, BRS = BR.sums, BRP = BR.prior, LEVELS = [0.15, 0.5, 0.85];
const brPrec = l => BRP.kappa0 + l * BRS.Sxx, brCentre = l => l * BRS.Sxy / brPrec(l);
// ln p(w, lambda | D): the log joint minus ln p(D)
const brLogPost = (w, l) => 0.5 * BR.n * Math.log(l / (2 * Math.PI)) - 0.5 * l * (BRS.Syy - 2 * w * BRS.Sxy + w * w * BRS.Sxx)
  + 0.5 * Math.log(BRP.kappa0 / (2 * Math.PI)) - 0.5 * BRP.kappa0 * w * w
  + BRP.a0 * Math.log(BRP.b0) - lgam(BRP.a0) + (BRP.a0 - 1) * Math.log(l) - BRP.b0 * l - BR.logev;
function lamContour(h, prec, centre, lmode, lo, hi) {
  if (!(h(lmode) > 0)) return null;
  const root = (a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (h(m) >= 0) a = m; else b = m; } return (a + b) / 2; };
  const l1 = h(lo) < 0 ? root(lmode, lo) : lo, l2 = h(hi) < 0 ? root(lmode, hi) : hi;
  const N = 90, right = [], left = [];
  for (let k = 0; k <= N; k++) {
    const lam = l1 + (l2 - l1) * (0.5 - 0.5 * Math.cos(Math.PI * k / N)), w = Math.sqrt(Math.max(0, 2 * h(lam) / prec(lam))), m = centre(lam);
    right.push([m + w, lam]); left.push([m - w, lam]);
  }
  return right.concat(left.reverse());
}
function exactContour(c) {
  return lamContour(l => brLogPost(brCentre(l), l) - BRE.log_peak - Math.log(c), brPrec, brCentre, BRE.mode_lam, 1e-4, 12);
}
function qContour(q, c) {
  const lm = (q.a - 1) / q.b;
  return lamContour(l => (q.a - 1) * Math.log(l / lm) - q.b * (l - lm) - Math.log(c), () => q.tau, () => q.nu, lm, 1e-4, 12);
}
const BRSTEP = ['initial $q$', 'after updating $q(a)$', 'after updating $q(\\lambda)$', 'after the second $q(a)$',
  'after the second $q(\\lambda)$', 'after 5 updates', 'after 6 updates', 'converged'];
// q's parameters on slides 23 and 24: those after CAVI half-step s (s = 7 is the converged q),
// interpolated linearly in between, so a build step slides one q into the next.
function brInterp(s) {
  const S = BR.steps, t = clamp(s ?? 0, 0, S.length - 1), i = Math.min(S.length - 2, Math.floor(t)), u = t - i;
  return { a: S[i].a, nu: lerp(S[i].nu, S[i + 1].nu, u), tau: lerp(S[i].tau, S[i + 1].tau, u), b: lerp(S[i].b, S[i + 1].b, u) };
}
// The (w, lambda) plane in box B: the joint's contours (which are the posterior's) and, given q, q's
// contours.  Z: the zoomed window (slides 21 and 24) or the wide one that holds CAVI's start.
// The two windows and their axes, and slide 20's window, which holds the prior's contours whole.
const brTryBox = () => box2d(44, 56, 370, 226, -1.2, 1.8, 0, 3);
const brTryAxes = B => ({ step: 0.5, xt: [-1, -0.5, 0, 0.5, 1, 1.5], yt: [0.5, 1, 1.5, 2, 2.5], ox: B.xlo, oy: 0, names: ['$a$', '$\\lambda$'] });
const brZoomBox = () => box2d(44, 56, 370, 226, -0.2, 1.6, 0, 2.2);
const brZoomAxes = B => ({ step: 0.5, xt: [0, 0.5, 1, 1.5], yt: [0.5, 1, 1.5, 2], ox: B.xlo, oy: 0, names: ['$a$', '$\\lambda$'] });
const brWideBox = () => box2d(44, 56, 370, 226, -2, 2, 0, 6);
const brWideAxes = B => ({ step: 1, xt: [-1, 0, 1], yt: [1, 2, 3, 4, 5], ox: B.xlo, oy: 0, names: ['$a$', '$\\lambda$'] });
function brPlane(g, B, Z, q) {
  const P = g.plot(B);
  P.axes(Z ? brZoomAxes(B) : brWideAxes(B));
  LEVELS.forEach(c => { const pts = exactContour(c); if (pts) P.path(pts, { close: true, stroke: C.post, w: 2.5 }); });
  P.label('pe', sm('$p(a,\\lambda\\mid\\cD)$', 21), Z ? [-0.12, 1.98] : [1.25, 0.9], Z ? 'bl' : 'l', { color: 'post' });
  if (q) {
    LEVELS.forEach(c => { const pts = qContour(q, c); if (pts) P.path(pts, { close: true, stroke: C.teal, w: 3 }); });
    const lm = (q.a - 1) / q.b, w0 = Math.sqrt(2 * -Math.log(0.15) / q.tau);
    P.label('lq', sm('$q$', 22), [q.nu - w0 - 0.08, lm + 0.25], 'br', { color: 'teal' });
  }
  return P;
}
// Slides 21, 23 and 24: q after CAVI half-step s (none for q = 0) against the posterior, with (ro = 1) the
// step and the bound.
FIGS.brpostS = { size: [470, 318], draw(g, p) {
  const Z = !!p.zoom, B = Z ? brZoomBox() : brWideBox();
  const S = BR.steps, s = clamp(p.s ?? 0, 0, S.length - 1);
  brPlane(g, B, Z, p.q === 0 ? null : brInterp(s));
  if (p.ro) {
    const st = S[Math.round(s)];
    g.label('r1', sm(BRSTEP[Math.round(s)], 19), [B.X(0.3), 4], 't', { color: '#444' });
    g.label('r2', sm(`$\\cyes{\\cL(q)}=${fx(st.elbo, 2)}$, against $\\ln p(\\cdat{\\cD})=${fx(BR.logev, 2)}$`, 19), [B.X(0.3) + 12, 28], 't');
  }
} };
// Slides 20, 21 and 23: the data (dots = 1, slides 20 and 21), with slide 20's candidate (a, l) when it
// has one, or q in data space after CAVI half-step s
// (slide 23), where each point (w, lambda) of q is a line y = w x with noise precision lambda: q's centre
// line y = nu x, the slopes within one standard deviation of nu (dark) and one noise standard deviation
// 1 / sqrt(E_q[lambda]) on either side of the centre line (light).
FIGS.brdata = { size: [470, 236], draw(g, p) {
  const D = box2d(40, 14, 250, 200, -1.7, 1.7, -2.8, 3.1), x0 = -1.7, x1 = 1.7, L = D.X(x1) + 34;
  const px = pts => pts.map(([x, y]) => [D.X(x), D.Y(y)]), swatch = (y, fo) =>
    g.el('rect', { x: L, y: y - 6, width: 18, height: 12, fill: C.teal, 'fill-opacity': fo, stroke: 'none' });
  brAxes(g, D);
  if (p.dots) {
    if (p.a != null && p.l != null) brCand(g, D, p.a, p.l, L);
    brDots(g, D);
    g.label('lg3', sm('data<br>$(x_i,y_i)$', 19), [L, D.Y(-1.6)], 'l', { color: C.data });
    return;
  }
  const q = brInterp(p.s), sw = 1 / Math.sqrt(q.tau), sn = Math.sqrt(q.b / q.a), c = q.nu;
  g.path(px([[x0, c * x0 - sn], [x1, c * x1 - sn], [x1, c * x1 + sn], [x0, c * x0 + sn]]), { close: true, stroke: 'none', fill: C.teal, fo: 0.1 });
  [x0, x1].forEach(x => g.path(px([[0, 0], [x, (c + sw) * x], [x, (c - sw) * x]]), { close: true, stroke: 'none', fill: C.teal, fo: 0.32 }));
  g.line([D.X(x0), D.Y(c * x0)], [D.X(x1), D.Y(c * x1)], { stroke: C.teal, w: 2.5 });
  swatch(D.Y(2.2), 0.32); swatch(D.Y(1.2), 0.1);
  g.label('lg1', sm('slopes $\\nu\\pm1/\\sqrt\\tau$', 19), [L + 26, D.Y(2.2)], 'l', { color: 'teal' });
  g.label('lg2', sm('noise $\\pm1/\\sqrt{\\E_q[\\lambda]}$', 19), [L + 26, D.Y(1.2)], 'l', { color: 'teal' });
  brDots(g, D);
  g.label('lg3', sm('data', 19), [L, D.Y(-1.6)], 'l', { color: C.data });
} };
// Axes through the origin in box D (the model's line passes through it), with their own label keys,
// so they can share a figure with brPlane's axes.
function brAxes(g, D) {
  [-1, 1].forEach(v => g.el('line', { x1: D.X(v), x2: D.X(v), y1: D.Y(D.ylo), y2: D.Y(D.yhi), stroke: C.grid }));
  [-2, -1, 1, 2].forEach(v => g.el('line', { y1: D.Y(v), y2: D.Y(v), x1: D.X(D.xlo), x2: D.X(D.xhi), stroke: C.grid }));
  g.arrow([D.X(D.xlo), D.Y(0)], [D.X(D.xhi) + 16, D.Y(0)]);
  g.arrow([D.X(0), D.Y(D.ylo)], [D.X(0), D.Y(D.yhi) - 16]);
  [-1, 1].forEach(v => g.text([D.X(v), D.Y(0) + 20], minus(v)));
  [-2, 2].forEach(v => g.text([D.X(0) - 7, D.Y(v) + 5], minus(v), { anchor: 'end' }));
  g.label('dx', '$x$', [D.X(D.xhi) + 10, D.Y(0) + 8], 't', { color: '#444' });
  g.label('dy', '$y$', [D.X(0) + 8, D.Y(D.yhi) - 14], 'l', { color: '#444' });
}
const brDots = (g, D) => BR.x.forEach((x, i) => g.el('circle', { cx: D.X(x), cy: D.Y(BR.y[i]), r: 6.5,
  fill: C.data, 'fill-opacity': 0.85, stroke: '#fff', 'stroke-width': 1 }));

// ---------------------------------------------------------------- slide 20: candidates (a, lambda)
// Each point (a, l) of the plane is a candidate: the line y = a x and the band of two noise standard
// deviations, 2 / sqrt(l), on either side of it, where about 95% of the points fall if the candidate is
// right.  A candidate, its marker, line and band are brown, a non-role hue.  A click or a drag on the
// plane sets (a, l) in both figures of the slide, as a slider sets its parameter; the slide has no preset
// candidate.  Earlier tries stay on the plane as faint markers; a double-click, or leaving the slide,
// clears them.  pr from 0 to 1 fades in the prior p(a) p(lambda), blue contours at the posterior's levels
// (slide 21); it has the form of q's contours, with nu = 0, tau = kappa0 and the Gamma prior's shape and
// rate.  The plane's window, a from -1.2 to 1.8 and lambda up to 3, holds the prior whole (a from -0.97
// to 0.97 and lambda up to 2.19 at the 0.15 level).  For reference, the log-likelihood on the data is largest, -13.62, at
// a = 0.963 and l = 1.121.
const BRPRIOR = { a: BRP.a0, b: BRP.b0, tau: BRP.kappa0, nu: 0 };
// a polygon of [x, y] points cut to lo <= y <= hi
const clipY = (pts, lo, hi) => [[lo, 1], [hi, -1]].reduce((ps, [c, s]) => {
  const out = [], inside = q => s * (q[1] - c) >= 0;
  ps.forEach((q, i) => {
    const r = ps[(i + 1) % ps.length];
    if (inside(q)) out.push(q);
    if (inside(q) !== inside(r)) { const t = (c - q[1]) / (r[1] - q[1]); out.push([q[0] + t * (r[0] - q[0]), c]); }
  });
  return out;
}, pts);
// the candidate's band and line in the data box D, and their legend at x = L
function brCand(g, D, a, l, L) {
  const h = 2 / Math.sqrt(l), x0 = D.xlo, x1 = D.xhi;
  const band = clipY([[x0, a * x0 - h], [x1, a * x1 - h], [x1, a * x1 + h], [x0, a * x0 + h]], D.ylo, D.yhi);
  if (band.length) g.path(band.map(([x, y]) => [D.X(x), D.Y(y)]), { close: true, stroke: 'none', fill: C.brown, fo: 0.16 });
  const ln = clipY([[x0, a * x0], [x1, a * x1]], D.ylo, D.yhi);
  if (ln.length > 1) g.line([D.X(ln[0][0]), D.Y(ln[0][1])], [D.X(ln[1][0]), D.Y(ln[1][1])], { stroke: C.brown, w: 3 });
  g.el('line', { x1: L, x2: L + 18, y1: D.Y(2.2), y2: D.Y(2.2), stroke: C.brown, 'stroke-width': 3 });
  g.el('rect', { x: L, y: D.Y(1.2) - 6, width: 18, height: 12, fill: C.brown, 'fill-opacity': 0.16, stroke: 'none' });
  g.label('lc1', sm('$y=ax$', 19), [L + 26, D.Y(2.2)], 'l', { color: C.brown });
  g.label('lc2', sm('$\\pm2/\\sqrt\\lambda$', 19), [L + 26, D.Y(1.2)], 'l', { color: C.brown });
}
FIGS.brtry = { size: [470, 318], draw(g, p) {
  const B = brTryBox(), P = g.plot(B), pr = clamp(p.pr ?? 0);
  P.axes(brTryAxes(B));
  if (pr > 0.01) {
    LEVELS.forEach(c => { const pts = qContour(BRPRIOR, c); if (pts) P.path(pts, { close: true, stroke: C.prior, w: 2.5, opacity: pr }); });
    P.label('lpr', sm('$p(a)\\,p(\\lambda)$', 21), [0, 2.26], 'b', { color: 'prior', opacity: pr });
  }
  const cur = p.a != null && p.l != null ? [p.a, p.l] : null;
  const near = q => cur && Math.abs(q[0] - cur[0]) < 1e-3 && Math.abs(q[1] - cur[1]) < 1e-3;
  (g.root._tried || []).filter(q => !near(q)).forEach(q => P.dot(q, { color: C.brown, r: 6, opacity: 0.35 }));
  if (cur) {
    P.dot(cur, { color: C.brown, r: 8 });
    g.label('rc', sm(`candidate $(a,\\lambda)=(${fx(cur[0], 2)},\\,${fx(cur[1], 2)})$`, 19), [B.X(0.7), 22], 't', { color: C.brown });
  }
  if (!PRINT) {
    g.text([6, 14], 'click or drag to try a candidate; double-click clears the tries', { anchor: 'start', size: 12, color: '#aaa' });
    brTryWire(g, B);
  }
} };
// The pointer on slide 20's plane: (a, l) under it, kept inside the window, set in every figure of the
// slide (redrawn at most once per frame); the point where a press ends joins the tries.
function brTryWire(g, B) {
  const root = g.root;
  if (root._tryWired) return;
  root._tryWired = true;
  root.style.cursor = 'crosshair'; root.style.touchAction = 'none';
  let down = false, at = null, raf = 0;
  const pick = e => {
    const r = g.svg.getBoundingClientRect(), k = r.width / g.W || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    return [clamp(B.xlo + (x - B.x0) / B.W * (B.xhi - B.xlo), B.xlo, B.xhi),
      clamp(B.yhi - (y - B.y0) / B.H * (B.yhi - B.ylo), 0.05, B.yhi)];
  };
  const set = () => {
    raf = 0;
    const [a, l] = at;
    root.closest('section').querySelectorAll('.fig[data-fig]').forEach(r => {
      const st = live.get(r) || {};
      cancelAnimationFrame(st.raf);
      const q = Object.assign({}, st.p || stateFor(r), { a, l });
      st.p = q; st.user = Object.assign(st.user || {}, { a, l }); live.set(r, st);
      FIGS[r.dataset.fig].render(r, q);
    });
  };
  root.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    down = true; at = pick(e); root.setPointerCapture(e.pointerId); set();
    e.preventDefault(); e.stopPropagation();
  });
  root.addEventListener('pointermove', e => {
    if (!down) return;
    at = pick(e);
    if (!raf) raf = requestAnimationFrame(set);
  });
  const up = e => {
    if (!down) return;
    down = false;
    if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    (root._tried = root._tried || []).push(at);
  };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('dblclick', e => {
    root._tried = [];
    const st = live.get(root);
    FIGS.brtry.render(root, (st && st.p) || stateFor(root));
    e.stopPropagation();
  });
  if (window.Reveal && Reveal.on) Reveal.on('slidechanged', e => { if (e.previousSlide && e.previousSlide.contains(root)) root._tried = []; });
}

// ---------------------------------------------------------------- 3-D views (slides 16, 17, 23, 24)
// surf3d draws densities f(x, y) over a window as shaded, opaque surfaces, seen by a camera the reader
// can turn: dragging across the figure turns it about the vertical (azimuth), dragging up or down
// tilts it (elevation, 5 to 88 degrees), and a double-click restores the default view.  The view is
// kept on the figure, so build steps animate in the turned view; the PDF uses the default view.
// Where one surface lies above another, the lower one is inside the upper one's mound and cannot be
// seen, so the picture is the single surface max_j f_j, each face coloured by the density on top; a
// face where the top density changes is split along the line where the two are equal.  Faces are drawn
// row by row from the far side to the near side, and within a row from far to near, which is exact for
// one height field under an orthographic camera.  The faces are painted on a canvas over the SVG
// floor, at the screen's pixel density.  o: xr, yr (the window), sx, sy, sz (px per unit of
// x, y and density before fitting), tops ([x, y, f] points: the peaks of the surfaces over all build
// states, so the scale does not change from one state to the next), az, el (the default view,
// degrees), nx, ny (faces across and deep), xt, yt (ticks and floor grid), names, surf ([{f, color,
// opacity}]; opacity from 0 to 1 raises a surface out of the floor).  The floor and the tops inside the
// window are fitted into the figure, with room on the sides where the tick numbers fall.  A face is
// lit from the viewer's front left: the more it faces the light, the paler its colour.  Each surface
// fades out between 1% and 3% of its own peak, so its foot melts into the floor.  The colour-matched
// contours above each view label its surfaces.
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbMix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rgbHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
// The view of a turnable figure: {az, el} in degrees, kept on the figure's root; the first draw wires
// the drag (redrawn at most once per frame, at the figure's current state) and the double-click.
function view3d(g, az, el) {
  const root = g.root;
  if (!root._view) root._view = { az, el };
  if (PRINT || root._viewWired) return root._view;
  root._viewWired = true;
  const svg = g.svg;
  svg.style.cursor = 'grab'; svg.style.touchAction = 'none';
  let drag = null, raf = 0;
  const redraw = () => { if (raf) return; raf = requestAnimationFrame(() => {
    raf = 0; const st = live.get(root); FIGS[root.dataset.fig].render(root, (st && st.p) || stateFor(root)); }); };
  svg.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, az: root._view.az, el: root._view.el };
    svg.setPointerCapture(e.pointerId); svg.style.cursor = 'grabbing'; e.preventDefault(); e.stopPropagation();
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    // the plot follows the pointer: dragging right carries its near side to the right (the azimuth
    // falls), dragging down carries it down (the elevation rises).  The slide may be scaled, so the
    // turn is measured in the figure's own pixels, not the page's
    const k = svg.getBoundingClientRect().width / g.W || 1;
    root._view = { az: drag.az - 0.45 * (e.clientX - drag.x) / k, el: clamp(drag.el + 0.35 * (e.clientY - drag.y) / k, 5, 88) };
    redraw();
  });
  const stop = e => { if (!drag) return; drag = null; svg.style.cursor = 'grab'; if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId); };
  svg.addEventListener('pointerup', stop); svg.addEventListener('pointercancel', stop);
  svg.addEventListener('dblclick', e => { root._view = { az, el }; redraw(); e.stopPropagation(); });
  return root._view;
}
// The canvas a surf3d figure draws its faces on: over the SVG, under the labels, not catching the
// pointer (the SVG under it takes the drag).  Its pixels follow the figure's size on screen.
function canvas3d(g) {
  const root = g.root;
  let cv = root.querySelector(':scope > canvas.surf3d');
  if (!cv) {
    cv = document.createElement('canvas'); cv.className = 'surf3d';
    Object.assign(cv.style, { position: 'absolute', left: 0, top: 0, width: g.W + 'px', height: g.H + 'px', pointerEvents: 'none' });
    g.svg.after(cv);
  }
  const shown = g.svg.getBoundingClientRect().width / g.W;
  const k = PRINT ? 3 : clamp((shown > 0.05 ? shown : 1) * (window.devicePixelRatio || 1), 1, 4);
  const w = Math.round(g.W * k), h = Math.round(g.H * k);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return cv;
}
function surf3d(g, o) {
  const [xl, xh] = o.xr, [yl, yh] = o.yr, xc = (xl + xh) / 2, yc = (yl + yh) / 2;
  const V = view3d(g, o.az, o.el), A = V.az * Math.PI / 180, E = V.el * Math.PI / 180;
  const ca = Math.cos(A), sa = Math.sin(A), ce = Math.cos(E), se = Math.sin(E);
  // camera coordinates: u to the right, w away from the viewer, v up the screen
  const cam = (x, y, f) => { const X = (x - xc) * o.sx, Y = (y - yc) * o.sy, Z = f * o.sz;
    return [X * ca + Y * sa, Z * ce + (-X * sa + Y * ca) * se]; };
  const box = [[xl, yl, 0], [xh, yl, 0], [xh, yh, 0], [xl, yh, 0],
    ...o.tops.filter(([x, y]) => x >= xl && x <= xh && y >= yl && y <= yh)].map(q => cam(...q));
  const U = box.map(b => b[0]), Vv = box.map(b => b[1]);
  const yE = ca > 0 ? yl : yh, xE = sa > 0 ? xh : xl;   // the near edges: w grows with y when ca > 0, falls with x when sa > 0
  // screen directions (y down) from the floor's centre out through the two near edges, which carry the ticks
  const dir = (p, q) => { const a = q[0] - p[0], b = p[1] - q[1], d = Math.hypot(a, b) || 1; return [a / d, b / d]; };
  const c0 = cam(xc, yc, 0), dy = dir(c0, cam(xc, yE, 0)), dx = dir(c0, cam(xE, yc, 0));
  const side = f => Math.max(0, f(dy), f(dx));
  const m = { l: 10 + 28 * side(d => -d[0]), r: 10 + 30 * side(d => d[0]), t: 8 + 24 * side(d => -d[1]), b: 6 + 24 * side(d => d[1]) };
  const w = g.W - m.l - m.r, h = g.H - m.t - m.b;
  const umin = Math.min(...U), umax = Math.max(...U), vmin = Math.min(...Vv), vmax = Math.max(...Vv);
  const sc = Math.min(w / (umax - umin), h / (vmax - vmin));
  const ox = m.l + (w - sc * (umax - umin)) / 2 - sc * umin, oy = m.t + (h - sc * (vmax - vmin)) / 2 + sc * vmax;
  const pr = (x, y, f) => { const [u, v] = cam(x, y, f); return [ox + sc * u, oy - sc * v]; };
  // the floor, its grid, and ticks on the two edges nearest the viewer
  const grey = { stroke: '#e2e2e2', w: 1 };
  o.yt.forEach(y => g.path([pr(xl, y, 0), pr(xh, y, 0)], grey));
  o.xt.forEach(x => g.path([pr(x, yl, 0), pr(x, yh, 0)], grey));
  g.path([pr(xl, yl, 0), pr(xh, yl, 0), pr(xh, yh, 0), pr(xl, yh, 0)], { close: true, stroke: '#bbb', w: 1 });
  const tick = (pt, d, s) => { g.line(pt, [pt[0] + 5 * d[0], pt[1] + 5 * d[1]], { stroke: '#999', w: 1.2 });
    g.text([pt[0] + 17 * d[0], pt[1] + 17 * d[1] + 5], minus(s)); };
  o.xt.forEach(x => tick(pr(x, yE, 0), dy, x));
  o.yt.forEach(y => tick(pr(xE, y, 0), dx, y));
  // the names sit in the rows of tick numbers: x's between its last two ticks when they are far enough
  // apart on screen, else past the end of its edge, as y's always is
  const inRow = (pt, d) => [pt[0] + 18 * d[0], pt[1] + 18 * d[1]];
  const past = (p0, p1) => { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; return [p1[0] + 16 * (p1[0] - p0[0]) / L, p1[1] + 16 * (p1[1] - p0[1]) / L]; };
  const xa = pr(o.xt[o.xt.length - 2], yE, 0), xb = pr(o.xt[o.xt.length - 1], yE, 0);
  const xAt = Math.hypot(xb[0] - xa[0], xb[1] - xa[1]) >= 56 ? [(xa[0] + xb[0]) / 2, (xa[1] + xb[1]) / 2] : past(pr(xl, yE, 0), pr(xh, yE, 0));
  g.label('n3x', o.names[0], inRow(xAt, dy), 'c', { color: '#444' });
  g.label('n3y', o.names[1], inRow(past(pr(xE, yl, 0), pr(xE, yh, 0)), dx), 'c', { color: '#444' });
  if (!PRINT) g.text([6, 14], 'drag to rotate', { anchor: 'start', size: 12, color: '#aaa' });
  const S = o.surf.filter(s => (s.opacity ?? 1) > 0.01);
  if (!S.length) return pr;
  const hx = (xh - xl) / o.nx, hy = (yh - yl) / o.ny;
  const xs = Array.from({ length: o.nx + 1 }, (_, i) => xl + i * hx), ys = Array.from({ length: o.ny + 1 }, (_, k) => yl + k * hy);
  const F = S.map(s => ys.map(y => xs.map(x => (s.opacity ?? 1) * s.f(x, y))));
  const peak = F.map(Fj => Math.max(...Fj.map(r => Math.max(...r))));
  const top = ys.map((_, k) => xs.map((_, i) => { let j = 0; F.forEach((Fj, n) => { if (Fj[k][i] > F[j][k][i]) j = n; }); return j; }));
  // light from the viewer's front left, above, turned into world axes; normals in px units
  const Lu = -0.45, Lw = -0.5, Lz = 0.74, Ln = Math.hypot(Lu, Lw, Lz), LX = Lu * ca - Lw * sa, LY = Lu * sa + Lw * ca;
  const pal = S.map(s => { const c = rgbOf(colorOf(s.color)); return [rgbMix(c, [0, 0, 0], 0.3), rgbMix(c, [255, 255, 255], 0.5)]; });
  const rows = Array.from({ length: o.ny }, (_, k) => ca > 0 ? o.ny - 1 - k : k);
  const cols = Array.from({ length: o.nx }, (_, i) => sa < 0 ? o.nx - 1 - i : i);
  // the faces go on a canvas over the SVG floor (thousands of SVG paths would not turn smoothly), at the
  // screen's pixel density: the figure's size on screen times devicePixelRatio, or 3 in print
  const cv = canvas3d(g), ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(cv.width / g.W, 0, 0, cv.height / g.H, 0, 0);
  const face = (pts, j, t, a) => {
    const c = pts.map(q => pr(...q)), mx = c.reduce((u, q) => u + q[0], 0) / c.length, my = c.reduce((u, q) => u + q[1], 0) / c.length;
    // an opaque face is pushed 0.4 px out from its centre, so neighbours overlap instead of leaving a seam
    const grow = a >= 0.999 ? 0.4 : 0;
    ctx.beginPath();
    c.forEach(([x, y], n) => { const d = Math.hypot(x - mx, y - my) || 1, X = x + grow * (x - mx) / d, Y = y + grow * (y - my) / d;
      n ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
    ctx.closePath();
    ctx.globalAlpha = a; ctx.fillStyle = rgbHex(rgbMix(pal[j][0], pal[j][1], t)); ctx.fill();
  };
  for (const k of rows) for (const i of cols) {
    const id = [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]], J = id.map(([r, c]) => top[r][c]);
    const e = id.map(([r, c], n) => F[J[n]][r][c]);
    const a = Math.max(...e.map((v, n) => clamp((v / peak[J[n]] - 0.01) / 0.02)));
    if (a <= 0) continue;
    const gx = (e[1] - e[0] + e[2] - e[3]) / (2 * hx) * o.sz / o.sx, gy = (e[3] - e[0] + e[2] - e[1]) / (2 * hy) * o.sz / o.sy;
    const t = Math.max(0, (-gx * LX - gy * LY + Lz) / (Math.hypot(gx, gy, 1) * Ln));
    const P = id.map(([r, c], n) => [xs[c], ys[r], e[n]]);
    const js = [...new Set(J)];
    if (js.length === 1) { face(P, js[0], t, a); continue; }
    if (js.length > 2) { face(P, top[k][i], t, a); continue; }
    const [ja, jb] = js, d = id.map(([r, c]) => F[ja][r][c] - F[jb][r][c]), pa = [], pb = [];
    for (let n = 0; n < 4; n++) {
      const n1 = (n + 1) % 4;
      (d[n] >= 0 ? pa : pb).push(P[n]);
      if ((d[n] >= 0) !== (d[n1] >= 0)) { const u = d[n] / (d[n] - d[n1]), q = P[n].map((v, z) => v + (P[n1][z] - v) * u); pa.push(q); pb.push(q); }
    }
    face(pa, ja, t, a); face(pb, jb, t, a);
  }
  ctx.globalAlpha = 1;
  return pr;
}
const LGAM = new Map();
const lgam = x => LGAM.get(x) ?? (LGAM.set(x, lgam0(x)), LGAM.get(x));
const lgam0 = x => {   // log Gamma (Lanczos, as in Numerical Recipes' gammln)
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, t = x + 5.5, ser = 1.000000000190015;
  t -= (x + 0.5) * Math.log(t);
  for (const cj of c) ser += cj / ++y;
  return -t + Math.log(2.5066282746310005 * ser / x);
};
// Slides 23 and 24: the exact posterior and q = N(w; nu, 1/tau) Gamma(lambda; a, b) after CAVI half-step s, in
// the wide window or, for zoom = 1, a window a little wider than the zoomed one, so the posterior's wide
// part at small lambda is not cut.
const brExactPdf = (w, l) => Math.exp(brLogPost(w, l));
const brQPdf = (q, w, l) => Math.exp(0.5 * Math.log(q.tau / (2 * Math.PI)) - q.tau * (w - q.nu) ** 2 / 2
  + q.a * Math.log(q.b) - lgam(q.a) + (q.a - 1) * Math.log(l) - q.b * l);
// the peaks of both densities over the build states, for surf3d's fit (the posterior's at its mode,
// q's at lambda = (a - 1) / b)
const BR3TOPS = [[BRE.mode_w, BRE.mode_lam, Math.exp(BRE.log_peak)],
  ...BR.steps.map((_, s) => { const q = brInterp(s), l = (q.a - 1) / q.b; return [q.nu, l, brQPdf(q, q.nu, l)]; })];
FIGS.br3d = { size: [470, 262], draw(g, p) {
  const Z = !!p.zoom, q = brInterp(p.s);
  const surf = [{ f: brExactPdf, color: 'post' }, { f: (w, l) => brQPdf(q, w, l), color: 'teal' }];
  surf3d(g, Z
    ? { xr: [-0.45, 1.75], yr: [0, 2.4], sx: 165, sy: 110, sz: 88, tops: BR3TOPS, az: 12, el: 25, nx: 150, ny: 80,
        xt: [0, 0.5, 1, 1.5], yt: [0.5, 1, 1.5, 2], names: ['$a$', '$\\lambda$'], surf }
    : { xr: [-2, 2], yr: [0, 6], sx: 85, sy: 56, sz: 64, tops: BR3TOPS, az: 12, el: 25, nx: 200, ny: 100,
        xt: [-1, 0, 1], yt: [1, 2, 3, 4, 5], names: ['$a$', '$\\lambda$'], surf });
} };
// Slide 23: the same in the wide window, shorter, under the slide's text
FIGS.br3dS = { size: [470, 236], draw: FIGS.br3d.draw };
// Slides 16 and 17: the correlated Gaussian p, the mean-field q after k CAVI updates (as in mfgauss,
// in its window) and, as fwd rises, the product of the marginals N(0, 4) N(0, 1).
const gauss2 = (x, y, m, S) => {   // N((x, y); m, S) for a 2 x 2 covariance S
  const det = S[0][0] * S[1][1] - S[0][1] * S[1][0], dx = x - m[0], dy = y - m[1];
  return Math.exp(-0.5 * (S[1][1] * dx * dx - 2 * S[0][1] * dx * dy + S[0][0] * dy * dy) / det) / (2 * Math.PI * Math.sqrt(det));
};
// q's peak, 1 / (2 pi sd_1 sd_2), after each update and the posterior's, for surf3d's fit
const MF3TOPS = [[0, 0, gauss2(0, 0, [0, 0], MF.Sigma)],
  ...MF.m.map((m, j) => [m[0], m[1], 1 / (2 * Math.PI * Math.sqrt(MF.var[j][0] * MF.var[j][1]))])];
FIGS.mf3d = { size: [470, 270], draw(g, p) {
  const last = MF.m.length - 1, conv = clamp(p.conv ?? 0), fwd = clamp(p.fwd ?? 0);
  const k = lerp(Math.min(p.k ?? 0, last), last, conv), c = mfAt(MF.m, k), v = mfAt(MF.var, k);
  const Sq = [[v[0], 0], [0, v[1]]];
  surf3d(g, { xr: [-4.6, 4.6], yr: [-2.6, 2.6], sx: 40, sy: 40, sz: 300, tops: MF3TOPS, az: 12, el: 25, nx: 140, ny: 80,
    xt: [-4, -2, 0, 2, 4], yt: [-2, 0, 2], names: ['$z_1$', '$z_2$'],
    surf: [{ f: (x, y) => gauss2(x, y, [0, 0], MF.Sigma), color: 'post' },
           { f: (x, y) => gauss2(x, y, [0, 0], [[4, 0], [0, 1]]), color: 'olive', opacity: fwd },
           { f: (x, y) => gauss2(x, y, c, Sq), color: 'teal' }] });
} };

// ---------------------------------------------------------------- slide 26: CAVI denoises the smiley
// Ported from ../40-1-graphical-models/figs.js (slide 30 of that deck): the 64 x 48 smiley (black -1,
// white +1), scratch noise (runs of 8 to 20 pixels in random rows, mulberry32 seed 7, the first runs
// that together flip a fraction p of the pixels), and ICM with each sweep in its own random order
// (seed 1000 + sweep number).  CAVI uses the same orders: mu starts at y, and each visit sets
// mu_i = tanh(beta * (sum of the four neighbours' mu) + zeta * y_i).
const DN = (() => {
  const w = 64, h = 48, n = w * h, truth = new Int8Array(n);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const dx = c - 31.5, dy = r - 23.5, R = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
    const ring = R > 17.5 && R < 21.5;
    const eye = Math.hypot(c - 24, r - 17) < 3.2 || Math.hypot(c - 39, r - 17) < 3.2;
    const mouth = R > 9 && R < 12.2 && a > 25 && a < 155;
    const brow = r === 12 && ((c >= 21 && c <= 27) || (c >= 36 && c <= 42));
    truth[r * w + c] = ring || eye || mouth || brow ? -1 : 1;
  }
  const rnd = mulberry32(7), first = new Int32Array(n).fill(1 << 30), cov = [0];
  for (let j = 0, got = 0; got < 0.4 * n; j++) {
    const len = 8 + Math.floor(rnd() * 13), r = Math.floor(rnd() * h), c0 = Math.floor(rnd() * (w - len + 1));
    for (let c = c0; c < c0 + len; c++) { const i = r * w + c; if (first[i] > j) { first[i] = j; got++; } }
    cov.push(got);
  }
  const observe = p => {
    let m = 0;
    while (cov[m] < p * n - 1e-9) m++;
    return Int8Array.from(truth, (t, i) => first[i] < m ? -t : t);
  };
  const perms = [];
  const perm = s => {
    if (!perms[s]) {
      const r = mulberry32(1000 + s), o = Int32Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; }
      perms[s] = o;
    }
    return perms[s];
  };
  const nb = (x, i) => { const r = (i / w) | 0, c = i - r * w; let q = 0;
    if (c > 0) q += x[i - 1]; if (c < w - 1) q += x[i + 1]; if (r > 0) q += x[i - w]; if (r < h - 1) q += x[i + w]; return q; };
  function icm(y, zeta, k, beta = 1) {
    const x = Int8Array.from(y);
    for (let s = 0; s < k; s++) for (const i of perm(s)) { const f = beta * nb(x, i) + zeta * y[i]; if (f !== 0) x[i] = f > 0 ? 1 : -1; }
    return x;
  }
  function cavi(y, zeta, k, beta = 1) {
    const mu = Float64Array.from(y);
    for (let s = 0; s < k; s++) for (const i of perm(s)) mu[i] = Math.tanh(beta * nb(mu, i) + zeta * y[i]);
    return mu;
  }
  const wrong = x => x.reduce((a, v, i) => a + ((v > 0 ? 1 : -1) !== truth[i]), 0);
  return { w, h, n, truth, observe, icm, cavi, wrong };
})();
const DNOISE = { p: 0.08, zeta: 1, icmSweeps: 9, caviSweeps: 10 };
{
  const cell = 3.5, PX = 5, IW = DN.w * cell, IH = DN.h * cell, GAP = 34, TOP = 30;
  const W = 4 * IW + 3 * GAP, H = TOP + IH + 58;
  const urls = {};
  const url = (key, x) => {
    if (urls[key]) return urls[key];
    const cv = document.createElement('canvas'); cv.width = DN.w * PX; cv.height = DN.h * PX;
    const cx = cv.getContext('2d');
    for (let i = 0; i < DN.n; i++) {
      const v = Math.round(255 * (x[i] + 1) / 2);
      cx.fillStyle = `rgb(${v},${v},${v})`;
      cx.fillRect((i % DN.w) * PX, ((i / DN.w) | 0) * PX, PX, PX);
    }
    return (urls[key] = cv.toDataURL('image/png'));
  };
  let PICS = null;
  const pics = () => {
    if (PICS) return PICS;
    const y = DN.observe(DNOISE.p), xi = DN.icm(y, DNOISE.zeta, DNOISE.icmSweeps), mu = DN.cavi(y, DNOISE.zeta, DNOISE.caviSweeps);
    return (PICS = { y, xi, mu, ny: DN.wrong(y), ni: DN.wrong(xi), nc: DN.wrong(mu) });
  };
  FIGS.smiley = { size: [W, H], draw(g) {
    const P = pics();
    [[DN.truth, 'true image $z$', ''], [P.y, 'observed $\\cdat{x}$', `${P.ny} pixels flipped`],
      [P.xi, 'ICM', `${P.ni} wrong`], [P.mu, "CAVI's $\\mu$", `${P.nc} wrong (sign of $\\mu_i$)`]]
      .forEach(([x, title, under], j) => {
        const x0 = j * (IW + GAP);
        g.label(`t${j}`, sm(title, 20), [x0 + IW / 2, TOP - 6], 'b');
        g.el('image', { x: x0, y: TOP, width: IW, height: IH, href: url(j, x), preserveAspectRatio: 'none' });
        g.el('rect', { x: x0, y: TOP, width: IW, height: IH, fill: 'none', stroke: '#888', 'stroke-width': 1 });
        if (under) g.label(`u${j}`, sm(under, 19), [x0 + IW / 2, TOP + IH + 8], 't', { color: j > 1 ? C.ink : '#444' });
      });
  } };
}

// ---------------------------------------------------------------- slide 28: an autoencoder
// A deterministic encoder (neutral grey: not yet a distribution) to a 2-number latent vector, the decoder
// (purple, its role colour) back to an image x-hat, which training compares with x.
FIGS.aediag = { size: [780, 150], draw(g) {
  const cy = 58, s = 84;
  img(g, 'img/vae_x.png', 6, cy - s / 2, s, s);
  g.label('lx', sm('image $x$', 18), [48, cy + s / 2 + 6], 't', { color: C.data });
  g.arrow([96, cy], [122, cy], { color: '#555', w: 2 });
  trap(g, 186, cy, 120, 104, 40, C.mle);
  g.label('le', sm('encoder $g_\\phi$', 18), [186, cy], 'c', { color: 'mle' });
  g.arrow([250, cy], [276, cy], { color: '#555', w: 2 });
  g.el('rect', { x: 280, y: cy - 30, width: 176, height: 60, rx: 8, fill: '#f3f3f3', stroke: '#888', 'stroke-width': 1.5 });
  g.label('lz', sm('latent vector', 18), [368, cy - 11], 'c');
  g.label('lz2', sm('$z=g_\\phi(\\cdat{x})$: 2 numbers', 16), [368, cy + 14], 'c', { color: '#555' });
  g.arrow([460, cy], [486, cy], { color: '#555', w: 2 });
  trap(g, 550, cy, 120, 40, 104, C.pred);
  g.label('ld', sm('decoder $f_\\theta$', 18), [550, cy], 'c', { color: 'pred' });
  g.arrow([614, cy], [640, cy], { color: '#555', w: 2 });
  g.el('rect', { x: 644, y: cy - s / 2, width: s, height: s, fill: '#fff', stroke: C.pred, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  g.label('ly', '$\\hat x$', [644 + s / 2, cy], 'c', { color: 'pred' });
  g.label('ly2', sm('compared with $x$', 17), [644 + s / 2, cy + s / 2 + 6], 't', { color: 'pred' });
} };

// ---------------------------------------------------------------- slide 31: the VAE, one test image through it
const VEX = DATA.vae.example;
FIGS.vaediag = { size: [850, 200], draw(g) {
  const cy = 86, s = 100;
  img(g, 'img/vae_x.png', 6, cy - s / 2, s, s);
  g.label('lx', sm('image $x$', 18), [56, cy + s / 2 + 8], 't', { color: C.data });
  g.arrow([112, cy], [140, cy], { color: '#555', w: 2 });
  trap(g, 210, cy, 130, 120, 46, C.teal);
  g.label('le', sm('encoder', 19), [210, cy], 'c', { color: 'teal' });
  g.label('le2', sm('$q_\\phi(z\\mid x)$', 19), [210, cy + 72], 't', { color: 'teal' });
  g.arrow([280, cy], [306, cy], { color: '#555', w: 2 });
  g.el('rect', { x: 310, y: cy - 38, width: 208, height: 76, rx: 8, fill: C.teal, 'fill-opacity': 0.08, stroke: C.teal, 'stroke-width': 1.5 });
  g.label('mu', sm(`$\\mu_\\phi(\\cdat{x})=(${fx(VEX.mu[0], 2)},\\,${fx(VEX.mu[1], 2)})$`, 17), [414, cy - 15], 'c');
  g.label('sd', sm(`$\\sigma_\\phi(\\cdat{x})=(${fx(VEX.sd[0], 2)},\\,${fx(VEX.sd[1], 2)})$`, 17), [414, cy + 15], 'c');
  g.arrow([522, cy], [586, cy], { color: '#555', w: 2 });
  g.label('lz', '<div style="font-size:16px;text-align:center">latent<br>vector<br>$z$</div>', [554, cy - 6], 'b', { color: '#444' });
  trap(g, 656, cy, 130, 46, 120, C.pred);
  g.label('ld', sm('decoder', 19), [656, cy], 'c', { color: 'pred' });
  g.label('ld2', sm('$p_\\theta(x\\mid z)$', 19), [656, cy + 72], 't', { color: 'pred' });
  g.arrow([726, cy], [742, cy], { color: '#555', w: 2 });
  img(g, 'img/vae_xdec.png', 746, cy - s / 2, s, s);
  g.label('ly', sm('$f_\\theta(z)$ at $z=\\mu_\\phi(x)$', 17), [796, cy + s / 2 + 8], 't', { color: 'pred' });
} };

// ---------------------------------------------------------------- slide 33: the reparameterization as a computational graph
// Forward down the page, from the image to the loss; forward values on the walker's left, derivatives
// on the right (house rule).  st: 0 the random draw as one node, "draw z ~ q"; 1 the draw replaced by
// the input epsilon, the product and the sum, with the example's forward values; 2 backward messages.
FIGS.reparam = { size: [450, 540], draw(g, p) {
  const st = p.st ?? 0, f = clamp(st), b = clamp(st - 1), d0 = 1 - f;
  const N = { x: [215, 24], enc: [215, 92], mu: [112, 178], sg: [290, 178], eps: [400, 262], tm: [290, 262], pl: [215, 346],
    dec: [215, 428], loss: [215, 510], dr: [215, 300] };
  const R = { mu: 22, sg: 22, eps: 22, tm: 18, pl: 18 }, DW = 100, DH = 22;   // DW, DH: half-sizes of the draw node
  const clip = (a, bb, pad = 0) => {   // where the segment from node a toward node bb leaves a
    const [x, y] = N[a], [X, Y] = N[bb], d = Math.hypot(X - x, Y - y), ux = (X - x) / d, uy = (Y - y) / d;
    const t = a === 'dr' ? Math.min(DW / Math.abs(ux || 1e-9), DH / Math.abs(uy || 1e-9))
      : R[a] ?? (a === 'x' || a === 'loss' ? 17 / Math.abs(uy || 1e-9) : 22 / Math.abs(uy || 1e-9));
    return [x + ux * (Math.min(t, 60) + pad), y + uy * (Math.min(t, 60) + pad)];
  };
  // edges: always drawn, drawn with the reparameterization (opacity f), drawn with the draw node (1 - f)
  const E = [['x', 'enc'], ['enc', 'mu'], ['enc', 'sg'], ['mu', 'pl'], ['sg', 'tm'], ['eps', 'tm'], ['tm', 'pl'], ['pl', 'dec'], ['dec', 'loss']];
  const NEW = new Set(['mu-pl', 'sg-tm', 'eps-tm', 'tm-pl', 'pl-dec']);
  const ED = [['mu', 'dr'], ['sg', 'dr'], ['dr', 'dec']];
  const seg = E.map(([a, c]) => [clip(a, c), clip(c, a, 1.5)]), segD = ED.map(([a, c]) => [clip(a, c), clip(c, a, 1.5)]);
  const op = (a, c) => NEW.has(a + '-' + c) ? f : 1;
  // the backward path, shaded rose: every edge but the one from epsilon and the one from x
  E.forEach(([a, c], k) => { if (a !== 'eps' && a !== 'x') g.line(seg[k][0], seg[k][1], { stroke: C.rose, w: 12, so: 0.18, opacity: b, cap: 'round' }); });
  E.forEach(([a, c], k) => { const [s0, s1] = seg[k]; g.arrow(s0, s1, { color: '#555', w: 2, opacity: op(a, c) }); });
  ED.forEach((e, k) => { const [s0, s1] = segD[k]; g.arrow(s0, s1, { color: '#555', w: 2, opacity: d0 }); });
  g.el('rect', { x: 185, y: 7, width: 60, height: 34, rx: 6, fill: C.data, 'fill-opacity': 0.15, stroke: C.data, 'stroke-width': 1.5 });
  g.label('nx', '$x$', N.x, 'c');
  trapV(g, 215, 92, 40, 150, 92, C.teal);
  g.label('ne', sm('encoder $\\phi$', 19), N.enc, 'c', { color: 'teal' });
  g.el('rect', { x: N.dr[0] - DW, y: N.dr[1] - DH, width: 2 * DW, height: 2 * DH, rx: 8, fill: C.teal, 'fill-opacity': 0.08,
    stroke: C.teal, 'stroke-width': 1.5, opacity: d0 });
  g.label('ndr', sm('draw $z\\sim q_\\phi(z\\mid x)$', 19), N.dr, 'c', { opacity: d0 });
  [['mu', '$\\mu$'], ['sg', '$\\sigma$'], ['eps', '$\\varepsilon$'], ['tm', '$\\odot$'], ['pl', '$+$']].forEach(([k, s]) => {
    const o = k === 'mu' || k === 'sg' ? 1 : f;
    g.el('circle', { cx: N[k][0], cy: N[k][1], r: R[k], fill: k === 'eps' ? '#888' : '#fff', 'fill-opacity': k === 'eps' ? 0.12 : 1,
      stroke: k === 'eps' ? '#777' : C.ink, 'stroke-width': 2, opacity: o });
    g.label('n' + k, sm(s, k === 'tm' || k === 'pl' ? 22 : 23), N[k], 'c', { opacity: o });
  });
  trapV(g, 215, 428, 40, 92, 150, C.pred);
  g.label('nd', sm('decoder $\\theta$', 19), N.dec, 'c', { color: 'pred' });
  g.el('rect', { x: 185, y: 493, width: 60, height: 34, rx: 6, fill: C.rose, 'fill-opacity': 0.12, stroke: C.rose, 'stroke-width': 1.5 });
  g.label('nl', '$\\ell$', N.loss, 'c');
  const ex = { mu: E.findIndex(e => e[0] === 'mu'), sg: E.findIndex(e => e[0] === 'sg'), eps: E.findIndex(e => e[0] === 'eps'),
    tm: E.findIndex(e => e[0] === 'tm'), pl: E.findIndex(e => e[0] === 'pl') };
  const F = (key, k, s, t = 0.5) => edgeLab(g, 'f' + key, sm(s, 18), seg[k][0], seg[k][1], t, true, 11, { color: C.ink, opacity: f });
  const D = (key, k, s, t = 0.5) => edgeLab(g, 'b' + key, sm(s, 18), seg[k][0], seg[k][1], t, false, 11, { color: C.rose, opacity: b });
  F('mu', ex.mu, '$(1,2)$', 0.62); F('sg', ex.sg, '$(2,0.5)$'); F('eps', ex.eps, '$(0.5,-1)$'); F('tm', ex.tm, '$(1,-0.5)$');
  F('pl', ex.pl, '$z=(2,1.5)$');
  D('pl', ex.pl, '$\\partial\\ell/\\partial z$');
  D('mu', ex.mu, '$\\partial\\ell/\\partial\\mu=\\partial\\ell/\\partial z$', 0.45);
  D('sg', ex.sg, '$\\partial\\ell/\\partial\\sigma$<br>$=\\varepsilon\\odot\\partial\\ell/\\partial z$');
  g.label('bn', sm('no derivative<br>needed', 17), [N.eps[0], N.eps[1] + 28], 't', { color: '#666', opacity: b });
} };

// ---------------------------------------------------------------- slide 34: the training curve
const VC = DATA.vae.curve, VT2 = DATA.vae.test2;
FIGS.vaecurve = { size: [470, 390], draw(g) {
  const B = box2d(62, 40, 370, 290, 0, 44, 136, 174), P = g.plot(B);
  P.axes({ step: 5, xt: [10, 20, 30, 40], yt: [140, 150, 160, 170], ox: 0, oy: 136, grid: false, names: ['epoch', sm('$-\\cyes{\\cL}$ per image (nats)', 19)] });
  const ep = VC.train.map((_, i) => i + 1);
  P.path(ep.map((e, i) => [e, VC.test[i]]), { stroke: C.mle, w: 2.5, dash: '7 5' });
  P.path(ep.map((e, i) => [e, VC.train[i]]), { stroke: C.rose, w: 3 });
  P.dot([VC.kept, VT2.test_negelbo], { r: 6, color: 'mle' });
  P.label('te', sm(`test: ${fx(VT2.test_negelbo, 1)}`, 19), [VC.kept, VT2.test_negelbo + 1.4], 'br', { color: 'mle' });
  P.label('tr', sm('training', 19), [40, VC.train[39] - 1.0], 'tr', { color: 'rose' });
} };

// ---------------------------------------------------------------- slide 38: the latent space
// 3,000 test images at their encoder means, one categorical hue per digit, each cluster labelled at
// its median (nudged where labels would collide).
const VL = DATA.vae.latent, DIGC = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'];
const DIGMED = (() => {
  const out = [];
  for (let d = 0; d < 10; d++) {
    const xs = [], ys = [];
    VL.label.forEach((l, i) => { if (l === d) { xs.push(VL.z[i][0]); ys.push(VL.z[i][1]); } });
    const med = a => { const s = a.slice().sort((u, v) => u - v); return s[s.length >> 1]; };
    out.push([med(xs), med(ys)]);
  }
  return out;
})();
// digit -> [right, up] in pixels at label size 26, where clusters overlap (4 and 9; 3, 5 and 8)
const DIGNUDGE = { 3: [2, 14], 4: [-22, -12], 5: [14, -14], 8: [-16, -10], 9: [14, 16] };
function latentPlot(g, B, o = {}) {
  const P = g.plot(B);
  if (o.axes !== false) P.axes({ grid: false, xt: o.xt ?? [-4, -2, 0, 2], yt: o.yt ?? [-2, 0, 2], ox: B.xlo, oy: B.ylo, names: ['$z_1$', '$z_2$'] });
  P.cloud(VL.z, { r: o.r ?? 2.6, fo: o.fo ?? 0.55, each: i => ({ color: DIGC[VL.label[i]] }) });
  if (o.square) P.path([[-o.square, -o.square], [o.square, -o.square], [o.square, o.square], [-o.square, o.square], [-o.square, -o.square]], { stroke: C.ink, w: 2.5, dash: '7 5' });
  DIGMED.forEach(([x, y], d) => {
    const nd = DIGNUDGE[d] || [0, 0], k = (o.fs ?? 26) / 26;
    const dx = k * nd[0] / (B.X(1) - B.X(0)), dy = k * nd[1] / (B.Y(0) - B.Y(1));
    P.label('d' + d, `<b style="font-size:${o.fs ?? 26}px;color:${DIGC[d]}">${d}</b>`, [x + dx, y + dy], 'c');
  });
  return P;
}

// Slide 38: the decoded grid, the latent scatter with the grid's square, and (s = 1) prior samples.
const VG = DATA.vae.grid;
FIGS.manifold = { size: [1180, 356], draw(g, p) {
  const s = clamp(p.s ?? 0);
  img(g, 'img/vae_manifold.png', 40, 32, 322, 322);
  g.label('t1', sm('decoder means on a $12\\times12$ grid of latent vectors', 19), [201, 24], 'b');
  const B = box2d(480, 52, 262, 262, -4.5, 3.7, -4.0, 4.2);
  latentPlot(g, B, { square: VG.z1[VG.z1.length - 1], r: 1.8, fo: 0.5, fs: 20, xt: [-4, -2, 0, 2], yt: [-2, 0, 2] });
  g.label('t2', sm('encoder means; the grid\'s square', 19), [B.X(-0.4), 24], 'b');
  img(g, 'img/vae_samples.png', 850, 40, 300, 300, { opacity: s });
  g.label('t3', sm('decoder means at 64 draws $\\cpr{z\\sim\\cN(0,I)}$', 19), [1000, 24], 'b', { opacity: s });
} };

// ---------------------------------------------------------------- slide 36: reconstructions
// rows: the test images, then the decoder means f(mu(x)) of the 2-D and the 20-D model, bracketed on the right
FIGS.recon3 = { size: [880, 168], draw(g) {
  const x0 = 176, k = 1.85, W = 280 * k, h = 28 * k;
  img(g, 'img/vae_recon3.png', x0, 8, W, 84 * k);
  [['ten test images', '#444'], ['2-D latent vector', C.pred], ['20-D latent vector', C.pred]].forEach(([t, c], r) =>
    g.label('r' + r, sm(t, 20), [x0 - 12, 8 + h * (r + 0.5)], 'r', { color: c }));
  const bx = x0 + W + 10, y1 = 8 + h + 4, y2 = 8 + 3 * h - 4;
  g.path([[bx, y1], [bx + 8, y1], [bx + 8, y2], [bx, y2]], { stroke: C.pred, w: 2 });
  g.label('rb', sm('decoder means<br>$f_\\theta(\\mu_\\phi(x))$', 18), [bx + 16, (y1 + y2) / 2], 'l', { color: 'pred' });
} };

// ---------------------------------------------------------------- summary icons
Object.assign(ICONS, {
  elbo(svg) {
    el(svg, 'rect', { x: 6, y: 22, width: 66, height: 22, fill: C.teal, 'fill-opacity': 0.7 });
    el(svg, 'rect', { x: 72, y: 22, width: 30, height: 22, fill: C.violet, 'fill-opacity': 0.7 });
    el(svg, 'path', { d: 'M6,16 L6,10 L102,10 L102,16', fill: 'none', stroke: '#444', 'stroke-width': 1.5 });
  },
  kldir(svg) {
    let d = '', e = '';
    for (let i = 0; i <= 60; i++) { const x = -5 + 10 * i / 60, X = 8 + 94 * i / 60;
      d += (i ? 'L' : 'M') + X.toFixed(1) + ',' + (58 - 80 * (0.5 * npdf(x, -2, 0.7) + 0.5 * npdf(x, 2, 0.7))).toFixed(1);
      e += (i ? 'L' : 'M') + X.toFixed(1) + ',' + (58 - 80 * npdf(x, 2, 0.73)).toFixed(1); }
    el(svg, 'line', { x1: 6, y1: 58, x2: 104, y2: 58, stroke: C.axis, 'stroke-width': 1.5 });
    el(svg, 'path', { d, fill: 'none', stroke: C.post, 'stroke-width': 2.5 });
    el(svg, 'path', { d: e, fill: 'none', stroke: C.teal, 'stroke-width': 2.5 });
  },
  mf(svg) {
    el(svg, 'ellipse', { cx: 55, cy: 32, rx: 34, ry: 9, transform: 'rotate(-40 55 32)', fill: 'none', stroke: C.post, 'stroke-width': 2.5 });
    el(svg, 'circle', { cx: 55, cy: 32, r: 8, fill: 'none', stroke: C.teal, 'stroke-width': 2.5 });
  },
  vae(svg) {
    el(svg, 'path', { d: 'M6,12 L40,24 L40,40 L6,52 Z', fill: C.teal, 'fill-opacity': 0.15, stroke: C.teal, 'stroke-width': 2 });
    el(svg, 'circle', { cx: 55, cy: 32, r: 5, fill: C.ink });
    el(svg, 'path', { d: 'M70,24 L104,12 L104,52 L70,40 Z', fill: C.pred, 'fill-opacity': 0.15, stroke: C.pred, 'stroke-width': 2 });
  }
});
