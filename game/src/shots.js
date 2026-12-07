// shots.js — deterministic screenshot scenes, driven by ?shot= and &seed=.
// Each scene builds a fresh match from the seed, fast-forwards it a fixed
// number of ticks with scripted inputs, and freezes one readable frame, so a
// screenshot taken today is the same one taken tomorrow.
//
//   ?shot=start  — title screen over the pitch at kickoff positions
//   ?shot=play   — mid-match: a pass travelling up the pitch
//   ?shot=goal   — the moment after a goal, crowd roaring, banner up
//   ?shot=end    — full-time screen after a 2-1 match

import { createMatch, startMatch, setPhase, PHASE, resetPositions, awardGoal, stepBall, stepClock } from './world.js';
import { stepAI, bestPassTarget } from './ai.js';
import { kickBall, movePlayerToward } from './world.js';
import { PHYSICS, PITCH } from './config.js';

/** Run `ticks` of a headless match: AI for both sides, ball physics, clock. */
function simulate(match, ticks, driveHome = false) {
  for (let i = 0; i < ticks; i++) {
    match.phaseTicks++;
    // Kickoff lasts 90 ticks, then the match is under way (mirrors main.js).
    if (match.phase === PHASE.KICKOFF && match.phaseTicks > 90) setPhase(match, PHASE.PLAY);
    stepAI(match, driveHome ? -1 : 99); // no human: AI drives everyone
    stepBall(match, (team) => awardGoal(match, team));
    if (match.phase === PHASE.GOAL && match.phaseTicks > 150) {
      resetPositions(match, match.score.home + match.score.away > 0 ? 'away' : 'home');
      setPhase(match, PHASE.PLAY);
    }
    if (match.phase === PHASE.PLAY) {
      if (stepClock(match)) { setPhase(match, PHASE.FULLTIME); break; }
    }
  }
}

export function applyShot(match, params) {
  const shot = params.get('shot') || 'play';
  const seed = Number(params.get('seed') || '1');
  match.seed = seed;
  match.rng = (function () {
    // Re-seed the match's RNG from the query seed.
    let a = seed >>> 0;
    return function next() {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  if (shot === 'start') {
    resetPositions(match, 'home');
    setPhase(match, PHASE.TITLE);
    return match;
  }
  if (shot === 'end') {
    startMatch(match);
    match.score = { home: 2, away: 1 };
    match.clock = 180;
    match.message = '';
    match.messageTicks = 0;
    match.events = [
      { tick: 42, text: 'Ember Coast FC score — 1-0' },
      { tick: 118, text: 'Tidebreak United score — 1-1' },
      { tick: 164, text: 'Ember Coast FC score — 2-1' },
    ];
    resetPositions(match, 'home');
    setPhase(match, PHASE.FULLTIME);
    return match;
  }
  if (shot === 'goal') {
    startMatch(match);
    setPhase(match, PHASE.PLAY);
    simulate(match, 60 * 12, true);
    match.clock = 67; // a goal midway through the second minute
    // A clean finish: drive the ball straight into the net without a
    // defender trapping it on the way, so the frame shows the ball in the goal.
    const carrier = match.players.find((p) => p.team === 'home' && p.role === 'FWD');
    const goal = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
    carrier.x = PITCH.x + PITCH.w - 190;
    carrier.y = PITCH.y + PITCH.h / 2 - 12;
    kickBall(match, carrier, goal.x, goal.y, PHYSICS.shootSpeed, 2);
    const b = match.ball;
    for (let i = 0; i < 60 && b.x <= PITCH.x + PITCH.w + 2; i++) {
      b.x += b.vx; b.y += b.vy;
      b.vx *= PHYSICS.ballFriction; b.vy *= PHYSICS.ballFriction;
    }
    b.x = PITCH.x + PITCH.w + 8;
    b.y = PITCH.y + PITCH.h / 2;
    awardGoal(match, 'home');
    return match;
  }
  // play: 25 seconds in, then a pass travelling up the pitch.
  startMatch(match);
  setPhase(match, PHASE.PLAY);
  simulate(match, 60 * 25, true);
  match.message = '';
  match.messageTicks = 0;
  const carrier = match.ball.owner;
  if (carrier) {
    const target = bestPassTarget(match, carrier);
    if (target) kickBall(match, carrier, target.x, target.y, PHYSICS.passSpeed);
    for (let i = 0; i < 14; i++) stepBall(match, () => {});
  }
  match.clock = Math.max(match.clock, 25);
  return match;
}
