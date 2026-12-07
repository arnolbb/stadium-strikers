// Tuning constants for Stadium Strikers: pitch geometry, match length, speeds,
// stamina and shot power. One place holds every number the rest of the game
// balances against, so a tweak here retunes the whole match.
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = 60;
export const STEP = 1 / 60;

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 44,
  right: 1236,
  top: 100,
  bottom: 676,
  goalTop: 296,
  goalBottom: 424,
  goalDepth: 30,
};
PITCH.cx = (PITCH.left + PITCH.right) / 2;
PITCH.cy = (PITCH.top + PITCH.bottom) / 2;
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;

export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 9;
export const CROSSBAR_Z = 20;

export const COLORS = {
  pitchA: '#2E7D32',
  pitchB: '#388E3C',
  line: '#FFFFFF',
  red: '#D32F2F',
  redDark: '#8E1B1B',
  blue: '#1565C0',
  blueDark: '#0A3D7A',
  shorts: '#F5F5F5',
  skin: '#E8B98A',
  ball: '#FFFFFF',
  ui: '#101418',
  gold: '#FFC107',
};

export const SPEED = {
  walk: 205,
  sprint: 295,
  ai: 195,
  keeper: 230,
  dribble: 185,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26,
  regen: 13,
  tiredAt: 25,
};

export const SHOT = {
  minPower: 420,
  maxPower: 880,
  chargeSeconds: 0.9,
  rise: 260,
};

export const PASS = { speed: 520, stealRadius: 20, pickupRadius: 22 };

export const TEAMS = {
  red: { name: 'CRIMSON FALCONS', short: 'FALCONS', color: COLORS.red, dark: COLORS.redDark },
  blue: { name: 'AZURE SHARKS', short: 'SHARKS', color: COLORS.blue, dark: COLORS.blueDark },
};
