// The brains for every player the human does not drive: Crimson's whole team, Azure's
// teammates, and both keepers. A carrier dribbles, passes when pressed and shoots in range;
// the rest press, cover or hold their shape; the keeper guards the line and dives at shots.
import {
  AI_SPEED, KEEPER_SPEED, PASS_SPEED, PITCH, PITCH_CENTER, PLAYER_RADIUS, SHOT_SPEED,
  TACKLE_RANGE,
} from './config.js';
import {
  attackGoalX, distance, goalLineX, keeperOf, nearestOutfield, outfieldOf, playersOf,
} from './world.js';
import { movePlayer, passBall, shootBall, tryTackle, updateStamina } from './physics.js';

const SHOOT_RANGE = 300;
const PRESS_RANGE = 34;

/** Where a support player stands: home spot shifted toward the ball, never crowding it. */
function supportSpot(world, player) {
  const ball = world.ball;
  const pull = 0.35;
  const x = player.home.x + (ball.x - player.home.x) * pull;
  const y = player.home.y + (ball.y - player.home.y) * pull;
  return { x, y };
}

function directionTo(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

/** The teammate a pass should find: the most open one ahead of the carrier. */
export function bestPassTarget(world, passer) {
  const mates = outfieldOf(world, passer.team).filter((mate) => mate.id !== passer.id);
  let best = null;
  let bestScore = -Infinity;
  const goalX = attackGoalX(passer.team);
  for (const mate of mates) {
    const forward = passer.team === 'blue' ? mate.x - passer.x : passer.x - mate.x;
    const nearestFoe = Math.min(
      ...playersOf(world, passer.team === 'blue' ? 'red' : 'blue').map((foe) => distance(mate, foe)),
    );
    const score = forward * 0.9 + nearestFoe * 1.4 + (goalX === PITCH.x + PITCH.width ? mate.x : -mate.x) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** How close the nearest opponent is to `player`, in pixels. */
function nearestFoeDistance(world, player) {
  const foes = playersOf(world, player.team === 'blue' ? 'red' : 'blue');
  return Math.min(...foes.map((foe) => distance(player, foe)));
}

/**
 * One AI decision for a carrier: dribble upfield, pass when an opponent closes in, shoot
 * when the goal is near. Returns { move, pass, shoot } for this step.
 */
export function decideCarrier(world, carrier) {
  const goalX = attackGoalX(carrier.team);
  const goalDistance = Math.hypot(goalX - carrier.x, PITCH_CENTER.y - carrier.y);
  const foeClose = nearestFoeDistance(world, carrier);
  const target = bestPassTarget(world, carrier);
  // Shoot when the goal is near. Right in front of goal a striker shoots even with a
  // defender on his back; further out he needs a yard of space first.
  const closeRange = goalDistance < 150;
  const shootChance = closeRange ? 0.10 : 0.04;
  const needsSpace = closeRange ? 6 : 26;
  if (goalDistance < SHOOT_RANGE && foeClose > needsSpace && world.random.next() < shootChance) {
    return { move: directionTo(carrier, { x: goalX, y: PITCH_CENTER.y }), pass: null, shoot: true };
  }
  if (foeClose < PRESS_RANGE && target && world.random.next() < 0.05) {
    return { move: { x: 0, y: 0 }, pass: target, shoot: false };
  }
  // Dribble toward goal, steering around the closest defender.
  const foes = playersOf(world, carrier.team === 'blue' ? 'red' : 'blue');
  let steer = { x: goalX - carrier.x, y: PITCH_CENTER.y - carrier.y };
  const nearestFoe = foes.reduce((a, b) => (distance(carrier, a) < distance(carrier, b) ? a : b));
  if (distance(carrier, nearestFoe) < 70) {
    const away = directionTo(nearestFoe, carrier);
    steer = { x: steer.x + away.x * 90, y: steer.y + away.y * 90 };
  }
  const length = Math.hypot(steer.x, steer.y) || 1;
  return { move: { x: steer.x / length, y: steer.y / length }, pass: null, shoot: false };
}

/** A keeper shuffles along the line with the ball and rushes a shot it can reach. */
export function decideKeeper(world, keeper) {
  const ball = world.ball;
  const lineX = goalLineX(keeper.team);
  const guardX = keeper.team === 'blue' ? lineX + 26 : lineX - 26;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballComing = keeper.team === 'blue' ? ball.vx < -120 : ball.vx > 120;
  // Only rush when the ball is already close to this goal: from far out the keeper
  // holds the line and trusts positioning instead of guessing.
  const nearGoal = keeper.team === 'blue'
    ? ball.x < PITCH.x + 320
    : ball.x > PITCH.x + PITCH.width - 320;
  if (!ball.owner && ballComing && nearGoal && ballSpeed > 220 && Math.abs(ball.y - keeper.y) < 130) {
    return { x: 0, y: Math.sign(ball.y - keeper.y), speed: KEEPER_SPEED + 60 };
  }
  const ballOnMyHalf = keeper.team === 'blue'
    ? ball.x < PITCH_CENTER.x
    : ball.x > PITCH_CENTER.x;
  const targetY = PITCH_CENTER.y + (ball.y - PITCH_CENTER.y) * (ballOnMyHalf ? 0.8 : 0.45);
  const dy = targetY - keeper.y;
  if (Math.abs(dy) < 6) return { x: 0, y: 0, speed: 0 };
  return { x: 0, y: Math.sign(dy), speed: KEEPER_SPEED };
}

/**
 * Drive one AI player for a step. Returns a pass target or 'shoot' when the player acts
 * with the ball; the caller in main.js performs the action.
 */
export function stepAiPlayer(world, player, dt) {
  const ball = world.ball;
  if (player.stumble > 0) {
    player.stumble -= dt;
    return null;
  }
  if (player.role === 'keeper') {
    // A keeper who catches the ball holds it a beat, then plays it out to a teammate.
    if (ball.owner === player) {
      player.distribute -= dt;
      if (player.distribute <= 0) {
        const target = bestPassTarget(world, player);
        player.distribute = 1.1;
        if (target) return target;
      }
      return null;
    }
    const move = decideKeeper(world, player);
    movePlayer(player, move.x, move.y, move.speed, dt);
    return null;
  }
  if (ball.owner === player) {
    const decision = decideCarrier(world, player);
    const sprinting = updateStamina(player, distance(player, ball) < 200, dt);
    movePlayer(player, decision.move.x, decision.move.y, sprinting ? AI_SPEED + 55 : AI_SPEED, dt);
    if (decision.shoot) return 'shoot';
    if (decision.pass) return decision.pass;
    return null;
  }
  // Our team has the ball: the nearest outfield player offers support, the rest hold shape.
  if (ball.owner && ball.owner.team === player.team) {
    const spot = supportSpot(world, player);
    const d = distance(player, spot);
    if (d > 14) {
      const dir = directionTo(player, spot);
      movePlayer(player, dir.x, dir.y, AI_SPEED * 0.85, dt);
    }
    updateStamina(player, false, dt);
    return null;
  }
  // Their ball or loose ball: nearest outfield player presses, the rest fall back.
  const chaser = nearestOutfield(world, player.team, ball);
  if (chaser === player) {
    const dir = directionTo(player, ball);
    const sprinting = updateStamina(player, true, dt);
    movePlayer(player, dir.x, dir.y, sprinting ? AI_SPEED + 35 : AI_SPEED, dt);
    // A press that gets tight enough lunges for the ball; AI lunges win less often
    // than a human's, so attacks survive long enough to reach the box.
    if (ball.owner && ball.owner.team !== player.team && distance(player, ball.owner) < TACKLE_RANGE) {
      tryTackle(world, player, 0.35);
    }
  } else {
    const spot = supportSpot(world, player);
    const d = distance(player, spot);
    if (d > 14) {
      const dir = directionTo(player, spot);
      movePlayer(player, dir.x, dir.y, AI_SPEED * 0.8, dt);
    }
    updateStamina(player, false, dt);
  }
  return null;
}

/** In demo/shot mode both teams are AI-driven, so the match plays itself. */
export function stepAiTeam(world, teamKey, dt) {
  for (const player of playersOf(world, teamKey)) {
    const action = stepAiPlayer(world, player, dt);
    if (action === 'shoot') {
      const aimY = PITCH_CENTER.y + world.random.range(-70, 70);
      shootBall(world, player, aimY);
    } else if (action) {
      passBall(world, player, action);
    }
  }
}

/** A keeper's glove on a shot: deflect it wide and log the save. Passes are left alone. */
export function keeperSaveAttempt(world, keeper) {
  const ball = world.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 500 || ball.z > 26) return;
  if (distance(keeper, ball) < PLAYER_RADIUS + 14) {
    ball.vx = -ball.vx * 0.45 + (keeper.team === 'blue' ? 60 : -60);
    ball.vy = ball.vy * 0.5 + world.random.range(-90, 90);
    ball.vz = 60;
    world.stats.saves += 1;
  }
}

export { PASS_SPEED, SHOT_SPEED };
