// Maze carving: recursive backtracker with braided loops, plus the
// distance field every placement decision (exit, keys, sentries) uses.
import { shuffle } from './rng.js';

export const WALL = 1;
export const FLOOR = 0;
export const DIRS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function carveMaze(rng, cols, rows) {
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [{ x: 1, y: 1 }];
  grid[at(1, 1)] = FLOOR;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, wx: cur.x + d.x, wy: cur.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[at(c.x, c.y)] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(rng() * options.length)];
    grid[at(next.wx, next.wy)] = FLOOR;
    grid[at(next.x, next.y)] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: knock out some dead-end walls so wrong turns loop instead of
  // always ending, which gives sentries somewhere to patrol.
  const deadEnds = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[at(x, y)] !== FLOOR) continue;
      const open = DIRS.filter((d) => grid[at(x + d.x, y + d.y)] === FLOOR).length;
      if (open === 1) deadEnds.push({ x, y });
    }
  }
  shuffle(rng, deadEnds);
  for (const cell of deadEnds.slice(0, Math.floor(deadEnds.length * 0.45))) {
    const walls = DIRS
      .map((d) => ({ x: cell.x + d.x, y: cell.y + d.y, bx: cell.x + d.x * 2, by: cell.y + d.y * 2 }))
      .filter((c) => c.bx > 0 && c.by > 0 && c.bx < cols - 1 && c.by < rows - 1
        && grid[at(c.x, c.y)] === WALL && grid[at(c.bx, c.by)] === FLOOR);
    if (walls.length) {
      const w = walls[Math.floor(rng() * walls.length)];
      grid[at(w.x, w.y)] = FLOOR;
    }
  }
  return grid;
}

// Breadth-first distances over floor cells; blocked cells (locked doors)
// can be excluded so key placement stays reachable without the key.
export function distanceField(grid, cols, rows, sx, sy, blocked) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (dist[ni] !== -1 || grid[ni] === WALL) continue;
      if (blocked && blocked.has(ni)) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Shortest path of cells from (sx,sy) to (tx,ty), or null. Sentries use
// this to hunt; the compass uses its length for the "steps to exit" hint.
export function findPath(grid, cols, rows, sx, sy, tx, ty, blocked) {
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [sy * cols + sx];
  prev[sy * cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === ty * cols + tx) break;
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    for (const d of DIRS) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (prev[ni] !== -2 || grid[ni] === WALL) continue;
      if (blocked && blocked.has(ni) && ni !== ty * cols + tx) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * cols + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % cols, y: (cur / cols) | 0 });
  }
  return path.reverse();
}

export function farthestCell(dist, cols) {
  let best = 0;
  for (let i = 0; i < dist.length; i++) if (dist[i] > dist[best]) best = i;
  return { x: best % cols, y: (best / cols) | 0, dist: dist[best] };
}
