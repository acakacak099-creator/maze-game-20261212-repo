// Screenshot staging: ?shot=cover|play|danger|clear puts the real game
// into a representative state (explored map, sentry near, gate found)
// so the maker's screenshots show the game itself, unedited.
import { findPath } from './maze.js';

function revealRadius(game, cx, cy, radius) {
  const { world } = game;
  for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) continue;
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius) {
        world.explored[y * world.cols + x] = 1;
      }
    }
  }
}

// Walk the solution path part-way, revealing as the lantern would, so
// the explored map looks like a real run's.
function walkSolution(game, fraction, helpers) {
  const { world } = game;
  const path = findPath(world.grid, world.cols, world.rows,
    world.start.x, world.start.y, world.exit.x, world.exit.y, null);
  if (!path) return null;
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= stop; i++) {
    revealRadius(game, path[i].x + 0.5, path[i].y + 0.5, game.sightRadius + 0.4);
  }
  const here = path[stop];
  game.player.x = here.x + 0.5;
  game.player.y = here.y + 0.5;
  game.player.steps = stop + 14;
  helpers.revealAround();
  helpers.refreshDerived();
  return path;
}

export function applyShot(game, shot, helpers) {
  if (shot === 'cover') {
    helpers.startLevel(1, false);
    game.state = 'title';
    walkSolution(game, 0.62, helpers);
    game.elapsed = 47;
    game.score = 1250;
    game.gemsGot = 3;
    game.player.keysHeld = 1;
    game.toast = '';
  } else if (shot === 'play') {
    helpers.startLevel(2, false);
    game.state = 'play';
    walkSolution(game, 0.55, helpers);
    game.elapsed = 83;
    game.score = 2400;
    game.gemsGot = 5;
    game.player.keysHeld = 1;
    game.oil = 38;
    game.toast = 'Brass key! Walk into a locked door.';
    game.toastUntil = game.time + 99;
  } else if (shot === 'danger') {
    helpers.startLevel(3, false);
    game.state = 'play';
    const path = walkSolution(game, 0.68, helpers);
    game.elapsed = 121;
    game.score = 3900;
    game.gemsGot = 7;
    game.player.hearts = 2;
    game.oil = 24;
    if (path && game.sentries.length) {
      const ahead = path[Math.min(path.length - 1, Math.floor(path.length * 0.68) + 3)];
      game.sentries[0].x = ahead.x + 0.5;
      game.sentries[0].y = ahead.y + 0.5;
      game.sentries[0].alert = 1;
      revealRadius(game, ahead.x + 0.5, ahead.y + 0.5, 2);
    }
    game.toast = 'A sentry has your scent — sprint or break line of sight!';
    game.toastUntil = game.time + 99;
    helpers.refreshDerived();
  } else if (shot === 'clear') {
    helpers.startLevel(1, false);
    game.state = 'play';
    walkSolution(game, 0.97, helpers);
    game.player.x = game.world.exit.x + 0.5;
    game.player.y = game.world.exit.y + 0.5;
    revealRadius(game, game.world.exit.x + 0.5, game.world.exit.y + 0.5, 6);
    game.elapsed = 96;
    game.score = 3150;
    game.gemsGot = 6;
    game.lastGain = 2140;
    game.lastParBonus = 140;
    game.state = 'clear';
    helpers.refreshDerived();
  }
  game.time = 12.35;
}
