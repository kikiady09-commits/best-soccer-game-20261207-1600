// The ball and the bodies: how the ball flies, rolls, rises on a shot,
// bounces off the boards, and crosses the line; how players trap it,
// dribble it, tackle for it and pass it. No drawing and no browser here.

import { BALL, GOAL, GOAL_Y0, GOAL_Y1, PITCH, PLAYER } from './config.js';

export const GOAL_NONE = 0;
export const GOAL_LEFT = 1; // the ball crossed the left line: Azure scores
export const GOAL_RIGHT = 2; // the ball crossed the right line: Ember scores

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Kick the ball toward (tx, ty) at `speed`, with an optional lift. */
export function kickBall(ball, tx, ty, speed, rise, kicker) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = rise;
  ball.owner = null;
  if (kicker) {
    ball.lastTouch = kicker.team;
    ball.lastKicker = kicker;
  }
  // The kicker may not trap their own kick: the ball is still at their
  // feet, and a slow ball there would be trapped again at once.
  setNoTrap(ball, kicker ?? null, 0.3);
}

/** Keep `player` from trapping the ball for `seconds` (a kick, a parry). */
export function setNoTrap(ball, player, seconds) {
  ball.noTrapPlayer = player;
  ball.noTrapTimer = seconds;
}

/** Put the ball at a spot, still, owned by nobody. */
export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.noTrapPlayer = null;
  ball.noTrapTimer = 0;
}

/**
 * One fixed step of the ball. Returns GOAL_LEFT / GOAL_RIGHT when the ball
 * crosses a goal line inside the mouth, else GOAL_NONE. Outside the mouth
 * the boards bounce the ball back in (indoor-style), so play never stalls
 * on a throw-in from the goal line; touchlines restart play instead.
 */
export function stepBall(ball, dt) {
  if (ball.owner) {
    // Dribbling: the ball rides a step ahead of its owner.
    const owner = ball.owner;
    ball.x = owner.x + owner.faceX * (PLAYER.radius + BALL.radius - 2);
    ball.y = owner.y + owner.faceY * (PLAYER.radius + BALL.radius - 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return GOAL_NONE;
  }

  const prevX = ball.x;
  if (ball.noTrapTimer > 0) ball.noTrapTimer -= dt;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  // Ground friction, exponential in time.
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  // Height: gravity pulls the ball back to the grass; a hard landing bounces.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 1400 * dt;
    if (ball.z <= 0 && ball.vz < 0) {
      ball.z = 0;
      ball.vz = ball.vz < -160 ? -ball.vz * 0.42 : 0;
    }
  }

  // Goal mouths first: a ball between the posts that CROSSES the line
  // scores. Crossing matters: a ball already behind the line, rolling along
  // the boards into the mouth, is not a goal.
  const leftLine = PITCH.x - GOAL.depth;
  const rightLine = PITCH.x + PITCH.width + GOAL.depth;
  if (ball.x - BALL.radius <= leftLine && prevX - BALL.radius > leftLine && ball.y > GOAL_Y0 && ball.y < GOAL_Y1) return GOAL_LEFT;
  if (ball.x + BALL.radius >= rightLine && prevX + BALL.radius < rightLine && ball.y > GOAL_Y0 && ball.y < GOAL_Y1) return GOAL_RIGHT;

  // Boards: bounce off the touchlines and the goal lines outside the mouth.
  if (ball.y - BALL.radius < PITCH.y) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  } else if (ball.y + BALL.radius > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (ball.x - BALL.radius < PITCH.x - GOAL.depth) {
    ball.x = PITCH.x - GOAL.depth + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  } else if (ball.x + BALL.radius > PITCH.x + PITCH.width + GOAL.depth) {
    ball.x = PITCH.x + PITCH.width + GOAL.depth - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return GOAL_NONE;
}

/** Push two overlapping players apart so the pack never collapses. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Clamp every player inside the pitch. Outfield players stay on the grass;
 * only a goalkeeper may step into the net box behind their line. */
export function clampPlayers(players) {
  for (const p of players) {
    const minX = p.role === 'goalkeeper' ? PITCH.x - GOAL.depth + 4 : PITCH.x + 4;
    const maxX = p.role === 'goalkeeper' ? PITCH.x + PITCH.width + GOAL.depth - 4 : PITCH.x + PITCH.width - 4;
    p.x = clamp(p.x, minX, maxX);
    p.y = clamp(p.y, PITCH.y + 4, PITCH.y + PITCH.height - 4);
  }
}

/**
 * A loose ball near a player is trapped when it is slow, or nudged when it
 * is fast. Returns the player who now owns the ball, or null.
 */
export function tryTrap(ball, players) {
  if (ball.owner || ball.z > 26) return null;
  const speed = ballSpeed(ball);
  for (const p of players) {
    // A player who has just kicked, parried or lost the ball may not trap
    // it again at once: the ball is still at their feet.
    if (ball.noTrapTimer > 0 && p === ball.noTrapPlayer) continue;
    const dist = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (dist < BALL.controlRadius) {
      if (speed < BALL.trapSpeed) {
        ball.owner = p;
        ball.lastTouch = p.team;
        return p;
      }
      // A fast ball is knocked on, not trapped.
      ball.vx *= 0.6;
      ball.vy *= 0.6;
      return null;
    }
  }
  return null;
}

/**
 * A tackle: `tackler` lunges at the ball carrier. On success the ball pops
 * loose in front of the carrier; on failure the tackler stumbles (a short
 * slow-down) so tackles are a risk, not a spam. Returns true on a steal.
 */
export function tryTackle(tackler, carrier, ball, random) {
  if (!carrier || ball.owner !== carrier) return false;
  if (tackler.tackleCd > 0) return false;
  tackler.tackleCd = PLAYER.tackleCooldown;
  const dist = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  if (dist > PLAYER.tackleRadius) return false;
  if (random() < PLAYER.stealChance) {
    const angle = Math.atan2(carrier.y - tackler.y, carrier.x - tackler.x) + (random() - 0.5) * 1.2;
    ball.owner = null;
    ball.vx = Math.cos(angle) * 190;
    ball.vy = Math.sin(angle) * 190;
    ball.vz = 60;
    ball.lastTouch = tackler.team;
    // The tackled carrier stumbles and may not trap the loose ball at once.
    setNoTrap(ball, carrier, 0.25);
    return true;
  }
  tackler.slowTimer = 0.45;
  return false;
}
