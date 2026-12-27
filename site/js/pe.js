// Sound level along one direction, solved with a wide-angle Crank-Nicolson parabolic equation.
// Method described in [gilbert1989] and [west1992], see the note in REFERENCES.md. Assumes a flat, acoustically hard surface and
// an effective sound speed (sound speed plus the wind component along the path). No turbulence.

/**
 * @param {number} freq Frequency in Hz.
 * @param {{to: number, c: (z: number) => number}[]} segments Sound speed profile by distance; each applies up to `to` metres.
 * @param {number} zs Source height in metres.
 * @param {number} zr Receiver height in metres.
 * @param {number} rmax Distance in metres.
 * @param {number} bin Width of the output bins in metres.
 * @returns {Float32Array} 10 log10 |p|^2 relative to free-field pressure at 1 m, energy-averaged per bin.
 */
export function solve(freq, segments, zs, zr, rmax, bin, { ppw = 6, stepLam = 1, ztop = 450, beam = 30 } = {}) {
  const c0 = segments[0].c(0);
  const k0 = (2 * Math.PI * freq) / c0;
  const lam = c0 / freq;
  const dz = lam / ppw;
  const absorber = Math.min(40 * lam, 300);
  const n = Math.ceil((ztop + absorber) / dz) + 1;
  const steps = Math.ceil(rmax / (lam * stepLam));
  const dr = rmax / steps;

  // Gaussian starting field plus its mirror image in the hard surface.
  const tan = Math.tan((beam * Math.PI) / 180);
  const pr = new Float64Array(n);
  const pi = new Float64Array(n);
  const g = (h) => Math.sqrt(k0) * tan * Math.exp(-0.5 * (k0 * h * tan) ** 2);
  for (let j = 0; j < n; j++) pr[j] = g(j * dz - zs) + g(j * dz + zs);

  // One step: psi <- (1 + a S) (1 + b S)^-1 psi, with a = (1 + i k0 dr) / 4 and b = (1 - i k0 dr) / 4.
  // Because (1 + a S) = a/b (1 + b S) + (1 - a/b), a single tridiagonal solve per step is enough.
  const x = k0 * dr;
  const [br, bi] = [0.25, -x / 4];
  const d2 = 1 + x * x;
  const [qr, qi] = [(1 - x * x) / d2, (2 * x) / d2]; // a / b
  const [tr, ti] = [1 - qr, -qi];
  const od = 1 / (k0 * dz) ** 2;
  const [lr, li] = [br * od, bi * od];
  const wr = new Float64Array(n), wi = new Float64Array(n); // 1 / pivot
  const er = new Float64Array(n), ei = new Float64Array(n); // upper factor

  function factor(c) {
    for (let j = 0; j < n; j++) {
      const z = j * dz;
      const m = (c0 / cellMean(c, z, dz)) ** 2;
      const sr = m - 1 - 2 * od;
      const si = z > ztop ? 0.5 * m * ((z - ztop) / absorber) ** 2 : 0;
      let dR = 1 + br * sr - bi * si;
      let dI = br * si + bi * sr;
      if (j) {
        dR -= lr * er[j - 1] - li * ei[j - 1];
        dI -= lr * ei[j - 1] + li * er[j - 1];
      }
      const q = dR * dR + dI * dI;
      wr[j] = dR / q;
      wi[j] = -dI / q;
      const up = j ? 1 : 2; // mirrored point below the surface
      er[j] = up * (lr * wr[j] - li * wi[j]);
      ei[j] = up * (lr * wi[j] + li * wr[j]);
    }
  }

  const yr = new Float64Array(n), yi = new Float64Array(n);
  const j0 = Math.min(Math.floor(zr / dz), n - 2);
  const f = zr / dz - j0;
  const bins = Math.round(rmax / bin);
  const sum = new Float64Array(bins);
  const count = new Uint32Array(bins);
  let seg = 0;
  factor(segments[0].c);
  for (let m = 1; m <= steps; m++) {
    const r = m * dr;
    if (r - dr >= segments[seg].to && seg < segments.length - 1) factor(segments[++seg].c);
    let ar = 0, ai = 0;
    for (let j = 0; j < n; j++) {
      const R = pr[j] - (lr * ar - li * ai);
      const I = pi[j] - (lr * ai + li * ar);
      ar = yr[j] = R * wr[j] - I * wi[j];
      ai = yi[j] = R * wi[j] + I * wr[j];
    }
    ar = 0; ai = 0;
    for (let j = n - 1; j >= 0; j--) {
      const R = yr[j] - (er[j] * ar - ei[j] * ai);
      const I = yi[j] - (er[j] * ai + ei[j] * ar);
      ar = R; ai = I;
      const P = pr[j], Q = pi[j];
      pr[j] = qr * P - qi * Q + tr * R - ti * I;
      pi[j] = qr * Q + qi * P + tr * I + ti * R;
    }
    const u = pr[j0] * (1 - f) + pr[j0 + 1] * f;
    const v = pi[j0] * (1 - f) + pi[j0 + 1] * f;
    const b = Math.min(Math.floor(r / bin), bins - 1);
    sum[b] += (u * u + v * v) / r;
    count[b]++;
  }
  return Float32Array.from(sum, (s, b) => 10 * Math.log10(Math.max(s / Math.max(count[b], 1), 1e-20)));
}

/** Mean over one grid cell. Point values misjudge the lowest metres, where wind changes fastest. */
function cellMean(c, z, dz) {
  const lo = Math.max(z - dz / 2, 0), h = z + dz / 2 - lo;
  let s = 0;
  for (let i = 0; i < 8; i++) s += c(lo + ((i + 0.5) / 8) * h);
  return s / 8;
}

/** Exact level over a hard surface in still, uniform air. Used to test the solver. */
export function stillAir(freq, c, zs, zr, r) {
  const k = (2 * Math.PI * freq) / c;
  const a = Math.hypot(r, zs - zr), b = Math.hypot(r, zs + zr);
  return 10 * Math.log10(1 / (a * a) + 1 / (b * b) + (2 * Math.cos(k * (b - a))) / (a * b));
}
