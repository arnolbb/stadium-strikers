// Deterministic screenshot scenes behind ?shot=start|play|goal|end. Each one
// sets a fixed, scripted match state (same seed, same positions) so the four
// screenshots reproduce exactly: a title, a mid-match attack, a goal
// celebration and the full-time board.
import { PITCH } from './config.js';
import { createRng } from './random.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, resetKickoff, resetMatch } from './world.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function placeForAttack(world) {
  // Falcons pressing the Sharks' goal (right), ball at the feet of the
  // controlled forward, a Shark defender closing in, keeper set to dive.
  const set = (team, role, x, y) => {
    const p = world.players.find((pl) => pl.team === team && pl.role === role && (role !== 'DF' || true));
    void p;
    void x;
    void y;
  };
  void set;
  const reds = world.players.filter((p) => p.team === 'red');
  const blues = world.players.filter((p) => p.team === 'blue');
  const at = (list, role, x, y) => {
    const p = list.find((pl) => pl.role === role);
    if (p) {
      p.x = x;
      p.y = y;
    }
    return p;
  };
  const fw = at(reds, 'FW', 1010, 360);
  at(reds, 'MF', 880, 300);
  const dfs = reds.filter((p) => p.role === 'DF');
  if (dfs[0]) {
    dfs[0].x = 700;
    dfs[0].y = 250;
  }
  if (dfs[1]) {
    dfs[1].x = 700;
    dfs[1].y = 480;
  }
  const gkR = at(reds, 'GK', PITCH.left + 16, PITCH.cy);
  void gkR;
  const gkB = at(blues, 'GK', PITCH.right - 20, 352);
  void gkB;
  const bdfs = blues.filter((p) => p.role === 'DF');
  if (bdfs[0]) {
    bdfs[0].x = 1060;
    bdfs[0].y = 300;
  }
  if (bdfs[1]) {
    bdfs[1].x = 990;
    bdfs[1].y = 470;
  }
  at(blues, 'MF', 900, 420);
  at(blues, 'FW', 760, 340);
  for (const p of world.players) p.controlled = false;
  if (fw) {
    fw.controlled = true;
    world.controlled = fw;
    fw.stamina = 62;
    world.owner = fw;
  }
  world.ball.x = 1032;
  world.ball.y = 360;
  world.ball.z = 0;
  world.ball.vx = 220;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.spinRate = 8;
  world.ball.trail = [];
  for (let i = 0; i < 12; i += 1) {
    world.ball.trail.push({ x: 1032 - i * 14, y: 360, z: 0 });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: title over the kickoff formation. play: mid-match, 1-0, 01:12, ball
 * at the forward's feet near the Sharks' goal. goal: GOAL! banner, confetti,
 * 2-0. end: FULL TIME overlay, final score 2-1.
 */
export function stageShot(name, world) {
  resetMatch(world);
  if (name === 'play') {
    world.phase = PHASE_PLAY;
    world.score.red = 1;
    world.score.blue = 0;
    world.clock = 72;
    placeForAttack(world);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    world.phase = PHASE_GOAL;
    world.score.red = 2;
    world.score.blue = 0;
    world.clock = 84;
    world.goalScorer = 'red';
    world.goalTimer = 2.6;
    placeForAttack(world);
    world.ball.x = PITCH.right - 12;
    world.ball.y = 360;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.owner = null;
    world.confetti = [];
    const crng = createRng(7);
    for (let i = 0; i < 110; i += 1) {
      world.confetti.push({
        x: PITCH.right - 60 + (crng() - 0.5) * 320,
        y: PITCH.cy + (crng() - 0.5) * 300 - 60,
        vx: (crng() - 0.5) * 160,
        vy: (crng() - 0.5) * 120,
        size: 5 + (i % 5),
        color: ['#D32F2F', '#FFC107', '#FFFFFF', '#FF8A80'][i % 4],
        rot: (i % 7) * 0.6,
        vr: 2,
        life: 2.2,
      });
    }
    return { screen: SCREEN_GOAL };
  }
  if (name === 'end') {
    world.phase = PHASE_FULLTIME;
    world.score.red = 2;
    world.score.blue = 1;
    world.clock = 120;
    resetKickoff(world, 'red');
    world.phase = PHASE_FULLTIME;
    world.clock = 120;
    world.score.red = 2;
    world.score.blue = 1;
    for (const p of world.players) p.controlled = false;
    world.controlled = null;
    return { screen: SCREEN_OVER };
  }
  world.phase = PHASE_TITLE;
  world.clock = 0;
  resetKickoff(world, 'red');
  world.phase = PHASE_TITLE;
  return { screen: SCREEN_TITLE };
}
