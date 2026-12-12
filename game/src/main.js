// Lantern Deep: descend five sunken mazes with a lantern, a compass
// and a stick of chalk. Reach the golden gate before the sentries,
// spikes and darkness spend your hearts.
import { LEVELS, LANTERN_RADIUS, OIL_SECONDS, SCORE, TILE } from './config.js';
import { makeRng } from './rng.js';
import { findPath } from './maze.js';
import { blockedCells, buildLevel } from './world.js';
import { makePlayer, makeSentry, movePlayer, moveSentry } from './actors.js';
import { cameraFor, drawBanner, drawMaze, drawPanel, drawToast, formatTime } from './render.js';
import { makeInput } from './input.js';
import { sfx, unlockAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = Number(params.get('seed')) || 20261212;

const game = {
  state: 'title', // title | play | clear | over | win | pause
  levelIndex: 0,
  world: null,
  player: null,
  sentries: [],
  rng: makeRng(baseSeed),
  time: 0,
  elapsed: 0,
  totalTime: 0,
  score: 0,
  gemsGot: 0,
  oil: 60,
  sightRadius: LANTERN_RADIUS,
  exploredPct: 0,
  exitSteps: null,
  toast: '',
  toastUntil: 0,
  lastStepSound: 0,
  runSeed: baseSeed,
};

function toast(text) {
  game.toast = text;
  game.toastUntil = game.time + 2.6;
}

function startLevel(index, keepScore) {
  game.levelIndex = index;
  const rng = makeRng(game.runSeed + index * 7919);
  game.rng = rng;
  game.world = buildLevel(rng, LEVELS[index], index);
  const hearts = game.player ? game.player.hearts : 3;
  game.player = makePlayer(game.world.start);
  game.player.hearts = index === 0 ? 3 : Math.min(3, hearts + 1);
  game.sentries = game.world.sentryPosts.map((post) => makeSentry(post, rng));
  game.elapsed = 0;
  game.gemsGot = 0;
  game.oil = Math.max(game.oil, 45);
  if (!keepScore) { game.score = 0; game.totalTime = 0; }
  revealAround();
  refreshDerived();
}

function revealAround() {
  const { world, player } = game;
  const r = Math.ceil(game.sightRadius);
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) continue;
      if (Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) <= game.sightRadius + 0.4) {
        world.explored[y * world.cols + x] = 1;
      }
    }
  }
}

function refreshDerived() {
  const { world, player } = game;
  let seen = 0;
  let floors = 0;
  for (let i = 0; i < world.grid.length; i++) {
    if (world.grid[i] === 0) { floors++; if (world.explored[i]) seen++; }
  }
  game.exploredPct = Math.round((seen / Math.max(1, floors)) * 100);
  const path = findPath(world.grid, world.cols, world.rows,
    Math.floor(player.x), Math.floor(player.y),
    world.exit.x, world.exit.y, blockedCells(world));
  game.exitSteps = path ? path.length - 1 : null;
  game.sightRadius = game.oil > 0 ? LANTERN_RADIUS : 2.2;
}

function hurtPlayer(cause) {
  const { player, world } = game;
  if (player.invuln > 0) return;
  player.hearts -= 1;
  player.invuln = 1.6;
  if (cause === 'spike') sfx.spike(); else sfx.hurt();
  if (player.hearts <= 0) {
    game.state = 'over';
    sfx.over();
    return;
  }
  toast(cause === 'spike' ? 'Spikes! A heart lost.' : 'Caught! Back to the stair.');
  if (cause === 'sentry') {
    player.x = world.start.x + 0.5;
    player.y = world.start.y + 0.5;
    game.elapsed += 10;
  }
}

function collect() {
  const { world, player } = game;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (const gem of world.gems) {
    if (!gem.taken && gem.x === cx && gem.y === cy) {
      gem.taken = true;
      game.gemsGot += 1;
      game.score += SCORE.gem;
      sfx.gem();
      toast('Gem +' + SCORE.gem);
    }
  }
  for (const key of world.keys) {
    if (!key.taken && key.x === cx && key.y === cy) {
      key.taken = true;
      player.keysHeld += 1;
      game.score += SCORE.key;
      sfx.key();
      toast('Brass key! Walk into a locked door.');
    }
  }
  for (const oil of world.oils) {
    if (!oil.taken && oil.x === cx && oil.y === cy) {
      oil.taken = true;
      game.oil = Math.min(75, game.oil + OIL_SECONDS);
      sfx.oil();
      toast('Lantern oil +' + OIL_SECONDS + 's');
    }
  }
  const spikesArmed = Math.floor(game.time * 0.9) % 2 === 0;
  if (spikesArmed && world.spikes.some((s) => s.x === cx && s.y === cy)) {
    hurtPlayer('spike');
  }
  if (cx === world.exit.x && cy === world.exit.y && game.state === 'play') {
    levelClear();
  }
}

function levelClear() {
  const parBonus = Math.max(0, Math.floor(game.world.spec.par - game.elapsed)) * SCORE.parSecond;
  const gained = SCORE.levelClear + parBonus + game.player.hearts * SCORE.heartBonus;
  game.score += gained;
  game.totalTime += game.elapsed;
  game.lastGain = gained;
  game.lastParBonus = parBonus;
  sfx.clear();
  game.state = game.levelIndex >= LEVELS.length - 1 ? 'win' : 'clear';
}

function update(dt) {
  game.time += dt;
  if (game.state !== 'play') return;
  game.elapsed += dt;
  game.oil = Math.max(0, game.oil - dt);
  if (game.player.invuln > 0) game.player.invuln -= dt;
  const events = [];
  const stepsBefore = game.player.steps;
  movePlayer(game.world, game.player, input, dt, events);
  if (game.player.steps > stepsBefore && game.time - game.lastStepSound > 0.16) {
    game.lastStepSound = game.time;
    sfx.step();
  }
  for (const event of events) {
    if (event.type === 'door') { sfx.door(); toast('Door unlocked.'); }
  }
  for (const sentry of game.sentries) {
    const wasAlert = sentry.alert > 0.5;
    moveSentry(game.world, sentry, game.player, game.rng, dt);
    if (!wasAlert && sentry.alert > 0.5) sfx.alert();
    if (Math.hypot(sentry.x - game.player.x, sentry.y - game.player.y) < 0.55) {
      hurtPlayer('sentry');
    }
  }
  revealAround();
  collect();
  refreshDerived();
}

function draw() {
  drawMaze(ctx, game);
  drawPanel(ctx, game);
  if (game.state === 'title') {
    drawBanner(ctx, 'LANTERN DEEP', [
      'Five sunken mazes. One lantern. A golden gate in the dark.',
      'Explore to fill the map, find brass keys, dodge the sentries.',
      'Move WASD / arrows · Sprint Shift · Chalk C or click',
      '',
      'Press Enter to descend',
    ]);
  } else if (game.state === 'clear') {
    drawBanner(ctx, 'GATE REACHED', [
      game.world.spec.name + ' cleared in ' + formatTime(game.elapsed)
        + ' · ' + game.player.steps + ' steps · ' + game.exploredPct + '% mapped',
      'Level bonus +' + game.lastGain.toLocaleString('en-US')
        + (game.lastParBonus ? ' (par bonus +' + game.lastParBonus + ')' : ''),
      'Score ' + game.score.toLocaleString('en-US'),
      '',
      'Press Enter for ' + LEVELS[game.levelIndex + 1].name,
    ]);
  } else if (game.state === 'win') {
    drawBanner(ctx, 'THE SUNKEN HEART', [
      'You crossed all five mazes and the lantern still burns.',
      'Total time ' + formatTime(game.totalTime) + ' · Final score '
        + game.score.toLocaleString('en-US'),
      '',
      'Press Enter to descend again',
    ], '#5ce08a');
  } else if (game.state === 'over') {
    drawBanner(ctx, 'THE DARK KEEPS YOU', [
      'The lantern gutters out in ' + game.world.spec.name + '.',
      'Score ' + game.score.toLocaleString('en-US') + ' · reached level '
        + (game.levelIndex + 1) + ' of 5',
      '',
      'Press Enter to try again',
    ], '#ff5470');
  } else if (game.state === 'pause') {
    drawBanner(ctx, 'PAUSED', ['Press P to keep exploring']);
  }
  if (game.toast && game.time < game.toastUntil && game.state === 'play') {
    drawToast(ctx, game.toast);
  }
}

function confirm() {
  unlockAudio();
  if (game.state === 'title') game.state = 'play';
  else if (game.state === 'clear') { startLevel(game.levelIndex + 1, true); game.state = 'play'; }
  else if (game.state === 'win' || game.state === 'over') {
    game.runSeed = (Math.random() * 1e9) | 0;
    game.oil = 60;
    startLevel(0, false);
    game.state = 'play';
  }
}

const input = makeInput(canvas, {
  onAnyKey: unlockAudio,
  onConfirm: confirm,
  onPause: () => {
    if (game.state === 'play') game.state = 'pause';
    else if (game.state === 'pause') game.state = 'play';
  },
  onRestart: () => {
    if (game.state === 'play' || game.state === 'pause') {
      startLevel(game.levelIndex, true);
      game.state = 'play';
      toast('Level restarted.');
    }
  },
  onMap: () => toast('Explored ' + game.exploredPct + '% — the map fills as you go.'),
  onChalk: () => {
    if (game.state !== 'play') return;
    const idx = Math.floor(game.player.y) * game.world.cols + Math.floor(game.player.x);
    if (game.world.chalk.has(idx)) game.world.chalk.delete(idx);
    else { game.world.chalk.add(idx); sfx.chalk(); }
  },
  onClick: (px, py) => {
    if (game.state === 'title' || game.state === 'clear'
      || game.state === 'win' || game.state === 'over') { confirm(); return; }
    if (game.state !== 'play') return;
    const { camX, camY } = cameraFor(game.world, game.player);
    const cx = Math.floor(px / TILE + camX);
    const cy = Math.floor(py / TILE + camY);
    if (cx < 0 || cy < 0 || cx >= game.world.cols || cy >= game.world.rows) return;
    if (!game.world.explored[cy * game.world.cols + cx]) return;
    const idx = cy * game.world.cols + cx;
    if (game.world.chalk.has(idx)) game.world.chalk.delete(idx);
    else { game.world.chalk.add(idx); sfx.chalk(); toast('Chalk mark set.'); }
  },
});

startLevel(0, false);
if (shot) applyShot(game, shot, { startLevel, revealAround, refreshDerived });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
