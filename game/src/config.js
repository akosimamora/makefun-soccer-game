// Striker Showdown: every number that shapes the pitch, the teams and the rules.
// One place to tune the game without hunting through the other files.
export const CANVAS = { width: 960, height: 600 };

export const PITCH = { x: 70, y: 56, width: 820, height: 488 };
export const PITCH_CENTER = {
  x: PITCH.x + PITCH.width / 2,
  y: PITCH.y + PITCH.height / 2,
};

// The goal mouth is the gap in the line a shot must pass through; the posts sit at its ends.
export const GOAL_MOUTH = 150;
export const GOAL_DEPTH = 26;
export const CROSSBAR_HEIGHT = 34;

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const KICKOFF_PAUSE_SECONDS = 0.9;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 7;
export const BALL_FRICTION = 0.55;
export const BALL_GRAVITY = 340;

export const WALK_SPEED = 175;
export const SPRINT_SPEED = 262;
export const AI_SPEED = 168;
export const KEEPER_SPEED = 205;

export const STAMINA = { max: 100, sprintDrain: 32, regen: 15, sprintMin: 8 };

export const PASS_SPEED = 430;
export const SHOT_SPEED = 560;
export const SHOT_RISE = 120;
export const DRIBBLE_GAP = PLAYER_RADIUS + BALL_RADIUS + 4;

export const TACKLE_RANGE = 26;
export const TACKLE_COOLDOWN = 0.9;
export const TACKLE_CHANCE = 0.62;

// Fixed step the simulation advances in, so a seeded replay always lands the same way.
export const STEP = 1 / 60;

export const TEAMS = {
  blue: {
    key: 'blue',
    name: 'AZURE',
    fullName: 'Azure FC',
    jersey: '#2f7de1',
    trim: '#ffffff',
    shorts: '#123a6e',
    attacksRight: true,
  },
  red: {
    key: 'red',
    name: 'CRIMSON',
    fullName: 'Crimson FC',
    jersey: '#d93a3a',
    trim: '#ffffff',
    shorts: '#5e1010',
    attacksRight: false,
  },
};

// Kickoff shape per team, in pitch fractions from that team's own goal line.
export const FORMATION = [
  { role: 'keeper', x: 0.04, y: 0.5 },
  { role: 'defender', x: 0.26, y: 0.28 },
  { role: 'defender', x: 0.26, y: 0.72 },
  { role: 'forward', x: 0.48, y: 0.32 },
  { role: 'forward', x: 0.48, y: 0.68 },
];
