#!/usr/bin/env python3
"""Write data.js and img/ for the Dec 1 deck (variational inference and VAEs).

Reads the computed examples in chat_files/part8-deck-scripts/out/ (see that
folder's NUMBERS.md for how each was computed) and rounds what the slides
show.  From the saved 2-D VAE weights it also computes two things the scripts
do not write out: the decoder's probability image at z = (0, 0) (slide 28) and
the encoder's mean and standard deviation for one test image (slide 30).

    ~/.venvs/main/bin/python html-slides/71-1-variational-inference/make_data.py
"""
import json
import os
import shutil

import numpy as np
from PIL import Image
from scipy.special import expit
from scipy.stats import norm

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(REPO, 'chat_files', 'part8-deck-scripts', 'out')
IMG = os.path.join(HERE, 'img')
os.makedirs(IMG, exist_ok=True)


def load(name):
    with open(os.path.join(OUT, name)) as f:
        return json.load(f)


def r(v, d):
    return float(round(v, d))


D = {}

# ------------------------------------------------ slides 10 and 11: two fits to a two-mode target
kl = load('kl_directions.json')
D['kl'] = {
    'means': kl['target']['means'], 'sd': kl['target']['sds'][0], 'w': kl['target']['weights'],
    'rev': {k: r(kl['params']['q_rev'][k], 5) for k in ('mean', 'sd', 'KL_q_p', 'KL_p_q')},
    'fwd': {k: r(kl['params']['q_fwd'][k], 5) for k in ('mean', 'sd', 'KL_q_p', 'KL_p_q')},
}

# ------------------------------------------------ slides 13 and 16: mean-field fit of a correlated Gaussian
mf = load('meanfield_gauss2d.json')
D['mf'] = {
    'Sigma': mf['Sigma'], 'Lambda': mf['Lambda'],
    'm': mf['cavi']['m_full'], 'var': mf['cavi']['var_full'], 'kl': mf['cavi']['kl_q_p'],
    'floor': mf['cavi']['kl_floor'], 'qvar': mf['cavi']['q_var'], 'detSigma': mf['cavi']['det_Sigma'],
}

# ------------------------------------------------ slides 20 to 23: Bayesian linear regression with unknown noise
br = load('cavi_bayes_regression.json')
steps = br['steps']
D['br'] = {
    'x': br['x'], 'y': br['y'], 'n': br['n'], 'prior': br['prior'], 'sums': br['sums'], 'ls': br['ls'],
    'exact': br['exact'], 'logev': br['log_evidence'],
    # half-steps 0..6 and the converged q (the last entry)
    'steps': [{k: s[k] for k in ('half_step', 'nu', 'tau', 'a', 'b', 'elbo', 'gap')} for s in steps[:7] + [steps[-1]]],
    'halfSteps': br['half_steps'], 'vi': br['vi'], 'gap': br['final_gap'],
    # slide 21: three candidate q's with the ELBO's two terms, and the normal pairs that place q's points
    'cands': br['cands'], 'z': br['z'],
}

# ------------------------------------------------ slides 28 to 37: the VAE
v2 = load('vae2_stats.json')
v20 = load('vae20_stats.json')
lat = load('vae_latent.json')
grid = load('vae_manifold_grid.json')
D['vae'] = {
    'test2': {k: r(v2[k], 2) for k in ('test_negelbo', 'test_rec', 'test_kl')},
    'test20': {k: r(v20[k], 2) for k in ('test_negelbo', 'test_rec', 'test_kl')},
    'curve': {'train': [r(h['train_negelbo'], 2) for h in v2['history']],
              'test': [r(h['test_negelbo'], 2) for h in v2['history']],
              'kept': v2['epoch_kept']},
    'latent': {'z': [[r(a, 2), r(b, 2)] for a, b in lat['z']], 'label': lat['label']},
    'grid': {'z1': grid['z1'], 'z2': grid['z2']},
}

# images the deck shows, copied as they are
shutil.copy(os.path.join(OUT, 'vae_samples.png'), os.path.join(IMG, 'vae_samples.png'))

# slide 35: ten test digits over their 2-D and 20-D reconstructions, one strip
tiles = [[Image.open(os.path.join(OUT, 'tiles', d, f'{k}_{i}.png')).convert('L') for i in range(10)]
         for d, k in (('vae_recon', 'orig'), ('vae_recon', 'recon'), ('vae20_recon', 'recon'))]
strip = Image.new('L', (280, 84))
for row, ims in enumerate(tiles):
    for i, im in enumerate(ims):
        strip.paste(im, (28 * i, 28 * row))
strip.save(os.path.join(IMG, 'vae_recon3.png'))

# the 2-D model itself, for slides 28 and 30
W = np.load(os.path.join(OUT, 'vae2_weights.npz'))


def decode(z):
    g = np.maximum(np.asarray(z, np.float32) @ W['W3'] + W['b3'], 0)
    return expit(g @ W['W4'] + W['b4'])


def encode(x):
    h = np.maximum(x @ W['W1'] + W['b1'], 0)
    return h @ W['Wm'] + W['bm'], h @ W['Wv'] + W['bv']


def png(p, name):
    Image.fromarray(np.clip(np.round(p.reshape(28, 28) * 255), 0, 255).astype(np.uint8)).save(os.path.join(IMG, name))


png(decode([[0.0, 0.0]])[0], 'vae_decode00.png')

# slide 37: decoder means on a 12 x 12 grid of latent vectors, z = Phi^{-1}(q) for q evenly spaced from 0.03
# to 0.97 (the extent of out/vae_manifold.png's 20 x 20 grid); columns z1 increasing, rows z2 decreasing
G = 12
zg = norm.ppf(np.linspace(0.03, 0.97, G))
tiles = decode(np.array([[a, b] for b in zg[::-1] for a in zg])).reshape(G, G, 28, 28)
Image.fromarray(np.clip(np.round(tiles.transpose(0, 2, 1, 3).reshape(28 * G, 28 * G) * 255), 0, 255).astype(np.uint8)).save(
    os.path.join(IMG, 'vae_manifold.png'))
D['vae']['grid'] = {'z1': [r(v, 4) for v in zg], 'z2': [r(v, 4) for v in zg[::-1]]}

# slide 30: one test image (index 0 of the MNIST test set, a 7), its q and its decoded mean;
# binarized at half intensity, as vae_mnist.py trains and tests the model
with np.load(os.path.expanduser('~/.keras/datasets/mnist.npz')) as f:
    xte, yte = (f['x_test'].reshape(-1, 784) > 127).astype(np.float32), f['y_test']
IDX = 0
x = xte[IDX:IDX + 1]
mu, lv = encode(x)
sd = np.exp(0.5 * lv)
png(x[0], 'vae_x.png')
png(decode(mu)[0], 'vae_xdec.png')
D['vae']['example'] = {'index': IDX, 'digit': int(yte[IDX]), 'mu': [r(v, 2) for v in mu[0]], 'sd': [r(v, 3) for v in sd[0]]}

with open(os.path.join(HERE, 'data.js'), 'w') as f:
    f.write('// Written by make_data.py from chat_files/part8-deck-scripts/out/; do not edit.\n')
    f.write('const DATA = ' + json.dumps(D, separators=(',', ':')) + ';\n')

print('example image', IDX, 'digit', int(yte[IDX]), 'mu', mu[0], 'sd', sd[0])
print('test 2-D', D['vae']['test2'], '20-D', D['vae']['test20'])
print('wrote data.js', os.path.getsize(os.path.join(HERE, 'data.js')), 'bytes')
