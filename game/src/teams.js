// The two teams: formations, goalkeeping, and the brains. Every player the
// human does not control is driven here — pressing the carrier, holding a
// shape, making runs, passing out of trouble and shooting when the goal is
// in range. The human's player is driven the same way in autoplay (the
// screenshot scenes), so a staged match plays by the same rules.

import { FIELD, GOAL_Y0, GOAL_Y1, PITCH, PLAYER, TEAMS } from './config.js';
import { kickBall } from './physics.js';

const ROLE_SPEED = { goalkeeper: 0.92, defender: 0.97, midfielder: 1.0, forward: 1.06 };

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Build both teams' players from the config's formations. */
export function createTeams() {
  const teams = [];
  for (let t = 0; t < 2; t += 1) {
    const def = TEAMS[t];
    const players = def.players.map((p) => {
      // home[0] is measured from the team's own goal: flip for Azure.
      const fx = def.attacksRight ? p.home[0] : 1 - p.home[0];
      return {
        team: t,
        number: p.number,
        name: p.name,
        role: p.role,
        homeFx: fx,
        homeFy: p.home[1],
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        faceX: def.attacksRight ? 1 : -1,
        faceY: 0,
        speed: PLAYER.walkSpeed * ROLE_SPEED[p.role],
        stamina: PLAYER.staminaMax,
        tackleCd: 0,
        passCd: 0,
        shootCd: 0,
        slowTimer: 0,
        possessTimer: 0,
        controlled: false,
      };
    });
    teams.push({ def, players });
  }
  return teams;
}

export function allPlayers(teams) {
  return [...teams[0].players, ...teams[1].players];
}

/** Where a player stands at kick-off, from their formation slot. */
export function kickoffSpot(player, attackingRight) {
  const x = PITCH.x + player.homeFx * PITCH.width;
  const y = PITCH.y + player.homeFy * PITCH.height;
  // The kick-off is Ember's: Azure's forward starts in their own half.
  return { x, y };
}

/** The goal a team attacks: its centre, in pitch coordinates. */
export function attackGoal(teamIndex) {
  const attacksRight = TEAMS[teamIndex].attacksRight;
  return {
    x: attacksRight ? PITCH.x + PITCH.width : PITCH.x,
    y: FIELD.height / 2,
  };
}

/** The goal a team defends. */
export function defendGoal(teamIndex) {
  return attackGoal(1 - teamIndex);
}

function teamHasBall(ball, teamIndex) {
  return ball.owner !== null && ball.owner.team === teamIndex;
}

/** A player's formation anchor, shifted toward the ball and the play. */
export function formationAnchor(player, ball, teams) {
  const mine = teamHasBall(ball, player.team);
  const ballFx = (ball.x - PITCH.x) / PITCH.width;
  const ballFy = (ball.y - PITCH.y) / PITCH.height;
  // The anchor follows the ball sideways and up and down, but never as far
  // as the ball itself: the shape holds while the play moves.
  let fx = player.homeFx + (ballFx - player.homeFx) * 0.34;
  let fy = player.homeFy + (ballFy - player.homeFy) * 0.42;
  if (mine && player.role === 'forward') fx += TEAMS[player.team].attacksRight ? 0.14 : -0.14;
  if (!mine && player.role === 'forward') fx += TEAMS[player.team].attacksRight ? -0.06 : 0.06;
  if (player.role === 'goalkeeper') return goalkeeperAnchor(player, ball);
  fx = clamp(fx, 0.04, 0.96);
  fy = clamp(fy, 0.06, 0.94);
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

/** A goalkeeper lives on their line, tracking the ball across the mouth. */
export function goalkeeperAnchor(player, ball) {
  const goal = defendGoal(player.team);
  const inOwnThird =
    (TEAMS[player.team].attacksRight && ball.x < PITCH.x + PITCH.width * 0.38) ||
    (!TEAMS[player.team].attacksRight && ball.x > PITCH.x + PITCH.width * 0.62);
  const stepOut = inOwnThird ? 34 : 14;
  // The keeper shades toward the ball but stays honest to the centre, so
  // the far corners stay open — a keeper glued to the ball saves everything.
  const y = clamp(ball.y * 0.75 + (FIELD.height / 2) * 0.25, GOAL_Y0 + 18, GOAL_Y1 - 18);
  const x = goal.x + (TEAMS[player.team].attacksRight ? -stepOut : stepOut);
  return { x, y };
}

/** The closest player of a list to a point. */
export function nearestTo(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/**
 * Score a pass to `mate`: forward progress toward the opponent's goal,
 * openness from the nearest opponent, and distance. The best mate wins.
 */
export function choosePassTarget(passer, mates, opponents) {
  const goal = attackGoal(passer.team);
  const dir = TEAMS[passer.team].attacksRight ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * dir;
    let nearestOpp = Infinity;
    for (const opp of opponents) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(mate.x - opp.x, mate.y - opp.y));
    }
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    // Never pass back to the keeper when anyone else is open: the keeper
    // is always the most open player, and the ball would never leave the
    // box. The keeper is a last resort, not a passing option.
    const keeperPenalty = mate.role === 'goalkeeper' ? 180 : 0;
    // And never pass a team-mate into heavier pressure than the passer is
    // already under: that just bounces the ball back to the passer.
    let passerPressure = Infinity;
    for (const opp of opponents) {
      passerPressure = Math.min(passerPressure, Math.hypot(passer.x - opp.x, passer.y - opp.y));
    }
    const pressurePenalty = nearestOpp < passerPressure - 20 ? 50 : 0;
    const score = forward * 1.6 + Math.min(nearestOpp, 220) * 0.9 - dist * 0.35 - keeperPenalty - pressurePenalty;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Drive a player toward (tx, ty) for one step: accelerate, cap the speed
 * (sprinting costs stamina), and integrate. Returns the speed reached.
 */
export function movePlayer(player, tx, ty, dt, sprint, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  let top = player.speed * speedScale;
  if (sprint && player.stamina > 0) top *= PLAYER.sprintMultiplier;
  if (player.stamina < PLAYER.staminaTired) top *= 0.88;
  if (player.slowTimer > 0) top *= 0.55;
  if (dist > 4) {
    const ax = (dx / dist) * PLAYER.acceleration;
    const ay = (dy / dist) * PLAYER.acceleration;
    player.vx += ax * dt;
    player.vy += ay * dt;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > top) {
      player.vx = (player.vx / speed) * top;
      player.vy = (player.vy / speed) * top;
    }
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  } else {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Stamina: sprinting drains it, everything else lets it come back.
  if (sprint && dist > 4 && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  if (player.tackleCd > 0) player.tackleCd -= dt;
  if (player.passCd > 0) player.passCd -= dt;
  if (player.shootCd > 0) player.shootCd -= dt;
  if (player.slowTimer > 0) player.slowTimer -= dt;
  return Math.hypot(player.vx, player.vy);
}

/**
 * The brain for an AI player with the ball. Returns an action:
 * { type: 'shoot' } | { type: 'pass', to } | { type: 'dribble', x, y }.
 * Shooting grows more likely the closer and squarer the goal is; a close
 * press forces a pass instead of a dribble into trouble.
 */
export function brainWithBall(player, ball, teams, random) {
  const goal = attackGoal(player.team);
  const dx = goal.x - player.x;
  const dy = goal.y - player.y;
  const distGoal = Math.hypot(dx, dy);
  const mates = teams[player.team].players;
  const opps = teams[1 - player.team].players;
  const nearestOpp = nearestTo(opps, player.x, player.y);
  const oppDist = nearestOpp ? Math.hypot(nearestOpp.x - player.x, nearestOpp.y - player.y) : 999;

  // A goalkeeper distributes and stays home: no dribbling up the pitch,
  // and no standing on the ball while the game waits.
  if (player.role === 'goalkeeper') {
    if (player.passCd <= 0) {
      const to = choosePassTarget(player, mates, opps);
      if (to) return { type: 'pass', to };
    }
    return { type: 'dribble', x: player.x, y: player.y };
  }

  if (player.shootCd <= 0 && distGoal < 400) {
    // In range: the closer, the more likely the shot, every step.
    const chance = (1 - distGoal / 400) * 0.075 + (distGoal < 150 ? 0.08 : 0);
    if (random() < chance) return { type: 'shoot' };
  }
  if (oppDist < 58 && player.passCd <= 0) {
    // Pressed: pass — but only after a touch to settle, unless the press
    // is right on top of the carrier. Without the settle, the AI pings
    // the ball around and never carries it forward.
    if (oppDist < 34 || player.possessTimer > 0.5) {
      const to = choosePassTarget(player, mates, opps);
      if (to) return { type: 'pass', to };
    }
  }
  // Dribble toward the goal, sidestepping infield when an opponent stands
  // between the carrier and the goal — never backwards into a corner.
  let tx = goal.x;
  let ty = goal.y + (random() - 0.5) * 40;
  if (nearestOpp && oppDist < 90) {
    const toGoalX = goal.x - player.x;
    const toGoalY = goal.y - player.y;
    const toOppX = nearestOpp.x - player.x;
    const toOppY = nearestOpp.y - player.y;
    const dot =
      (toGoalX * toOppX + toGoalY * toOppY) /
      (Math.hypot(toGoalX, toGoalY) * Math.hypot(toOppX, toOppY) || 1);
    if (dot > 0.5) {
      // The opponent is goal-side: step infield, toward the centre line.
      const infield = FIELD.height / 2 > player.y ? 1 : -1;
      tx = player.x + (TEAMS[player.team].attacksRight ? 60 : -60);
      ty = player.y + infield * 110;
    } else {
      const away = Math.atan2(player.y - nearestOpp.y, player.x - nearestOpp.x);
      tx = player.x + Math.cos(away) * 120;
      ty = player.y + Math.sin(away) * 120;
    }
  }
  return { type: 'dribble', x: tx, y: ty };
}

/**
 * The brain for an AI player without the ball: where to run. The nearest
 * outfield player presses the carrier, the next cuts the lane, the rest
 * hold their shape; everyone chases a loose ball.
 */
export function brainWithoutBall(player, ball, teams) {
  const mine = teamHasBall(ball, player.team);
  const mates = teams[player.team].players;
  const opps = teams[1 - player.team].players;

  if (player.role === 'goalkeeper') return goalkeeperAnchor(player, ball);

  if (ball.owner === null) {
    const nearest = nearestTo(mates.filter((p) => p.role !== 'goalkeeper'), ball.x, ball.y);
    if (nearest === player) return { x: ball.x, y: ball.y };
    return formationAnchor(player, ball, teams);
  }

  if (mine) {
    // Support: hold the shape, pushed toward the attack.
    return formationAnchor(player, ball, teams);
  }

  // Defending: the closest outfield player presses, the next cuts the lane.
  const carrier = ball.owner;
  const pressers = [...mates].filter((p) => p.role !== 'goalkeeper').sort(
    (a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y),
  );
  if (pressers[0] === player) {
    const lead = 0.25;
    return { x: carrier.x + carrier.vx * lead, y: carrier.y + carrier.vy * lead };
  }
  if (pressers[1] === player) {
    // Stand between the carrier and our goal.
    const goal = defendGoal(player.team);
    return { x: (carrier.x + goal.x) / 2, y: (carrier.y + goal.y) / 2 };
  }
  return formationAnchor(player, ball, teams);
}

/** An AI shot: toward the mouth, away from the keeper, with lift. */
export function aiShoot(player, ball, keeper, random) {
  const goal = attackGoal(player.team);
  let aimY = FIELD.height / 2 + (random() - 0.5) * (GOAL_Y1 - GOAL_Y0 - 36);
  if (keeper) {
    // Aim for the far side of the keeper.
    const far = keeper.y < FIELD.height / 2 ? GOAL_Y1 - 24 : GOAL_Y0 + 24;
    aimY = (aimY + far) / 2;
  }
  const speed = 760 + random() * 120;
  kickBall(ball, goal.x, aimY, speed, 240 + random() * 120, player);
  player.shootCd = PLAYER.shootCooldown;
}

/** Pass the ball to a mate, with a lead so it arrives as they run. */
export function aiPass(player, ball, mate) {
  const lead = 0.22;
  const tx = mate.x + mate.vx * lead;
  const ty = mate.y + mate.vy * lead;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.min(640, 380 + dist * 0.9);
  kickBall(ball, tx, ty, speed, 0, player);
  player.passCd = PLAYER.passCooldown;
}
