// Spreads the directions of a noise map over background workers. A new calculation replaces the old one.

const size = Math.min(Math.max((navigator.hardwareConcurrency || 4) - 1, 1), 12);
const idle = [];
let started = 0, queue = [], current = null;

function next(worker) {
  const job = queue.shift();
  if (job) worker.postMessage(job); else idle.push(worker);
}

function start() {
  started++;
  const worker = new Worker(new URL('./noise-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { id, index, result } }) => {
    if (id === current?.id) {
      current.table[index] = result;
      if (--current.left === 0) current.resolve(current.table);
    }
    next(worker);
  };
  worker.onerror = (e) => { started--; current?.reject(new Error(e.message || 'The noise worker failed to start')); };
  next(worker);
}

/** Resolves to one result per path. A replaced calculation never resolves. */
export function calculate(paths, heard) {
  return new Promise((resolve, reject) => {
    const id = (current?.id ?? 0) + 1;
    current = { id, table: [], left: paths.length, resolve, reject };
    queue = paths.map((path, index) => ({ id, index, path, heard }));
    while (started < size) start();
    idle.splice(0).forEach(next);
  });
}
