// config.js — every tunable number for Ember Coast FC vs Tidebreak United.
// One place for pitch size, match length, teams, kits and physics constants,
// so the rest of the game reads like the rules of a match, not magic numbers.

export const VIEW = { w: 1280, h: 720 };

// The pitch sits inside the stands; HUD lives in the margin above it.
export const PITCH = {
  x: 70, y: 96, w: 1140, h: 528,
  goalDepth: 26, goalHalf: 52, // goal mouth half-width in px
};

export const MATCH_SECONDS = 180; // 3-minute match, then full time
export const PLAYERS_PER_TEAM = 6; // 1 goalkeeper + 5 outfield

export const TEAMS = {
  home: {
    key: 'home', name: 'Ember Coast FC', short: 'EMB',
    kit: '#ff5a1f', kitTrim: '#ffd166', socks: '#7a1f00',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away', name: 'Tidebreak United', short: 'TID',
    kit: '#1f6fff', kitTrim: '#9fd8ff', socks: '#0a2a66',
    attackDir: -1, // attacks the left-hand goal
  },
};

export const PHYSICS = {
  ballFriction: 0.985, // per tick at 60 fps
  ballMaxSpeed: 15,
  passSpeed: 9.5,
  shootSpeed: 14.5,
  playerAccel: 0.55,
  playerMaxSpeed: 3.6,
  sprintMultiplier: 1.55,
  staminaDrain: 0.55, // per tick while sprinting
  staminaRegen: 0.28, // per tick while not sprinting
  staminaMinToSprint: 12,
  tackleRadius: 26,
  controlRadius: 24, // ball sticks to a player inside this
  kickCooldownTicks: 18,
};

export const AI = {
  pressSpeed: 3.1, // closing defender
  supportAhead: 150, // how far ahead a teammate runs to offer a pass
  gkLine: 34, // goalkeeper's distance off the goal line
  gkDiveSpeed: 2.4,
  shotError: 0.22, // radians of aim error on AI shots
  passError: 0.06,
};

// Crowd colours for the stands drawn around the pitch.
export const CROWD = ['#f2f2f2', '#ffd166', '#ff8a5c', '#7ec8ff', '#c9f2c7', '#e8b4ff'];
