# soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/plm34554a/soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/plm34554a/soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Ember Coast FC vs Tidebreak United — a 2D arcade soccer game played at night under the floodlights. Two teams of six (a goalkeeper and five outfield players each) play a 3-minute match on a fully marked pitch: passing, shooting, pressing, stamina that matters, goalkeepers who dive at shots, and a crowd that roars when the ball crosses the line. You control the ringed Ember Coast player (the game auto-switches to the teammate nearest the ball); your teammates run into space to offer a pass, the Tidebreak defence presses your carrier, and every goal brings confetti, a synthesized crowd cheer and a goal horn. All art is drawn in code and all sound is synthesized with WebAudio — no audio files, no network requests, nothing to download.

## Controls

- **Move:** WASD or arrow keys
- **Pass:** Space (to the best-placed teammate) or click toward the pointer
- **Shoot:** X (aimed at the far goal, with a little lift)
- **Sprint:** Shift (drains stamina; tired players slow down)
- **Mute:** M · **Restart at full time:** R

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly from any static server — the game is plain static files under `game/` and plays offline.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game, taken with headless Chromium from deterministic scenes (`?shot=start|play|goal|end&seed=1`): the title screen, a pass travelling up the pitch, the goal celebration, and the full-time screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=plm34554a&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
