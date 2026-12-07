// ai.js — the brains of the other 11 players: the human's teammates run into
// space to offer a pass, the opponents press the ball carrier, the nearest
// defender closes down, and each goalkeeper holds the line between ball and
// goal and dives at shots. The human's controlled player is never AI-driven.

import { PITCH, TEAMS, AI, PHYSICS } from './config.js';
import { movePlayerToward, clampToPitch, nearestPlayer, kickBall, giveBall } from './world.js';

function goalCentre(teamKey) {
  // The goal the team defends: home defends the left goal.
  return teamKey === 'home'
    ? { x: PITCH.x, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 };
}

function attackGoal(teamKey) {
  return teamKey === 'home'
    ? { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.h / 2 };
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/** Pick the best pass target: a teammate ahead of the carrier, in space. */
export function bestPassTarget(match, carrier) {
  const mates = match.players.filter((p) => p.team === carrier.team && p !== carrier && p.role !== 'GK');
  const dir = TEAMS[carrier.team].attackDir;
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    const ahead = (m.x - carrier.x) * dir;
    const d = dist(m.x, m.y, carrier.x, carrier.y);
    if (d < 40) continue;
    // Opponents near the receiver make the pass risky.
    const nearestOpp = nearestPlayer(match, m.x, m.y, carrier.team === 'home' ? 'away' : 'home');
    const oppD = nearestOpp ? dist(nearestOpp.x, nearestOpp.y, m.x, m.y) : 999;
    const score = ahead * 0.6 - d * 0.25 + Math.min(oppD, 160) * 0.5;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

/** An AI player with the ball: pass, shoot when in range, or dribble forward. */
function aiWithBall(match, p, rng) {
  const goal = attackGoal(p.team);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  const dir = TEAMS[p.team].attackDir;
  // A first touch cannot shoot or pass yet — but the carrier still dribbles.
  if (p.kickCooldown <= 0) {
    // Shoot inside 240 px, more likely the closer we are — but not every tick,
    // so a carrier has time to shape the shot.
    if (dGoal < 240 && rng() < 0.03 + (240 - dGoal) / 2400) {
      // Aim for a corner, not the keeper: a shot down the middle is saved.
      const corner = (rng() < 0.5 ? -1 : 1) * (26 + rng() * 20);
      kickBall(match, p, goal.x, goal.y + corner, PHYSICS.shootSpeed, 4 + rng() * 3);
      return;
    }
    // Pass when a defender is close or, rarely, to switch the play.
    const opp = nearestPlayer(match, p.x, p.y, p.team === 'home' ? 'away' : 'home');
    const pressed = opp && dist(opp.x, opp.y, p.x, p.y) < 55;
    const target = bestPassTarget(match, p);
    if ((pressed || rng() < 0.008) && target) {
      const err = (rng() - 0.5) * 2 * AI.passError * 100;
      kickBall(match, p, target.x + err, target.y + err, PHYSICS.passSpeed);
      return;
    }
  }
  // Otherwise dribble toward the goal, veering away from the nearest opponent.
  const opp = nearestPlayer(match, p.x, p.y, p.team === 'home' ? 'away' : 'home');
  let tx = p.x + dir * 60, ty = p.y;
  if (opp) {
    const away = Math.atan2(p.y - opp.y, p.x - opp.x);
    tx += Math.cos(away) * 40; ty += Math.sin(away) * 40;
  }
  movePlayerToward(match, p, tx, ty, PHYSICS.playerMaxSpeed * 0.8);
}
/** Goalkeeper: hold the line, shuffle with the ball, dive at fast shots. */
function aiGoalkeeper(match, p) {
  const own = goalCentre(p.team);
  const b = match.ball;
  const dir = p.team === 'home' ? 1 : -1;
  // Position on the line between the ball and the centre of our goal,
  // shuffling across as the ball moves so the shot has to beat us.
  const t = 0.15;
  const lineX = own.x + dir * AI.gkLine;
  const lineY = PITCH.y + PITCH.h / 2 + (b.y - (PITCH.y + PITCH.h / 2)) * t;
  const ballSpeed = Math.hypot(b.vx, b.vy);
  const comingAtUs = (p.team === 'home' ? b.vx < -3 : b.vx > 3) && ballSpeed > 6;
  if (comingAtUs && Math.abs(b.y - (PITCH.y + PITCH.h / 2)) < 120) {
    // Dive: stay on the line and lunge sideways at where the ball will
    // cross it — a keeper who runs out to meet the ball catches everything.
    const ticksToLine = Math.abs((lineX - b.x) / (b.vx || 1));
    const crossY = b.y + b.vy * ticksToLine;
    const cy = PITCH.y + PITCH.h / 2;
    const clampedY = Math.max(cy - PITCH.goalHalf - 10, Math.min(cy + PITCH.goalHalf + 10, crossY));
    movePlayerToward(match, p, lineX, clampedY, AI.gkDiveSpeed);
  } else {
    movePlayerToward(match, p, lineX, lineY, PHYSICS.playerMaxSpeed * 0.9);
  }
  // A goalkeeper who smothers a loose ball clears it upfield.
  if (p.hasBall && p.kickCooldown <= 0) {
    const target = bestPassTarget(match, p) || { x: p.x + TEAMS[p.team].attackDir * 300, y: PITCH.y + PITCH.h / 2 };
    kickBall(match, p, target.x, target.y, PHYSICS.passSpeed + 1);
  }
}

/** One AI tick for every player except the human-controlled one. */
export function stepAI(match, controlledIndex) {
  const carrier = match.ball.owner;
  for (const p of match.players) {
    if (p.index === controlledIndex && p.team === 'home') continue; // human
    if (p.kickCooldown > 0) p.kickCooldown--;
    if (p.role === 'GK') { aiGoalkeeper(match, p); clampToPitch(p); continue; }

    if (p.hasBall) { aiWithBall(match, p, match.rng); clampToPitch(p); continue; }

    const myTeamHasBall = carrier && carrier.team === p.team;
    if (myTeamHasBall) {
      // Teammates run into space ahead of the carrier to offer a pass.
      const dir = TEAMS[p.team].attackDir;
      const aheadX = Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40,
        carrier.x + dir * (AI.supportAhead + (p.index % 3) * 60)));
      const laneY = p.homeY + (carrier.y - p.homeY) * 0.25;
      movePlayerToward(match, p, aheadX, laneY, PHYSICS.playerMaxSpeed * 0.75);
    } else if (carrier) {
      // Defending: the nearest outfield player presses, the rest hold a line.
      const foes = match.players.filter((q) => q.team === p.team && q.role !== 'GK');
      const presser = foes.reduce((a, b) => (dist(a.x, a.y, carrier.x, carrier.y) < dist(b.x, b.y, carrier.x, carrier.y) ? a : b));
      if (p === presser) {
        movePlayerToward(match, p, carrier.x, carrier.y, AI.pressSpeed);
      } else {
        // Drop between the ball and our goal, keeping shape.
        const own = goalCentre(p.team);
        const gx = own.x + (carrier.x - own.x) * 0.45;
        const gy = own.y + (carrier.y - own.y) * 0.45;
        movePlayerToward(match, p, (p.homeX + gx) / 2, (p.homeY + gy) / 2, PHYSICS.playerMaxSpeed * 0.7);
      }
    } else {
      // Loose ball: the nearest player from each team chases it, and the
      // rest close in to support instead of drifting home — otherwise a
      // pass's receiver abandons it while the ball is still travelling.
      const chaser = nearestPlayer(match, match.ball.x, match.ball.y, p.team);
      if (p === chaser) {
        movePlayerToward(match, p, match.ball.x, match.ball.y, PHYSICS.playerMaxSpeed);
      } else {
        const sx = p.homeX + (match.ball.x - p.homeX) * 0.6;
        const sy = p.homeY + (match.ball.y - p.homeY) * 0.6;
        movePlayerToward(match, p, sx, sy, PHYSICS.playerMaxSpeed * 0.6);
      }
    }
    clampToPitch(p);

    // Tackle: win a loose or carried ball by getting close to the carrier.
    if (carrier && carrier.team !== p.team && p.kickCooldown <= 0) {
      if (dist(p.x, p.y, carrier.x, carrier.y) < PHYSICS.tackleRadius && match.rng() < 0.06) {
        giveBall(match, p);
        p.kickCooldown = PHYSICS.kickCooldownTicks;
      }
    }
  }
}
