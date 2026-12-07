# best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/kikiady09-commits/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/kikiady09-commits/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Golden Hour Cup — a complete five-a-side soccer cup final (Ember FC vs Azure FC) that runs offline in a desktop browser. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

## How to play

- You control Ember FC (red), against Azure FC (blue) with a simple AI.
- WASD / arrow keys move · SPACE shoots · X passes · SHIFT sprints (watch your stamina bar) · V tackles · click a team-mate to pass to them · P pauses · M mutes.
- Passing, pressing, shooting and stamina reward shaping a move rather than chasing the ball: passes travel, shots rise off the grass, and the crowd reacts when the ball crosses the line.
- A two-minute match with a scoreboard and a clock. The full-time whistle ends it; the result screen shows the score, the scorers and the match stats.

## Layout

- `game/index.html` — the page, a 1280×720 canvas and nothing else.
- `game/src/config.js` — tuning, colours, the pitch, the two original clubs.
- `game/src/random.js` — a seeded RNG, so a match and a screenshot are repeatable.
- `game/src/audio.js` — synthesised sound (WebAudio): kicks, whistles, goal cheers.
- `game/src/input.js` — keyboard and mouse: movement, one-shot actions, click-to-pass.
- `game/src/physics.js` — the ball: kicks, lift, boards, goals, traps and tackles.
- `game/src/teams.js` — formations, goalkeeping, and the AI: pressing, support runs, passing and shooting.
- `game/src/world.js` — the match: kick-off, play, goal celebrations, full time.
- `game/src/render.js` — everything drawn: stadium, striped pitch, nets, kits, HUD and screens.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=kickoff|action|goal|fulltime&seed=7`).
- `game/src/main.js` — boot and the one loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

Screenshots are real renders of the game's own code, staged with `?shot=…&seed=7` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=wk27fxyg&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
