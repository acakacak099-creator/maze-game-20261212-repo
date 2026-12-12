// World building: one level's maze, exit gate, locked doors with keys
// placed on the reachable side, gems, oil, spikes and sentry posts.
import { carveMaze, distanceField, farthestCell, FLOOR, WALL } from './maze.js';
import { shuffle } from './rng.js';

export function buildLevel(rng, spec, levelIndex) {
  const { cols, rows } = spec;
  const grid = carveMaze(rng, cols, rows);
  const start = { x: 1, y: 1 };
  const fromStart = distanceField(grid, cols, rows, start.x, start.y, null);
  const exit = farthestCell(fromStart, cols);

  const floors = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y * cols + x] === FLOOR) floors.push({ x, y, d: fromStart[y * cols + x] });
    }
  }
  const taken = new Set([start.y * cols + start.x, exit.y * cols + exit.x]);
  const claim = (cell) => { taken.add(cell.y * cols + cell.x); return cell; };
  const freeCells = (minDist) => shuffle(rng, floors.filter(
    (c) => !taken.has(c.y * cols + c.x) && c.d >= minDist));

  // Locked doors sit on corridor cells; each key is placed where the
  // player can reach it with every door still shut, so a level can
  // never lock its own key away.
  const doors = [];
  const doorCells = new Set();
  const corridorCells = freeCells(6).filter((c) => {
    const open = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .filter(([dx, dy]) => grid[(c.y + dy) * cols + c.x + dx] === FLOOR).length;
    return open === 2;
  });
  for (const cell of corridorCells) {
    if (doors.length >= spec.keys) break;
    if (doors.some((d) => Math.abs(d.x - cell.x) + Math.abs(d.y - cell.y) < 5)) continue;
    // A door must not seal the exit off from every key: check the exit
    // stays reachable once this door is the only thing opened.
    const trial = new Set([...doorCells, cell.y * cols + cell.x]);
    const reach = distanceField(grid, cols, rows, start.x, start.y, trial);
    const keySpots = floors.filter((c) => reach[c.y * cols + c.x] > 4
      && !taken.has(c.y * cols + c.x) && !trial.has(c.y * cols + c.x));
    if (keySpots.length < 3) continue;
    doors.push(claim({ x: cell.x, y: cell.y, open: false }));
    doorCells.add(cell.y * cols + cell.x);
  }
  const reachShut = distanceField(grid, cols, rows, start.x, start.y, doorCells);
  const keys = [];
  for (let i = 0; i < doors.length; i++) {
    const spots = shuffle(rng, floors.filter((c) => reachShut[c.y * cols + c.x] > 5
      && !taken.has(c.y * cols + c.x)));
    if (spots.length) keys.push(claim({ x: spots[0].x, y: spots[0].y, taken: false }));
  }

  const gems = freeCells(4).slice(0, spec.gems)
    .map((c) => claim({ x: c.x, y: c.y, taken: false }));
  const oils = freeCells(5).slice(0, 2)
    .map((c) => claim({ x: c.x, y: c.y, taken: false }));
  const spikes = freeCells(6).slice(0, spec.spikes)
    .map((c) => claim({ x: c.x, y: c.y }));
  const sentryPosts = freeCells(Math.floor(exit.dist * 0.45)).slice(0, spec.sentries)
    .map((c) => ({ x: c.x, y: c.y }));

  return {
    spec, levelIndex, cols, rows, grid, start,
    exit: { x: exit.x, y: exit.y },
    doors, keys, gems, oils, spikes, sentryPosts,
    explored: new Uint8Array(cols * rows),
    chalk: new Set(),
  };
}

export function cellAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) return WALL;
  return world.grid[y * world.cols + x];
}

export function doorAt(world, x, y) {
  return world.doors.find((d) => d.x === x && d.y === y && !d.open) || null;
}

export function blockedCells(world) {
  const blocked = new Set();
  for (const d of world.doors) if (!d.open) blocked.add(d.y * world.cols + d.x);
  return blocked;
}
