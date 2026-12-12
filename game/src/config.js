// Lantern Deep tuning: view size, palette, level table, scoring.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const PANEL_W = 300;
export const TILE = 44;

export const PALETTE = {
  bg: '#0a0e14',
  wallTop: '#3d4a63',
  wallFace: '#27334a',
  wallEdge: '#54688c',
  floor: '#16202f',
  floorAlt: '#131c29',
  exploredDim: 'rgba(6,9,14,0.45)',
  fog: '#05070b',
  exit: '#ffd94d',
  exitGlow: 'rgba(255,217,77,0.35)',
  key: '#ffb347',
  door: '#8a5a2b',
  gem: '#4de3ff',
  oil: '#ff9d5c',
  spike: '#c8d2e0',
  sentry: '#ff5470',
  player: '#ffe9b0',
  chalk: '#f2f2f2',
  ink: '#e8eef7',
  muted: '#8fa3bd',
  accent: '#ffd94d',
  panel: '#101826',
  panelEdge: '#2a3850',
  heart: '#ff5470',
  good: '#5ce08a',
};

export const LEVELS = [
  { name: 'The Shallows', cols: 15, rows: 11, sentries: 1, keys: 1, gems: 6, spikes: 4, par: 75 },
  { name: 'Drowned Galleries', cols: 19, rows: 13, sentries: 2, keys: 1, gems: 8, spikes: 7, par: 110 },
  { name: 'The Bell Vaults', cols: 23, rows: 15, sentries: 3, keys: 2, gems: 10, spikes: 10, par: 150 },
  { name: 'Widow’s Stair', cols: 27, rows: 17, sentries: 4, keys: 2, gems: 12, spikes: 14, par: 190 },
  { name: 'The Sunken Heart', cols: 31, rows: 19, sentries: 5, keys: 3, gems: 14, spikes: 18, par: 240 },
];

export const SCORE = { gem: 150, key: 250, levelClear: 1000, heartBonus: 400, parSecond: 10 };
export const PLAYER_SPEED = 5.2;      // cells per second
export const SPRINT_MULT = 1.55;
export const SENTRY_SPEED = 2.6;
export const LANTERN_RADIUS = 4.6;    // cells of clear sight
export const OIL_SECONDS = 45;        // lantern burn per flask
