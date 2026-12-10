import * as THREE from 'three';
import './style.css';
import { Physics, WORLD_RADIUS } from './physics.js';
import { buildWorld } from './world.js';
import { Car } from './car.js';
import { Input } from './input.js';
import { UI, Minimap } from './ui.js';
import { buildExtras } from './extras.js';
import { sfx } from './sfx.js';
import { Weather } from './weather.js';

const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------------------
// renderer / scene / camera
// ---------------------------------------------------------------------------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const DAY = { sky: new THREE.Color('#a9d6f5'), fog: new THREE.Color('#bfe1f7'), hemi: 1.35, sun: 2.6, sunColor: new THREE.Color('#fff1d6') };
const NIGHT = { sky: new THREE.Color('#0b1430'), fog: new THREE.Color('#0e1838'), hemi: 0.35, sun: 0.45, sunColor: new THREE.Color('#9fb6ff') };
scene.background = DAY.sky.clone();
scene.fog = new THREE.Fog(DAY.fog.clone(), 70, 190);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 600);
const CAM_OFFSET = new THREE.Vector3(0, 27, 25);
let zoom = isTouch ? 1.15 : 1;

const hemi = new THREE.HemisphereLight('#d6ecff', '#6f9550', DAY.hemi);
scene.add(hemi);
const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sun);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -48;
sc.right = sc.top = 48;
sc.near = 1;
sc.far = 160;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------------------------------------------------------------------------
// world
// ---------------------------------------------------------------------------
const physics = new Physics();
const world = buildWorld(scene, physics);
world.boxes = physics.boxes;
const extras = buildExtras(scene, world, physics);
world.stars = extras.stars;
const car = new Car(scene);
world.carPos = car.pos;
const weather = new Weather(scene, world);
weather.onThunder = (d) => sfx.thunder(d);
const input = new Input();
const minimap = new Minimap(document.getElementById('minimap'), world, WORLD_RADIUS);

let night = false;
let nightT = 0;
let nightToggledAt = -99;
let starsTaken = 0;
let started = false;

const ui = new UI({
  zones: world.zones,
  onTravel: (z) => {
    const [x, zz, h] = z.spawn;
    car.teleport(x, zz, h);
    snapCamera();
    ui.toast(`📍 ${z.title}`);
  },
  onNight: () => toggleNight(),
  onReset: () => resetAll(),
  onPanelChange: () => {},
  onFirstVisit: (z) => {
    extras.burst(z.x, 2, z.z, { n: 140 });
    sfx.zone();
    if (ui.visited.size < world.zones.length) ui.toast(`✨ Discovered: ${z.title}  (${ui.visited.size}/${world.zones.length})`, 2400);
  },
});
ui.setStars(0, extras.stars.length);

function toggleNight() {
  night = !night;
  nightToggledAt = elapsed;
  ui.setNightIcon(night);
  car.setNight(night);
}

function resetAll() {
  car.reset();
  physics.resetBodies();
  snapCamera();
  ui.toast('↺ Reset');
}

input.on('interact', () => {
  if (!started || ui.resumeOpen) return;
  if (ui.panelOpen) ui.closePanel();
  else if (ui.current) ui.openPanel(ui.current);
});
input.on('escape', () => {
  if (ui.resumeOpen) ui.closeResume();
  else ui.closePanel();
});
input.on('reset', () => started && resetAll());
input.on('night', () => started && toggleNight());
input.on('horn', () => started && sfx.horn());
input.on('mute', () => ui.toggleMute());
input.on('paint', () => started && repaint());
input.on('rain', () => started && toggleRain());
document.getElementById('rain-btn').addEventListener('click', () => toggleRain());

function toggleRain() {
  weather.setRain(!weather.rain);
  document.getElementById('rain-btn').textContent = weather.rain ? '🌤️' : '🌧️';
  ui.toast(weather.rain ? '🌧️ Here comes the rain…' : '🌤️ Skies clearing', 1600);
}
document.getElementById('paint-btn').addEventListener('click', () => repaint());

function repaint() {
  const p = car.setPaint(car.paintIndex + 1);
  try {
    localStorage.setItem('ag-paint', String(car.paintIndex));
  } catch {}
  extras.burst(car.pos.x, car.y + 1.5, car.pos.z, { n: 40, colors: [p.color, p.stripe, p.glow], speed: 4, up: 6 });
  sfx.star();
  ui.toast(`🎨 ${p.name}`, 1200);
}

addEventListener(
  'wheel',
  (e) => {
    if (e.target !== canvas) return;
    zoom = THREE.MathUtils.clamp(zoom + e.deltaY * 0.0008, 0.6, 1.7);
  },
  { passive: true }
);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------------------
// camera
// ---------------------------------------------------------------------------
const camTarget = new THREE.Vector3();
const camLook = new THREE.Vector3();
let shake = 0;

// portrait screens need the camera further back to show the same width
const viewZoom = () => zoom * Math.max(1, 1 / camera.aspect) ** 0.55;

function desiredTarget(out) {
  out.set(car.pos.x + car.vel.x * 0.28, 0, car.pos.z + car.vel.z * 0.28 - 7);
  return out;
}
function snapCamera() {
  desiredTarget(camTarget);
  camLook.copy(camTarget);
  camera.position.copy(camTarget).addScaledVector(CAM_OFFSET, viewZoom());
  camera.lookAt(camLook);
}

const _t = new THREE.Vector3();
function updateCamera(dt) {
  desiredTarget(_t);
  camTarget.lerp(_t, 1 - Math.exp(-4 * dt));
  camLook.lerp(camTarget, 1 - Math.exp(-8 * dt));
  const want = _t.copy(camTarget).addScaledVector(CAM_OFFSET, viewZoom());
  camera.position.lerp(want, 1 - Math.exp(-5 * dt));
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    shake = Math.max(0, shake - dt * 2.5);
  }
  camera.lookAt(camLook);
  // keep the shadow frustum centred on the action
  sun.position.set(camTarget.x + 30, 55, camTarget.z + 22);
  sun.target.position.copy(camTarget);
}

// intro camera: slow orbit until the player starts
function introCamera(t) {
  const a = t * 0.08;
  camera.position.set(Math.sin(a) * 70, 42, Math.cos(a) * 70);
  camera.lookAt(0, 0, 0);
  sun.position.set(30, 55, 22);
  sun.target.position.set(0, 0, 0);
}

// ---------------------------------------------------------------------------
// zones
// ---------------------------------------------------------------------------
let lastInside = null;
function updateZones(dt) {
  let inside = null;
  for (const z of world.zones) {
    const d = Math.hypot(car.pos.x - z.x, car.pos.z - z.z);
    const isIn = d < z.r;
    if (isIn) inside = z;
    z.active += ((isIn ? 1 : 0) - z.active) * Math.min(1, 6 * dt);
  }
  ui.setZone(inside);
  // stop inside a ring → its panel opens by itself (once per visit)
  if (inside !== lastInside) {
    if (inside) {
      inside.dismissed = false;
      inside.stillT = 0;
    }
    lastInside = inside;
  }
  if (inside && !ui.panelOpen && !ui.resumeOpen && !inside.dismissed) {
    if (Math.abs(car.speed) < 1.5) {
      inside.stillT += dt;
      if (inside.stillT > 0.35) ui.openPanel(inside);
    } else inside.stillT = 0;
  }
  // drove away from an open panel's zone → close it
  if (ui.panelOpen && !inside && !ui.resumeOpen) {
    const last = ui._lastOpen;
    if (last && Math.hypot(car.pos.x - last.x, car.pos.z - last.z) > last.r + 7) ui.closePanel();
  }
  if (ui.panelOpen && inside) ui._lastOpen = inside;
}
const _open = ui.openPanel.bind(ui);
ui.openPanel = (z) => {
  ui._lastOpen = z;
  _open(z);
};
const _close = ui.closePanel.bind(ui);
ui.closePanel = () => {
  if (ui.panelOpen && lastInside) lastInside.dismissed = true;
  _close();
};

// ---------------------------------------------------------------------------
// boost pads + stars
// ---------------------------------------------------------------------------
function updatePickups() {
  if (!car.air && car.speed > 3 && car.turbo < 0.9) {
    for (const p of extras.pads) {
      if (Math.hypot(car.pos.x - p.x, car.pos.z - p.z) < 2.8) {
        car.turbo = 1.5;
        sfx.boost();
        ui.toast('⚡ Turbo!', 900);
        break;
      }
    }
  }
  for (const s of extras.stars) {
    if (s.taken) continue;
    if (Math.hypot(car.pos.x - s.x, car.pos.z - s.z) < 2.3 && Math.abs(s.y - (car.y + 1)) < 1.8) {
      s.taken = true;
      starsTaken++;
      ui.setStars(starsTaken, extras.stars.length);
      sfx.star();
      extras.burst(s.x, s.y, s.z, { n: 28, colors: ['#fde047', '#facc15', '#ffffff'], speed: 5, up: 6 });
      if (starsTaken === extras.stars.length) {
        ui.toast('🏆 All stars collected — you are a legend!', 4000);
        extras.burst(car.pos.x, 3, car.pos.z, { n: 300 });
        sfx.zone();
      }
    }
  }
}

// ---------------------------------------------------------------------------
// day / night blend
// ---------------------------------------------------------------------------
const RAIN_SKY = new THREE.Color('#6f7b8a');
const RAIN_SKY_NIGHT = new THREE.Color('#0a0f1c');
const FLASH = new THREE.Color('#dfe9ff');
const _c = new THREE.Color();
let lastNightT = -1;
function updateNight(dt) {
  const target = night ? 1 : 0;
  nightT += (target - nightT) * Math.min(1, 2.5 * dt);
  if (Math.abs(nightT - target) < 0.002) nightT = target;
  const r = weather.amount;
  const f = weather.flash;
  // sky & fog: day/night, then greyed by rain, then lit by lightning
  _c.copy(RAIN_SKY).lerp(RAIN_SKY_NIGHT, nightT);
  scene.background.copy(DAY.sky).lerp(NIGHT.sky, nightT).lerp(_c, r * 0.85).lerp(FLASH, f * 0.6);
  scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, nightT).lerp(_c, r * 0.85).lerp(FLASH, f * 0.5);
  scene.fog.near = 70 - r * 35;
  scene.fog.far = 190 - r * 70;
  hemi.intensity = THREE.MathUtils.lerp(DAY.hemi, NIGHT.hemi, nightT) * (1 - r * 0.3) + f * 2.5;
  sun.intensity = THREE.MathUtils.lerp(DAY.sun, NIGHT.sun, nightT) * (1 - r * 0.65);
  sun.color.copy(DAY.sunColor).lerp(NIGHT.sunColor, nightT);
  if (nightT === lastNightT) return;
  lastNightT = nightT;
  for (const { m, day, night: n } of world.nightMats) m.emissiveIntensity = THREE.MathUtils.lerp(day, n, nightT);
  world.nightAmount = nightT;
}

// ---------------------------------------------------------------------------
// loop
// ---------------------------------------------------------------------------
const timer = new THREE.Timer();
const _origin = new THREE.Vector3();
let elapsed = 0;

function frame() {
  timer.update();
  tick(Math.min(timer.getDelta(), 1 / 20));
  requestAnimationFrame(frame);
}

function tick(dt) {
  elapsed += dt;

  if (started) {
    input.enabled = !ui.resumeOpen;
    const steps = dt > 1 / 50 ? 2 : 1;
    let impact = 0;
    for (let i = 0; i < steps; i++) {
      impact = Math.max(impact, car.update(dt / steps, input, physics, extras.ramps));
      if (car.landed > 4) sfx.land(car.landed);
      physics.step(dt / steps);
    }
    if (impact > 7) {
      shake = Math.min(0.6, impact * 0.03);
      if (!car.landed) sfx.crash(impact);
    }
    updatePickups();
    // speed feel: widen the lens when going fast
    const fov = 42 + THREE.MathUtils.clamp((Math.abs(car.speed) - 18) / 18, 0, 1) * 9;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
    updateZones(dt);
    updateCamera(dt);
    ui.setSpeed(Math.abs(car.speed) * 3.6);
    minimap.draw(car, elapsed);
  } else {
    introCamera(elapsed);
  }

  updateNight(dt);
  world.update(elapsed, dt);
  extras.update(elapsed, dt, night, elapsed - nightToggledAt);
  weather.update(elapsed, dt, started ? camTarget : _origin, started ? camera : null);
  if (started) sfx.rain(sfx.muted ? 0 : weather.amount);
  renderer.render(scene, camera);
}

// warm up: compile shaders before enabling start
renderer.compile(scene, camera);
requestAnimationFrame(frame);

const startBtn = document.getElementById('start-btn');
startBtn.disabled = false;
startBtn.textContent = isTouch ? 'Start exploring  ▶' : 'Start driving  ▶';
startBtn.addEventListener('click', () => {
  started = true;
  sfx.unlock();
  document.getElementById('intro').classList.add('fade');
  setTimeout(() => document.getElementById('intro').classList.add('hidden'), 700);
  ui.showHUD();
  snapCamera();
  // fly-in from the intro orbit
  camera.position.set(camera.position.x * 0.6, 45, camera.position.z * 0.6 + 30);
  setTimeout(() => ui.toast(isTouch ? 'Use the joystick to drive · tap Open in a ring' : 'Follow the light beams · stop in a ring to explore ✨', 3500), 700);
  canvas.focus();
});

// expose for debugging in the console
window.__game = {
  car, physics, world, ui, scene, camera, input, extras, renderer, weather,
  step: (n = 60) => { for (let i = 0; i < n; i++) tick(1 / 60); },
  start: () => startBtn.click(),
};
