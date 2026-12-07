// main.js — the game loop and the match state machine. It owns the canvas,
// the tick (60 Hz), the human player's pass / shoot / sprint, auto-switching
// to the teammate nearest the ball, and the phases title → kickoff → play →
// goal → play … → full time. Rendering, AI, physics and sound live in their
// own files; this file only wires them together.

import { VIEW } from './config.js';
import { createMatch, startMatch, setPhase, PHASE, tickPhase, stepBall, stepClock, awardGoal, resetPositions, nearestPlayer, giveBall, kickBall, movePlayerToward, clampToPitch } from './world.js';
import { stepAI, bestPassTarget } from './ai.js';
import { render, makeCrowd } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';
import { PHYSICS, PITCH, TEAMS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const input = new Input(canvas);
const sounds = new SoundBank();
const crowd = makeCrowd(createMatch(7).rng);
const match = createMatch(20261207);
const status = document.getElementById('status');

let tick = 0;
let last = performance.now();

// A ?shot= query freezes a deterministic scene for screenshots instead of
// starting the interactive game.
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

function controlledPlayer() {
  return match.players.find((p) => p.team === 'home' && p.index === match.controlledIndex);
}

/** Switch control to the home outfield player nearest the ball. */
function autoSwitch() {
  const carrier = match.ball.owner;
  if (carrier && carrier.team === 'home' && carrier.role !== 'GK') {
    match.controlledIndex = carrier.index;
    return;
  }
  let best = null, bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) match.controlledIndex = best.index;
}

function humanTick() {
  const me = controlledPlayer();
  if (!me) return;
  if (me.kickCooldown > 0) me.kickCooldown--;

  const mv = input.moveVector();
  const sprinting = input.sprint && me.stamina > 0;
  if (mv.x !== 0 || mv.y !== 0) {
    movePlayerToward(match, me, me.x + mv.x * 60, me.y + mv.y * 60, PHYSICS.playerMaxSpeed, sprinting);
  } else {
    me.stamina = Math.min(100, me.stamina + PHYSICS.staminaRegen);
    me.vx *= 0.8; me.vy *= 0.8;
  }
  clampToPitch(me);

  // Pass: Space, or a click toward the pointer.
  const clickPass = input.consumeClick();
  if (me.hasBall && (input.wasPressed(' ') || clickPass)) {
    let target = null;
    if (clickPass) {
      // Pass toward the pointer: pick the teammate nearest that direction.
      let bestScore = -Infinity;
      for (const mate of match.players) {
        if (mate.team !== 'home' || mate === me || mate.role === 'GK') continue;
        const dx = mate.x - me.x, dy = mate.y - me.y;
        const d = Math.hypot(dx, dy) || 1;
        const px = input.pointer.x - me.x, py = input.pointer.y - me.y;
        const pd = Math.hypot(px, py) || 1;
        const align = (dx * px + dy * py) / (d * pd);
        const score = align * 2 - d / 400;
        if (score > bestScore) { bestScore = score; target = mate; }
      }
    } else {
      target = bestPassTarget(match, me);
    }
    if (target) {
      kickBall(match, me, target.x, target.y, PHYSICS.passSpeed);
      sounds.pass();
    }
  }
  // Shoot: X, aimed at the far goal with a little lift.
  if (me.hasBall && input.wasPressed('x')) {
    const goal = { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 60 };
    kickBall(match, me, goal.x, goal.y, PHYSICS.shootSpeed, 3);
    sounds.kick(1);
  }
}

function onGoal(team) {
  awardGoal(match, team);
  sounds.cheer();
  sounds.goalHorn();
  sounds.whistle(1);
}

function frame(now) {
  const dt = now - last;
  last = now;
  tick++;
  // Fixed 60 Hz steps, capped so a slow frame never spirals.
  const steps = Math.min(3, Math.max(1, Math.round(dt / (1000 / 60))));
  for (let s = 0; s < steps; s++) step();
  render(ctx, match, crowd, tick);
  input.endTick();
  requestAnimationFrame(frame);
}

function step() {
  tickPhase(match);
  switch (match.phase) {
    case PHASE.TITLE: {
      // The pitch idles behind the title: players hold formation, ball rests.
      if (input.wasPressed('enter') || input.consumeClick()) {
        sounds.ensure();
        sounds.whistle(1);
        startMatch(match);
        status.textContent = 'Match started: Ember Coast FC versus Tidebreak United.';
      }
      break;
    }
    case PHASE.KICKOFF: {
      if (match.phaseTicks > 90) setPhase(match, PHASE.PLAY);
      break;
    }
    case PHASE.PLAY: {
      humanTick();
      stepAI(match, match.controlledIndex);
      autoSwitch();
      stepBall(match, onGoal);
      if (match.phase === PHASE.GOAL) break; // a goal interrupts the tick
      if (stepClock(match)) {
        setPhase(match, PHASE.FULLTIME);
        sounds.whistle(3);
        status.textContent = `Full time: Ember Coast FC ${match.score.home}, Tidebreak United ${match.score.away}.`;
      }
      break;
    }
    case PHASE.GOAL: {
      // Players jog back while the crowd celebrates; then kick off again.
      stepAI(match, match.controlledIndex);
      stepBall(match, () => {});
      if (match.phaseTicks > 170) {
        const conceding = match.scorer.team === 'home' ? 'away' : 'home';
        resetPositions(match, conceding);
        setPhase(match, PHASE.KICKOFF);
        match.message = 'KICK OFF';
        match.messageTicks = 60;
      }
      break;
    }
    case PHASE.FULLTIME: {
      if (input.wasPressed('r')) {
        sounds.whistle(1);
        startMatch(match);
      }
      break;
    }
  }
  if (input.wasPressed('m')) {
    sounds.ensure();
    const muted = sounds.toggleMute();
    status.textContent = muted ? 'Sound muted.' : 'Sound on.';
  }
}

if (shotMode) {
  // Screenshot mode: build the frozen scene once and render it, no loop input.
  applyShot(match, params);
  render(ctx, match, crowd, 30);
  document.title = `Ember Coast FC vs Tidebreak United — ${shotMode}`;
} else {
  resetPositions(match, 'home');
  requestAnimationFrame(frame);
}
