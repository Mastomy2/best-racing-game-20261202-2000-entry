// The three rival drivers. Each one chases a point on the racing line ahead
// of it, brakes for the corner it can see coming, and carries its own skill
// and racing line offset, so the three cars feel like three drivers.
import { pointAhead } from './track.js';

// Steer + pedals for one rival this frame. `others` keeps rivals from
// piling into the car ahead: a rival lifts off when it is about to touch.
export function rivalInput(car, track, others) {
  const speed = Math.max(0, car.speed);
  const look = 90 + speed * 0.42;
  const aim = pointAhead(track, car.sample, look);
  // Each rival holds its own line: a fixed offset from the centreline.
  const offset = car.lineOffset || 0;
  const nx = -Math.sin(aim.heading);
  const ny = Math.cos(aim.heading);
  const tx = aim.x + nx * offset;
  const ty = aim.y + ny * offset;
  let want = Math.atan2(ty - car.y, tx - car.x) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, want * 2.4));

  // Brake for the sharpest corner in the next stretch, earlier when the
  // car is already quick. The corner speed comes from lateral grip.
  let worst = aim.curve;
  for (let d = 40; d <= 320; d += 40) worst = Math.max(worst, pointAhead(track, car.sample, d).curve);
  const cornerSpeed = worst > 0.0004 ? Math.sqrt(240 / worst) : 9999;
  const target = Math.min(car.spec.topSpeed, cornerSpeed) * car.spec.skill;

  let throttle = speed < target ? 1 : 0;
  let brake = speed > target * 1.06 ? 1 : 0;

  // Lift off instead of rear-ending the car ahead.
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = Math.abs(-dx * Math.sin(car.angle) + dy * Math.cos(car.angle));
    if (ahead > 0 && ahead < 58 && side < 30) { throttle = 0; brake = 0; break; }
  }
  return { throttle, brake, steer, drift: false };
}

// Give each rival its line offset and a touch of personality at race start.
export function seedRivals(cars) {
  const offsets = [-26, 0, 26];
  cars.forEach((car, i) => { car.lineOffset = offsets[i % offsets.length]; });
}
