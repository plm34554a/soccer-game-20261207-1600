// world.js — the match state and its physics: players, the ball, stamina,
// goals, throw-ins, the clock and the phases of a match (title, kickoff,
// play, goal celebration, full time). No rendering and no AI live here.

import { PITCH, MATCH_SECONDS, PLAYERS_PER_TEAM, TEAMS, PHYSICS } from './config.js';
import { mulberry32 } from './random.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

const FORMATION = [ // [x, y] fractions of the pitch, from the team's own goal
  [0.06, 0.50], // goalkeeper
  [0.28, 0.22], [0.28, 0.78], // defenders
  [0.50, 0.35], [0.50, 0.65], // midfielders
  [0.68, 0.50], // striker
];

export function makePlayer(team, index, rng) {
  const [fx, fy] = FORMATION[index];
  const dir = team.attackDir;
  const px = PITCH.x + (dir === 1 ? fx : 1 - fx) * PITCH.w;
  const py = PITCH.y + fy * PITCH.h;
  return {
    team: team.key, index, role: index === 0 ? 'GK' : index < 3 ? 'DEF' : index < 5 ? 'MID' : 'FWD',
    homeX: px, homeY: py, x: px, y: py, vx: 0, vy: 0,
    stamina: 100, kickCooldown: 0, hasBall: false,
    // Small per-player variation so the teams don't move in lockstep.
    pace: 0.92 + rng() * 0.16,
    number: index === 0 ? 1 : [4, 3, 8, 6, 9, 10][index] ?? index + 1,
  };
}

export function createMatch(seed = 1) {
  const rng = mulberry32(seed);
  const players = [];
  for (const side of ['home', 'away']) {
    for (let i = 0; i < PLAYERS_PER_TEAM; i++) players.push(makePlayer(TEAMS[side], i, rng));
  }
  return {
    seed, rng,
    phase: PHASE.TITLE,
    phaseTicks: 0,
    clock: 0, // seconds elapsed in the match
    score: { home: 0, away: 0 },
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'home' },
    controlledIndex: 4, // the home outfield player the human drives
    scorer: null, // { team, name } while a goal is celebrated
    message: '', // banner text (GOAL!, THROW-IN, ...)
    messageTicks: 0,
    events: [], // { tick, text } — a tiny match log for the full-time screen
    crowdExcite: 0, // 0..1, decays; drives the stands' bounce and the cheer
    particles: [], // goal confetti / grass kicks
    shotClock: 0,
  };
}

export function resetPositions(match, kickoffTeam = 'home') {
  const { players } = match;
  for (const p of players) { p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.hasBall = false; p.stamina = Math.max(p.stamina, 60); }
  match.ball.x = PITCH.x + PITCH.w / 2;
  match.ball.y = PITCH.y + PITCH.h / 2;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.z = 0; match.ball.vz = 0;
  match.ball.owner = null;
  // Kickoff: the striker of the kicking-off team starts with the ball.
  const striker = players.find((p) => p.team === kickoffTeam && p.role === 'FWD');
  if (striker) {
    match.ball.owner = striker;
    striker.hasBall = true;
    match.ball.x = striker.x; match.ball.y = striker.y;
  }
  match.ball.lastTouch = kickoffTeam;
}

export function startMatch(match) {
  match.score = { home: 0, away: 0 };
  match.clock = 0;
  match.events = [];
  match.scorer = null;
  resetPositions(match, 'home');
  setPhase(match, PHASE.KICKOFF);
  match.message = 'KICK OFF';
  match.messageTicks = 90;
}

export function setPhase(match, phase) {
  match.phase = phase;
  match.phaseTicks = 0;
}

export function tickPhase(match) {
  match.phaseTicks++;
  if (match.messageTicks > 0) match.messageTicks--;
  match.crowdExcite = Math.max(0, match.crowdExcite - 0.004);
  for (const p of match.particles) { p.life--; p.x += p.vx; p.y += p.vy; p.vy += 0.12; }
  match.particles = match.particles.filter((p) => p.life > 0);
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function nearestPlayer(match, x, y, teamKey = null) {
  let best = null, bestD = Infinity;
  for (const p of match.players) {
    if (teamKey && p.team !== teamKey) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** The ball's owner, or the nearest player if it is loose and close. */
export function ballCarrier(match) {
  if (match.ball.owner) return match.ball.owner;
  const near = nearestPlayer(match, match.ball.x, match.ball.y);
  if (near && dist(near.x, near.y, match.ball.x, match.ball.y) < PHYSICS.controlRadius) return near;
  return null;
}

/** Give the ball to a player (pass / trap). A first touch needs a moment:
 * the receiver cannot kick again for a few ticks, so passes are received
 * and held instead of pinging straight back. */
export function giveBall(match, player) {
  if (match.ball.owner) match.ball.owner.hasBall = false;
  match.ball.owner = player;
  player.hasBall = true;
  player.kickCooldown = Math.max(player.kickCooldown, 20);
  match.ball.vx = 0; match.ball.vy = 0; match.ball.z = 0; match.ball.vz = 0;
  match.ball.x = player.x; match.ball.y = player.y;
  match.ball.lastTouch = player.team;
}

export function kickBall(match, from, tx, ty, speed, lift = 0) {
  const dx = tx - from.x, dy = ty - from.y;
  const d = Math.hypot(dx, dy) || 1;
  match.ball.owner = null;
  from.hasBall = false;
  match.ball.vx = (dx / d) * speed;
  match.ball.vy = (dy / d) * speed;
  match.ball.vz = lift;
  match.ball.lastTouch = from.team;
  from.kickCooldown = PHYSICS.kickCooldownTicks;
}

/** Move one player toward a target at up to `speed`, with stamina for sprinting. */
export function movePlayerToward(match, p, tx, ty, speed, sprinting = false) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) { p.vx *= 0.8; p.vy *= 0.8; return; }
  let sp = Math.min(speed * p.pace, d);
  if (sprinting && p.stamina > PHYSICS.staminaMinToSprint) {
    sp *= PHYSICS.sprintMultiplier;
    p.stamina = Math.max(0, p.stamina - PHYSICS.staminaDrain);
  } else {
    p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen);
  }
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.x += p.vx;
  p.y += p.vy;
}

export function clampToPitch(p) {
  p.x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, p.x));
  p.y = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.h - 10, p.y));
}

function burst(match, x, y, colours, n = 60) {
  for (let i = 0; i < n; i++) {
    const a = match.rng() * Math.PI * 2;
    const sp = 1 + match.rng() * 4;
    match.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 50 + match.rng() * 40, colour: colours[Math.floor(match.rng() * colours.length)] });
  }
}

/** A goal for `teamKey`: score, celebration, confetti, crowd roar. */
export function awardGoal(match, teamKey) {
  match.score[teamKey]++;
  const team = TEAMS[teamKey];
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  match.scorer = { team: teamKey, name: team.name };
  match.message = `GOAL! ${team.short} ${match.score.home} - ${match.score.away} ${TEAMS[teamKey === 'home' ? 'away' : 'home'].short}`;
  match.messageTicks = 150;
  match.crowdExcite = 1;
  match.events.push({ tick: Math.round(match.clock), text: `${team.name} score — ${match.score.home}-${match.score.away}` });
  // The ball rests in the net while the crowd celebrates.
  match.ball.vx = 0; match.ball.vy = 0; match.ball.vz = 0;
  match.ball.x = teamKey === 'home' ? PITCH.x + PITCH.w - 10 : PITCH.x + 10;
  burst(match, gx, PITCH.y + PITCH.h / 2, ['#ffd166', '#ff5a1f', '#ffffff', '#1f6fff'], 90);
  setPhase(match, PHASE.GOAL);
}

/** Step the ball: friction, bounce, traps, goals and out-of-bounds restarts. */
export function stepBall(match, onGoal) {
  const b = match.ball;
  if (b.owner) {
    b.x = b.owner.x; b.y = b.owner.y;
    return;
  }
  b.x += b.vx; b.y += b.vy;
  b.vx *= PHYSICS.ballFriction; b.vy *= PHYSICS.ballFriction;
  if (Math.abs(b.vx) < 0.05) b.vx = 0;
  if (Math.abs(b.vy) < 0.05) b.vy = 0;
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz; b.vz -= 0.35;
    if (b.z <= 0) { b.z = 0; b.vz = 0; b.vx *= 0.7; b.vy *= 0.7; }
  }
  // Goal mouths: crossing the line inside the posts is a goal — but only while
  // the match is under way, so a ball already in the net cannot score twice.
  const inMouth = Math.abs(b.y - (PITCH.y + PITCH.h / 2)) < PITCH.goalHalf;
  if (match.phase === PHASE.PLAY) {
    if (b.x < PITCH.x - 4 && inMouth) { onGoal('away'); return; }
    if (b.x > PITCH.x + PITCH.w + 4 && inMouth) { onGoal('home'); return; }
  }
  // Posts and the goal-line outside the mouth: bounce back in.
  if (b.x < PITCH.x + 6 && !inMouth) { b.x = PITCH.x + 6; b.vx = Math.abs(b.vx) * 0.6; }
  if (b.x > PITCH.x + PITCH.w - 6 && !inMouth) { b.x = PITCH.x + PITCH.w - 6; b.vx = -Math.abs(b.vx) * 0.6; }
  // Touchlines: bounce (arcade rule — the ball never leaves play for long).
  if (b.y < PITCH.y + 6) { b.y = PITCH.y + 6; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > PITCH.y + PITCH.h - 6) { b.y = PITCH.y + PITCH.h - 6; b.vy = -Math.abs(b.vy) * 0.6; }

  // A loose ball is trapped by the first player who reaches it — never by the
  // player who has just kicked it (their kick cooldown is still running).
  // Goalkeepers jump, so they can catch a high ball — but only if they are
  // right on its line; outfield players can only trap a ball near the ground.
  // A shot (faster than a pass) flies past everyone unless they are right
  // on it: its trap radius shrinks to 12.
  const ballSpeed = Math.hypot(b.vx, b.vy);
  const gkOnIt = match.players.some((p) => p.role === 'GK' && p.kickCooldown <= 0 && dist(p.x, p.y, b.x, b.y) < 14);
  if (b.z < 14 || gkOnIt) {
    let best = null, bestD = Infinity;
    for (const p of match.players) {
      if (p.kickCooldown > 0) continue;
      if (p.role !== 'GK' && b.z >= 14) continue;
      let reach = p.role === 'GK' ? (b.z >= 14 ? 14 : PHYSICS.controlRadius) : PHYSICS.controlRadius;
      if (ballSpeed > 11) reach = Math.min(reach, 12);
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < reach && d < bestD) { bestD = d; best = p; }
    }
    if (best) giveBall(match, best);
  }
}

/** Advance the clock one tick (60 ticks = 1 s); returns true at full time. */
export function stepClock(match) {
  match.clock += 1 / 60;
  if (match.clock >= MATCH_SECONDS) {
    match.clock = MATCH_SECONDS;
    return true;
  }
  return false;
}

export function clockText(match) {
  const s = Math.floor(match.clock);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function resultText(match) {
  const { home, away } = match.score;
  if (home > away) return `${TEAMS.home.name} WIN ${home} - ${away}`;
  if (away > home) return `${TEAMS.away.name} WIN ${away} - ${home}`;
  return `DRAW ${home} - ${away}`;
}
