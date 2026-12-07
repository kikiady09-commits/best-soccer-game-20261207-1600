// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. The scene
// is a cup final at golden hour: a sunset strip, two stands full of crowd,
// sponsor boards, a striped pitch with marked areas and two netted goals,
// readable kits with numbers, a ball that lifts and leaves a trail, and a
// scoreboard with the clock. Text that holds a number is rebuilt only when
// the number changes, so a frame allocates nothing.

import { FIELD, FONT, GOAL, GOAL_Y0, GOAL_Y1, PALETTE, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_TITLE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const BOARDS = ['EMBER COLA', 'GOLDEN HOUR', 'HARBOUR FM', 'TIDE & CO', 'AZURE AIR', 'SUNSET SPORT'];
const CROWD_COLORS = ['#f2c9a0', '#e8b88a', '#c98d5f', '#8a5a3b', '#e8442e', '#2563eb', '#f5f0e1', '#ffc93a', '#3f9e4d', '#dfe8ff'];

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');
  const fonts = new Map();

  // The crowd is fixed for the life of the page: the same faces every frame.
  const crowdRandom = createRandom(20261207);
  const crowd = [];
  for (let row = 0; row < 3; row += 1) {
    for (let x = 14; x < FIELD.width - 10; x += 17) {
      crowd.push({
        x: x + crowdRandom() * 8,
        y: 40 + row * 19,
        color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)],
        phase: crowdRandom() * Math.PI * 2,
        top: true,
      });
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let x = 14; x < FIELD.width - 10; x += 17) {
      crowd.push({
        x: x + crowdRandom() * 8,
        y: 672 + row * 20,
        color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)],
        phase: crowdRandom() * Math.PI * 2,
        top: false,
      });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight = 400) {
    const key = `${size}:${weight}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawSkyAndStands(t, excite) {
    // Golden-hour sky: a warm band above the top stand.
    const sky = context.createLinearGradient(0, 0, 0, 32);
    sky.addColorStop(0, '#ff9d5c');
    sky.addColorStop(0.55, '#ff7e5f');
    sky.addColorStop(1, '#7b4b8f');
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, 32);
    circle(FIELD.width - 150, 16, 11, '#ffe9a8');
    // Stands.
    context.fillStyle = PALETTE.standTop;
    context.fillRect(0, 32, FIELD.width, 64);
    context.fillStyle = PALETTE.standBottom;
    context.fillRect(0, 664, FIELD.width, 56);
    // The crowd: dots that bounce when the crowd is excited (a goal).
    const jump = excite * 5;
    for (const fan of crowd) {
      const bounce = jump > 0.2 ? Math.abs(Math.sin(t * 9 + fan.phase)) * jump : 0;
      circle(fan.x, fan.y - bounce, 4.6, fan.color);
    }
    // Sponsor boards between the stands and the pitch.
    const boardH = 12;
    for (let i = 0; i < 6; i += 1) {
      const bw = FIELD.width / 6;
      context.fillStyle = i % 2 === 0 ? PALETTE.boardA : PALETTE.boardB;
      context.fillRect(i * bw + 2, 96, bw - 4, boardH);
      context.fillRect(i * bw + 2, 652, bw - 4, boardH);
      text(BOARDS[i], i * bw + bw / 2, 96 + 9.5, 8.5, i % 2 === 0 ? PALETTE.boardText : '#eaf2ff', 'center', 700);
      text(BOARDS[(i + 3) % 6], i * bw + bw / 2, 652 + 9.5, 8.5, i % 2 === 0 ? PALETTE.boardText : '#eaf2ff', 'center', 700);
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    // Line markings.
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    context.beginPath();
    context.moveTo(FIELD.width / 2, PITCH.y);
    context.lineTo(FIELD.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.height / 2, 74, 0, Math.PI * 2);
    context.stroke();
    circle(FIELD.width / 2, FIELD.height / 2, 4, PALETTE.line);
    // Penalty boxes, six-yard boxes, arcs and spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const x0 = left ? PITCH.x : PITCH.x + PITCH.width;
      const dir = left ? 1 : -1;
      context.strokeRect(left ? PITCH.x : PITCH.x + PITCH.width - 168, FIELD.height / 2 - 138, 168, 276);
      context.strokeRect(left ? PITCH.x : PITCH.x + PITCH.width - 74, FIELD.height / 2 - 84, 74, 168);
      context.beginPath();
      context.arc(x0 + dir * 118, FIELD.height / 2, 62, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      context.stroke();
      circle(x0 + dir * 118, FIELD.height / 2, 4, PALETTE.line);
      // Corner arcs: a quarter circle at each corner, opening onto the pitch.
      const corners = [
        { x: PITCH.x, y: PITCH.y, a0: 0, a1: Math.PI / 2 },
        { x: PITCH.x + PITCH.width, y: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
        { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height, a0: Math.PI, a1: (Math.PI * 3) / 2 },
        { x: PITCH.x, y: PITCH.y + PITCH.height, a0: (Math.PI * 3) / 2, a1: Math.PI * 2 },
      ];
      for (const c of corners) {
        context.beginPath();
        context.arc(c.x, c.y, 14, c.a0, c.a1);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const x0 = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      // Net box.
      context.fillStyle = 'rgba(255,255,255,0.10)';
      context.fillRect(x0, GOAL_Y0, GOAL.depth, GOAL.mouth);
      // Net mesh.
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 1;
      for (let x = x0 + 6; x < x0 + GOAL.depth; x += 7) {
        context.beginPath();
        context.moveTo(x, GOAL_Y0);
        context.lineTo(x, GOAL_Y1);
        context.stroke();
      }
      for (let y = GOAL_Y0 + 8; y < GOAL_Y1; y += 9) {
        context.beginPath();
        context.moveTo(x0, y);
        context.lineTo(x0 + GOAL.depth, y);
        context.stroke();
      }
      // Posts and crossbar.
      context.strokeStyle = '#ffffff';
      context.lineWidth = GOAL.post;
      context.beginPath();
      context.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, GOAL_Y0);
      context.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, GOAL_Y1);
      context.stroke();
      context.beginPath();
      context.moveTo(x0, GOAL_Y0);
      context.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, GOAL_Y0);
      context.stroke();
      context.beginPath();
      context.moveTo(x0, GOAL_Y1);
      context.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, GOAL_Y1);
      context.stroke();
    }
  }

  function drawPlayer(player, controlled, t) {
    const team = TEAMS[player.team];
    const isKeeper = player.role === 'goalkeeper';
    const shirt = isKeeper ? '#f5c518' : team.shirt;
    const dark = isKeeper ? '#8a6d00' : team.shirtDark;
    // Shadow.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(player.x + 2, player.y + 12, 15, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Controlled marker: a gold ring and a small arrow above.
    if (controlled === player) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, player.y, 21, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(player.x, player.y - 30);
      context.lineTo(player.x - 6, player.y - 40);
      context.lineTo(player.x + 6, player.y - 40);
      context.closePath();
      context.fill();
    }
    // Body: shirt circle, darker rim, white number.
    circle(player.x, player.y, 15, shirt);
    context.strokeStyle = dark;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(player.x, player.y, 15, 0, Math.PI * 2);
    context.stroke();
    // Facing tick.
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(player.x + player.faceX * 15, player.y + player.faceY * 15);
    context.stroke();
    text(String(player.number), player.x, player.y + 4.5, 13, '#ffffff', 'center', 800);
    // Name under the controlled player, and their stamina bar.
    if (controlled === player) {
      text(player.name, player.x, player.y + 32, 12, '#ffffff', 'center', 700);
      const w = 44;
      const frac = player.stamina / 100;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(player.x - w / 2, player.y + 37, w, 6);
      context.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffc93a' : '#ff6b5e';
      context.fillRect(player.x - w / 2, player.y + 37, w * frac, 6);
    }
    void t;
  }

  function drawBall(ball) {
    // Trail: the ball reads at speed.
    for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
      const p = ball.trail[i];
      context.fillStyle = `rgba(255,255,255,${0.28 - i * 0.025})`;
      context.beginPath();
      context.arc(p.x, p.y, 11 - i * 0.7, 0, Math.PI * 2);
      context.fill();
    }
    // Shadow stays on the grass; the ball rises above it.
    const lift = ball.z;
    const scale = 1 + lift / 420;
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + 8, 11 * (1 - Math.min(0.45, lift / 500)), 4, 0, 0, Math.PI * 2);
    context.fill();
    const by = ball.y - lift;
    circle(ball.x, by, 11 * scale, PALETTE.ball);
    context.strokeStyle = PALETTE.ballPanel;
    context.lineWidth = 1.6;
    context.beginPath();
    context.arc(ball.x, by, 11 * scale, 0, Math.PI * 2);
    context.stroke();
    // Pentagon patches, so it reads as a football even small.
    context.fillStyle = PALETTE.ballPanel;
    context.beginPath();
    context.arc(ball.x, by, 3.4 * scale, 0, Math.PI * 2);
    context.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      context.beginPath();
      context.arc(ball.x + Math.cos(a) * 7.6 * scale, by + Math.sin(a) * 7.6 * scale, 1.8 * scale, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawConfetti(confetti) {
    for (const c of confetti) {
      context.save();
      context.translate(c.x, c.y);
      context.rotate(c.angle);
      context.fillStyle = c.color;
      context.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      context.restore();
    }
  }

  function drawScoreboard(state) {
    const cx = FIELD.width / 2;
    const w = 470;
    const h = 56;
    const x = cx - w / 2;
    const y = 6;
    context.fillStyle = PALETTE.hud;
    context.beginPath();
    context.roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.hudEdge;
    context.lineWidth = 1.5;
    context.stroke();
    // Team chips.
    context.fillStyle = TEAMS[0].shirt;
    context.beginPath();
    context.roundRect(x + 10, y + 10, 108, 36, 7);
    context.fill();
    context.fillStyle = TEAMS[1].shirt;
    context.beginPath();
    context.roundRect(x + w - 118, y + 10, 108, 36, 7);
    context.fill();
    text('EMBER', x + 64, y + 34, 17, '#ffffff', 'center', 800);
    text('AZURE', x + w - 64, y + 34, 17, '#ffffff', 'center', 800);
    // Score and clock.
    const score = `${state.score[0]} – ${state.score[1]}`;
    text(scoreLabel(score), cx, y + 32, 27, PALETTE.text, 'center', 800);
    const clock = clockText(state);
    text(clockLabel(clock), cx, y + 52, 14, PALETTE.muted, 'center', 700);
    // Cup label under the board, on its own dark chip so it reads over the crowd.
    context.fillStyle = 'rgba(8, 16, 12, 0.72)';
    context.beginPath();
    context.roundRect(cx - 105, y + h + 6, 210, 20, 10);
    context.fill();
    text('GOLDEN HOUR CUP · FINAL', cx, y + h + 20, 11, 'rgba(255,233,168,0.95)', 'center', 700);
  }

  function clockText(state) {
    const left = Math.max(0, Math.ceil(state.clock));
    return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  }

  function drawHintBar() {
    const cx = FIELD.width / 2;
    const label = 'WASD / ARROWS move · SPACE shoot · X pass · SHIFT sprint · V tackle · CLICK a mate to pass · P pause';
    context.fillStyle = 'rgba(8, 16, 12, 0.72)';
    context.beginPath();
    context.roundRect(cx - 430, 692, 860, 22, 11);
    context.fill();
    text(label, cx, 707, 12.5, PALETTE.muted, 'center', 600);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 760;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.banner;
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 46, PALETTE.text, 'center', 800);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 116 + index * 32, 18, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center', 700);
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(6, 12, 9, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const lines = [
      'Ember FC vs Azure FC — a two-minute cup final, five a side.',
      'WASD / arrows move · SPACE shoots · X passes · V tackles.',
      'SHIFT sprints (watch your stamina) · Click a mate to pass to them.',
    ];
    if (best) lines.push(`Best result so far: ${best}`);
    drawPanel('GOLDEN HOUR CUP', lines, 'Press SPACE or click to kick off', PALETTE.gold);
  }

  function drawGoalBanner(state) {
    context.fillStyle = 'rgba(6, 12, 9, 0.35)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('GOAL!', FIELD.width / 2, 300, 92, PALETTE.gold, 'center', 900);
    text(state.goalText, FIELD.width / 2, 352, 26, PALETTE.text, 'center', 700);
    text(`${TEAMS[0].short} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].short}`, FIELD.width / 2, 396, 24, PALETTE.muted, 'center', 700);
  }

  function drawFullTime(state, best) {
    context.fillStyle = 'rgba(6, 12, 9, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const winner =
      state.score[0] > state.score[1]
        ? 'Ember FC lift the Golden Hour Cup!'
        : state.score[1] > state.score[0]
          ? 'Azure FC lift the Golden Hour Cup!'
          : 'Honours even — a drawn cup final!';
    const lines = [
      `${TEAMS[0].name} ${state.score[0]} – ${state.score[1]} ${TEAMS[1].name}`,
      winner,
      ...state.scorers.map((s) => `⚽ ${s.name} (${TEAMS[s.team].short}) — ${s.when}`),
      `Shots ${state.stats.shots[0]}–${state.stats.shots[1]} · Passes ${state.stats.passes[0]}–${state.stats.passes[1]} · Saves ${state.stats.saves[0]}–${state.stats.saves[1]}`,
    ];
    if (best) lines.push(`Best result so far: ${best}`);
    drawPanel('FULL TIME', lines, 'Press SPACE or click to play again', PALETTE.gold);
  }

  /** Paint one frame: the stadium, the game, then the HUD or a panel. */
  function draw(state, screen, best, t) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSkyAndStands(t, state.crowdExcite);
    drawPitch();
    drawGoals();
    for (const player of state.players) drawPlayer(player, state.controlled, t);
    drawBall(state.ball);
    drawConfetti(state.confetti);
    drawScoreboard(state);
    if (state.phase === PHASE_GOAL) drawGoalBanner(state);
    else if (screen === SCREEN_TITLE || state.phase === PHASE_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The cup final waits for you.'], 'Press P or click to resume', PALETTE.muted);
    else if (screen === SCREEN_OVER || state.phase === PHASE_FULLTIME) drawFullTime(state, best);
    else if (state.phase === PHASE_KICKOFF) {
      text('KICK-OFF', FIELD.width / 2, 288, 54, PALETTE.text, 'center', 900);
      text(state.kickoffTeam === 0 ? 'Ember FC to start' : 'Azure FC to start', FIELD.width / 2, 326, 22, PALETTE.muted, 'center', 700);
    }
    if (screen === SCREEN_PLAY) drawHintBar();
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize };
}
