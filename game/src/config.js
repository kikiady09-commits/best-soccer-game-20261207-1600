// Golden Hour Cup — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

// The pitch sits between the two stands. Goals stand on the left (Ember's)
// and right (Azure's) touchlines of the pitch itself.
export const PITCH = { x: 44, y: 108, width: 1192, height: 544 };
export const GOAL = { mouth: 150, depth: 26, post: 6 };
export const GOAL_Y0 = FIELD.height / 2 - GOAL.mouth / 2;
export const GOAL_Y1 = FIELD.height / 2 + GOAL.mouth / 2;

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full match: two minutes of play, one period, then the whistle. */
export const MATCH_SECONDS = 120;

export const BALL = {
  radius: 11,
  friction: 0.4, // per-second exponential damping of ground speed
  maxSpeed: 980,
  passSpeed: 560,
  shotSpeed: 820,
  shotRise: 300, // upward speed of a shot, so it visibly lifts off the grass
  dribblePush: 340,
  controlRadius: 30, // how close a player must be to trap a loose ball
  trapSpeed: 420, // a ball slower than this is trapped on touch
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintMultiplier: 1.45,
  acceleration: 2400,
  staminaMax: 100,
  staminaDrain: 30, // per second of sprinting
  staminaRegen: 16, // per second while not sprinting
  staminaTired: 25, // below this, a tired player runs at 88%
  tackleCooldown: 1.1,
  tackleRadius: 34,
  stealChance: 0.4, // per tackle attempt, when in range of the carrier
  passCooldown: 0.45,
  shootCooldown: 0.7,
};

/** Team colours, kits and names. Original clubs, invented for this game. */
export const TEAMS = [
  {
    key: 'ember',
    name: 'Ember FC',
    short: 'EMBER',
    shirt: '#e8442e',
    shirtDark: '#a92a1c',
    shorts: '#ffffff',
    socks: '#e8442e',
    accent: '#ffb03a',
    attacksRight: true,
    players: [
      { number: 1, name: 'Kip', role: 'goalkeeper', home: [0.05, 0.5] },
      { number: 4, name: 'Bram', role: 'defender', home: [0.2, 0.26] },
      { number: 5, name: 'Sable', role: 'defender', home: [0.2, 0.74] },
      { number: 8, name: 'Wren', role: 'midfielder', home: [0.42, 0.5] },
      { number: 9, name: 'Asha', role: 'forward', home: [0.58, 0.5] },
    ],
  },
  {
    key: 'azure',
    name: 'Azure FC',
    short: 'AZURE',
    shirt: '#2563eb',
    shirtDark: '#173f9e',
    shorts: '#ffffff',
    socks: '#2563eb',
    accent: '#7dd3fc',
    attacksRight: false,
    players: [
      { number: 1, name: 'Marlowe', role: 'goalkeeper', home: [0.05, 0.5] },
      { number: 3, name: 'Skye', role: 'defender', home: [0.2, 0.26] },
      { number: 6, name: 'Reef', role: 'defender', home: [0.2, 0.74] },
      { number: 7, name: 'Finn', role: 'midfielder', home: [0.42, 0.5] },
      { number: 10, name: 'Kai', role: 'forward', home: [0.58, 0.5] },
    ],
  },
];

export const PALETTE = {
  backdrop: '#0d1f16',
  standTop: '#1c2b24',
  standBottom: '#16241d',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  boardA: '#f5f0e1',
  boardB: '#1f3a5f',
  boardText: '#20301f',
  hud: 'rgba(10, 18, 14, 0.88)',
  hudEdge: 'rgba(255,255,255,0.16)',
  text: '#f4f7f2',
  muted: '#c3d2c7',
  gold: '#ffc93a',
  ball: '#f8f8f2',
  ballPanel: '#22262b',
  shadow: 'rgba(0,0,0,0.28)',
  banner: 'rgba(8, 16, 12, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golden-hour-cup.best';
