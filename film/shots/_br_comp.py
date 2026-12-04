# Banner Rush frames for the edit and for the cinema screen (run from film/out after br.mjs is rendered with --subframes 16).
#  br_comp/sNNN.png  (NNN = s + 1): the arena render with the game's own card tray laid over it. The tray is DOM, so
#    br.mjs screenshots it over black (k) and over white (w); alpha = 1 - (w - k) / 255. From s 97 the tray leaves by
#    the bottom edge (16 sub-steps a frame, so it is blurred like the render).
#  br_ci/sNNN.png: the same frames pre-compensated for the cinema shot. The site's post pass compresses the picture
#    on the film-only screen and the projector beam lifts it; a colour matrix (measured by `--lut` from ci frame 49 against
#    br_comp/s049, which fill the frame identically) is inverted here so that the screen in ci shows the BR colours.
import sys, os, json
import numpy as np
from PIL import Image
RES = os.environ.get('RES', '960x540'); W, H = map(int, RES.split('x')); SC = H // 540; SUF = '' if SC == 1 else '_%d' % H  # RES=3840x2160: the 4K master
D = 'br_%s_30_mb16' % RES
def comp():
    os.makedirs('br_comp' + SUF, exist_ok=True)
    for S in range(59, 167):
        s = S - 60
        a = np.asarray(Image.open(D + '/f%06d.png' % S).convert('RGB')).astype(float)
        k = np.asarray(Image.open(D + '/hud/k%06d.png' % S).convert('RGB')).astype(float)
        w = np.asarray(Image.open(D + '/hud/w%06d.png' % S).convert('RGB')).astype(float)
        al = 1 - (w - k).mean(2, keepdims=True) / 255
        if s >= 62:  # the card is out of the hand (s 61): the tray leaves by the bottom edge over 8 frames
            acc = np.zeros_like(a); n = 16
            for j in range(n):
                u = min(1, (s - 62 + 0.5 * j / n) / 8.0); dy = int(round(SC * 175 * u * u * (3 - 2 * u)))
                k2 = np.zeros_like(k); a2 = np.zeros_like(al)
                if dy < H: k2[dy:] = k[:H - dy]; a2[dy:] = al[:H - dy]
                acc += a * (1 - a2) + k2
            o = acc / n
        else: o = a * (1 - al) + k
        Image.fromarray(np.clip(o, 0, 255).astype('uint8')).save('br_comp%s/s%03d.png' % (SUF, s + 1))
def lut(ci='ci_960x540_30/f000049.png'):  # ci rendered with CI_SRC=film/out/br_comp (no compensation)
    # the matrix is a colour fit, independent of resolution: it is measured once at 960x540 and the 4K master reuses it
    a = np.asarray(Image.open(ci).convert('RGB')).astype(float).reshape(-1, 3); b = np.asarray(Image.open('br_comp/s049.png').convert('RGB')).astype(float).reshape(-1, 3)
    M = np.linalg.lstsq(np.c_[b, np.ones(len(b))], a, rcond=None)[0]  # seen = [shown, 1] @ M (3x3 colour matrix + offset)
    json.dump(M.tolist(), open('br_ci_lut.json', 'w')); print(M.T.round(3))
def ci():
    M = np.array(json.load(open('br_ci_lut.json'))); inv = np.linalg.inv(M[:3]); os.makedirs('br_ci' + SUF, exist_ok=True)
    for i in range(0, 51):
        a = np.asarray(Image.open('br_comp%s/s%03d.png' % (SUF, i)).convert('RGB')).astype(float)
        Image.fromarray(np.clip((a - M[3]) @ inv, 0, 255).astype('uint8')).save('br_ci%s/s%03d.png' % (SUF, i))
if __name__ == '__main__':
    if '--lut' in sys.argv: lut()
    elif '--ci' in sys.argv: ci()
    else: comp()
