// Match state and rules: kickoff, clock, possession, passing, shooting,
// stamina, goals, confetti and the full-time whistle.
import { BALL_RADIUS, COLORS, HALF_SECONDS, MATCH_SECONDS, PASS, PITCH, PLAYER_RADIUS, SHOT, SPEED, STAMINA, TEAMS } from './config.js';
import { createRng } from './random.js';
import { bestPassTarget, distance, moveToward, updateBluePlayer, updateKeeper, updateRedTeammate } from './ai.js';
import { bounceBallOffBounds, bounceBallOffPosts, stepBall } from './physics.js';
import { SoundFX } from './audio.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const FORMATION = [
  { role: 'GK', hx: 0.06, hy: 0.5 },
  { role: 'DF', hx: 0.24, hy: 0.28 },
  { role: 'DF', hx: 0.24, hy: 0.72 },
  { role: 'MF', hx: 0.45, hy: 0.5 },
  { role: 'FW', hx: 0.62, hy: 0.5 },
];

function makePlayers(team, flip) {
  return FORMATION.map((slot, i) => {
    const fx = flip ? 1 - slot.hx : slot.hx;
    return {
      team,
      role: slot.role,
      num: i + 1,
      x: PITCH.left + fx * PITCH.width,
      y: PITCH.top + slot.hy * PITCH.height,
      hx: PITCH.left + fx * PITCH.width,
      hy: PITCH.top + slot.hy * PITCH.height,
      vx: 0,
      vy: 0,
      stamina: STAMINA.max,
      controlled: false,
      stealCooldown: 0,
    };
  });
}

// Reduced-motion preference (A-09): when set, goal celebrations skip the
// confetti burst; the GOAL! banner still shows. Read once at world creation.
const REDUCED_MOTION = typeof matchMedia !== 'undefined'
  && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createWorld(seed = 1) {
  const world = {
    rng: createRng(seed),
    reducedMotion: REDUCED_MOTION,
    seed,
    players: [...makePlayers('red', false), ...makePlayers('blue', true)],
    ball: { x: PITCH.cx, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, spinRate: 0, trail: [] },
    owner: null,
    score: { red: 0, blue: 0 },
    clock: 0,
    phase: PHASE_TITLE,
    charge: 0,
    charging: false,
    goalTimer: 0,
    goalScorer: null,
    halfTimeFlash: 0,
    halfTimeShown: false,
    confetti: [],
    message: '',
    messageTimer: 0,
    controlled: null,
    switchTimer: 0,
    sound: new SoundFX(),
    lastTouch: 'red',
  };
  resetKickoff(world, 'red');
  return world;
}

/**
 * Post-match spread for the full-time whistle: winners spread out across
 * the pitch (two with raised arms), the winning keeper walked out of his
 * box, losers spread apart. Fixed positions, so the end screen is
 * deterministic. Called when the clock expires and by the `end` screenshot
 * scene — never during play, so it cannot change the match.
 */
export function spreadForFullTime(world) {
  const winners = world.score.red >= world.score.blue ? 'red' : 'blue';
  const place = (team, role, x, y, celebrate = false) => {
    const p = world.players.find((pl) => pl.team === team && pl.role === role);
    if (p) {
      p.x = x;
      p.y = y;
      p.vx = 0;
      p.vy = 0;
      p.controlled = false;
      p.celebrate = celebrate;
    }
    return p;
  };
  const at = (team, role, x, y) => place(team, role, x, y, team === winners);
  // Winners: two celebrants up the pitch, keeper out of the box.
  at(winners, 'FW', 900, 300);
  at(winners, 'MF', 820, 470);
  place(winners, 'DF', 560, 220, false);
  const wdfs = world.players.filter((p) => p.team === winners && p.role === 'DF');
  if (wdfs[1]) {
    wdfs[1].x = 620;
    wdfs[1].y = 560;
    wdfs[1].celebrate = false;
  }
  place(winners, 'GK', 260, 388, false);
  // Losers: spread apart, heads down, keeper still near his goal.
  const losers = winners === 'red' ? 'blue' : 'red';
  place(losers, 'FW', 420, 300, false);
  place(losers, 'MF', 500, 500, false);
  place(losers, 'DF', 1050, 240, false);
  const ldfs = world.players.filter((p) => p.team === losers && p.role === 'DF');
  if (ldfs[1]) {
    ldfs[1].x = 980;
    ldfs[1].y = 540;
    ldfs[1].celebrate = false;
  }
  place(losers, 'GK', 1180, 388, false);
  world.ball.x = PITCH.cx;
  world.ball.y = PITCH.cy;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.trail = [];
  world.owner = null;
  world.controlled = null;
}

export function resetKickoff(world, team) {
  for (const player of world.players) {
    player.x = player.hx;
    player.y = player.hy;
    player.vx = 0;
    player.vy = 0;
    player.controlled = false;
    player.celebrate = false;
  }
  world.ball.x = PITCH.cx;
  world.ball.y = PITCH.cy;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.trail = [];
  const kicker = world.players.find((p) => p.team === team && p.role === 'FW');
  if (kicker) {
    kicker.x = PITCH.cx - (team === 'red' ? 26 : -26);
    kicker.y = PITCH.cy;
    world.owner = kicker;
  } else {
    world.owner = null;
  }
  world.charge = 0;
  world.charging = false;
  world.lastTouch = team;
  pickControlled(world);
}

export function resetMatch(world) {
  world.score.red = 0;
  world.score.blue = 0;
  world.clock = 0;
  world.phase = PHASE_TITLE;
  world.goalTimer = 0;
  world.goalScorer = null;
  world.halfTimeFlash = 0;
  world.halfTimeShown = false;
  world.confetti = [];
  world.message = '';
  world.messageTimer = 0;
  for (const player of world.players) player.stamina = STAMINA.max;
  resetKickoff(world, 'red');
}

export function pickControlled(world) {
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    if (player.team !== 'red' || player.role === 'GK') continue;
    const d = distance(player, world.ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  for (const player of world.players) player.controlled = false;
  if (best) {
    best.controlled = true;
    world.controlled = best;
  }
}

function spawnConfetti(world, x, y, color) {
  if (world.reducedMotion) return;
  for (let i = 0; i < 90; i += 1) {
    world.confetti.push({
      x,
      y,
      vx: (world.rng() - 0.5) * 520,
      vy: -world.rng() * 420 - 60,
      size: 4 + world.rng() * 6,
      color: world.rng() < 0.5 ? color : (world.rng() < 0.5 ? COLORS.gold : '#FFFFFF'),
      rot: world.rng() * Math.PI,
      vr: (world.rng() - 0.5) * 12,
      life: 1.6 + world.rng() * 0.9,
    });
  }
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.goalScorer = team;
  world.phase = PHASE_GOAL;
  world.goalTimer = 2.6;
  world.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  const gx = team === 'red' ? PITCH.right - 40 : PITCH.left + 40;
  spawnConfetti(world, gx, PITCH.cy, TEAMS[team].color);
  world.sound.playGoalCheer();
  world.sound.playWhistle();
  world.message = `${TEAMS[team].short} SCORE!`;
  world.messageTimer = 2.6;
}

export function passBall(world, aimX, aimY) {
  const from = world.owner;
  if (!from) return false;
  const mates = world.players.filter((p) => p.team === from.team);
  const target = bestPassTarget(from, mates, aimX, aimY);
  if (!target) return false;
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const dist = Math.hypot(dx, dy);
  world.ball.x = from.x + (dx / dist) * 20;
  world.ball.y = from.y + (dy / dist) * 20;
  world.ball.z = 0;
  world.ball.vx = (dx / dist) * PASS.speed;
  world.ball.vy = (dy / dist) * PASS.speed;
  world.ball.vz = 0;
  world.ball.spinRate = 6;
  world.owner = null;
  world.lastTouch = from.team;
  world.sound.playKick(0.4);
  return true;
}

export function shootBall(world, power) {
  const from = world.owner;
  if (!from) return false;
  const goalX = from.team === 'red' ? PITCH.right : PITCH.left;
  const staminaFactor = 0.6 + 0.4 * (from.stamina / STAMINA.max);
  const aimY = PITCH.cy + (world.rng() - 0.5) * 90;
  const dx = goalX - from.x;
  const dy = aimY - from.y;
  const dist = Math.hypot(dx, dy);
  const speed = (SHOT.minPower + (SHOT.maxPower - SHOT.minPower) * power) * staminaFactor;
  world.ball.x = from.x + (dx / dist) * 20;
  world.ball.y = from.y + (dy / dist) * 20;
  world.ball.vx = (dx / dist) * speed;
  world.ball.vy = (dy / dist) * speed;
  world.ball.vz = SHOT.rise * (0.4 + power * 0.8);
  world.ball.spinRate = (world.rng() - 0.5) * 18;
  world.owner = null;
  world.lastTouch = from.team;
  from.stamina = Math.max(0, from.stamina - 18 * power);
  world.sound.playKick(0.5 + power * 0.5);
  return true;
}

// The blue ball carrier dribbles upfield, passes sideways sometimes, and
// shoots when inside range.
function updateBlueCarrier(world, carrier, dt) {
  const goalX = PITCH.left;
  const dx = goalX - carrier.x;
  const dy = PITCH.cy - carrier.y;
  const dist = Math.hypot(dx, dy);
  carrier.x += (dx / dist) * SPEED.dribble * dt;
  carrier.y += (dy / dist) * SPEED.dribble * dt;
  carrier.vx = (dx / dist) * SPEED.dribble;
  carrier.vy = (dy / dist) * SPEED.dribble;
  if (dist < 300 && world.rng() < dt * 0.9) {
    shootBall(world, 0.5 + world.rng() * 0.4);
  } else if (world.rng() < dt * 0.25) {
    const mates = world.players.filter((p) => p.team === 'blue');
    const target = bestPassTarget(carrier, mates, -1, (world.rng() - 0.5) * 1.4);
    if (target) {
      const save = world.owner;
      world.owner = carrier;
      passBall(world, (target.x - carrier.x) / 200, (target.y - carrier.y) / 200);
      void save;
    }
  }
}

function separatePlayers(world) {
  const players = world.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 4;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function tryPickupAndSteals(world, dt) {
  const ball = world.ball;
  if (world.owner) {
    // Opponents can win the ball back with a tackle when they get close.
    for (const player of world.players) {
      if (player.team === world.owner.team) continue;
      player.stealCooldown -= dt;
      if (distance(player, world.owner) < PASS.stealRadius && player.stealCooldown <= 0) {
        if (world.rng() < dt * 1.6) {
          world.owner = player;
          player.stealCooldown = 1.2;
          world.lastTouch = player.team;
          world.sound.playKick(0.25);
          if (player.team === 'red') pickControlled(world);
        }
      }
    }
    return;
  }
  if (ball.z > 14 || Math.hypot(ball.vx, ball.vy) > 620) return;
  let best = null;
  let bestDist = Infinity;
  for (const player of world.players) {
    const d = distance(player, ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best && bestDist < PASS.pickupRadius) {
    world.owner = best;
    world.lastTouch = best.team;
    if (best.team === 'red') pickControlled(world);
  }
}

export function stepWorld(world, input, dt) {
  if (world.phase === PHASE_GOAL) {
    world.goalTimer -= dt;
    updateConfetti(world, dt);
    if (world.goalTimer <= 0) {
      world.phase = PHASE_PLAY;
      resetKickoff(world, world.goalScorer === 'red' ? 'blue' : 'red');
    }
    return;
  }
  if (world.phase !== PHASE_PLAY) return;

  world.clock += dt;
  if (!world.halfTimeShown && world.clock >= HALF_SECONDS) {
    world.halfTimeShown = true;
    world.halfTimeFlash = 2.2;
    world.message = 'HALF TIME';
    world.messageTimer = 2.2;
    world.sound.playWhistle();
  }
  if (world.halfTimeFlash > 0) world.halfTimeFlash -= dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.clock >= MATCH_SECONDS) {
    world.clock = MATCH_SECONDS;
    world.phase = PHASE_FULLTIME;
    world.owner = null;
    spreadForFullTime(world);
    world.sound.playWhistle(true);
    return;
  }

  // --- player-controlled red player ---
  const controlled = world.controlled;
  if (controlled) {
    const dir = input.moveDirection();
    const sprinting = input.isDown('ShiftLeft', 'ShiftRight') && (dir.x !== 0 || dir.y !== 0) && controlled.stamina > 0;
    if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - STAMINA.sprintDrain * dt);
    else controlled.stamina = Math.min(STAMINA.max, controlled.stamina + STAMINA.regen * dt);
    const tired = controlled.stamina < STAMINA.tiredAt ? 0.82 : 1;
    const speed = (sprinting ? SPEED.sprint : SPEED.walk) * tired;
    controlled.x += dir.x * speed * dt;
    controlled.y += dir.y * speed * dt;
    controlled.vx = dir.x * speed;
    controlled.vy = dir.y * speed;
    if (dir.x !== 0 || dir.y !== 0) {
      input.aimX = dir.x;
      input.aimY = dir.y;
    }
    controlled.x = Math.max(PITCH.left + 14, Math.min(PITCH.right - 14, controlled.x));
    controlled.y = Math.max(PITCH.top + 14, Math.min(PITCH.bottom - 14, controlled.y));

    // Shooting: hold Space to charge, release to shoot toward the far goal.
    if (world.owner === controlled) {
      if (input.isDown('Space')) {
        world.charging = true;
        world.charge = Math.min(1, world.charge + dt / SHOT.chargeSeconds);
      } else if (world.charging) {
        shootBall(world, Math.max(0.25, world.charge));
        world.charging = false;
        world.charge = 0;
      }
      if (input.wasPressed('KeyX', 'MouseClick')) {
        let ax = input.aimX;
        let ay = input.aimY;
        const click = input.takeClick();
        if (click) {
          const dx = click.x - controlled.x;
          const dy = click.y - controlled.y;
          const len = Math.hypot(dx, dy);
          if (len > 10) {
            ax = dx / len;
            ay = dy / len;
          }
        }
        if (!passBall(world, ax, ay)) {
          // No teammate in that direction: knock it forward instead.
          passBall(world, controlled.team === 'red' ? 1 : -1, ay * 0.5);
        }
      } else {
        input.takeClick();
      }
    } else {
      world.charging = false;
      world.charge = 0;
      input.takeClick();
    }
  }

  // --- AI ---
  for (const player of world.players) {
    if (player.role === 'GK') updateKeeper(player, world, dt);
    else if (player.team === 'red' && !player.controlled) updateRedTeammate(player, world, dt);
    else if (player.team === 'blue' && world.owner !== player) updateBluePlayer(player, world, dt);
    if (player.team === 'blue' && world.owner === player) updateBlueCarrier(world, player, dt);
    if (player !== controlled) {
      player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * 0.5 * dt);
    }
  }

  // Red ball carrier dribbles with the controlled player; an AI red carrier
  // (after a pass) dribbles toward the blue goal.
  if (world.owner && world.owner.team === 'red' && world.owner !== controlled) {
    const carrier = world.owner;
    const dx = PITCH.right - carrier.x;
    const dy = PITCH.cy - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 30) {
      moveToward(carrier, carrier.x + dx * 0.4, carrier.y + dy * 0.4, SPEED.dribble, dt);
    }
  }

  separatePlayers(world);

  // --- ball ---
  const ball = world.ball;
  if (world.owner) {
    const o = world.owner;
    const fx = o.vx !== 0 || o.vy !== 0 ? o.vx / Math.max(1, Math.hypot(o.vx, o.vy)) : (o.team === 'red' ? 1 : -1);
    const fy = o.vx !== 0 || o.vy !== 0 ? o.vy / Math.max(1, Math.hypot(o.vx, o.vy)) : 0;
    ball.x = o.x + fx * 22;
    ball.y = o.y + fy * 22;
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.trail.unshift({ x: ball.x, y: ball.y, z: 0 });
    if (ball.trail.length > 14) ball.trail.pop();
  } else {
    stepBall(ball, dt);
    bounceBallOffPosts(ball);
    const goal = bounceBallOffBounds(ball);
    if (goal === 'right-goal') scoreGoal(world, 'red');
    else if (goal === 'left-goal') scoreGoal(world, 'blue');
  }

  tryPickupAndSteals(world, dt);
  updateConfetti(world, dt);

  // Auto-switch the controlled player when possession changes.
  world.switchTimer -= dt;
  if (world.switchTimer <= 0) {
    world.switchTimer = 0.4;
    if (world.owner && world.owner.team === 'red' && world.owner !== world.controlled) pickControlled(world);
    else if (!world.owner) pickControlled(world);
  }
}

function updateConfetti(world, dt) {
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 500 * dt;
    piece.rot += piece.vr * dt;
    piece.life -= dt;
  }
  world.confetti = world.confetti.filter((piece) => piece.life > 0 && piece.y < 760);
}

export function formatClock(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function matchResult(world) {
  if (world.score.red > world.score.blue) return 'CRIMSON FALCONS WIN!';
  if (world.score.blue > world.score.red) return 'AZURE SHARKS WIN!';
  return "IT'S A DRAW!";
}
