// All drawing: striped pitch and markings, goals with nets, players in
// readable kits with numbers, the ball with its motion trail, the scoreboard
// pill, and the title / goal / full-time overlays. Everything is drawn in
// canvas; no images or fonts are loaded.
import { BALL_RADIUS, COLORS, MATCH_SECONDS, PITCH, PLAYER_RADIUS, TEAMS, VIEW } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE, formatClock, matchResult } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic 0..1 hash from an integer (no Math.random: renders must be
// byte-identical every run). Used for grass speckles and crowd dots.
function hash01(n) {
  const h = (n * 2654435761) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967295;
}

// Muted crowd tones only (DESIGN.md): the stands stay background and never
// compete with the single gold accent or the two team hues.
const CROWD_COLORS = ['#8D6E63', '#78909C', '#A1887F', '#90A4AE'];

function drawStands(ctx) {
  // Crowd strip above the pitch (behind the scoreboard): rows of small
  // coloured dots suggesting spectators. Deterministic. No bottom strip:
  // it clashed with the hints bar at the foot of play screens.
  const bands = [
    { y0: 6, y1: 96 },
  ];
  for (const band of bands) {
    ctx.fillStyle = '#1B2A1E';
    ctx.fillRect(0, band.y0, VIEW.width, band.y1 - band.y0);
    const rows = 3;
    const cols = 96;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const i = r * cols + c + band.y0;
        const x = 8 + c * ((VIEW.width - 16) / cols) + hash01(i * 7 + 1) * 6;
        const y = band.y0 + 8 + r * ((band.y1 - band.y0 - 14) / Math.max(1, rows - 1)) + hash01(i * 3 + 2) * 3;
        ctx.fillStyle = CROWD_COLORS[Math.floor(hash01(i * 11 + 5) * CROWD_COLORS.length)];
        ctx.globalAlpha = 0.55 + hash01(i * 5 + 9) * 0.45;
        ctx.beginPath();
        ctx.arc(x, y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Rail line separating the stands from the pitch / scoreboard area.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, band.y1 - 2, VIEW.width, 2);
  }
}

function drawPitch(ctx) {
  ctx.fillStyle = COLORS.pitchA;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const stripes = 10;
  const stripeW = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = COLORS.pitchB;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  // Lively grass: deterministic speckles, lighter and darker than the stripe.
  for (let i = 0; i < 420; i += 1) {
    const x = PITCH.left + hash01(i * 13 + 1) * PITCH.width;
    const y = PITCH.top + hash01(i * 29 + 7) * PITCH.height;
    ctx.fillStyle = hash01(i * 3 + 4) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + hash01(i * 17 + 2) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, PITCH.top);
  ctx.lineTo(PITCH.cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs.
  for (const side of ['left', 'right']) {
    const x0 = side === 'left' ? PITCH.left : PITCH.right;
    const dir = side === 'left' ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.cy - 140, 150, 280);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.cy - 82, 62, 164);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.cy, 52, side === 'left' ? -0.9 : Math.PI - 0.9, side === 'left' ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of ['left', 'right']) {
    const x0 = side === 'left' ? PITCH.left - PITCH.goalDepth : PITCH.right;
    // Net: darker back half for depth, then a denser mesh with diagonals.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x0 + PITCH.goalDepth / 2, PITCH.goalTop, PITCH.goalDepth / 2, PITCH.goalBottom - PITCH.goalTop);
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    for (let x = x0; x <= x0 + PITCH.goalDepth; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, PITCH.goalTop);
      ctx.lineTo(x, PITCH.goalBottom);
      ctx.stroke();
    }
    for (let y = PITCH.goalTop; y <= PITCH.goalBottom; y += 7) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + PITCH.goalDepth, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    for (let d = -130; d <= PITCH.goalDepth + 130; d += 14) {
      ctx.beginPath();
      ctx.moveTo(x0 + d, PITCH.goalBottom);
      ctx.lineTo(x0 + d + (PITCH.goalBottom - PITCH.goalTop), PITCH.goalTop);
      ctx.stroke();
    }
    ctx.restore();
    // Frame and posts.
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.strokeRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.fillStyle = '#FFEB3B';
    ctx.beginPath();
    ctx.arc(side === 'left' ? PITCH.left : PITCH.right, PITCH.goalTop, 6, 0, Math.PI * 2);
    ctx.arc(side === 'left' ? PITCH.left : PITCH.right, PITCH.goalBottom, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, world) {
  const team = TEAMS[player.team];
  const x = player.x;
  const y = player.y;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (player.controlled) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(x, y - PLAYER_RADIUS - 16);
    ctx.lineTo(x - 7, y - PLAYER_RADIUS - 26);
    ctx.lineTo(x + 7, y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle with a darker shade at the base, white shorts band,
  // head with a hair cap so the figure reads as a player, not a smiley.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y - PLAYER_RADIUS + 3, PLAYER_RADIUS * 0.8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.shorts;
  ctx.fillRect(x - 9, y + 4, 18, 8);
  ctx.fillStyle = COLORS.skin;
  ctx.beginPath();
  ctx.arc(x, y - 4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.arc(x, y - 5, 6, Math.PI, Math.PI * 2);
  ctx.fill();
  // Raised arms for a celebrating player (full-time winners only).
  if (player.celebrate) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 8);
    ctx.lineTo(x - 16, y - 24);
    ctx.moveTo(x + 8, y - 8);
    ctx.lineTo(x + 16, y - 24);
    ctx.stroke();
  }
  // Shirt number, outlined so it stays legible on both kits.
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = team.dark;
  ctx.strokeText(String(player.num), x, y + 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(player.num), x, y + 2);
  // Role tag for the goalkeeper.
  if (player.role === 'GK') {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('GK', x, y - PLAYER_RADIUS - 8);
  }
  // Stamina bar under the controlled player.
  if (player.controlled) {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - w / 2, y + PLAYER_RADIUS + 8, w, 7, 3);
    ctx.fill();
    ctx.fillStyle = player.stamina < 25 ? '#FF5252' : '#69F0AE';
    roundRect(ctx, x - w / 2 + 1, y + PLAYER_RADIUS + 9, (w - 2) * (player.stamina / 100), 5, 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('SPRINT', x, y + PLAYER_RADIUS + 24);
  }
}

function drawBall(ctx, ball) {
  // Motion trail: fading white dots behind the ball.
  for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
    const t = ball.trail[i];
    const alpha = 0.28 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - (t.z || 0), BALL_RADIUS * (0.5 + 0.4 * (1 - i / ball.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  const x = ball.x;
  const y = ball.y - ball.z;
  const scale = 1 + ball.z / 160;
  // Shadow on the ground, shrinking as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * (1.1 - Math.min(0.5, ball.z / 200)), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // White ball with black pentagons, rotated by spin so it reads at speed.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ball.spin);
  ctx.scale(scale, scale);
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScoreboard(ctx, world) {
  const w = 560;
  const h = 64;
  const x = (VIEW.width - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(16,20,24,0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 21px sans-serif';
  // Team names are anchored away from the centre score and clear of the
  // colour dots at the pill edges (a centred name used to run under the dot).
  ctx.textAlign = 'right';
  ctx.fillText('FALCONS', x + 212, y + 22);
  ctx.textAlign = 'left';
  ctx.fillText('SHARKS', x + w - 212, y + 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.red;
  ctx.beginPath();
  ctx.arc(x + 16, y + 22, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.blue;
  ctx.beginPath();
  ctx.arc(x + w - 16, y + 22, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${world.score.red}  :  ${world.score.blue}`, x + w / 2, y + 24);
  ctx.fillStyle = '#B0BEC5';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`${formatClock(world.clock)}  /  ${formatClock(MATCH_SECONDS)}   •   5 v 5   •   STADIUM STRIKERS`, x + w / 2, y + 50);
}

function drawShotMeter(ctx, world) {
  if (!world.charging) return;
  const w = 190;
  const h = 16;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 64;
  ctx.fillStyle = 'rgba(16,20,24,0.85)';
  roundRect(ctx, x - 8, y - 22, w + 16, 46, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOT POWER — release SPACE', x + w / 2, y - 8);
  ctx.fillStyle = '#37474F';
  roundRect(ctx, x, y + 4, w, h, 8);
  ctx.fill();
  ctx.fillStyle = world.charge > 0.75 ? '#FF5252' : COLORS.gold;
  roundRect(ctx, x, y + 4, w * world.charge, h, 8);
  ctx.fill();
}

function drawHints(ctx) {
  ctx.fillStyle = 'rgba(16,20,24,0.78)';
  roundRect(ctx, 12, VIEW.height - 36, 640, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#E0E0E0';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move  •  SPACE hold = shoot  •  X / click = pass  •  SHIFT sprint  •  P pause', 24, VIEW.height - 23);
  ctx.textAlign = 'right';
  ctx.fillText('First to the whistle wins — 2:00 match', VIEW.width - 16, VIEW.height - 23);
}

function drawConfetti(ctx, world) {
  for (const piece of world.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, piece.life));
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, text, subtext, color) {
  ctx.fillStyle = 'rgba(16,20,24,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText(text, VIEW.width / 2, VIEW.height / 2 - 30);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(subtext, VIEW.width / 2, VIEW.height / 2 + 44);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('5 v 5  •  2-MINUTE MATCH  •  PASS, SPRINT, SHOOT', VIEW.width / 2, 168);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('STADIUM STRIKERS', VIEW.width / 2, 248);
  ctx.fillStyle = '#C8E6C9';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Crimson Falcons  vs  Azure Sharks', VIEW.width / 2, 312);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '20px sans-serif';
  ctx.fillText('WASD / arrows — move     SPACE hold & release — shoot', VIEW.width / 2, 372);
  ctx.fillText('X or click — pass to a teammate     SHIFT — sprint (uses stamina)', VIEW.width / 2, 402);
  ctx.fillText('P — pause     R — restart after full time', VIEW.width / 2, 432);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', VIEW.width / 2, 512);
  ctx.fillStyle = '#B0BEC5';
  ctx.font = '16px sans-serif';
  ctx.fillText('You control the Falcon with the gold ring. Score more than the Sharks before 02:00.', VIEW.width / 2, 566);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('—  FULL TIME  —', VIEW.width / 2, 190);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 76px sans-serif';
  ctx.fillText(`${world.score.red}  :  ${world.score.blue}`, VIEW.width / 2, 280);
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = world.score.red > world.score.blue ? '#FF8A80' : world.score.blue > world.score.red ? '#90CAF9' : '#FFFFFF';
  ctx.fillText(matchResult(world), VIEW.width / 2, 360);
  ctx.fillStyle = '#E0E0E0';
  ctx.font = '22px sans-serif';
  ctx.fillText('Crimson Falcons  vs  Azure Sharks  •  2:00 played', VIEW.width / 2, 416);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', VIEW.width / 2, 500);
}

export function drawGame(ctx, world, screen, paused) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawPitch(ctx);
  drawStands(ctx);
  drawGoals(ctx);
  if (screen === SCREEN_TITLE) {
    // Title screen: clean pitch and nets only. No players, ball, HUD or
    // scoreboard behind the overlay, so nothing leaks through the title text
    // and the scoreboard never shows dimmed at 0:0.
    drawTitle(ctx, world);
    return;
  }
  for (const player of world.players) drawPlayer(ctx, player, world);
  drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  // The full-time board already shows the score; drawing the scoreboard
  // under it only adds a dimmed duplicate (and a seventh rendered text size).
  if (!(screen === SCREEN_OVER || world.phase === PHASE_FULLTIME)) drawScoreboard(ctx, world);
  drawShotMeter(ctx, world);
  if (screen === SCREEN_GOAL || world.phase === PHASE_GOAL) {
    drawBanner(ctx, 'GOAL!', `${TEAMS[world.goalScorer || 'red'].name} SCORE  •  ${world.score.red} – ${world.score.blue}`, COLORS.gold);
  } else if (screen === SCREEN_OVER || world.phase === PHASE_FULLTIME) {
    drawFullTime(ctx, world);
  } else if (world.halfTimeFlash > 0 || world.message === 'HALF TIME') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,20,24,0.55)';
    roundRect(ctx, VIEW.width / 2 - 190, 96, 380, 56, 12);
    ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 34px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('— HALF TIME —', VIEW.width / 2, 125);
  }
  if (paused) {
    ctx.fillStyle = 'rgba(10,14,10,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '22px sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40);
  }
  if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) drawHints(ctx);
}
