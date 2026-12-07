// The match: its state, its phases, and the one step that moves it. No
// drawing and no browser in it. The match is a two-minute cup final between
// Ember FC and Azure FC, five a side, with a clock that ends it: kick-off,
// play, a goal celebration with confetti, and the full-time whistle. The
// boards keep the ball in play, so the only stoppages are goals and the
// end of the match.

import { BALL, FIELD, GOAL, GOAL_Y0, GOAL_Y1, MATCH_SECONDS, PLAYER, TEAMS } from './config.js';
import {
  GOAL_LEFT,
  GOAL_NONE,
  GOAL_RIGHT,
  ballSpeed,
  kickBall,
  placeBall,
  separatePlayers,
  clampPlayers,
  setNoTrap,
  stepBall,
  tryTrap,
  tryTackle,
} from './physics.js';
import {
  aiPass,
  aiShoot,
  allPlayers,
  attackGoal,
  brainWithBall,
  brainWithoutBall,
  choosePassTarget,
  createTeams,
  kickoffSpot,
  movePlayer,
  nearestTo,
} from './teams.js';
import { ACTION_PASS, ACTION_SHOOT, ACTION_TACKLE } from './input.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_TRAP = 32;

const GOAL_CELEBRATION = 2.8;
const KICKOFF_PAUSE = 1.0;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function clockText(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(left / 60);
  const secs = left % 60;
  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export function createWorld(random) {
  const teams = createTeams();
  const players = allPlayers(teams);
  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0, lastKicker: null, trail: [] };

  const state = {
    teams,
    players,
    ball,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    scorers: [],
    stats: { shots: [0, 0], passes: [0, 0], saves: [0, 0] },
    controlled: null,
    kickoffTeam: 0,
    crowdExcite: 0,
    confetti: [],
    goalText: '',
    goalTeam: -1,
    best: null,
  };

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      const spot = kickoffSpot(p);
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.tackleCd = 0;
      p.passCd = 0;
      p.shootCd = 0;
      p.slowTimer = 0;
      p.faceX = TEAMS[p.team].attacksRight ? 1 : -1;
      p.faceY = 0;
    }
    const forward = teams[kickoffTeam].players.find((p) => p.role === 'forward');
    placeBall(ball, FIELD.width / 2, FIELD.height / 2);
    ball.owner = forward;
    ball.lastTouch = kickoffTeam;
    ball.lastKicker = forward;
    ball.trail.length = 0;
    state.controlled = forward;
    state.kickoffTeam = kickoffTeam;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.scorers = [];
    state.stats = { shots: [0, 0], passes: [0, 0], saves: [0, 0] };
    state.crowdExcite = 0;
    state.confetti = [];
    state.goalText = '';
    state.goalTeam = -1;
    state.kickoffTeam = 0;
    state.phase = PHASE_TITLE;
    state.phaseTimer = 0;
    resetPositions(0);
  }

  function spawnConfetti() {
    const colors = ['#ffc93a', '#e8442e', '#2563eb', '#7dd3fc', '#ffffff', '#3f9e4d'];
    for (let i = 0; i < 130; i += 1) {
      state.confetti.push({
        x: FIELD.width / 2 + (random() - 0.5) * 700,
        y: 60 + random() * 120,
        vx: (random() - 0.5) * 90,
        vy: 60 + random() * 130,
        color: colors[Math.floor(random() * colors.length)],
        size: 4 + random() * 5,
        life: 2.4 + random() * 1.2,
        spin: (random() - 0.5) * 9,
        angle: random() * Math.PI * 2,
      });
    }
  }

  function startMatch(kickoffTeam) {
    resetPositions(kickoffTeam);
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE;
  }

  function onGoal(scoringTeam, goalSide) {
    state.score[scoringTeam] += 1;
    state.goalTeam = scoringTeam;
    const kicker = ball.lastKicker;
    const scorerName = kicker && kicker.team === scoringTeam ? kicker.name : 'Own goal';
    const when = clockText(MATCH_SECONDS - state.clock);
    state.scorers.push({ team: scoringTeam, name: scorerName, when });
    state.goalText = `GOAL! ${scorerName} — ${TEAMS[scoringTeam].short} ${state.score[0]}–${state.score[1]}`;
    state.phase = PHASE_GOAL;
    state.phaseTimer = GOAL_CELEBRATION;
    state.crowdExcite = 1;
    spawnConfetti();
  }

  function endMatch() {
    state.phase = PHASE_FULLTIME;
    state.phaseTimer = 0;
    state.crowdExcite = 0.6;
  }

  /** The human's shot: toward the far post from the keeper, rising. */
  function humanShoot(player) {
    if (player.shootCd > 0 || ball.owner !== player) return false;
    const goal = attackGoal(player.team);
    const keeper = teams[1 - player.team].players.find((p) => p.role === 'goalkeeper');
    const far = keeper && keeper.y < FIELD.height / 2 ? GOAL_Y1 - 22 : GOAL_Y0 + 22;
    const aimY = (FIELD.height / 2 + far) / 2 + (random() - 0.5) * 18;
    kickBall(ball, goal.x, aimY, BALL.shotSpeed, BALL.shotRise, player);
    player.shootCd = PLAYER.shootCooldown;
    state.stats.shots[player.team] += 1;
    state.crowdExcite = Math.min(1, state.crowdExcite + 0.25);
    return true;
  }

  /** The human's pass: to the best mate in the direction they are moving. */
  function humanPass(player, move, clickPoint) {
    if (player.passCd > 0 || ball.owner !== player) return false;
    const mates = teams[player.team].players;
    const opps = teams[1 - player.team].players;
    let target = null;
    let targetPoint = null;
    if (clickPoint) {
      target = nearestTo(mates.filter((m) => m !== player), clickPoint.x, clickPoint.y);
      if (target && Math.hypot(target.x - clickPoint.x, target.y - clickPoint.y) > 130) target = null;
      targetPoint = target ? null : clickPoint;
    }
    if (!target && !targetPoint) {
      // Prefer a mate roughly in the move direction; fall back to the best.
      const dir = move && (move.x !== 0 || move.y !== 0) ? move : { x: player.faceX, y: player.faceY };
      let best = null;
      let bestScore = -Infinity;
      for (const mate of mates) {
        if (mate === player) continue;
        const dx = mate.x - player.x;
        const dy = mate.y - player.y;
        const dist = Math.hypot(dx, dy) || 1;
        const alignment = (dx * dir.x + dy * dir.y) / dist;
        const scored = choosePassTarget(player, mates, opps) === mate ? 60 : 0;
        const score = alignment * 120 + scored - dist * 0.2;
        if (score > bestScore) {
          bestScore = score;
          best = mate;
        }
      }
      target = best;
    }
    if (target) {
      aiPass(player, ball, target);
    } else if (targetPoint) {
      kickBall(ball, targetPoint.x, targetPoint.y, BALL.passSpeed, 0, player);
      player.passCd = PLAYER.passCooldown;
    } else {
      return false;
    }
    state.stats.passes[player.team] += 1;
    return true;
  }

  /** Pick the human's player: the nearest outfield Ember player to the ball. */
  function updateControlled() {
    if (ball.owner && ball.owner.team === 0 && ball.owner.role !== 'goalkeeper') {
      state.controlled = ball.owner;
      return;
    }
    const current = state.controlled;
    const candidates = teams[0].players.filter((p) => p.role !== 'goalkeeper');
    const nearest = nearestTo(candidates, ball.x, ball.y);
    if (!nearest) return;
    if (current && current !== nearest) {
      const dCurrent = Math.hypot(current.x - ball.x, current.y - ball.y);
      const dNearest = Math.hypot(nearest.x - ball.x, nearest.y - ball.y);
      if (dCurrent - dNearest < 42) return; // hysteresis: no flickering
    }
    state.controlled = nearest;
  }

  /** One AI turn for a player: with the ball, decide; without, run. */
  function aiTurn(player, dt) {
    if (ball.owner === player) {
      player.possessTimer += dt;
      const action = brainWithBall(player, ball, teams, random);
      if (action.type === 'shoot') {
        const keeper = teams[1 - player.team].players.find((p) => p.role === 'goalkeeper');
        aiShoot(player, ball, keeper, random);
        state.stats.shots[player.team] += 1;
        state.crowdExcite = Math.min(1, state.crowdExcite + 0.2);
      } else if (action.type === 'pass') {
        aiPass(player, ball, action.to);
        state.stats.passes[player.team] += 1;
      } else {
        movePlayer(player, action.x, action.y, dt, false);
      }
      return;
    }
    const target = brainWithoutBall(player, ball, teams);
    player.possessTimer = 0;
    const sprint = ball.owner !== null && ball.owner.team !== player.team && player.role !== 'goalkeeper'
      ? Math.hypot(target.x - player.x, target.y - player.y) > 160
      : false;
    // A keeper facing a fast shot is diving, not running: the shot beats a
    // keeper who has to cover ground after the kick.
    const diving = player.role === 'goalkeeper' && ball.owner === null && ballSpeed(ball) > 430;
    movePlayer(player, target.x, target.y, dt, sprint, diving ? 0.55 : 1);
    // A defender close to the carrier lunges for the ball.
    if (ball.owner && ball.owner.team !== player.team) {
      tryTackle(player, ball.owner, ball, random);
    }
  }

  /** A goalkeeper's save: a fast ball ON TARGET is parried away. The ball's
   * line to the goal is projected: only a shot that would cross inside the
   * mouth, with the keeper close enough to its crossing point, is saved.
   * A ball that would sail wide is left alone — the keeper is not a wall. */
  function keeperSaves() {
    if (ball.owner || ball.z > 30) return null;
    const speed = ballSpeed(ball);
    if (speed < 430) return null;
    for (let t = 0; t < 2; t += 1) {
      const keeper = teams[t].players.find((p) => p.role === 'goalkeeper');
      if (!keeper) continue;
      const goal = attackGoal(1 - t);
      const lineX = goal.x + (TEAMS[t].attacksRight ? -GOAL.depth : GOAL.depth);
      const toward = goal.x - ball.x;
      if (Math.sign(ball.vx) !== Math.sign(toward) || ball.vx === 0) continue;
      const fieldSide = TEAMS[t].attacksRight ? ball.x > lineX : ball.x < lineX;
      if (!fieldSide) continue;
      const timeToLine = (lineX - ball.x) / ball.vx;
      if (timeToLine < 0 || timeToLine > 0.6) continue;
      const crossY = ball.y + ball.vy * timeToLine;
      if (crossY < GOAL_Y0 + 4 || crossY > GOAL_Y1 - 4) continue;
      if (Math.abs(keeper.y - crossY) > 38) continue;
      // Parry it SAFE: out toward the nearest touchline and back up the
      // pitch, never back across the goal it guards — a parry that flies
      // the length of the pitch into the other net is not a save.
      const upfield = TEAMS[t].attacksRight ? 1 : -1;
      const toTouchline = ball.y < FIELD.height / 2 ? -1 : 1;
      ball.vx = upfield * 260;
      ball.vy = toTouchline * 320 + (random() - 0.5) * 80;
      ball.vz = 150;
      ball.lastTouch = t;
      setNoTrap(ball, keeper, 0.3);
      state.stats.saves[t] += 1;
      return keeper;
    }
    return null;
  }

  function stepConfetti(dt) {
    for (const c of state.confetti) {
      c.life -= dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 26 * dt;
      c.angle += c.spin * dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < FIELD.height + 20);
  }

  function stepTrail() {
    const speed = ballSpeed(ball);
    if (speed > 320 && !ball.owner) {
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > 10) ball.trail.pop();
    } else if (ball.trail.length > 0) {
      ball.trail.pop();
    }
  }

  /**
   * One fixed step. `input` is the frame's input ({ move, sprint, actions,
   * click }) or null; `autoplay` drives the human's player with the AI
   * (screenshot scenes). Returns EVENT_* flags for sounds.
   */
  function step(dt, input, autoplay) {
    let events = EVENT_NONE;
    if (state.phase === PHASE_FULLTIME) {
      stepConfetti(dt);
      return events;
    }
    if (state.phase === PHASE_TITLE) {
      // The title scene idles: players hold their kick-off spots.
      return events;
    }
    if (state.phase === PHASE_KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAY;
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      state.crowdExcite = Math.max(0.35, state.crowdExcite - 0.12 * dt);
      stepConfetti(dt);
      if (state.phaseTimer <= 0) {
        startMatch(1 - state.goalTeam);
        events |= EVENT_WHISTLE;
      }
      return events;
    }

    // PHASE_PLAY
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      endMatch();
      return EVENT_FULLTIME;
    }
    state.crowdExcite = Math.max(0, state.crowdExcite - 0.1 * dt);

    updateControlled();
    const controlled = state.controlled;

    // The human's player (or the AI, in autoplay).
    if (controlled) {
      if (autoplay || !input) {
        aiTurn(controlled, dt);
      } else {
        const move = input.move;
        const tx = controlled.x + move.x * 60;
        const ty = controlled.y + move.y * 60;
        movePlayer(controlled, tx, ty, dt, input.sprint);
        const actions = input.actions;
        if (actions) {
          if (actions & ACTION_SHOOT) {
            if (humanShoot(controlled)) events |= EVENT_KICK;
          }
          if (actions & ACTION_PASS) {
            if (humanPass(controlled, move, input.click)) events |= EVENT_KICK;
          }
          if (actions & ACTION_TACKLE) {
            if (ball.owner && ball.owner.team !== 0) {
              if (tryTackle(controlled, ball.owner, ball, random)) events |= EVENT_KICK;
            }
          }
        } else if (input.click && ball.owner === controlled) {
          if (humanPass(controlled, move, input.click)) events |= EVENT_KICK;
        }
      }
    }

    // Everyone else plays their brain.
    for (const p of players) {
      if (p === controlled) continue;
      aiTurn(p, dt);
    }

    separatePlayers(players);
    clampPlayers(players);

    const goal = stepBall(ball, dt);
    if (goal !== GOAL_NONE) {
      const scoringTeam = goal === GOAL_RIGHT ? 0 : 1;
      onGoal(scoringTeam, goal);
      return EVENT_GOAL;
    }
    const saver = keeperSaves();
    if (saver) events |= EVENT_SAVE;
    const trapped = tryTrap(ball, players);
    if (trapped) events |= EVENT_TRAP;
    stepTrail();
    return events;
  }

  reset();
  return { state, reset, startMatch, step, clockText: () => clockText(state.clock) };
}
