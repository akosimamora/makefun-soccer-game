// Ball and player movement: dribbling, passing, shooting, bounces, posts and goals.
// Pure motion — decisions about *what* to do live in ai.js and main.js.
import {
  BALL_FRICTION, BALL_GRAVITY, BALL_RADIUS, CROSSBAR_HEIGHT, DRIBBLE_GAP, GOAL_DEPTH,
  GOAL_MOUTH, PASS_SPEED, PITCH, PITCH_CENTER, PLAYER_RADIUS, SHOT_RISE, SHOT_SPEED,
  STAMINA, STEP,
} from './config.js';
import { awardGoal, distance, goalMouthBottom, goalMouthTop, playersOf } from './world.js';

/** Move a player by a unit direction at a speed, clamped inside the pitch. */
export function movePlayer(player, dirX, dirY, speed, dt) {
  player.x += dirX * speed * dt;
  player.y += dirY * speed * dt;
  player.x = Math.min(PITCH.x + PITCH.width - PLAYER_RADIUS, Math.max(PITCH.x + PLAYER_RADIUS, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - PLAYER_RADIUS, Math.max(PITCH.y + PLAYER_RADIUS, player.y));
  if (dirX !== 0 || dirY !== 0) {
    const length = Math.hypot(dirX, dirY) || 1;
    player.faceX = dirX / length;
    player.faceY = dirY / length;
  }
  player.vx = dirX * speed;
  player.vy = dirY * speed;
}

/** Drain stamina while sprinting, refill while walking; returns true when sprint is allowed. */
export function updateStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > STAMINA.sprintMin) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
    return player.stamina > 0;
  }
  player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  return false;
}

/** The ball rides just ahead of its carrier, in the direction the carrier faces. */
export function carryBall(world) {
  const owner = world.ball.owner;
  if (!owner) return;
  world.ball.x = owner.x + owner.faceX * DRIBBLE_GAP;
  world.ball.y = owner.y + owner.faceY * DRIBBLE_GAP;
  // A carried ball never crosses the line: only a kicked ball can score.
  world.ball.x = Math.min(PITCH.x + PITCH.width - BALL_RADIUS, Math.max(PITCH.x + BALL_RADIUS, world.ball.x));
  world.ball.y = Math.min(PITCH.y + PITCH.height - BALL_RADIUS, Math.max(PITCH.y + BALL_RADIUS, world.ball.y));
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
}

/** Kick the loose ball from `from` toward `target` at `speed`, optionally rising. */
export function kickBall(world, from, targetX, targetY, speed, rise) {
  const dx = targetX - from.x;
  const dy = targetY - from.y;
  const length = Math.hypot(dx, dy) || 1;
  world.ball.owner = null;
  world.ball.x = from.x + (dx / length) * DRIBBLE_GAP;
  world.ball.y = from.y + (dy / length) * DRIBBLE_GAP;
  world.ball.vx = (dx / length) * speed;
  world.ball.vy = (dy / length) * speed;
  world.ball.z = 0;
  world.ball.vz = rise || 0;
}

/** Pass from `passer` to `receiver`, leading the receiver slightly along their run. */
export function passBall(world, passer, receiver) {
  const leadX = receiver.x + receiver.vx * 0.25;
  const leadY = receiver.y + receiver.vy * 0.25;
  kickBall(world, passer, leadX, leadY, PASS_SPEED, 0);
  world.stats.passes += 1;
}

/** Shoot from `shooter` at the goal they attack; the ball rises, then drops. */
export function shootBall(world, shooter, aimY) {
  const teamAttacksRight = shooter.team === 'blue';
  const goalX = teamAttacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const jitter = world.random.range(-25, 25);
  kickBall(world, shooter, goalX, aimY + jitter, SHOT_SPEED, SHOT_RISE);
  world.stats.shots += 1;
}

/** A loose ball that touches a player at a catchable speed is theirs; fast balls can be cut out. */
export function collectLooseBall(world) {
  const ball = world.ball;
  if (ball.owner || ball.z > 18) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of world.players) {
    if (player.stumble > 0) continue;
    const d = distance(player, ball);
    if (d < PLAYER_RADIUS + BALL_RADIUS + 2 && speed < 330) {
      ball.owner = player;
      carryBall(world);
      return;
    }
  }
}

function bounceOffLine(world) {
  const ball = world.ball;
  const inMouth = ball.y > goalMouthTop() && ball.y < goalMouthBottom();
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.width;
  // A goal only counts while the match is live: during the celebration the ball is dead
  // and the same crossing must never score twice.
  const live = world.phase === 'play';
  if (ball.x - BALL_RADIUS < leftLine) {
    if (live && inMouth && ball.z < CROSSBAR_HEIGHT) {
      awardGoal(world, 'red');
      return true;
    }
    ball.x = leftLine + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL_RADIUS > rightLine) {
    if (live && inMouth && ball.z < CROSSBAR_HEIGHT) {
      awardGoal(world, 'blue');
      return true;
    }
    ball.x = rightLine - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return false;
}

/** Advance the loose ball one step: flight, friction, posts, sidelines and goals. */
export function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    carryBall(world);
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL_GRAVITY * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  const drag = Math.max(0, 1 - BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Goal posts: a ball hitting a post pings away instead of sliding through.
  for (const postY of [goalMouthTop(), goalMouthBottom()]) {
    for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
      const d = Math.hypot(ball.x - postX, ball.y - postY);
      if (d < BALL_RADIUS + 5 && ball.z < CROSSBAR_HEIGHT) {
        const pushX = (ball.x - postX) / (d || 1);
        const pushY = (ball.y - postY) / (d || 1);
        ball.x = postX + pushX * (BALL_RADIUS + 6);
        ball.y = postY + pushY * (BALL_RADIUS + 6);
        const dot = ball.vx * pushX + ball.vy * pushY;
        ball.vx -= 2 * dot * pushX;
        ball.vy -= 2 * dot * pushY;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
      }
    }
  }
  bounceOffLine(world);
}

/** A defender's lunge: close to the carrier, a chance to win the ball outright. */
export function tryTackle(world, tackler, chance) {
  const ball = world.ball;
  if (!ball.owner || ball.owner.team === tackler.team) return false;
  if (tackler.tackleCooldown > 0 || tackler.stumble > 0) return false;
  tackler.tackleCooldown = 0.9;
  if (distance(tackler, ball.owner) > 26) return false;
  world.stats.tackles += 1;
  if (world.random.next() < (chance ?? 0.62)) {
    ball.owner = tackler;
    carryBall(world);
    return true;
  }
  tackler.stumble = 0.45;
  return false;
}

/** Keep players from standing inside each other after a move. */
export function separatePlayers(world) {
  const players = world.players;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export { GOAL_DEPTH, GOAL_MOUTH, PITCH_CENTER, STEP, playersOf };
