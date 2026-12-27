// Spreads the directions of a calculation over background workers.
// Each slot holds one calculation; a new one replaces the old. Earlier slots go first.

const SLOTS = ['map', 'area', 'ahead', 'forecast'];
const size = Math.min(Math.max((navigator.hardwareConcurrency || 4) - 1, 1), 12);
const idle = [], current = {};
let started = 0, count = 0;

function next(worker) {
  const slot = SLOTS.find((s) => current[s]?.queue.length);
  if (slot) worker.postMessage(current[slot].queue.shift()); else idle.push(worker);
}

function start() {
  started++;
  const worker = new Worker(new URL('./noise-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { slot, id, index, result } }) => {
    const task = current[slot];
    if (id === task?.id) {
      task.results[index] = result;
      task.onResult?.(index, result);
      if (--task.left === 0) task.resolve(task.results);
    }
    next(worker);
  };
  worker.onerror = (e) => {
    started--;
    for (const slot of SLOTS) current[slot]?.reject(new Error(e.message || 'The noise worker failed to start'));
  };
  next(worker);
}

/** Resolves to one result per path. A replaced calculation never resolves. `only` limits it to some bands.
 * `onResult(index, result)` is called as each path is finished. */
export function calculate(slot, paths, heard, only, onResult) {
  return new Promise((resolve, reject) => {
    const id = ++count;
    current[slot] = { id, results: [], left: paths.length, onResult, resolve, reject, queue: paths.map((path, index) => ({ slot, id, index, path, heard, only })) };
    while (started < size) start();
    idle.splice(0).forEach(next);
  });
}
