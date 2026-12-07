// The match state: players, ball, score, clock and phase. Everything the game simulates
// lives here; physics moves it, ai decides for it, render draws it.
import {
  BALL_RADIUS, FORMATION, GOAL_CELEBRATION_SECONDS, GOAL_MOUTH, KICKOFF_PAUSE_SECONDS,
  MATCH_SECONDS, PITCH, PITCH_CENTER, PLAYER_RADIUS, STAMINA, STEP, TEAMS,
} from './config.js';
import { makeRandom } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

export function createWorld(seed) {
  const random = makeRandom(seed);
  const world = {
    random,
    seed,
    phase: PHASE_TITLE,
    time: 0,
    score: { blue: 0, red: 0 },
    players: [],
    ball: { x: PITCH_CENTER.x, y: PITCH_CENTER.y, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    controlledId: null,
    goalBanner: null,
    goalTimer: 0,
    kickoffTimer: 0,
    crowdExcitement: 0,
    lastScorer: null,
    message: '',
    demo: false,
    stats: { passes: 0, shots: 0, tackles: 0, saves: 0 },
  };
  world.players = buildSquads(world);
  placeForKickoff(world, 'blue');
  world.controlledId = nearestOutfield(world, 'blue', world.ball).id;
  return world;
}

function buildSquads(world) {
  const players = [];
  let number = 1;
  for (const teamKey of ['blue', 'red']) {
    for (let index = 0; index < FORMATION.length; index += 1) {
      players.push({
        id: `${teamKey}-${index}`,
        team: teamKey,
        number: number,
        role: FORMATION[index].role,
        home: { x: 0, y: 0 },
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        faceX: TEAMS[teamKey].attacksRight ? 1 : -1,
        faceY: 0,
        stamina: STAMINA.max,
        tackleCooldown: 0,
        distribute: 0.9,
        stumble: 0,
      });
      number += 1;
    }
    number = 1;
  }
  return players;
}

/** Put both teams on their kickoff spots; `kickoffTeam` takes the ball at the centre spot. */
export function placeForKickoff(world, kickoffTeam) {
  for (const player of world.players) {
    const spot = FORMATION[Number(player.id.split('-')[1])];
    const team = TEAMS[player.team];
    const fromOwnLine = team.attacksRight ? spot.x : 1 - spot.x;
    player.home = {
      x: PITCH.x + PITCH.width * fromOwnLine,
      y: PITCH.y + PITCH.height * spot.y,
    };
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.faceX = team.attacksRight ? 1 : -1;
    player.faceY = 0;
    player.stumble = 0;
  }
  const taker = world.players.find((p) => p.team === kickoffTeam && p.role === 'forward');
  taker.x = PITCH_CENTER.x - (TEAMS[kickoffTeam].attacksRight ? 26 : -26);
  taker.y = PITCH_CENTER.y;
  world.ball.x = PITCH_CENTER.x;
  world.ball.y = PITCH_CENTER.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.owner = taker;
  // The human always drives a blue shirt: when red kicks off, control passes to the
  // blue outfield player nearest the ball instead of the red taker.
  world.controlledId = taker.team === 'blue'
    ? taker.id
    : nearestOutfield(world, 'blue', world.ball).id;
}

export function playersOf(world, teamKey) {
  return world.players.filter((player) => player.team === teamKey);
}

export function outfieldOf(world, teamKey) {
  return playersOf(world, teamKey).filter((player) => player.role !== 'keeper');
}

export function keeperOf(world, teamKey) {
  return playersOf(world, teamKey).find((player) => player.role === 'keeper');
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestOutfield(world, teamKey, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of outfieldOf(world, teamKey)) {
    const d = distance(player, point);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function nearestPlayer(world, teamKey, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of playersOf(world, teamKey)) {
    const d = distance(player, point);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function controlledPlayer(world) {
  return world.players.find((player) => player.id === world.controlledId) || null;
}

export function goalLineX(teamKey) {
  // The line this team defends.
  return TEAMS[teamKey].attacksRight ? PITCH.x : PITCH.x + PITCH.width;
}

export function attackGoalX(teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.x + PITCH.width : PITCH.x;
}

/** Keep the controlled player sensible: the carrier when we have it, else nearest to the ball. */
export function refreshControlledPlayer(world) {
  if (world.demo) return;
  if (world.ball.owner && world.ball.owner.team === 'blue') {
    world.controlledId = world.ball.owner.id;
    return;
  }
  const chaser = nearestOutfield(world, 'blue', world.ball);
  if (chaser) world.controlledId = chaser.id;
}

/** A goal for `teamKey`: score, banner, crowd eruption, then a fresh kickoff. */
export function awardGoal(world, teamKey) {
  world.score[teamKey] += 1;
  world.lastScorer = teamKey;
  world.phase = PHASE_GOAL;
  world.goalTimer = GOAL_CELEBRATION_SECONDS;
  world.goalBanner = `${TEAMS[teamKey].name} SCORES!`;
  world.crowdExcitement = 1;
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.z = 0;
  world.ball.vz = 0;
}

export function finishMatch(world) {
  world.phase = PHASE_END;
  world.ball.owner = null;
  const { blue, red } = world.score;
  world.message = blue > red
    ? 'AZURE FC WINS THE MATCH!'
    : red > blue ? 'CRIMSON FC WINS THE MATCH!' : 'A HARD-FOUGHT DRAW!';
}

export function startMatch(world) {
  placeForKickoff(world, 'blue');
  world.score = { blue: 0, red: 0 };
  world.time = 0;
  world.phase = PHASE_PLAY;
  world.kickoffTimer = KICKOFF_PAUSE_SECONDS;
  world.goalBanner = null;
  world.crowdExcitement = 0;
  world.stats = { passes: 0, shots: 0, tackles: 0, saves: 0 };
}

/** Advance the clock and the goal/kickoff pauses; called once per fixed step. */
export function advanceMatchClock(world, dt) {
  if (world.phase === PHASE_PLAY) {
    world.time += dt;
    if (world.time >= MATCH_SECONDS) {
      world.time = MATCH_SECONDS;
      finishMatch(world);
    }
  }
  if (world.phase === PHASE_GOAL) {
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      const conceding = world.lastScorer === 'blue' ? 'red' : 'blue';
      placeForKickoff(world, conceding);
      world.phase = PHASE_PLAY;
      world.kickoffTimer = KICKOFF_PAUSE_SECONDS;
      world.goalBanner = null;
    }
  }
  if (world.kickoffTimer > 0) world.kickoffTimer -= dt;
  world.crowdExcitement = Math.max(0, world.crowdExcitement - dt * 0.35);
}

export function clockText(world) {
  const total = Math.floor(world.time);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function goalMouthTop() {
  return PITCH_CENTER.y - GOAL_MOUTH / 2;
}

export function goalMouthBottom() {
  return PITCH_CENTER.y + GOAL_MOUTH / 2;
}

export { BALL_RADIUS, PLAYER_RADIUS, STEP };
