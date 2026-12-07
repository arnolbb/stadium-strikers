// Ball physics: friction, gravity for rising shots, bounces off the pitch
// bounds and the goal posts, and the motion trail that keeps the ball
// readable at speed.
import { BALL_RADIUS, CROSSBAR_Z, PITCH } from './config.js';

const FRICTION = 0.985;
const ROLL_FRICTION = 0.55;
const GRAVITY = 620;
const POST_RADIUS = 6;

export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -80) ball.vz = -ball.vz * 0.35;
    else ball.vz = 0;
  }
  const drag = Math.pow(FRICTION, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (ball.z === 0) {
    ball.vx -= ball.vx * ROLL_FRICTION * dt;
    ball.vy -= ball.vy * ROLL_FRICTION * dt;
  }
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += ball.spinRate * dt;
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.pop();
}

// Bounce off the touchlines and off the goal lines outside the goal mouth.
// Returns 'left-goal' / 'right-goal' when the ball crosses inside the mouth
// below the crossbar, otherwise null.
export function bounceBallOffBounds(ball) {
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (ball.x < PITCH.left + BALL_RADIUS) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'left-goal';
    ball.x = PITCH.left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.62;
  }
  if (ball.x > PITCH.right - BALL_RADIUS) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'right-goal';
    ball.x = PITCH.right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.62;
  }
  return null;
}

// The four posts are hard circles: the ball bounces off them and can rattle
// the woodwork instead of going in.
export function bounceBallOffPosts(ball) {
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop },
    { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop },
    { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    const min = BALL_RADIUS + POST_RADIUS;
    if (dist > 0 && dist < min && ball.z < CROSSBAR_Z + 6) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
      }
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
    }
  }
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
