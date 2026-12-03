#!/usr/bin/env python3
"""Write data.js for the diffusion deck and print every number the deck adds.

Reads chat_files/part8-deck-scripts/out/ddpm2d.json and out/noise_off_off.npy (the 2-D DDPM of slides 9 and 20 to 23:
forward snapshots, generated points along the reverse chain, trajectories, the learned
score field) and writes DATA to data.js, coordinates rounded to 3 decimals.  It also
recomputes, from Ho et al.'s schedule (T = 1000, beta linear from 1e-4 to 0.02), the
numbers the slides quote that are not in NUMBERS.md: the forward-posterior coefficients
(slide 14), the bound's weights on each step (slide 17), and the guided densities of
the classifier-free guidance toy (slide 30). It also writes the deck's images from
chat_files/part8-deck-scripts/out/: the Stable Diffusion v1.4 samples of sd_guidance.py
(NUMBERS.md section 9) as JPEG at twice their display size, img/fox_noisy.png (slide 29's noisy input,
made from one of them), and a copy of the retrained VAE's samples (section 4).

    ~/.venvs/main/bin/python html-slides/71-3-diffusion/make_data.py
"""
import json
import os
import shutil

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'chat_files', 'part8-deck-scripts', 'out')
SD = os.path.join(OUT, 'sd')
IMG = os.path.join(HERE, 'img')

T = 1000
BETA = np.concatenate([[0.0], np.linspace(1e-4, 0.02, T)])   # index t = 0..T
ALPHA = 1 - BETA
ABAR = np.cumprod(ALPHA)                                      # ABAR[0] = 1


def r3(a):
    return np.round(np.asarray(a, float), 3).tolist()


def schedule():
    print('slide 6: signal and noise coefficients')
    for t in (100, 400, 1000):
        print(f'  t={t:4d}  sqrt(abar)={np.sqrt(ABAR[t]):.4f}  sqrt(1-abar)={np.sqrt(1 - ABAR[t]):.4f}')


def posterior():
    print('slide 14: q(x_{t-1} | x_t, x_0) = N(c0 x0 + ct xt, btilde)')
    for t in (2, 100, 1000):
        c0 = np.sqrt(ABAR[t - 1]) * BETA[t] / (1 - ABAR[t])
        ct = np.sqrt(ALPHA[t]) * (1 - ABAR[t - 1]) / (1 - ABAR[t])
        bt = (1 - ABAR[t - 1]) / (1 - ABAR[t]) * BETA[t]
        print(f'  t={t:4d}  coef x0={c0:.5f}  coef xt={ct:.5f}  sd={np.sqrt(bt):.5f}  (c0+ct={c0 + ct:.4f})')


def weights():
    # L_{t-1} - C = beta^2 / (2 sigma^2 alpha (1 - abar)) E||eps - eps_theta||^2, sigma^2 = beta
    w = BETA[1:] / (2 * ALPHA[1:] * (1 - ABAR[1:]))
    print('slide 17: weight of step t in the bound (sigma_t^2 = beta_t)')
    for t in (1, 2, 5, 10, 20, 50, 100, 200, 500, 1000):
        print(f'  t={t:4d}  w={w[t - 1]:.5f}  w/w_1000={w[t - 1] / w[-1]:.3f}')
    return w


def guidance():
    # three classes N(m, 0.6^2), m = -2, 0, 2, equal weights; class c = the one at +2
    x = np.linspace(-5, 6, 22001)
    dx = x[1] - x[0]
    comp = [np.exp(-(x - m) ** 2 / (2 * 0.36)) / np.sqrt(2 * np.pi * 0.36) for m in (-2, 0, 2)]
    px = sum(comp) / 3
    pc = comp[2]
    print('slide 30: guided density p(x|c)^(1+w) p(x)^(-w), normalized (class at +2)')
    for w in (0, 1, 3):
        f = np.exp((1 + w) * np.log(pc) - w * np.log(px))
        f /= f.sum() * dx
        mean = (x * f).sum() * dx
        sd = np.sqrt(((x - mean) ** 2 * f).sum() * dx)
        mode = x[np.argmax(f)]
        print(f'  w={w}  mean={mean:.3f}  sd={sd:.3f}  mode={mode:.3f}  mass below 1: {(f[x < 1]).sum() * dx:.4f}')


def network():
    emb, hid = 32, 128
    n = (2 + emb) * hid + hid + 2 * (hid * hid + hid) + hid * 2 + 2
    print(f'slide 20: eps_theta has {n} parameters (input 2 + {emb}, three hidden layers of {hid}, output 2)')


def main():
    schedule()
    posterior()
    weights()
    guidance()
    network()
    d = json.load(open(os.path.join(OUT, 'ddpm2d.json')))
    q = d['quality']
    print('slide 20: quality', q)
    print('slide 20: training', d['train'])
    out = {
        'data': r3(d['data']),
        'fwdT': d['forward_t'],
        'fwd': [r3(d['forward'][str(t)]) for t in d['forward_t']],
        'revT': d['reverse_t'],
        'rev': [r3(d['reverse'][str(t)]) for t in d['reverse_t']],
        'trajT': d['traj_t'],
        'traj': [r3(tr) for tr in d['trajectories']],
        'grid': d['score_grid'],
        'score': {k: r3(v) for k, v in d['score'].items()},
        'off': r3(noise_off()),
    }
    js = '// Written by make_data.py from chat_files/part8-deck-scripts/out/ddpm2d.json and out/noise_off_off.npy; do not edit.\n'
    js += 'const DATA = ' + json.dumps(out, separators=(',', ':')) + ';\n'
    with open(os.path.join(HERE, 'data.js'), 'w') as f:
        f.write(js)
    print(f'wrote data.js ({len(js) // 1024} KB)')
    # the eight trajectories' end points, to pick the ones the slide draws
    for i, tr in enumerate(d['trajectories']):
        print(f'  trajectory {i}: start {tr[0]}, end {tr[-1]}')
    sd_images()
    noisy_fox()


def noise_off():
    """Slide 23's inset: the final points of the sampler run with z = 0 at every step
    (noise_off_2d.py, NUMBERS.md section 8)."""
    off = np.load(os.path.join(OUT, 'noise_off_off.npy'))
    c = off.mean(0)
    r = np.sqrt(((off - c) ** 2).sum(1))
    print(f'slide 23: xi = 0 run, {len(off)} points, centre ({c[0]:.3f}, {c[1]:.3f}), all within {r.max():.3f}, '
          f'sd per coordinate ({off[:, 0].std():.3f}, {off[:, 1].std():.3f})')
    return off


def sd_images(big=512, small=160, row=240):
    """The Stable Diffusion images, 512 x 512 PNGs in out/sd/, as JPEG (quality 85) at twice the size each is shown,
    for high-resolution screens, and slide 2's sample at its full 512 px: the seed-1 sample at w = 6.5 on slide 2 and in slide 28's generation row (sd_fox.jpg), seed 3 as slide 28's
    training image (sd_pick3.jpg), and slide 32's two rows, the reverse chain at w = 6.5 (sd_chain_kk.jpg) and the
    guidance sweep (sd_w*.jpg). Also copies out/vae_samples.png, the retrained 2-D VAE's decoder means (slide 2)."""
    from PIL import Image
    def jpeg(src, dst, size):
        Image.open(os.path.join(SD, src)).convert('RGB').resize((size, size), Image.LANCZOS).save(
            os.path.join(IMG, dst), quality=85)
    jpeg('guidance_w6.5.png', 'sd_fox.jpg', big)
    jpeg('pick_seed3.png', 'sd_pick3.jpg', small)
    for k in (0, 10, 20, 30, 40, 50):
        jpeg(f'chain_step{k:02d}.png', f'sd_chain_{k:02d}.jpg', row)
    for w in ('0', '1', '3', '6.5'):
        jpeg(f'guidance_w{w}.png', f'sd_w{w}.jpg', row)
    shutil.copyfile(os.path.join(OUT, 'vae_samples.png'), os.path.join(IMG, 'vae_samples.png'))
    meta = json.load(open(os.path.join(SD, 'sd_guidance.json')))
    print(f"wrote the Stable Diffusion JPEGs: {meta['model']}, seed {meta['seed']}, {meta['sampler']}, "
          f"{meta['steps']} steps; copied vae_samples.png")


def noisy_fox(t=120, size=64, seed=27):
    """img/fox_noisy.png, slide 29's x_t: the Stable Diffusion sample of slide 2, scaled to [-1, 1], noised to
    step t in one draw, x_t = sqrt(abar_t) x_0 + sqrt(1 - abar_t) eps, and clipped back to [0, 255]."""
    from PIL import Image
    im = Image.open(os.path.join(SD, 'guidance_w6.5.png')).convert('RGB').resize((size, size), Image.LANCZOS)
    x0 = np.asarray(im, dtype=float) / 127.5 - 1
    beta = np.linspace(1e-4, 0.02, 1000)
    abar = np.cumprod(1 - beta)[t - 1]
    xt = np.sqrt(abar) * x0 + np.sqrt(1 - abar) * np.random.default_rng(seed).standard_normal(x0.shape)
    Image.fromarray(np.clip((xt + 1) * 127.5, 0, 255).astype(np.uint8)).save(os.path.join(HERE, 'img', 'fox_noisy.png'))
    print(f'wrote img/fox_noisy.png (t = {t}, sqrt(abar) = {np.sqrt(abar):.3f}, sqrt(1 - abar) = {np.sqrt(1 - abar):.3f})')


if __name__ == '__main__':
    main()
