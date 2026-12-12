// Actors: the lantern-bearer and the sentries that patrol the deep.
// Movement is smooth between cells; collisions resolve per axis so
// sliding along a wall feels forgiving.
import { PLAYER_SPEED, SENTRY_SPEED, SPRINT_MULT } from './config.js';
import { findPath } from './maze.js';
import { blockedCells, cellAt, doorAt } from './world.js';
import { WALL } from './maze.js';

export function makePlayer(start) {
  return {
    x: start.x + 0.5, y: start.y + 0.5,
    faceX: 1, faceY: 0, moving: false, sprinting: false,
    hearts: 3, keysHeld: 0, invuln: 0, stamina: 1, steps: 0,
    lastCellX: start.x, lastCellY: start.y,
  };
}

export function makeSentry(post, rng) {
  return {
    x: post.x + 0.5, y: post.y + 0.5,
    homeX: post.x, homeY: post.y,
    path: [], repath: rng() * 0.5, alert: 0, wobble: rng() * Math.PI * 2,
  };
}

function solidAt(world, x, y, player) {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cellAt(world, cx, cy) === WALL) return true;
  const door = doorAt(world, cx, cy);
  if (door && !(player && player.keysHeld > 0)) return true;
  return false;
}

export function movePlayer(world, player, input, dt, events) {
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) { player.stamina = Math.min(1, player.stamina + dt * 0.35); return; }
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  player.faceX = dx; player.faceY = dy;
  player.sprinting = input.sprint && player.stamina > 0.02;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - dt * 0.45);
  else player.stamina = Math.min(1, player.stamina + dt * 0.22);
  const speed = PLAYER_SPEED * (player.sprinting ? SPRINT_MULT : 1);
  const radius = 0.32;
  const tryX = player.x + dx * speed * dt;
  if (!solidAt(world, tryX + Math.sign(dx) * radius, player.y - radius * 0.8, player)
    && !solidAt(world, tryX + Math.sign(dx) * radius, player.y + radius * 0.8, player)) {
    player.x = tryX;
  }
  const tryY = player.y + dy * speed * dt;
  if (!solidAt(world, player.x - radius * 0.8, tryY + Math.sign(dy) * radius, player)
    && !solidAt(world, player.x + radius * 0.8, tryY + Math.sign(dy) * radius, player)) {
    player.y = tryY;
  }
  // Walking into a locked door with a key spends the key and opens it.
  const cellX = Math.floor(player.x + dx * 0.55);
  const cellY = Math.floor(player.y + dy * 0.55);
  const door = doorAt(world, cellX, cellY);
  if (door && player.keysHeld > 0) {
    door.open = true;
    player.keysHeld -= 1;
    events.push({ type: 'door', x: door.x, y: door.y });
  }
  const hereX = Math.floor(player.x);
  const hereY = Math.floor(player.y);
  if (hereX !== player.lastCellX || hereY !== player.lastCellY) {
    player.steps += 1;
    player.lastCellX = hereX;
    player.lastCellY = hereY;
  }
}

export function moveSentry(world, sentry, player, rng, dt) {
  sentry.wobble += dt * 6;
  const distToPlayer = Math.hypot(player.x - sentry.x, player.y - sentry.y);
  sentry.alert = distToPlayer < 5.5 ? 1 : Math.max(0, sentry.alert - dt * 0.4);
  sentry.repath -= dt;
  if (sentry.repath <= 0 || !sentry.path.length) {
    sentry.repath = 0.45;
    const blocked = blockedCells(world);
    let target;
    if (sentry.alert > 0.5) {
      target = { x: Math.floor(player.x), y: Math.floor(player.y) };
    } else {
      // Patrol: wander to a floor cell a few steps from home.
      target = { x: sentry.homeX, y: sentry.homeY };
      for (let tries = 0; tries < 12; tries++) {
        const tx = sentry.homeX + Math.floor(rng() * 11) - 5;
        const ty = sentry.homeY + Math.floor(rng() * 11) - 5;
        if (cellAt(world, tx, ty) !== WALL && !doorAt(world, tx, ty)) {
          target = { x: tx, y: ty };
          break;
        }
      }
    }
    const path = findPath(world.grid, world.cols, world.rows,
      Math.floor(sentry.x), Math.floor(sentry.y), target.x, target.y, blocked);
    sentry.path = path ? path.slice(1) : [];
  }
  const next = sentry.path[0];
  if (!next) return;
  const tx = next.x + 0.5;
  const ty = next.y + 0.5;
  const dx = tx - sentry.x;
  const dy = ty - sentry.y;
  const dist = Math.hypot(dx, dy);
  const speed = SENTRY_SPEED * (sentry.alert > 0.5 ? 1.18 : 0.8);
  if (dist < 0.06) { sentry.path.shift(); return; }
  sentry.x += (dx / dist) * Math.min(dist, speed * dt);
  sentry.y += (dy / dist) * Math.min(dist, speed * dt);
}
