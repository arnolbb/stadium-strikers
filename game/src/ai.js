// Team AI: blue opponents chase, press, mark and shoot; red teammates make
// runs into space and support the ball carrier; goalkeepers hold their line
// and dive toward the ball. All steering is "move toward a target point".
import { PASS, PITCH, SPEED } from './config.js';

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.vx = (dx / dist) * speed;
  player.vy = (dy / dist) * speed;
}

function clampToPitch(player) {
  player.x = Math.max(PITCH.left + 16, Math.min(PITCH.right - 16, player.x));
  player.y = Math.max(PITCH.top + 16, Math.min(PITCH.bottom - 16, player.y));
}

// A red teammate without the ball: push into space ahead of the ball, or drop
// back toward home when the blue team has it.
export function updateRedTeammate(player, world, dt) {
  const ball = world.ball;
  const weHaveIt = world.owner && world.owner.team === 'red';
  let tx = player.hx;
  let ty = player.hy;
  if (weHaveIt) {
    // Run into space up the pitch, away from the nearest blue marker.
    tx = Math.min(PITCH.right - 60, player.hx + 150);
    ty = player.hy + (ball.y - PITCH.cy) * 0.35;
    let nearestBlue = null;
    let nearestDist = Infinity;
    for (const foe of world.players) {
      if (foe.team !== 'blue' || foe.role === 'GK') continue;
      const d = distance(player, foe);
      if (d < nearestDist) {
        nearestDist = d;
        nearestBlue = foe;
      }
    }
    if (nearestBlue && nearestDist < 110) {
      tx += (player.x - nearestBlue.x) * 0.6;
      ty += (player.y - nearestBlue.y) * 0.6;
    }
  } else if (world.owner && world.owner.team === 'blue') {
    // Drop goal-side of the ball to cut the passing lane.
    tx = ball.x - 90;
    ty = player.hy + (ball.y - PITCH.cy) * 0.3;
  } else {
    // Loose ball: the closest red teammate goes for it.
    let closest = null;
    let closestDist = Infinity;
    for (const mate of world.players) {
      if (mate.team !== 'red' || mate.role === 'GK' || mate.controlled) continue;
      const d = distance(mate, ball);
      if (d < closestDist) {
        closestDist = d;
        closest = mate;
      }
    }
    if (closest === player) {
      tx = ball.x;
      ty = ball.y;
    }
  }
  moveToward(player, tx, ty, SPEED.ai, dt);
  clampToPitch(player);
}

// A blue outfield player: nearest presses the ball, the rest mark red players
// or hold shape; with the ball, dribble upfield and shoot when close.
export function updateBluePlayer(player, world, dt) {
  const ball = world.ball;
  const weHaveIt = world.owner && world.owner.team === 'blue';
  if (weHaveIt && world.owner === player) return; // dribbling handled in world
  let tx = player.hx;
  let ty = player.hy;
  let speed = SPEED.ai;
  let closest = null;
  let closestDist = Infinity;
  for (const foe of world.players) {
    if (foe.team !== 'blue' || foe.role === 'GK') continue;
    const d = distance(foe, ball);
    if (d < closestDist) {
      closestDist = d;
      closest = foe;
    }
  }
  if (world.owner && world.owner.team === 'red') {
    if (closest === player) {
      // Press the red ball carrier, cutting off the direct route to our goal.
      tx = world.owner.x + 14;
      ty = world.owner.y;
      speed = SPEED.ai + 25;
    } else {
      // Mark the nearest red player goal-side.
      let mark = null;
      let markDist = Infinity;
      for (const red of world.players) {
        if (red.team !== 'red' || red.role === 'GK') continue;
        const d = distance(player, red);
        if (d < markDist) {
          markDist = d;
          mark = red;
        }
      }
      if (mark) {
        tx = mark.x - 45;
        ty = mark.y;
      }
    }
  } else if (!world.owner) {
    if (closest === player) {
      tx = ball.x;
      ty = ball.y;
      speed = SPEED.ai + 25;
    }
  } else {
    // We have it: support upfield.
    tx = Math.max(PITCH.left + 60, player.hx - 140);
    ty = player.hy + (ball.y - PITCH.cy) * 0.3;
  }
  moveToward(player, tx, ty, speed, dt);
  clampToPitch(player);
}

// Goalkeeper: shuffle along the goal line tracking the ball, and rush out to
// smother a loose ball close to goal.
export function updateKeeper(player, world, dt) {
  const ball = world.ball;
  const ownGoalX = player.team === 'red' ? PITCH.left + 14 : PITCH.right - 14;
  const ballClose = player.team === 'red' ? ball.x < PITCH.left + 260 : ball.x > PITCH.right - 260;
  if (!world.owner && ballClose && Math.abs(ball.y - PITCH.cy) < 200) {
    moveToward(player, ball.x, ball.y, SPEED.keeper, dt);
  } else {
    const ty = PITCH.cy + (ball.y - PITCH.cy) * 0.32;
    const tx = ownGoalX + (player.team === 'red' ? 1 : -1) * 0;
    moveToward(player, tx, ty, SPEED.keeper, dt);
  }
  player.x = Math.max(PITCH.left - 6, Math.min(PITCH.right + 6, player.x));
  player.y = Math.max(PITCH.goalTop - 30, Math.min(PITCH.goalBottom + 30, player.y));
}

// Best pass target: the teammate most in the aim direction, preferring one
// further up the pitch.
export function bestPassTarget(from, teammates, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === from || mate.role === 'GK') continue;
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const alignment = (dx * aimX + dy * aimY) / dist;
    if (alignment < 0.15) continue;
    const forward = mate.team === 'red' ? dx : -dx;
    const score = alignment * 2 + forward / 400 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
