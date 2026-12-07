// Everything the eye sees: striped pitch, goals with nets, crowd, players, the ball in the
// air, the scoreboard, the clock and every screen. No game logic lives here, only drawing.
import {
  BALL_RADIUS, CANVAS, CROSSBAR_HEIGHT, GOAL_DEPTH, GOAL_MOUTH, PITCH, PITCH_CENTER,
  PLAYER_RADIUS, STAMINA, TEAMS,
} from './config.js';
import { clockText, controlledPlayer, goalMouthBottom, goalMouthTop } from './world.js';

const CROWD_COLORS = ['#f2c14e', '#e2703a', '#7fb069', '#5b8def', '#e2e2e2', '#c96f9b'];
let crowdDots = null;

function buildCrowd(random) {
  const dots = [];
  const bands = [
    { x0: 8, x1: CANVAS.width - 8, y0: 6, y1: PITCH.y - 12 },
    { x0: 8, x1: CANVAS.width - 8, y0: PITCH.y + PITCH.height + 12, y1: CANVAS.height - 6 },
    { x0: 6, x1: PITCH.x - 10, y0: PITCH.y, y1: PITCH.y + PITCH.height },
    { x0: PITCH.x + PITCH.width + 10, x1: CANVAS.width - 6, y0: PITCH.y, y1: PITCH.y + PITCH.height },
  ];
  for (const band of bands) {
    const count = Math.floor(((band.x1 - band.x0) * (band.y1 - band.y0)) / 260);
    for (let i = 0; i < count; i += 1) {
      dots.push({
        x: random.range(band.x0, band.x1),
        y: random.range(band.y0, band.y1),
        color: random.pick(CROWD_COLORS),
        phase: random.range(0, Math.PI * 2),
        size: random.range(2.2, 3.6),
      });
    }
  }
  return dots;
}

function drawCrowd(ctx, world, time) {
  if (!crowdDots) crowdDots = buildCrowd(world.random);
  const excitement = world.crowdExcitement;
  for (const dot of crowdDots) {
    const bounce = excitement > 0 ? Math.abs(Math.sin(time * 9 + dot.phase)) * excitement * 7 : 0;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  ctx.fillStyle = '#2f8f4e';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(PITCH.x + (PITCH.width / stripes) * i, PITCH.y, PITCH.width / stripes, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER.x, PITCH.y);
  ctx.lineTo(PITCH_CENTER.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER.x, PITCH_CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const boxX = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 130;
    ctx.strokeRect(boxX, PITCH_CENTER.y - 110, 130, 220);
    const sixX = side === 0 ? PITCH.x : PITCH.x + PITCH.width - 52;
    ctx.strokeRect(sixX, PITCH_CENTER.y - 62, 52, 124);
    ctx.beginPath();
    ctx.arc(side === 0 ? PITCH.x + 92 : PITCH.x + PITCH.width - 92, PITCH_CENTER.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const outerX = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(outerX, goalMouthTop(), GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(outerX, goalMouthTop(), GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      const y = goalMouthTop() + (GOAL_MOUTH / 5) * i;
      ctx.beginPath();
      ctx.moveTo(outerX, y);
      ctx.lineTo(outerX + GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      const x = outerX + (GOAL_DEPTH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(x, goalMouthTop());
      ctx.lineTo(x, goalMouthBottom());
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, world) {
  const controlled = controlledPlayer(world);
  for (const player of world.players) {
    const team = TEAMS[player.team];
    if (player.stumble > 0) {
      ctx.globalAlpha = 0.55;
    }
    // Shadow and ring for the human-controlled player.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled && controlled.id === player.id && world.phase === 'play') {
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = team.jersey;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick so a dribble's direction reads at a glance.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * (PLAYER_RADIUS + 3), player.y + player.faceY * (PLAYER_RADIUS + 3));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    ctx.globalAlpha = 1;
  }
}

function drawBall(ctx, world) {
  const ball = world.ball;
  const lift = ball.z * 0.85;
  const scale = 1 + ball.z / 260;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS, BALL_RADIUS * 1.1, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 1.5, ball.y - lift - 1, 2.1 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 2.5, ball.y - lift + 2, 1.5 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const boardW = 470;
  const boardH = 56;
  const x = (CANVAS.width - boardW) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(10,18,30,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, boardW, boardH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Top line: team names with the score between them. Bottom line: the clock, alone.
  ctx.font = 'bold 19px sans-serif';
  ctx.fillStyle = '#7db4ff';
  ctx.fillText('AZURE', x + 66, y + 19);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score.blue} - ${world.score.red}`, x + boardW / 2, y + 19);
  ctx.fillStyle = '#ff9d9d';
  ctx.fillText('CRIMSON', x + boardW - 66, y + 19);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(clockText(world), x + boardW / 2, y + 42);
}

function drawHud(ctx, world) {
  const controlled = controlledPlayer(world);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if (controlled && world.phase === 'play') {
    const barW = 150;
    const barX = 12;
    const barY = CANVAS.height - 26;
    ctx.fillStyle = 'rgba(10,18,30,0.75)';
    ctx.beginPath();
    ctx.roundRect(barX - 6, barY - 18, barW + 12, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`YOU  #${controlled.number}   STAMINA`, barX, barY - 5);
    ctx.fillStyle = '#234';
    ctx.fillRect(barX, barY + 2, barW, 7);
    ctx.fillStyle = controlled.stamina > 30 ? '#37d67a' : '#f2c14e';
    ctx.fillRect(barX, barY + 2, barW * (controlled.stamina / STAMINA.max), 7);
  }
  // Controls hint along the bottom edge, clear of the scoreboard up top.
  ctx.textAlign = 'center';
  ctx.font = '12px sans-serif';
  const hint = 'WASD / arrows move   •   SPACE pass / tackle   •   X or click shoot   •   SHIFT sprint   •   TAB switch player';
  const hintW = ctx.measureText(hint).width;
  ctx.fillStyle = 'rgba(10,18,30,0.7)';
  ctx.fillRect((CANVAS.width - hintW) / 2 - 8, CANVAS.height - 22, hintW + 16, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(hint, CANVAS.width / 2, CANVAS.height - 9);
}

function drawGoalBanner(ctx, world) {
  ctx.fillStyle = 'rgba(8,12,20,0.45)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GOAL!', CANVAS.width / 2, CANVAS.height / 2 - 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(world.goalBanner || '', CANVAS.width / 2, CANVAS.height / 2 + 34);
  ctx.font = '20px sans-serif';
  ctx.fillText(`${TEAMS.blue.name} ${world.score.blue} - ${world.score.red} ${TEAMS.red.name}`, CANVAS.width / 2, CANVAS.height / 2 + 70);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,24,0.62)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('STRIKER SHOWDOWN', CANVAS.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Azure FC  vs  Crimson FC  —  2-minute match, first to the final whistle', CANVAS.width / 2, 200);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText('Move with WASD or arrows  •  SPACE to pass or tackle  •  X or click to shoot', CANVAS.width / 2, 246);
  ctx.fillText('Hold SHIFT to sprint — watch your stamina  •  TAB switches player', CANVAS.width / 2, 272);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', CANVAS.width / 2, 330);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original arcade soccer game — no real clubs, no copied names.', CANVAS.width / 2, 372);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,24,0.68)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('FULL TIME', CANVAS.width / 2, 150);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`AZURE ${world.score.blue} - ${world.score.red} CRIMSON`, CANVAS.width / 2, 214);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(world.message, CANVAS.width / 2, 268);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#cfe3ff';
  ctx.fillText(`Passes ${world.stats.passes}   •   Shots ${world.stats.shots}   •   Tackles ${world.stats.tackles}   •   Saves ${world.stats.saves}`, CANVAS.width / 2, 312);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R or click to play again', CANVAS.width / 2, 362);
}

/** Draw one frame of the game for the world's current phase. */
export function drawGame(ctx, world, time) {
  ctx.fillStyle = '#17351f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  if (world.phase === 'play' || world.phase === 'goal') drawHud(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'end') drawFullTime(ctx, world);
  if (world.kickoffTimer > 0 && world.phase === 'play') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Kick off!', CANVAS.width / 2, PITCH.y + 30);
  }
}

export { CROSSBAR_HEIGHT };
