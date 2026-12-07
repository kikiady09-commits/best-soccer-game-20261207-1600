// The screenshot scenes behind ?shot=kickoff|action|goal|fulltime. Each one
// plays the real rules forward from a fresh world with a fixed seed, steered
// by the game's own AI (autoplay), so the frame is what a real match looks
// like and the same seed always gives the same frame. The goal scene tries
// seeds until a goal is scored; the full-time scene until the match has at
// least two goals, so the result screen is worth showing.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { ballSpeed } from './physics.js';
import { PHASE_FULLTIME, PHASE_GOAL, createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const GOAL_SEEDS = [7, 11, 13, 17, 23, 29, 31, 37, 41, 43];
const FULLTIME_SEEDS = [7, 11, 13, 17, 23, 29, 31, 37];

function freshWorld(seed) {
  return createWorld(createRandom(seed));
}

/** Step a world forward in autoplay until `stop(world, elapsed)` is true. */
function autoplayUntil(world, maxSeconds, stop) {
  let elapsed = 0;
  const maxSteps = Math.floor(maxSeconds / STEP);
  for (let step = 0; step < maxSteps; step += 1) {
    world.step(STEP, null, true);
    elapsed += STEP;
    if (stop(world, elapsed)) return elapsed;
  }
  return elapsed;
}

function stageKickoff() {
  // The cover: the kick-off itself, not the title panel — the whole
  // formation, the ball on the spot, the scoreboard and the clock, with the
  // KICK-OFF banner up. A title panel would hide the middle of the pitch.
  const world = freshWorld(7);
  world.startMatch(0);
  autoplayUntil(world, 0.3, () => false);
  return { world, screen: SCREEN_PLAY, t: 0.3 };
}

function stageAction() {
  const world = freshWorld(7);
  world.startMatch(0);
  // Wait for a moment with something happening: a fast ball, or the ball
  // in an attacking third — not a midfield stand-off.
  const elapsed = autoplayUntil(world, 60, (w, t) => {
    if (t <= 8) return false;
    const ball = w.state.ball;
    return ballSpeed(ball) > 420 || ball.x > 950 || ball.x < 330;
  });
  return { world, screen: SCREEN_PLAY, t: elapsed };
}

function stageGoal() {
  for (const seed of GOAL_SEEDS) {
    const world = freshWorld(seed);
    world.startMatch(0);
    autoplayUntil(world, 100, (w) => w.state.phase === PHASE_GOAL);
    if (world.state.phase === PHASE_GOAL) {
      // Let the celebration run a beat: the banner is up, confetti falling.
      const elapsed = autoplayUntil(world, 1.0, () => false);
      return { world, screen: SCREEN_PLAY, t: elapsed, seed };
    }
  }
  // Fallback: no seed scored in 100 s — show the action scene instead.
  return stageAction();
}

function stageFulltime() {
  for (const seed of FULLTIME_SEEDS) {
    const world = freshWorld(seed);
    world.startMatch(0);
    autoplayUntil(world, 150, (w) => w.state.phase === PHASE_FULLTIME);
    if (world.state.phase === PHASE_FULLTIME && world.state.score[0] + world.state.score[1] >= 2) {
      return { world, screen: SCREEN_OVER, t: 130, seed };
    }
  }
  const world = freshWorld(7);
  world.startMatch(0);
  autoplayUntil(world, 150, (w) => w.state.phase === PHASE_FULLTIME);
  return { world, screen: SCREEN_OVER, t: 130, seed: 7 };
}

export function stageShot(name) {
  if (name === 'kickoff') return stageKickoff();
  if (name === 'action') return stageAction();
  if (name === 'goal') return stageGoal();
  if (name === 'fulltime') return stageFulltime();
  return stageKickoff();
}
