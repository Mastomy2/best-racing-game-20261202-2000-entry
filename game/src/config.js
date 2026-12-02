// Everything tunable about Coral Coast Circuit lives here: the track shape,
// the cars, the race format and the feel numbers. Nothing here reads the network.
export const WORLD = { width: 1800, height: 1100 };

// Control points of the circuit centreline, in world pixels. The loop runs
// clockwise: a long beach straight, a tight hairpin, a fast sweeper, then a
// twisty infield that rewards braking early.
export const TRACK_POINTS = [
  [330, 250], [720, 165], [1150, 195], [1500, 310], [1630, 560],
  [1460, 810], [1160, 950], [760, 985], [430, 880], [205, 650], [185, 420],
];

export const TRACK = {
  halfWidth: 64,
  samplesPerSegment: 28,
  kerbEvery: 3,
};

export const RACE = {
  laps: 3,
  countdownSeconds: 3,
  // A lap only counts after the car has covered this share of the lap, so
  // cutting across the infield grass can never steal a lap.
  lapGate: 0.72,
};

// Car specs. The four cars play differently: the player car is the quickest
// in a straight line but the loosest in the corners; the rivals trade top
// speed for grip, so the field stays close for a whole race.
export const CARS = [
  { name: 'YOU',   color: '#ff4d3d', dark: '#a11f14', topSpeed: 560, accel: 390, grip: 5.2, skill: 1.0 },
  { name: 'REEF',  color: '#12b5a5', dark: '#0a6e64', topSpeed: 540, accel: 400, grip: 6.4, skill: 0.985 },
  { name: 'DUNE',  color: '#ffb02e', dark: '#9c6405', topSpeed: 548, accel: 385, grip: 6.0, skill: 0.975 },
  { name: 'MIST',  color: '#8a6cff', dark: '#4c2fa8', topSpeed: 532, accel: 410, grip: 6.8, skill: 0.965 },
];

export const CAR_SIZE = { length: 46, width: 24 };

// Feel numbers shared by the physics step.
export const FEEL = {
  brake: 760,
  reverseTop: 190,
  steerRate: 2.7,
  drag: 0.22,
  offTrackGrip: 0.45,
  offTrackDrag: 0.9,
  driftSpeed: 380,
  driftGrip: 0.35,
  smokeRate: 0.05,
  maxSkids: 420,
};

export const VIEW = { width: 1280, height: 800 };
