// Boot and the one loop: input is read once per frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and
// the renderer paints what is there. The game moves between four screens:
// title, play, paused and full time. Sounds answer the world's events.
//
// ?seed=N fixes the match's randomness. ?shot=kickoff|action|goal|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_SAVE, EVENT_WHISTLE, PHASE_FULLTIME } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) || null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best lasts this visit only.
  }
}

function resultLine(world) {
  const s = world.state.score;
  return s[0] > s[1]
    ? `Ember FC ${s[0]}–${s[1]} Azure FC — Ember lift the cup`
    : s[1] > s[0]
      ? `Azure FC ${s[1]}–${s[0]} Ember FC — Azure lift the cup`
      : `Ember FC ${s[0]}–${s[1]} Azure FC — honours even`;
}

function runShot(name) {
  const scene = stageShot(name);
  const world = scene.world;
  // For debugging: what the staged scene is, readable from outside the page.
  window.__shotInfo = {
    scene: name,
    seed: scene.seed ?? null,
    score: [...world.state.score],
    phase: world.state.phase,
    clock: world.state.clock,
    scorers: world.state.scorers,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest(), scene.t);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const world = createWorld(createRandom(seed));
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  let pendingClick = null;

  // Screen readers (and anyone watching the page's text) hear the changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    audio.click();
    world.startMatch(0);
    screen = SCREEN_PLAY;
    announce('Kick-off. Ember FC to start. Two minutes on the clock.');
  }

  function restartMatch() {
    world.reset();
    startMatch();
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const line = resultLine(world);
    if (!best || world.state.score[0] > world.state.score[1]) {
      best = line;
      saveBest(best);
    }
    announce(`Full time. ${line}.`);
  }

  function playEventSounds(events) {
    if (events & EVENT_GOAL) {
      audio.goalCheer();
      audio.whistle(1);
      announce(world.state.goalText);
    }
    if (events & EVENT_FULLTIME) {
      audio.fullTime();
      endMatch();
    }
    if (events & EVENT_KICK) audio.kick(1);
    if (events & EVENT_SAVE) audio.kick(0.6);
    if (events & EVENT_WHISTLE) audio.whistle(1);
  }

  /** Convert a canvas click to playfield coordinates. */
  function toField(click) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return { x: (click.x - ox) / scale, y: (click.y - oy) / scale };
  }

  /**
   * Screen-level presses for this frame: mute, start, restart, pause.
   * Gameplay presses (shoot, pass, tackle) pass through to the world.
   */
  function handleActions(actions, click) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (click) pendingClick = toField(click);
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startMatch();
      return 0;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) restartMatch();
      return 0;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return 0;
    }
    if (screen === SCREEN_PAUSED) return 0;
    return actions;
  }

  function step(gameActions) {
    const frameInput = {
      move: input.move(),
      sprint: input.sprinting,
      actions: gameActions,
      click: pendingClick,
    };
    pendingClick = null;
    const events = world.step(STEP, frameInput, false);
    playEventSounds(events);
    if (world.state.phase === PHASE_FULLTIME && screen === SCREEN_PLAY) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    accumulator += dt;
    // Input is taken once per frame, here, and never again until next frame.
    const actions = input.takeActions();
    const click = input.takeClick();
    const gameActions = handleActions(actions, click);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(gameActions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // The title scene shows the kick-off formation behind its panel.
    renderer.draw(world.state, screen, best, elapsed);
  }

  // Leaving the tab pauses a running game rather than letting the clock run.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Golden Hour Cup. Ember FC against Azure FC. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
