// The screenshot scenes behind ?shot=start|play|goal|end&seed=1. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, both teams driven by the AI, so
// the frame is what a real match looks like and the same seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, keeperOf, startMatch } from './world.js';
import { keeperSaveAttempt, stepAiTeam } from './ai.js';
import { advanceMatchClock } from './world.js';
import { collectLooseBall, separatePlayers, stepBall } from './physics.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 32;
const SAMPLE = STEP;

/** One simulated step with both teams on autopilot. */
function demoStep(world) {
  // During the celebration only the clock runs; the frame never freezes mid-banner.
  if (world.phase === PHASE_GOAL) {
    advanceMatchClock(world, SAMPLE);
    return;
  }
  stepAiTeam(world, 'blue', SAMPLE);
  stepAiTeam(world, 'red', SAMPLE);
  stepBall(world, SAMPLE);
  collectLooseBall(world);
  keeperSaveAttempt(world, keeperOf(world, 'blue'));
  keeperSaveAttempt(world, keeperOf(world, 'red'));
  separatePlayers(world);
  advanceMatchClock(world, SAMPLE);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a fresh kickoff. play: mid-match, ball live. end: the full-time
 * screen after a whole match played itself out.
 */
export function stageShot(name, world) {
  world.demo = true;
  if (name === 'goal') {
    // Play until a goal is scored and freeze mid-celebration, crowd mid-eruption.
    startMatch(world);
    for (let index = 0; index < MATCH_SECONDS / STEP; index += 1) {
      if (world.phase === PHASE_GOAL) return PHASE_GOAL;
      if (world.phase === PHASE_END) break;
      demoStep(world);
    }
    return PHASE_PLAY;
  }
  if (name !== 'play' && name !== 'end') {
    world.phase = PHASE_TITLE;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepAiTeam(world, 'blue', STEP);
      stepAiTeam(world, 'red', STEP);
      stepBall(world, STEP);
      collectLooseBall(world);
    }
    return PHASE_TITLE;
  }
  startMatch(world);
  const limit = name === 'end' ? MATCH_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.phase === PHASE_END) break;
    demoStep(world);
  }
  if (name === 'end' && world.phase !== PHASE_END) {
    // A goalless, uneventful replay still has to end: run the clock out directly.
    world.time = MATCH_SECONDS;
    world.phase = PHASE_END;
    world.message = world.score.blue > world.score.red
      ? 'AZURE FC WINS THE MATCH!'
      : world.score.red > world.score.blue ? 'CRIMSON FC WINS THE MATCH!' : 'A HARD-FOUGHT DRAW!';
  }
  return world.phase === PHASE_END ? PHASE_END : PHASE_PLAY;
}
