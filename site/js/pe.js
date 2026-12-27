// Sound level along one direction, solved with a wide-angle Crank-Nicolson parabolic equation.
// Method as in [gilbert1989] and [west1992]. Assumes a flat surface, hard unless an impedance is given, and
// an effective sound speed (sound speed plus the wind component along the path). No turbulence.

/**
 * @param {number} freq Frequency in Hz.
 * @param {{to: number, c: (z: number) => number, impedance?: [number, number]}[]} segments Conditions by distance, each up to
 *   `to` metres: sound speed by height, and ground impedance relative to air (real, imaginary). No impedance means hard.
 * @param {number} zs Source height in metres.
 * @param {number} zr Receiver height in metres.
 * @param {number} rmax Distance in metres.
 * @param {number} bin Width of the output bins in metres.
 * @param {object} options Grid settings. `reach`: stop at this distance in metres. `floor`: levels this far from free field, in dB,
 *   do not matter, so stop when no more than that is left. The last level is repeated in the bins that are not reached.
 * @returns {Float32Array} 10 log10 |p|^2 relative to free-field pressure at 1 m, energy-averaged per bin.
 */
export function solve(freq, segments, zs, zr, rmax, bin, { ppw = 6, stepLam = 1, ztop = 450, beam = 30, reach = rmax, floor = -Infinity } = {}) {
  const c0 = segments[0].c(0);
  const k0 = (2 * Math.PI * freq) / c0;
  const lam = c0 / freq;
  const dz = lam / ppw;
  const absorber = Math.min(40 * lam, 300);
  const mid = Math.ceil((ztop + absorber) / dz / 2);
  const n = 2 * mid + 1;
  const steps = Math.ceil(rmax / (lam * stepLam));
  const dr = rmax / steps;

  // Gaussian starting field plus its mirror image in the hard surface.
  const tan = Math.tan((beam * Math.PI) / 180);
  const pr = new Float64Array(n);
  const pi = new Float64Array(n);
  const g = (h) => Math.sqrt(k0) * tan * Math.exp(-0.5 * (k0 * h * tan) ** 2);
  for (let j = 0; j < n; j++) pr[j] = g(j * dz - zs) + g(j * dz + zs);

  // One step: psi <- (1 + a S) (1 + b S)^-1 psi, with a = (1 + i k0 dr) / 4 and b = (1 - i k0 dr) / 4.
  // Because (1 + a S) = a/b (1 + b S) + (1 - a/b), a single tridiagonal solve per step is enough:
  // psi <- a/b psi + (1 - a/b) (1 + b S)^-1 psi. The factor a/b only turns the phase of the whole field, which does not
  // change the level. Leaving it out gives psi <- psi + t (1 + b S)^-1 psi, with t = b/a - 1.
  const x = k0 * dr;
  const [br, bi] = [0.25, -x / 4];
  const d2 = 1 + x * x;
  const [tr, ti] = [(1 - x * x) / d2 - 1, (-2 * x) / d2];
  const od = 1 / (k0 * dz) ** 2;
  const [lr, li] = [br * od, bi * od];
  const wr = new Float64Array(n), wi = new Float64Array(n); // t / pivot
  const er = new Float64Array(n), ei = new Float64Array(n); // coupling to the neighbour nearer the middle, over the pivot

  const index = new Float64Array(n); // squared refractive index
  let profile = null;

  function factor({ c, impedance }) {
    if (c !== profile) for (let j = 0; j < n; j++) index[j] = (c0 / cellMean(c, j * dz, dz)) ** 2;
    profile = c;
    // The ground enters through the mirrored point below the surface [west1992, section 5].
    let gr = 0, gi = 0;
    if (impedance) {
      const [re, im] = impedance, q = (re * re + im * im) * k0 * dz;
      gr = (2 * im) / q;
      gi = (2 * re) / q;
    }
    // Eliminate from both ends towards the middle. A processor can then work on two points at the same time.
    const pivot = (j, ...done) => {
      const z = j * dz, m = index[j];
      const sr = m - 1 - 2 * od + (j ? 0 : gr);
      const si = (z > ztop ? 0.5 * m * ((z - ztop) / absorber) ** 2 : 0) + (j ? 0 : gi);
      let dR = 1 + br * sr - bi * si, dI = br * si + bi * sr;
      for (const k of done) {
        dR -= lr * er[k] - li * ei[k];
        dI -= lr * ei[k] + li * er[k];
      }
      const q = dR * dR + dI * dI, both = j ? 1 : 2; // twice at the surface, for the mirrored point below it
      er[j] = (both * (lr * dR + li * dI)) / q;
      ei[j] = (both * (li * dR - lr * dI)) / q;
      wr[j] = (tr * dR + ti * dI) / q;
      wi[j] = (ti * dR - tr * dI) / q;
    };
    pivot(0); pivot(n - 1);
    for (let j = 1; j < mid; j++) { pivot(j, j - 1); pivot(n - 1 - j, n - j); }
    pivot(mid, mid - 1, mid + 1);
  }

  const strongest = () => { let e = 0; for (let j = 0; j < n; j++) e = Math.max(e, pr[j] * pr[j] + pi[j] * pi[j]); return e; };
  const yr = new Float64Array(n), yi = new Float64Array(n);
  const j0 = Math.min(Math.floor(zr / dz), n - 2);
  const f = zr / dz - j0;
  const bins = Math.round(rmax / bin);
  const sum = new Float64Array(bins);
  const count = new Uint32Array(bins);
  let seg = 0;
  // Stop when the strongest sound at any height is 10 dB below the lowest level that matters.
  const enough = 10 ** (floor / 10 - 1) / rmax;
  factor(segments[0]);
  for (let m = 1; m <= steps; m++) {
    const r = m * dr;
    if (r - dr > reach || (m % 50 === 0 && strongest() < enough)) break;
    if (r - dr >= segments[seg].to && seg < segments.length - 1) {
      while (r - dr >= segments[seg + 1].to && seg < segments.length - 2) seg++;
      factor(segments[++seg]);
    }
    let ar = 0, ai = 0, cr = 0, ci = 0;
    for (let j = 0, k = n - 1; j < mid; j++, k--) {
      const A = pr[j], B = pi[j], w = wr[j], v = wi[j], e = er[j], g = ei[j];
      const a = A * w - B * v - (e * ar - g * ai);
      yi[j] = ai = A * v + B * w - (e * ai + g * ar);
      yr[j] = ar = a;
      const C = pr[k], D = pi[k], W = wr[k], V = wi[k], E = er[k], G = ei[k];
      const c = C * W - D * V - (E * cr - G * ci);
      yi[k] = ci = C * V + D * W - (E * ci + G * cr);
      yr[k] = cr = c;
    }
    const sr = ar + cr, si = ai + ci;
    ar = cr = pr[mid] * wr[mid] - pi[mid] * wi[mid] - (er[mid] * sr - ei[mid] * si);
    ai = ci = pr[mid] * wi[mid] + pi[mid] * wr[mid] - (er[mid] * si + ei[mid] * sr);
    pr[mid] += ar;
    pi[mid] += ai;
    for (let j = mid - 1, k = mid + 1; j >= 0; j--, k++) {
      const e = er[j], g = ei[j], a = yr[j] - (e * ar - g * ai);
      ai = yi[j] - (e * ai + g * ar);
      ar = a;
      pr[j] += ar;
      pi[j] += ai;
      const E = er[k], G = ei[k], c = yr[k] - (E * cr - G * ci);
      ci = yi[k] - (E * ci + G * cr);
      cr = c;
      pr[k] += cr;
      pi[k] += ci;
    }
    const u = pr[j0] * (1 - f) + pr[j0 + 1] * f;
    const v = pi[j0] * (1 - f) + pi[j0 + 1] * f;
    const b = Math.min(Math.floor(r / bin), bins - 1);
    sum[b] += (u * u + v * v) / r;
    count[b]++;
  }
  const level = new Float32Array(bins);
  for (let b = 0; b < bins; b++) level[b] = count[b] ? 10 * Math.log10(Math.max(sum[b] / count[b], 1e-20)) : b ? level[b - 1] : -200;
  return level;
}

/** Mean over one grid cell. Point values misjudge the lowest metres, where wind changes fastest. */
function cellMean(c, z, dz) {
  const lo = Math.max(z - dz / 2, 0), h = z + dz / 2 - lo;
  let s = 0;
  for (let i = 0; i < 8; i++) s += c(lo + ((i + 0.5) / 8) * h);
  return s / 8;
}

/** Impedance of porous ground relative to air, for a flow resistivity in cgs rayls (Delany and Bazley, see [gilbert1989]). */
export function groundImpedance(freq, resistivity) {
  const x = freq / resistivity;
  return [1 + 9.08 * x ** -0.75, 11.9 * x ** -0.73];
}

/** Exact level over a hard surface in still, uniform air. Used to test the solver. */
export function stillAir(freq, c, zs, zr, r) {
  const k = (2 * Math.PI * freq) / c;
  const a = Math.hypot(r, zs - zr), b = Math.hypot(r, zs + zr);
  return 10 * Math.log10(1 / (a * a) + 1 / (b * b) + (2 * Math.cos(k * (b - a))) / (a * b));
}
