// Slide 29: the decoder of the 2-D VAE, run in the page.  A click or drag on the latent plane picks z;
// the decoder f_theta (VAEDEC, written by chat_files/part8-deck-scripts/export_decoder.py into
// vaedec.js) turns it into the image of pixel probabilities.  The figures' state is z1, z2 (a build
// step may set them); a click overrides them in every figure of the slide, as a slider would.

const VDEC = (() => {
  const raw = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const W3 = new Float32Array(raw(VAEDEC.W3)), b3 = new Float32Array(raw(VAEDEC.b3));
  const b4 = new Float32Array(raw(VAEDEC.b4)), s4 = new Float32Array(raw(VAEDEC.s4)), Q = new Int16Array(raw(VAEDEC.W4));
  const H = b3.length, D = b4.length, W4 = new Float32Array(H * D);
  for (let i = 0; i < H; i++) for (let j = 0; j < D; j++) W4[i * D + j] = Q[i * D + j] * s4[j];
  return { H, D, W3, b3, W4, b4 };
})();
// f_theta(z): 512 ReLU units, then one sigmoid per pixel
function vaeDecode(z1, z2) {
  const { H, D, W3, b3, W4, b4 } = VDEC, out = Float32Array.from(b4);
  for (let i = 0; i < H; i++) {
    const h = z1 * W3[i] + z2 * W3[H + i] + b3[i];
    if (h <= 0) continue;
    for (let j = 0, o = i * D; j < D; j++) out[j] += h * W4[o + j];
  }
  for (let j = 0; j < D; j++) out[j] = 1 / (1 + Math.exp(-out[j]));
  return out;
}
// the 28 x 28 probabilities as an image, white where a pixel is likely on
function vaeImageURL(px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 28;
  const cx = cv.getContext('2d'), im = cx.createImageData(28, 28);
  for (let j = 0; j < 784; j++) { const v = Math.round(255 * px[j]); im.data[4 * j] = im.data[4 * j + 1] = im.data[4 * j + 2] = v; im.data[4 * j + 3] = 255; }
  cx.putImageData(im, 0, 0);
  return cv.toDataURL();
}

// Four figures, each placeable on its own (the deck editor's move and zoom act on one figure): the
// latent vector z, the decoder, its output image, and the latent plane.  All share the state z1, z2.
FIGS.vaez = { size: [84, 150], draw(g, p) {
  const z1 = p.z1 ?? 0, z2 = p.z2 ?? 0, cy = 86;
  g.el('rect', { x: 12, y: cy - 34, width: 60, height: 68, rx: 6, fill: '#888', 'fill-opacity': 0.08, stroke: '#666', 'stroke-width': 2 });
  g.label('z1', sm(`$${fx(z1, 1)}$`, 20), [42, cy - 15], 'c'); g.label('z2', sm(`$${fx(z2, 1)}$`, 20), [42, cy + 17], 'c');
  g.label('zl', sm('$z$', 22), [42, cy - 40], 'b');
} };
FIGS.vaedecb = { size: [226, 172], draw(g) {
  const cy = 86;
  g.arrow([2, cy], [36, cy], { color: '#555', w: 2 });
  trap(g, 112, cy, 140, 50, 140, C.pred);
  g.label('dl', sm('decoder $f_\\theta$', 20), [112, cy - 10], 'c', { color: 'pred' });
  g.label('da', sm('$2\\to512\\to784$', 17), [112, cy + 18], 'c', { color: '#444' });
  g.arrow([186, cy], [222, cy], { color: '#555', w: 2 });
} };
FIGS.vaeimg = { size: [190, 230], draw(g, p) {
  const z1 = p.z1 ?? 0, z2 = p.z2 ?? 0;
  img(g, vaeImageURL(vaeDecode(z1, z2)), 19, 10, 152, 152);
  g.label('il', sm(`$f_\\theta(z)$ at $z=(${fx(z1, 2)},\\,${fx(z2, 2)})$:<br>one probability per pixel`, 18), [95, 170], 't', { color: '#444' });
} };
// the latent plane, with the prior's circles at 1 and 2 standard deviations
FIGS.vaeplane = { size: [470, 262], draw(g, p) {
  const z1 = p.z1 ?? 0, z2 = p.z2 ?? 0;
  const B = box2d(26, 22, 226, 226, -3, 3, -3, 3), P = g.plot(B);
  // where the images of each digit lie (img/vae_regions.png, chat_files/part8-deck-scripts/digit_regions.py)
  g.el('image', { href: 'img/vae_regions.png', x: B.x0, y: B.y0, width: B.W, height: B.H, preserveAspectRatio: 'none' });
  P.axes({ grid: false, xt: [-2, 2], yt: [-2, 2], names: ['$z_1$', '$z_2$'] });
  for (const r of [1, 2]) P.param(t => [r * Math.cos(2 * Math.PI * t), r * Math.sin(2 * Math.PI * t)],
    { from: 0, to: 1, n: 120, stroke: C.prior, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  // each digit's numeral at the median of its test images' latent vectors (slide 38's positions)
  DIGMED.forEach(([x, y], d) => {
    const nd = DIGNUDGE[d] || [0, 0], k = 19 / 26;
    const dx = k * nd[0] / (B.X(1) - B.X(0)), dy = k * nd[1] / (B.Y(0) - B.Y(1));
    P.label('dg' + d, `<b style="font-size:19px;color:${DIGC[d]};text-shadow:0 0 3px #fff,0 0 3px #fff">${d}</b>`,
      [clamp(x + dx, -2.7, 2.6), clamp(y + dy, -2.7, 2.7)], 'c');
  });
  g.label('pr', sm('prior $\\cpr{\\cN(0,I)}$:<br>circles at 1 and 2<br>standard deviations', 17), [290, 60], 'l', { color: '#444' });
  g.label('sh', sm('shading: where the<br>images of each<br>digit lie', 17), [262, 222], 'l', { color: '#444' });
  P.dot([z1, z2], { fill: C.ink, r: 7 });
  if (!PRINT) {
    g.label('hint', sm('click or drag in the plane<br>to choose $z$', 16), [290, 146], 'l', { color: '#999' });
    vaePlaneWire(g, B);
  }
} };
// The pointer on the plane: z under it, inside the window, set as the figure's z1, z2 (redrawn at most
// once per frame).  Presses outside the plane are ignored.
function vaePlaneWire(g, B) {
  const root = g.root;
  if (root._planeWired) return;
  root._planeWired = true;
  let down = false, at = null, raf = 0;
  const pick = e => {
    const r = g.svg.getBoundingClientRect(), k = r.width / g.W || 1;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };
  const inside = ([x, y]) => x >= B.x0 - 8 && x <= B.x0 + B.W + 8 && y >= B.y0 - 8 && y <= B.y0 + B.H + 8;
  const toZ = ([x, y]) => [clamp(B.xlo + (x - B.x0) / B.W * (B.xhi - B.xlo), B.xlo, B.xhi),
    clamp(B.yhi - (y - B.y0) / B.H * (B.yhi - B.ylo), B.ylo, B.yhi)];
  const set = () => {
    raf = 0;
    const [z1, z2] = at;
    root.closest('section').querySelectorAll('.fig[data-fig]').forEach(r => {
      const st = live.get(r) || {};
      cancelAnimationFrame(st.raf);
      const q = Object.assign({}, st.p || stateFor(r), { z1, z2 });
      st.p = q; st.user = Object.assign(st.user || {}, { z1, z2 }); live.set(r, st);
      FIGS[r.dataset.fig].render(r, q);
    });
  };
  root.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const xy = pick(e);
    if (!inside(xy)) return;
    down = true; at = toZ(xy); root.setPointerCapture(e.pointerId); set();
    e.preventDefault(); e.stopPropagation();
  });
  root.addEventListener('pointermove', e => {
    const xy = pick(e);
    root.style.cursor = inside(xy) || down ? 'crosshair' : '';
    if (!down) return;
    at = toZ(xy);
    if (!raf) raf = requestAnimationFrame(set);
  });
  const up = e => { if (!down) return; down = false; if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  root.addEventListener('click', e => e.stopPropagation());
}
