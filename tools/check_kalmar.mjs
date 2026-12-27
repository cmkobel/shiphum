// Compares the model with measured sound over 10 km of sea in the Kalmar Strait, 15 to 21 June 2005 [bolin2009, boue2007].
// The plan and the limits for agreement were written in TODO.md before the first run. Run: node tools/check_kalmar.mjs
import { readFileSync } from 'node:fs';
import { groundImpedance, solve } from '../site/js/pe.js';
import { SHADOW, SOIL, smooth } from '../site/js/noise.js';

const data = JSON.parse(readFileSync(new URL('./kalmar2005.json', import.meta.url)));
const COAST = 9000, MICROPHONE = 9750, BIN = 500, SOURCE_HEIGHT = 30, MICROPHONE_HEIGHT = 1.7; // metres
// air: absorption over the path in dB, mean of the report. ztop as for the nearest band on the site.
// scale: what to add to the report's loss plus absorption. At 200 Hz the same measurements are 2.5 dB higher in the paper.
// At 80 Hz the paper is 9 to 13 dB below the report's own formula, which is used here, so the level cannot be judged.
const TONES = [{ hz: 80, air: 1.5, ztop: 900, scale: -3 }, { hz: 200, air: 7.6, ztop: 600, scale: 2.5 }];

function profile(c) {
  const z = data.heights;
  return (h) => {
    let k = 1;
    while (k < z.length - 1 && z[k] < h) k++;
    return h >= z[k] ? c[k] : c[k - 1] + ((c[k] - c[k - 1]) * (h - z[k - 1])) / (z[k] - z[k - 1]);
  };
}

/** Loss in dB from 1 m in front of the source to the microphone, calculated as on the site. */
function loss({ hz, air, ztop }, c, soil) {
  const speed = profile(c), b = Math.floor(MICROPHONE / BIN);
  const level = smooth(solve(hz, [{ to: COAST, c: speed }, { to: Infinity, c: speed, impedance: groundImpedance(hz, SOIL[soil]) }],
    SOURCE_HEIGHT, MICROPHONE_HEIGHT, 11500, BIN, { ztop, ppw: 5, stepLam: 1.4 }))[b];
  return air - Math.max(level, 20 * Math.log10(2 / MICROPHONE) - SHADOW);
}

const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const sd = (x) => Math.sqrt(mean(x.map((v) => (v - mean(x)) ** 2)));
const correlation = (x, y) => mean(x.map((v, i) => (v - mean(x)) * (y[i] - mean(y)))) / sd(x) / sd(y);

for (const tone of TONES) {
  const { hz, scale } = tone;
  const hours = data.hours.filter((h) => h[`loss${hz}`] !== null).map((h) => ({
    day: h.day, measured: h[`loss${hz}`] + scale, soft: loss(tone, h.c, 'soft'), hard: loss(tone, h.c, 'hard'),
    'paper, no turbulence': h[`calm${hz}`], 'paper, turbulence': h[`turbulent${hz}`],
  }));
  console.log(`\n${hz} Hz: loss in dB, ${hours.length} hours, measured spread ${sd(hours.map((h) => h.measured)).toFixed(1)} dB`);
  for (const name of ['soft', 'hard', 'paper, no turbulence', 'paper, turbulence']) {
    const known = hours.filter((h) => h[name] !== null), x = known.map((h) => h[name]), y = known.map((h) => h.measured);
    const difference = x.map((v, i) => v - y[i]);
    console.log(`  ${name.padEnd(21)} average difference ${mean(difference).toFixed(1).padStart(5)}  spread ${sd(difference).toFixed(1).padStart(4)}  correlation ${correlation(x, y).toFixed(2)}  (${known.length} hours)`);
  }
  console.log('  day  measured  soft  hard  measured in the paper');
  for (let day = 15; day <= 21; day++) {
    const d = hours.filter((h) => h.day === day), show = (k) => mean(d.map((h) => h[k])).toFixed(0).padStart(5);
    console.log(`  ${day} ${show('measured')}    ${show('soft')} ${show('hard')}     ${data[`paper${hz}`][day] ?? 'not given'}`);
  }
}
