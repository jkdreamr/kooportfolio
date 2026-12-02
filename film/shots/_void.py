#!/usr/bin/env python3
# _void.py <preview dir>...: frames where the interior void colour (0,6,34) reaches down from the top edge of frame.
# Reports the share of the frame it covers; dark props touching the top edge can also match, so look at what it lists.
import sys, glob
from PIL import Image
import numpy as np
for d in sys.argv[1:]:
    bad = []
    for f in sorted(glob.glob(d + '/f*.png')):
        a = np.asarray(Image.open(f).convert('RGB')).astype(int)
        m = (a[..., 0] < 6) & (a[..., 1] < 13) & (abs(a[..., 2] - 34) < 7)
        run = np.cumprod(m, axis=0)  # 1 while the column is still void counting down from the top row
        p = 100 * run.mean()
        if run.sum() > 3: bad.append('%s:%.2f%%' % (f[-10:-4], p))
    print(d.split('/')[-1], len(bad), 'frames:', ' '.join(bad))
