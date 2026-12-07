// Striker Showdown: the game loop. Reads input, drives the human-controlled player, lets
// the AI drive everyone else, steps the world at a fixed rate and draws every frame.
import { CANVAS, PITCH_CENTER, SPRINT_SPEED, STEP, WALK_SPEED } from './config.js';
import {
  PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, advanceMatchClock, controlledPlayer, createWorld,
  keeperOf, refreshControlledPlayer, startMatch,
} from './world.js';
import { bestPassTarget, keeperSaveAttempt, stepAiPlayer, stepAiTeam } from './ai.js';
import {
  collectLooseBall, movePlayer, passBall, separatePlayers, shootBall, stepBall, tryTackle,
  updateStamina,
} from './physics.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import {
  attachInput, endFrameInput, mousePosition, mouseWasClicked, moveDirection, sprintHeld,
  wasPressed,
} from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const world = createWorld(seed);
if (shotName) stageShot(shotName, world);
// Exposed for automated play-testing only; the game never reads it back.
window.__world = world;

let lastTime = performance.now();
let accumulator = 0;
let elapsed = 0;

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

/** Drive blue's AI players except the human-controlled one (keeper included). */
function stepBlueAi() {
  for (const player of world.players) {
    if (player.team !== 'blue' || player.id === world.controlledId) continue;
    const action = stepAiPlayer(world, player, STEP);
    if (action === 'shoot') {
      shootBall(world, player, PITCH_CENTER.y + world.random.range(-70, 70));
    } else if (action) {
      passBall(world, player, action);
    }
  }
}

function humanAction() {
  const player = controlledPlayer(world);
  if (!player || world.phase !== PHASE_PLAY || world.kickoffTimer > 0) return;
  if (player.stumble > 0) {
    player.stumble -= STEP;
    return;
  }
  const dir = moveDirection();
  const sprinting = updateStamina(player, sprintHeld() && (dir.x !== 0 || dir.y !== 0), STEP);
  movePlayer(player, dir.x, dir.y, sprinting ? SPRINT_SPEED : WALK_SPEED, STEP);
  const ball = world.ball;
  const hasBall = ball.owner === player;
  if (wasPressed('Space')) {
    if (hasBall) {
      const target = bestPassTarget(world, player);
      if (target) passBall(world, player, target);
    } else {
      tryTackle(world, player);
    }
  }
  if (wasPressed('KeyX') || mouseWasClicked()) {
    if (hasBall) {
      const aimY = mouseWasClicked() ? mousePosition().y : PITCH_CENTER.y;
      shootBall(world, player, aimY);
    }
  }
  if (wasPressed('Tab')) {
    const mates = world.players.filter((p) => p.team === 'blue' && p.role !== 'keeper' && p.id !== player.id);
    const next = mates.reduce((a, b) => (
      Math.hypot(b.x - ball.x, b.y - ball.y) < Math.hypot(a.x - ball.x, a.y - ball.y) ? b : a
    ));
    world.controlledId = next.id;
  }
}

function stepWorld() {
  if (world.phase === PHASE_TITLE || world.phase === PHASE_END) return;
  // During the goal celebration nothing moves: only the clock runs, then kickoff resets.
  if (world.phase === PHASE_GOAL) {
    advanceMatchClock(world, STEP);
    return;
  }
  if (world.kickoffTimer > 0) {
    advanceMatchClock(world, STEP);
    return;
  }
  if (!world.demo) humanAction();
  stepAiTeam(world, 'red', STEP);
  if (world.demo) {
    stepAiTeam(world, 'blue', STEP);
  } else {
    stepBlueAi();
  }
  stepBall(world, STEP);
  collectLooseBall(world);
  keeperSaveAttempt(world, keeperOf(world, 'blue'));
  keeperSaveAttempt(world, keeperOf(world, 'red'));
  separatePlayers(world);
  refreshControlledPlayer(world);
  advanceMatchClock(world, STEP);
  for (const player of world.players) {
    if (player.tackleCooldown > 0) player.tackleCooldown -= STEP;
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;
  accumulator += dt;
  while (accumulator >= STEP) {
    stepWorld();
    accumulator -= STEP;
  }
  drawGame(ctx, world, elapsed);
  endFrameInput();
  requestAnimationFrame(frame);
}

function startFromTitle() {
  if (world.phase !== PHASE_TITLE) return;
  startMatch(world);
  announce('Match started. Azure FC versus Crimson FC.');
}

function restartFromEnd() {
  if (world.phase !== PHASE_END) return;
  startMatch(world);
  announce('New match started.');
}

attachInput(canvas, () => {
  if (wasPressed('Enter')) startFromTitle();
  if (wasPressed('KeyR')) restartFromEnd();
  if (mouseWasClicked()) {
    startFromTitle();
    restartFromEnd();
  }
});

// A staged screenshot freezes on its frame; the live game runs the loop.
if (shotName) {
  drawGame(ctx, world, 0);
  announce(`Striker Showdown screenshot: ${shotName}. Azure ${world.score.blue}, Crimson ${world.score.red}.`);
} else {
  requestAnimationFrame(frame);
}

export { CANVAS };
