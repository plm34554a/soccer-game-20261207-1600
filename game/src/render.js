// render.js — everything the eye sees: floodlit night pitch with marked areas,
// the stands and their crowd, two readable kits, the ball with a motion trail,
// the scoreboard and clock, goal banners and the title / full-time screens.

import { VIEW, PITCH, TEAMS, CROWD } from './config.js';
import { PHASE, clockText } from './world.js';

const STRIPES = 12; // mowing stripes across the pitch

export function makeCrowd(rng) {
  // A fixed grid of spectators; each has a colour and a phase for the bounce.
  const dots = [];
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 46; x++) {
      dots.push({
        x: 30 + x * 26 + rng() * 8, y: 18 + y * 15 + rng() * 4,
        colour: CROWD[Math.floor(rng() * CROWD.length)],
        phase: rng() * Math.PI * 2,
      });
    }
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 72, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 132, y + h / 2 - 132, 132, 264);
    ctx.strokeRect(side === 0 ? x : x + w - 52, y + h / 2 - 76, 52, 152);
    // Penalty arc, centred on the penalty spot, opening toward the pitch.
    ctx.beginPath();
    ctx.arc(gx + dir * 96, y + h / 2, 56, dir === 1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, dir === 1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(gx + dir * 96, y + h / 2, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2); ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h, goalDepth, goalHalf } = PITCH;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - goalDepth : x + w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - goalHalf, goalDepth, goalHalf * 2);
    // Net: a simple cross-hatch.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(gx, cy - goalHalf + (goalHalf * 2 * i) / 4); ctx.lineTo(gx + goalDepth, cy - goalHalf + (goalHalf * 2 * i) / 4); ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(gx + (goalDepth * i) / 2, cy - goalHalf); ctx.lineTo(gx + (goalDepth * i) / 2, cy + goalHalf); ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#fff';
    ctx.fillRect(side === 0 ? x - 3 : x + w - 3, cy - goalHalf - 3, 6, 6);
    ctx.fillRect(side === 0 ? x - 3 : x + w - 3, cy + goalHalf - 3, 6, 6);
  }
}

function drawCrowd(ctx, crowd, excite, tick) {
  // Stands: a dark band top and bottom, dotted with spectators who jump when excited.
  ctx.fillStyle = '#141a2e';
  ctx.fillRect(0, 0, VIEW.w, 34);
  ctx.fillRect(0, VIEW.h - 34, VIEW.w, 34);
  for (const d of crowd) {
    const jump = excite > 0.05 ? Math.abs(Math.sin(tick * 0.25 + d.phase)) * 7 * excite : 0;
    ctx.fillStyle = d.colour;
    ctx.fillRect(d.x, d.y - jump, 5, 6);
    // Bottom stand, mirrored.
    ctx.fillRect(d.x, VIEW.h - 30 + (d.y - 14) - jump, 5, 6);
  }
  // Floodlight glow in the corners.
  const glow = ctx.createRadialGradient(60, 60, 10, 60, 60, 320);
  glow.addColorStop(0, 'rgba(255,244,200,0.14)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 420, 300);
  const glow2 = ctx.createRadialGradient(VIEW.w - 60, 60, 10, VIEW.w - 60, 60, 320);
  glow2.addColorStop(0, 'rgba(255,244,200,0.14)');
  glow2.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(VIEW.w - 420, 0, 420, 300);
}

function drawPlayer(ctx, p, controlled, tick) {
  const team = TEAMS[p.team];
  const bob = p.hasBall ? 0 : Math.sin(tick * 0.15 + p.index * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Ring under the controlled player, and under the ball carrier.
  if (controlled) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y + 2, 19, 0, Math.PI * 2); ctx.stroke();
  } else if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y + 2, 16, 0, Math.PI * 2); ctx.stroke();
  }
  // Body: kit circle with trim ring, number on top.
  ctx.fillStyle = team.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.kitTrim; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 12, 0, Math.PI * 2); ctx.stroke();
  if (p.role === 'GK') {
    // Goalkeepers wear a bright yellow kit so they read at a glance.
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 12, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = p.role === 'GK' ? '#111' : '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob + 0.5);
  // Stamina bar above a tired player (only the controlled one, to stay readable).
  if (controlled && p.stamina < 99) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 16, p.y - 26, 32, 5);
    ctx.fillStyle = p.stamina > 40 ? '#7CFC00' : '#ff5a1f';
    ctx.fillRect(p.x - 15, p.y - 25, 30 * (p.stamina / 100), 3);
  }
}

function drawBall(ctx, match, tick) {
  const b = match.ball;
  const speed = Math.hypot(b.vx, b.vy);
  // Motion trail so the ball reads at speed.
  if (speed > 3) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 2.2, b.y - b.vy * 2.2 - (b.z || 0));
    ctx.lineTo(b.x, b.y - (b.z || 0));
    ctx.stroke();
  }
  const lift = b.z || 0;
  const r = 8 + lift * 0.04;
  // Shadow on the grass, shrinking as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 9, 9 - Math.min(5, lift * 0.1), 4, 0, 0, Math.PI * 2); ctx.fill();
  // The ball: white with black pentagons, spinning with its roll.
  ctx.save();
  ctx.translate(b.x, b.y - lift);
  ctx.rotate(tick * 0.02 * (speed > 1 ? speed / 6 : 0.2));
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.18, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.w / 2;
  ctx.fillStyle = 'rgba(10,14,28,0.88)';
  roundRect(ctx, cx - 210, 42, 420, 46, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 210, 42, 420, 46, 10);
  ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('EMB', cx - 168, 66);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, cx, 66);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('TID', cx + 168, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.fillText('3:00 MATCH', cx, 42 + 46 + 12);
  // Clock as its own chip to the right of the score.
  ctx.fillStyle = 'rgba(10,14,28,0.88)';
  roundRect(ctx, cx + 222, 42, 84, 46, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(clockText(match), cx + 264, 66);
}

function drawBanner(ctx, text, sub, tick) {
  const cx = VIEW.w / 2, cy = VIEW.h / 2 - 40;
  const pop = 1 + Math.sin(Math.min(1, tick / 12) * Math.PI) * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(10,14,28,0.82)';
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
  roundRect(ctx, -260, -52, 520, 104, 16);
  ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(text, 0, -10);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(sub, 0, 30);
  }
  ctx.restore();
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 60);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, match, tick) {
  ctx.fillStyle = 'rgba(8,10,22,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('EMBER COAST FC', VIEW.w / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('vs  TIDEBREAK UNITED', VIEW.w / 2, 240);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '19px sans-serif';
  ctx.fillText('A 3-minute night match under the floodlights — first to the final whistle wins.', VIEW.w / 2, 290);
  const pulse = 0.65 + Math.sin(tick * 0.08) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.w / 2, 360);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  ctx.fillText('Move: WASD / Arrows    Pass: Space or click toward the pointer    Shoot: X', VIEW.w / 2, 430);
  ctx.fillText('Sprint: Shift (drains stamina)    Mute: M    Restart at full time: R', VIEW.w / 2, 458);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px sans-serif';
  ctx.fillText('You control the ringed Ember Coast player — the game auto-switches to the teammate nearest the ball.', VIEW.w / 2, 510);
  ctx.fillText('Teammates run into space, defenders press, and both keepers guard their line.', VIEW.w / 2, 534);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,10,22,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 180);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  const { home, away } = match.score;
  ctx.fillText(`Ember Coast FC  ${home} - ${away}  Tidebreak United`, VIEW.w / 2, 250);
  const res = home > away ? 'Ember Coast FC take the night!' : away > home ? 'Tidebreak United take the night!' : 'Honours even under the lights.';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '21px sans-serif';
  ctx.fillText(res, VIEW.w / 2, 300);
  ctx.font = '17px sans-serif';
  if (match.events.length === 0) {
    ctx.fillText('No goals — a goalless draw. The keepers were unbeatable.', VIEW.w / 2, 350);
  } else {
    match.events.forEach((e, i) => {
      ctx.fillText(`${String(Math.floor(e.tick / 60)).padStart(2, '0')}:${String(e.tick % 60).padStart(2, '0')}  ${e.text}`, VIEW.w / 2, 350 + i * 26);
    });
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R to play again', VIEW.w / 2, 560);
}

export function render(ctx, match, crowd, tick) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, crowd, match.crowdExcite, tick);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw on top.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const controlled = match.phase !== PHASE.TITLE && p.team === 'home' && p.index === match.controlledIndex;
    drawPlayer(ctx, p, controlled, tick);
  }
  drawBall(ctx, match, tick);
  drawParticles(ctx, match);
  drawScoreboard(ctx, match);
  if (match.phase === PHASE.TITLE) drawTitle(ctx, match, tick);
  if (match.phase === PHASE.GOAL && match.messageTicks > 0) {
    drawBanner(ctx, 'GOAL!', match.scorer ? `${match.scorer.name} score` : '', match.phaseTicks);
  } else if (match.phase === PHASE.KICKOFF && match.messageTicks > 0) {
    drawBanner(ctx, 'KICK OFF', 'Ember Coast FC vs Tidebreak United', match.phaseTicks);
  } else if (match.phase !== PHASE.FULLTIME && match.messageTicks > 0 && match.message) {
    drawBanner(ctx, match.message, '', match.phaseTicks);
  }
  if (match.phase === PHASE.FULLTIME) drawFullTime(ctx, match);
  // Bottom hint line during play, in the gap between pitch and stands.
  if (match.phase === PHASE.PLAY || match.phase === PHASE.KICKOFF) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move · Space pass · X shoot · Shift sprint · M mute', VIEW.w / 2, 655);
  }
}
