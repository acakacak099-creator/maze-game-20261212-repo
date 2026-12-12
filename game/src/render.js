// Rendering: lantern-lit maze viewport with fog of war, the explored
// map filling in on the side panel, and every HUD readout the run is
// timed and counted by.
import { PALETTE, PANEL_W, TILE, VIEW_H, VIEW_W } from './config.js';
import { WALL } from './maze.js';

const MAZE_W = VIEW_W - PANEL_W;

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cameraFor(world, player) {
  const viewCols = MAZE_W / TILE;
  const viewRows = VIEW_H / TILE;
  const camX = Math.min(Math.max(player.x - viewCols / 2, 0), Math.max(world.cols - viewCols, 0));
  const camY = Math.min(Math.max(player.y - viewRows / 2, 0), Math.max(world.rows - viewRows, 0));
  return { camX, camY };
}

function drawCellBase(ctx, world, cx, cy, px, py, time) {
  const isWall = world.grid[cy * world.cols + cx] === WALL;
  if (isWall) {
    ctx.fillStyle = PALETTE.wallFace;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(px, py, TILE, TILE * 0.62);
    ctx.fillStyle = PALETTE.wallEdge;
    ctx.fillRect(px, py, TILE, 3);
    // Brick seams, offset per cell so walls read as stonework.
    ctx.fillStyle = 'rgba(10,14,20,0.35)';
    const seam = ((cx * 7 + cy * 13) % 3) * (TILE / 3);
    ctx.fillRect(px + seam, py + TILE * 0.3, 2, TILE * 0.32);
    ctx.fillRect(px, py + TILE * 0.62, TILE, 2);
  } else {
    ctx.fillStyle = (cx + cy) % 2 ? PALETTE.floor : PALETTE.floorAlt;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(84,104,140,0.16)';
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawExitGate(ctx, px, py, time) {
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  ctx.fillStyle = PALETTE.exitGlow;
  ctx.beginPath();
  ctx.arc(px + TILE / 2, py + TILE / 2, TILE * 0.72 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 4;
  ctx.strokeRect(px + 7, py + 5, TILE - 14, TILE - 8);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  ctx.moveTo(cx - 7, cy - 9);
  ctx.lineTo(cx + 9, cy);
  ctx.lineTo(cx - 7, cy + 9);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 1;
}

function drawItem(ctx, kind, px, py, time) {
  const cx = px + TILE / 2;
  const cy = py + TILE / 2 + Math.sin(time * 2.6 + px * 0.05) * 2.5;
  if (kind === 'gem') {
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 8, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'key') {
    ctx.strokeStyle = PALETTE.key;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx - 6, cy - 4, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 1, cy + 1); ctx.lineTo(cx + 11, cy + 11);
    ctx.moveTo(cx + 6, cy + 6); ctx.lineTo(cx + 11, cy + 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else if (kind === 'oil') {
    ctx.fillStyle = PALETTE.oil;
    roundRect(ctx, cx - 7, cy - 6, 14, 17, 4); ctx.fill();
    ctx.fillStyle = '#c96a2e';
    ctx.fillRect(cx - 3, cy - 12, 6, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(cx - 4, cy - 2, 3, 9);
  }
}

function drawDoor(ctx, px, py) {
  ctx.fillStyle = PALETTE.door;
  ctx.fillRect(px + 4, py + 2, TILE - 8, TILE - 4);
  ctx.strokeStyle = '#5e3c17';
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 4, py + 2, TILE - 8, TILE - 4);
  ctx.beginPath();
  ctx.moveTo(px + TILE / 2, py + 2); ctx.lineTo(px + TILE / 2, py + TILE - 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.key;
  ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5e3c17';
  ctx.fillRect(px + TILE / 2 - 2, py + TILE / 2 - 1, 4, 8);
  ctx.lineWidth = 1;
}

function drawSpikes(ctx, px, py, armed) {
  ctx.fillStyle = armed ? PALETTE.spike : 'rgba(200,210,224,0.35)';
  for (let i = 0; i < 4; i++) {
    const bx = px + 6 + i * 9;
    ctx.beginPath();
    ctx.moveTo(bx, py + TILE - 7);
    ctx.lineTo(bx + 4, py + (armed ? 12 : 26));
    ctx.lineTo(bx + 8, py + TILE - 7);
    ctx.closePath(); ctx.fill();
  }
}

function drawPlayer(ctx, px, py, player, time) {
  const bob = player.moving ? Math.sin(time * 14) * 2 : Math.sin(time * 2.4) * 1;
  const cx = px;
  const cy = py + bob;
  // Lantern glow
  const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, TILE * 2.1);
  glow.addColorStop(0, 'rgba(255,205,110,0.34)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, TILE * 2.1, 0, Math.PI * 2); ctx.fill();
  if (player.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Cloak
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17);
  ctx.quadraticCurveTo(cx + 14, cy - 4, cx + 11, cy + 15);
  ctx.lineTo(cx - 11, cy + 15);
  ctx.quadraticCurveTo(cx - 14, cy - 4, cx, cy - 17);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#256857';
  ctx.beginPath(); ctx.arc(cx, cy - 9, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath(); ctx.arc(cx + player.faceX * 3, cy - 8 + player.faceY * 2, 6.5, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand
  const lx = cx + player.faceX * 14 + 6;
  const ly = cy + 4 + player.faceY * 8;
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(lx - 5, ly - 7, 10, 14);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(lx - 3, ly - 4, 6, 8);
  ctx.globalAlpha = 1;
}

function drawSentry(ctx, px, py, sentry, time) {
  const bob = Math.sin(sentry.wobble) * 2.5;
  const cx = px;
  const cy = py + bob;
  ctx.fillStyle = 'rgba(255,84,112,0.16)';
  ctx.beginPath(); ctx.arc(cx, cy, TILE * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a2438';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 18);
  ctx.quadraticCurveTo(cx + 15, cy - 2, cx + 12, cy + 14);
  ctx.lineTo(cx + 5, cy + 9);
  ctx.lineTo(cx, cy + 15);
  ctx.lineTo(cx - 5, cy + 9);
  ctx.lineTo(cx - 12, cy + 14);
  ctx.quadraticCurveTo(cx - 15, cy - 2, cx, cy - 18);
  ctx.fill();
  ctx.fillStyle = PALETTE.sentry;
  ctx.beginPath(); ctx.arc(cx - 5, cy - 8, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 5, cy - 8, 3.2, 0, Math.PI * 2); ctx.fill();
  if (sentry.alert > 0.5) {
    ctx.fillStyle = PALETTE.sentry;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', cx, cy - 26);
  }
}

export function drawMaze(ctx, game) {
  const { world, player, sentries, time } = game;
  const { camX, camY } = cameraFor(world, player);
  ctx.fillStyle = PALETTE.fog;
  ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  const x0 = Math.max(0, Math.floor(camX));
  const y0 = Math.max(0, Math.floor(camY));
  const x1 = Math.min(world.cols - 1, Math.ceil(camX + MAZE_W / TILE));
  const y1 = Math.min(world.rows - 1, Math.ceil(camY + VIEW_H / TILE));
  const spikesArmed = Math.floor(time * 0.9) % 2 === 0;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const explored = world.explored[cy * world.cols + cx];
      if (!explored) continue;
      const px = (cx - camX) * TILE;
      const py = (cy - camY) * TILE;
      drawCellBase(ctx, world, cx, cy, px, py, time);
      if (cx === world.exit.x && cy === world.exit.y) drawExitGate(ctx, px, py, time);
      if (world.chalk.has(cy * world.cols + cx)) {
        ctx.strokeStyle = PALETTE.chalk;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px + 13, py + 13); ctx.lineTo(px + TILE - 13, py + TILE - 13);
        ctx.moveTo(px + TILE - 13, py + 13); ctx.lineTo(px + 13, py + TILE - 13);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      const dist = Math.hypot(cx + 0.5 - player.x, cy + 0.5 - player.y);
      if (dist > game.sightRadius + 0.6) {
        ctx.fillStyle = PALETTE.exploredDim;
        ctx.fillRect(px, py, TILE, TILE);
      }
    }
  }
  const visible = (x, y) => Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y) <= game.sightRadius + 0.6;
  for (const spike of world.spikes) {
    if (visible(spike.x, spike.y)) {
      drawSpikes(ctx, (spike.x - camX) * TILE, (spike.y - camY) * TILE, spikesArmed);
    }
  }
  for (const gem of world.gems) {
    if (!gem.taken && visible(gem.x, gem.y)) {
      drawItem(ctx, 'gem', (gem.x - camX) * TILE, (gem.y - camY) * TILE, time);
    }
  }
  for (const oil of world.oils) {
    if (!oil.taken && visible(oil.x, oil.y)) {
      drawItem(ctx, 'oil', (oil.x - camX) * TILE, (oil.y - camY) * TILE, time);
    }
  }
  for (const key of world.keys) {
    if (!key.taken && visible(key.x, key.y)) {
      drawItem(ctx, 'key', (key.x - camX) * TILE, (key.y - camY) * TILE, time);
    }
  }
  for (const door of world.doors) {
    if (!door.open && world.explored[door.y * world.cols + door.x]) {
      drawDoor(ctx, (door.x - camX) * TILE, (door.y - camY) * TILE);
    }
  }
  for (const sentry of sentries) {
    if (visible(Math.floor(sentry.x), Math.floor(sentry.y))) {
      drawSentry(ctx, (sentry.x - camX) * TILE, (sentry.y - camY) * TILE, sentry, time);
    }
  }
  drawPlayer(ctx, (player.x - camX) * TILE, (player.y - camY) * TILE, player, time);
  // Vignette so the lantern edge reads as darkness, not a hard cut.
  const px = (player.x - camX) * TILE;
  const py = (player.y - camY) * TILE;
  const vig = ctx.createRadialGradient(px, py, TILE * game.sightRadius * 0.55, px, py, TILE * (game.sightRadius + 1.6));
  vig.addColorStop(0, 'rgba(3,5,8,0)');
  vig.addColorStop(1, 'rgba(3,5,8,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  return { camX, camY };
}

function drawMinimap(ctx, game, x, y, w) {
  const { world, player } = game;
  const cell = Math.min(w / world.cols, 190 / world.rows);
  const mapW = cell * world.cols;
  const mapH = cell * world.rows;
  const ox = x + (w - mapW) / 2;
  ctx.fillStyle = '#0b111c';
  roundRect(ctx, ox - 6, y - 6, mapW + 12, mapH + 12, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  for (let cy = 0; cy < world.rows; cy++) {
    for (let cx = 0; cx < world.cols; cx++) {
      if (!world.explored[cy * world.cols + cx]) continue;
      ctx.fillStyle = world.grid[cy * world.cols + cx] === WALL ? '#33415c' : '#7d93b5';
      ctx.fillRect(ox + cx * cell, y + cy * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const door of world.doors) {
    if (door.open || !world.explored[door.y * world.cols + door.x]) continue;
    ctx.fillStyle = PALETTE.door;
    ctx.fillRect(ox + door.x * cell - 1, y + door.y * cell - 1, cell + 2, cell + 2);
  }
  if (world.explored[world.exit.y * world.cols + world.exit.x]) {
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(ox + (world.exit.x + 0.5) * cell, y + (world.exit.y + 0.5) * cell, Math.max(4, cell * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + player.x * cell, y + player.y * cell, Math.max(3.5, cell * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e7d6b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  return mapH + 12;
}

function drawCompass(ctx, game, cx, cy, r) {
  const { world, player } = game;
  ctx.fillStyle = '#0b111c';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  const angle = Math.atan2(world.exit.y + 0.5 - player.y, world.exit.x + 0.5 - player.x);
  ctx.fillStyle = PALETTE.exit;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(r - 8, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy + r + 16);
}

export function drawPanel(ctx, game) {
  const x = MAZE_W;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, 0, PANEL_W, VIEW_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(x, 0, 2, VIEW_H);
  const pad = x + 22;
  const w = PANEL_W - 44;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('LANTERN DEEP', pad, 46);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Level ' + (game.levelIndex + 1) + ' of 5 · ' + game.world.spec.name, pad, 70);

  let y = 92;
  y += drawMinimap(ctx, game, pad, y, w) + 14;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('MAP FILLS AS YOU EXPLORE · ' + game.exploredPct + '% SEEN', pad, y);
  y += 30;

  const rows = [
    ['TIME', formatTime(game.elapsed) + '  (par ' + formatTime(game.world.spec.par) + ')'],
    ['STEPS', String(game.player.steps)],
    ['SCORE', game.score.toLocaleString('en-US')],
    ['GEMS', game.gemsGot + ' / ' + game.world.gems.length],
    ['KEYS', '🗝'.repeat(game.player.keysHeld) || '—'],
  ];
  ctx.font = 'bold 19px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, pad, y);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, pad + w, y);
    ctx.textAlign = 'left';
    y += 32;
  }

  // Hearts
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('HEARTS', pad, y);
  ctx.font = '21px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.heart;
  ctx.fillText('♥'.repeat(Math.max(0, game.player.hearts)) + '♡'.repeat(Math.max(0, 3 - game.player.hearts)), pad + w, y);
  ctx.textAlign = 'left';
  y += 34;

  // Lantern oil + stamina bars
  const bar = (label, frac, color) => {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, pad, y);
    ctx.fillStyle = '#0b111c';
    roundRect(ctx, pad, y + 7, w, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) { roundRect(ctx, pad, y + 7, w * Math.min(1, frac), 13, 6); ctx.fill(); }
    y += 42;
  };
  bar('LANTERN OIL', game.oil / 60, game.oil < 12 ? PALETTE.sentry : PALETTE.oil);
  bar('STAMINA (SHIFT = SPRINT)', game.player.stamina, PALETTE.good);

  drawCompass(ctx, game, pad + 42, y + 34, 34);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(game.exitSteps === null ? 'Exit: sealed?' : 'Exit: ' + game.exitSteps + ' steps', pad + 96, y + 28);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Compass points to the gate', pad + 96, y + 50);
  y += 96;

  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const help = [
    'Move: WASD / arrows · Sprint: Shift',
    'Chalk mark: C or click a corridor',
    'Map: M · Pause: P · Restart: R',
    'Find keys, open doors, reach the',
    'golden gate. Sentries cost a heart.',
  ];
  for (const line of help) { ctx.fillText(line, pad, y); y += 20; }
}

export function drawBanner(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(5,8,12,0.55)';
  ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  const cx = MAZE_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = accent || PALETTE.accent;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(title, cx, VIEW_H / 2 - 90);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, cx, VIEW_H / 2 - 34 + i * 32));
}

export function drawToast(ctx, text) {
  ctx.font = 'bold 20px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 44;
  const x = (MAZE_W - w) / 2;
  ctx.fillStyle = 'rgba(10,16,26,0.88)';
  roundRect(ctx, x, VIEW_H - 74, w, 44, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(text, MAZE_W / 2, VIEW_H - 45);
}
