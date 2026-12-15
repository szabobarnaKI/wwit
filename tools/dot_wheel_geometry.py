# 0.1.31 (2026-12-15): why the dot wheel (variante-s) reverses near 12 deg/frame. After a step of s deg in one frame,
# each dot's nearest dot in the next frame is either itself moved forward (s), the same-ring dot behind (s - 30), or a
# dot of the NEIGHBOURING ring, which sits 15 deg offset: angle s - 15 at radius ratio ~1.27 (the spiral). This prints,
# per ring, the step at which that neighbouring-ring dot becomes nearer than the true one (nearest-neighbour matching).
# Usage: python3 tools/dot_wheel_geometry.py
import numpy as np
R = [9.95, 13.67, 18.18, 23.50, 30.09, 38.18, 48.43, 61.43, 78.22, 100.01]   # js/wheel.js RINGS radii
for i in range(1, 9):
    r = R[i]
    d = lambda r2, a: np.sqrt(r * r + r2 * r2 - 2 * r * r2 * np.cos(np.radians(a)))
    for s in np.arange(8, 15.001, 0.05):
        if min(d(R[i + 1], s - 15), d(R[i - 1], s - 15)) < d(r, s):
            print(f'ring {i + 1} (r {r}): neighbouring-ring dot nearer from {s:.2f} deg/frame'); break
