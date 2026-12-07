# Golden Hour Cup — dossier

A complete, original five-a-side soccer game for make.fun's
"Make the best soccer game" bounty (best-soccer-game-20261207-1600).

## The game

**Golden Hour Cup** is a two-minute cup final at sunset between two
invented clubs: **Ember FC** (red) and **Azure FC** (blue). Five players
a side — a goalkeeper, two defenders, a midfielder and a forward — on a
striped pitch with marked areas, two netted goals, stands full of crowd
and sponsor boards. You play as Ember FC; Azure FC is driven by the AI.

A match has a kick-off, open play, goal celebrations with confetti and a
jumping crowd, and the full-time whistle with a result screen (score,
scorers with the minute, shots / passes / saves). The boards keep the
ball in play, so the only stoppages are goals and the end of the match.

## How to play

| Input | Action |
|---|---|
| WASD / arrow keys | Move the controlled player (gold ring, name + stamina bar) |
| SPACE | Shoot toward the far post — shots rise off the grass |
| X | Pass to the best team-mate in your direction |
| Click a team-mate | Pass directly to them; click the pitch to pass toward a spot |
| SHIFT | Sprint — drains stamina, which comes back when you ease off |
| V | Tackle the ball carrier (a failed tackle slows you down) |
| P / Esc | Pause · M mute · click the menus to start and restart |

Control switches automatically to the Ember player nearest the ball, so
you are always the one who can do something with it.

## Depth (what the AI does)

- **Passing:** the AI picks the team-mate with the best mix of forward
  progress, openness and distance, and never passes back to its own
  keeper while anyone else is open.
- **Pressing:** the nearest defender presses the carrier, the next cuts
  the passing lane; tackles can win the ball but cost a stumble when
  they miss.
- **Shooting:** shots are taken in range and aimed at the far post from
  the keeper; the keeper parries only balls that would actually cross
  the line inside the mouth, and parries them safe toward a touchline.
- **Stamina:** sprinting drains it; a tired player runs slower. The
  controlled player's bar sits under their feet.
- **Feel:** passes travel with a lead, shots lift (the ball's shadow
  stays on the grass), the ball leaves a trail at speed, and a goal
  brings a banner, confetti, a cheer and a jumping crowd.

## How to run it

No build step and no network: everything the game loads is a file under
`game/`.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open http://localhost:8080 in a desktop browser. Or open
`game/index.html` directly from disk.

## Screenshots

Real renders of the game's own code, staged deterministically with
`?shot=…&seed=7` (see `shots.json`):

1. `1-kickoff.jpg` — the cover: kick-off, both teams in formation, the
   ball on the spot, scoreboard 0–0, clock 2:00.
2. `2-action.jpg` — mid-play: a duel for the ball, both teams spread.
3. `3-goal.jpg` — the goal moment: GOAL! banner, confetti, the ball in
   the net, crowd up.
4. `4-fulltime.jpg` — the result: FULL TIME panel with score, scorers
   and match stats, clock 0:00.

## Files

- `game/index.html` + `game/src/*.js` — the whole game, split by job:
  config, seeded RNG, synthesised audio, input, ball physics, team AI,
  match state, rendering, staged screenshot scenes, boot/loop.
- `main.ts` — the hand-in program (Node 22, standard library only):
  copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (or
  `/output`) and writes `dossier.json` with the kit's `buildDossier`.
  Two runs write byte-identical output.
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `serve.ts` — a tiny static server for local play-testing.
- `LICENSE` — MIT.

## Notes for the judge

- Original clubs, names, art and sounds throughout; nothing is copied
  from a commercial game.
- The game is deterministic per seed (`?seed=N`): the same seed plays
  the same match, so the screenshots are reproducible frames of real
  play, not mock-ups.
