# stadium-strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/arnolbb/stadium-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/arnolbb/stadium-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Stadium Strikers is a complete 5 v 5 top-down soccer game that runs offline
in a desktop browser from its own static files. You are the **Crimson
Falcons** (red) against the **Azure Sharks** (blue, AI) in a 2-minute match
on a striped pitch with two goals, a scoreboard and a clock. First to the
final whistle wins.

## How to play

- **Move:** WASD or arrow keys — you control the Falcon nearest the ball
  (gold ring + arrow); control switches automatically when possession changes.
- **Shoot:** hold **Space** to charge the shot meter, release to shoot.
  Charged shots are faster, rise higher and bend slightly.
- **Pass:** **X** or **mouse click** — passes to the teammate best placed in
  your aim direction (your movement direction, or the click direction).
- **Sprint:** hold **Shift** — faster, but it drains stamina (bar under your
  player). Low stamina also weakens your shots; stamina recovers when you
  stop sprinting.
- **Pause:** **P**. **Start:** **Enter** from the title screen.
  **Play again:** **R** after full time.

## The match

- 2:00 on the clock, counting up, with a **HALF TIME** flash at 01:00.
- Goals trigger a **GOAL!** banner, a confetti burst and a synthesised crowd
  cheer. The ball bounces off the posts, goalkeepers dive along their line,
  and play restarts from kickoff after every goal.
- At 02:00 the whistle blows and the **FULL TIME** board shows the result,
  with the players spread out across the pitch in a post-match pose.
- Blue AI chases and presses the ball, marks your players, passes and shoots
  when close; your red teammates make runs into space and support attacks.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Deterministic screenshot scenes (used for the entry's screenshots):

- `?shot=start` — title screen over the kickoff formation
- `?shot=play` — mid-match, 1–0, 01:12, Falcons attacking the Sharks' goal
- `?shot=goal` — GOAL! banner and confetti, 2–0
- `?shot=end` — FULL TIME board, final score 2–1

## Tech notes

- Plain HTML5 canvas + ES modules, no libraries, no network requests, no
  external assets — all art is drawn in canvas, all sound is synthesised
  with WebAudio (kick, whistle, goal cheer).
- Source is split by job under `game/src/`: `config.js` (tuning),
  `random.js` (seeded RNG), `input.js` (keyboard + mouse), `physics.js`
  (ball + posts), `ai.js` (teammates, opponents, keepers), `audio.js`
  (WebAudio synth), `render.js` (pitch, players, ball, HUD, overlays),
  `shots.js` (deterministic screenshot states), `world.js` (match state,
  kickoff, goals, clock, stamina), `main.js` (loop + wiring).
- `main.ts` (Node 22, standard library only) copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json` with the
  vendored make.fun library. Outside the grader, `MAKEFUN_OUTPUT_DIR`
  stands in for `/output`:
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

## Licence

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
