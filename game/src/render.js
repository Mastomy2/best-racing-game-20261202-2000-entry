// Everything the player sees: the coast, the circuit, the cars, the smoke,
// the skid marks, and the HUD — lap counter, speed, position, minimap.
// The camera follows the player during a race and pulls back to show the
// whole track on the title screen.
import { VIEW, TRACK, CAR_SIZE, RACE } from './config.js';
import { ordinal, playerPosition, PHASE } from './race.js';
import { mulberry32, range } from './random.js';

const GRASS = '#4d8a3f';
const GRASS_DARK = '#437a37';
const SAND = '#e0c98f';
const SEA = '#2f7fb8';
const ASPHALT = '#3c4048';
const EDGE = '#f2f0e4';

// Seeded scenery, placed once: palms, tyre stacks and grandstands.
function buildScenery(track, rng) {
  const palms = [];
  const tyres = [];
  for (let i = 0; i < 46; i += 1) {
    const t = Math.floor(rng() * track.count);
    const p = track.points[t];
    const side = rng() > 0.5 ? 1 : -1;
    const off = 105 + rng() * 180;
    const nx = -Math.sin(track.heading[t]);
    const ny = Math.cos(track.heading[t]);
    palms.push({ x: p[0] + nx * off * side, y: p[1] + ny * off * side, r: 9 + rng() * 7 });
  }
  for (let i = 0; i < 26; i += 1) {
    const t = Math.floor(rng() * track.count);
    const p = track.points[t];
    const side = rng() > 0.5 ? 1 : -1;
    const off = 82 + rng() * 14;
    const nx = -Math.sin(track.heading[t]);
    const ny = Math.cos(track.heading[t]);
    tyres.push({ x: p[0] + nx * off * side, y: p[1] + ny * off * side });
  }
  return { palms, tyres };
}

function cameraFor(race) {
  if (race.phase === PHASE.TITLE) {
    return { x: 900, y: 550, zoom: 0.62 };
  }
  const p = race.player;
  return { x: p.x, y: p.y, zoom: 1.0 };
}

function drawTrack(ctx, race, scenery) {
  const track = race.track;
  const pts = track.points;
  // Sea along the top edge, sand beach, then grass.
  ctx.fillStyle = SEA;
  ctx.fillRect(-400, -400, 2600, 210);
  ctx.fillStyle = SAND;
  ctx.fillRect(-400, -190, 2600, 90);
  ctx.fillStyle = GRASS;
  ctx.fillRect(-400, -100, 2600, 1400);
  // Mown grass stripes for texture.
  ctx.fillStyle = GRASS_DARK;
  for (let y = -100; y < 1300; y += 120) ctx.fillRect(-400, y, 2600, 60);
  for (const palm of scenery.palms) {
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(palm.x, palm.y, palm.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8a37';
    ctx.beginPath();
    ctx.arc(palm.x - 3, palm.y - 3, palm.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Asphalt: one thick stroke, then edge lines and a dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = ASPHALT;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#565b66';
  ctx.lineWidth = TRACK.halfWidth * 2 - 14;
  ctx.stroke();
  ctx.setLineDash([26, 30]);
  ctx.strokeStyle = '#e8e4d2';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red-white kerbs on the sharpest corners, rotated to lie along the track.
  for (let i = 0; i < track.count; i += TRACK.kerbEvery) {
    if (track.curve[i] < 0.0016) continue;
    const p = pts[i];
    const h = track.heading[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const red = Math.floor(i / TRACK.kerbEvery) % 2 === 0;
    ctx.fillStyle = red ? '#d33' : '#f2f0e4';
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(p[0] + nx * 66 * side, p[1] + ny * 66 * side);
      ctx.rotate(h);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  }
  // The finish line: a checkered band across the track at the start.
  const s = pts[0];
  const h = track.heading[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const across = -TRACK.halfWidth + col * (TRACK.halfWidth * 2 / 8);
      const along = row * 8;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(s[0] + nx * across + Math.cos(h) * along - 4, s[1] + ny * across + Math.sin(h) * along - 4, 8, 8);
    }
  }
  // Tyre stacks guard the outside of corners.
  for (const tyre of scenery.tyres) {
    ctx.fillStyle = '#22252b';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3e46';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = CAR_SIZE.length;
  const W = CAR_SIZE.width;
  if (isPlayer) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.strokeRect(-L / 2 - 3, -W / 2 - 3, L + 6, W + 6);
  }
  // Shadow, body, nose stripe, cockpit, rear wing, headlights.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-L / 2 + 3, -W / 2 + 4, L, W);
  ctx.fillStyle = car.spec.dark;
  ctx.fillRect(-L / 2, -W / 2, L, W);
  ctx.fillStyle = car.spec.color;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2, -W / 2 + 2, 5, W - 4);
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.roundRect(-6, -W / 2 + 5, 15, W - 10, 4);
  ctx.fill();
  ctx.fillStyle = car.spec.dark;
  ctx.fillRect(-L / 2 - 2, -W / 2 - 1, 5, 4);
  ctx.fillRect(-L / 2 - 2, W / 2 - 3, 5, 4);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(L / 2 - 3, -W / 2 + 3, 3, 4);
  ctx.fillRect(L / 2 - 3, W / 2 - 7, 3, 4);
  ctx.restore();
  // Name tag above the car.
  ctx.save();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText(car.spec.name, car.x, car.y - W / 2 - 8);
  ctx.fillStyle = '#fff';
  ctx.fillText(car.spec.name, car.x, car.y - W / 2 - 9);
  ctx.restore();
}

function drawSkidsAndSmoke(ctx, race) {
  for (const s of race.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = `rgba(20,20,20,${Math.min(0.5, s.life / 8)})`;
    ctx.fillRect(-8, -2, 16, 4);
    ctx.restore();
  }
  for (const s of race.smoke) {
    ctx.fillStyle = `rgba(230,230,225,${(s.life / s.max) * 0.55})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * (1.6 - s.life / s.max), 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatTime(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawHud(ctx, race) {
  const p = race.player;
  const pos = playerPosition(race);
  const lap = Math.min(p.lap, RACE.laps);
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  ctx.textAlign = 'left';
  // Lap counter, top left.
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(18, 16, 210, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${lap}/${RACE.laps}`, 34, 44);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`BEST ${formatTime(race.bestLap)}`, 34, 68);
  // Position, top centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 90, 16, 180, 64, 12);
  ctx.fill();
  ctx.fillStyle = pos === 1 ? '#ffd34d' : '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(ordinal(pos), VIEW.width / 2, 48);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3d8';
  ctx.fillText(`OF 4  •  ${formatTime(race.raceTime)}`, VIEW.width / 2, 70);
  // Speed readout, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width - 228, 16, 210, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, VIEW.width - 78, 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3d8';
  ctx.fillText('km/h', VIEW.width - 34, 48);
  // Speed bar under the number.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(VIEW.width - 212, 62, 178, 8);
  ctx.fillStyle = kmh > 200 ? '#ff4d3d' : '#37d67a';
  ctx.fillRect(VIEW.width - 212, 62, 178 * Math.min(1, kmh / 235), 8);
  if (p.offTrack) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOW DOWN', VIEW.width / 2, 116);
  }
  drawMinimap(ctx, race);
}

function drawMinimap(ctx, race) {
  const track = race.track;
  const size = 168;
  const mheight = 112;
  const ox = VIEW.width - size - 18;
  const oy = VIEW.height - mheight - 18;
  const scale = size / 1800;
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.beginPath();
  ctx.roundRect(ox - 8, oy - 8, size + 16, mheight + 16, 12);
  ctx.fill();
  ctx.strokeStyle = '#8a93a3';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.points.forEach((pt, i) => {
    const x = ox + pt[0] * scale;
    const y = oy + pt[1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car === race.player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car === race.player) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawBanner(ctx, text, sub) {
  ctx.textAlign = 'center';
  // Below the HUD pills, never over the player car at the screen centre.
  const top = 100;
  ctx.fillStyle = 'rgba(10,14,20,0.78)';
  const w = 560;
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - w / 2, top, w, sub ? 132 : 96, 16);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(text, VIEW.width / 2, top + 64);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.width / 2, top + 104);
  }
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(8,12,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('CORAL COAST CIRCUIT', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('3 LAPS  •  4 CARS  •  ONE COAST ROAD', VIEW.width / 2, 192);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Arrow keys / WASD to drive  •  Space to drift  •  Brake early, carry speed out', VIEW.width / 2, VIEW.height - 96);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to race', VIEW.width / 2, VIEW.height - 58);
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.fillText(String(n), VIEW.width / 2, VIEW.height / 2 + 40);
}

function drawResults(ctx, race) {
  const order = race.positions;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,12,18,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(race.message || 'FINISH', VIEW.width / 2, 170);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`Your time ${formatTime(race.player.finishTime)}  •  Best lap ${formatTime(race.bestLap)}`, VIEW.width / 2, 214);
  order.forEach((carIndex, rank) => {
    const car = race.cars[carIndex];
    const y = 290 + rank * 62;
    ctx.textAlign = 'left';
    ctx.fillStyle = carIndex === 0 ? '#ffd34d' : '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${ordinal(rank + 1)}`, VIEW.width / 2 - 210, y);
    ctx.fillStyle = car.spec.color;
    ctx.fillRect(VIEW.width / 2 - 130, y - 24, 34, 24);
    ctx.fillStyle = '#fff';
    ctx.fillText(car.spec.name, VIEW.width / 2 - 82, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : '—', VIEW.width / 2 + 210, y);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to race again', VIEW.width / 2, 580);
}

export function createRenderer(race) {
  const scenery = buildScenery(race.track, mulberry32(race.seed * 7919 + 13));
  return {
    draw(ctx) {
      const cam = cameraFor(race);
      ctx.save();
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.translate(VIEW.width / 2, VIEW.height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      drawTrack(ctx, race, scenery);
      drawSkidsAndSmoke(ctx, race);
      // Draw the back markers first so the leader sits on top.
      const rankOf = (car) => race.positions.indexOf(race.cars.indexOf(car));
      const drawOrder = race.cars.slice().sort((a, b) => rankOf(b) - rankOf(a));
      for (const car of drawOrder) drawCar(ctx, car, car === race.player);
      ctx.restore();
      if (race.phase === PHASE.TITLE) drawTitle(ctx, race);
      else drawHud(ctx, race);
      if (race.phase === PHASE.COUNTDOWN) drawCountdown(ctx, race);
      if (race.messageTimer > 0 && race.phase === PHASE.RACING && race.message) {
        drawBanner(ctx, race.message, race.message === 'GO!' ? '' : null);
      }
      if (race.phase === PHASE.FINISHED) drawResults(ctx, race);
    },
  };
}
