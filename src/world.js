import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { profile, experience, projects, skillCubes, certifications, extracurricular } from './data.js';
import { signTexture, groundTextTexture, cubeTexture, facadeTextures, projectScreenTexture, radialTexture } from './textures.js';
import { WORLD_RADIUS } from './physics.js';
import { HUBS, EXTRA_BLOCKERS } from './layout.js';
import { beamTexture } from './textures.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.05, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}

function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent?.add(m);
  return m;
}

const box = (w, h, d, color, x, y, z, parent, opts) => mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? mat(color, opts) : color, x, y, z, parent);
const cyl = (rt, rb, h, color, x, y, z, parent, seg = 12) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'string' ? mat(color) : color, x, y, z, parent);

function signPlane(tex, w, h, x, y, z, parent, { doubleSided = false, emissive = 0.15 } = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: emissive, roughness: 0.7, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide })
  );
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
}

function groundText(text, w, h, x, z, parent, { color = '#ffffff', opacity = 0.9, rot = 0 } = {}) {
  const tex = groundTextTexture(text, { fg: color, w: 2048, h: Math.round((2048 * h) / w) });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rot;
  m.position.set(x, 0.05, z);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

// 5x7 voxel glyphs for the big name letters
const GLYPHS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
};

function voxelLetter(ch, v) {
  const rows = GLYPHS[ch];
  const geos = [];
  rows.forEach((row, r) => {
    [...row].forEach((c, col) => {
      if (c !== '#') return;
      const g = new THREE.BoxGeometry(v * 0.96, v * 0.96, v * 1.6);
      g.translate((col - 2) * v, (6 - r) * v + v / 2, 0);
      geos.push(g);
    });
  });
  return mergeGeometries(geos);
}

// ---------------------------------------------------------------------------
// layout: hubs are where roads end; zones are trigger rings
// ---------------------------------------------------------------------------

export function buildWorld(scene, physics) {
  const world = { zones: [], nightMats: [], lamps: [], hubLamps: [], updaters: [], roads: [], decor: [] };
  const root = new THREE.Group();
  scene.add(root);

  // -------------------------------------------------------------------------
  // island, sand, ocean
  // -------------------------------------------------------------------------
  const grass = new THREE.Mesh(new THREE.CircleGeometry(WORLD_RADIUS + 4, 96), mat('#86c46d'));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  root.add(grass);

  // darker grass patches
  const rand = rng(7);
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const d = 20 + rand() * 62;
    const p = new THREE.Mesh(new THREE.CircleGeometry(3 + rand() * 6, 7), mat(rand() > 0.5 ? '#79b862' : '#93cd77'));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = rand() * 6;
    p.position.set(Math.cos(a) * d, 0.006, Math.sin(a) * d);
    p.receiveShadow = true;
    root.add(p);
  }

  const sand = mesh(new THREE.CylinderGeometry(WORLD_RADIUS + 9, WORLD_RADIUS + 14, 4, 96), mat('#ecd9a8'), 0, -2.04, 0, root);
  sand.castShadow = false;

  const oceanGeo = new THREE.PlaneGeometry(800, 800, 100, 100);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, new THREE.MeshStandardMaterial({ color: '#3aa0d8', roughness: 0.25, metalness: 0.1, flatShading: true }));
  ocean.position.y = -0.9;
  ocean.receiveShadow = true;
  root.add(ocean);
  const oceanBase = Float32Array.from(oceanGeo.attributes.position.array);
  world.updaters.push((t) => {
    const pos = oceanGeo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      const x = oceanBase[i];
      const z = oceanBase[i + 2];
      pos[i + 1] = Math.sin(x * 0.08 + t * 1.1) * 0.35 + Math.cos(z * 0.1 + t * 0.9) * 0.3;
    }
    oceanGeo.attributes.position.needsUpdate = true;
  });

  // foam ring
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(WORLD_RADIUS + 12, WORLD_RADIUS + 15, 96),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = -0.55;
  root.add(foam);
  world.updaters.push((t) => {
    foam.material.opacity = 0.35 + Math.sin(t * 1.4) * 0.15;
    const s = 1 + Math.sin(t * 1.4) * 0.008;
    foam.scale.set(s, s, 1);
  });

  // -------------------------------------------------------------------------
  // plaza + roads
  // -------------------------------------------------------------------------
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(19, 64), mat('#e7e1d6'));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  root.add(plaza);
  const plazaRing = new THREE.Mesh(new THREE.RingGeometry(18.2, 19, 64), mat('#c9bfae'));
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.035;
  root.add(plazaRing);

  const roadMat = mat('#55606e', { roughness: 0.95 });
  world.wetMats = [roadMat, plaza.material];
  const dashMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 1 });
  const edgeMat = mat('#d9d2c4');
  for (const [name, [hx, hz]] of Object.entries(HUBS)) {
    const len = Math.hypot(hx, hz);
    const ang = Math.atan2(hx, hz);
    const g = new THREE.PlaneGeometry(7, len + 4);
    g.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(g, roadMat);
    road.position.set(hx / 2, 0.02, hz / 2);
    road.rotation.y = ang;
    road.receiveShadow = true;
    root.add(road);
    for (const side of [-1, 1]) {
      const eg = new THREE.PlaneGeometry(0.5, len + 4);
      eg.rotateX(-Math.PI / 2);
      const e = new THREE.Mesh(eg, edgeMat);
      e.position.set(hx / 2 + Math.cos(ang) * side * 3.75, 0.022, hz / 2 - Math.sin(ang) * side * 3.75);
      e.rotation.y = ang;
      e.receiveShadow = true;
      root.add(e);
    }
    // centre dashes
    for (let d = 21; d < len - 2; d += 4) {
      const dg = new THREE.PlaneGeometry(0.28, 1.8);
      dg.rotateX(-Math.PI / 2);
      const dash = new THREE.Mesh(dg, dashMat);
      dash.position.set((hx / len) * d, 0.025, (hz / len) * d);
      dash.rotation.y = ang;
      root.add(dash);
    }
    world.roads.push({ name, x1: 0, z1: 0, x2: hx, z2: hz });
  }
  // wayfinding labels painted near each road start
  const labels = {
    education: 'EDUCATION',
    experience: 'EXPERIENCE',
    skills: 'SKILLS',
    projects: 'PROJECTS',
    certs: 'CERTIFICATES',
    contact: 'CONTACT',
  };
  for (const [name, [hx, hz]] of Object.entries(HUBS)) {
    const len = Math.hypot(hx, hz);
    const d = 25;
    groundText(labels[name], 9, 1.3, (hx / len) * d, (hz / len) * d, root, { opacity: 0.85 });
  }

  // -------------------------------------------------------------------------
  // zone trigger rings
  // -------------------------------------------------------------------------
  const iconGeo = new THREE.OctahedronGeometry(0.7, 0);
  const beaconTex = beamTexture();
  function addZone(z) {
    const g = new THREE.Group();
    g.position.set(z.x, 0, z.z);
    const ringMat = new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.85, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.35, z.r, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    const discMat = new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.12, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(z.r - 0.35, 64), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.055;
    const icon = new THREE.Mesh(iconGeo, new THREE.MeshStandardMaterial({ color: z.color, emissive: z.color, emissiveIntensity: 0.6, flatShading: true }));
    icon.position.y = 3;
    icon.castShadow = true;
    // beam of light
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(z.r - 0.4, z.r - 0.4, 2.2, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 1.1;
    // tall beacon, visible from far away until the zone is visited
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 46, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: z.color, map: beaconTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })
    );
    pillar.position.y = 23;
    g.add(ring, disc, icon, beam, pillar);
    root.add(g);
    z.group = g;
    z.active = 0;
    world.zones.push(z);
    const phase = Math.random() * 6;
    world.updaters.push((t) => {
      icon.position.y = 3 + Math.sin(t * 2 + phase) * 0.35 + z.active * 0.6;
      icon.rotation.y = t * 1.5 + phase;
      const s = 1 + z.active * 0.08 + Math.sin(t * 3 + phase) * 0.02;
      ring.scale.set(s, s, 1);
      discMat.opacity = 0.12 + z.active * 0.2;
      beam.material.opacity = 0.08 + z.active * 0.14;
      beam.scale.y = 1 + z.active * 0.6;
      beam.position.y = 1.1 * beam.scale.y;
      // fade the beacon when the car is close so it never blocks the view
      const cp = world.carPos;
      const near = cp ? Math.min(1, Math.max(0, (Math.hypot(cp.x - z.x, cp.z - z.z) - 6) / 18)) : 1;
      const pt = z.visited ? 0 : 0.45 * near;
      pillar.material.opacity += (pt - pillar.material.opacity) * 0.05;
      pillar.visible = pillar.material.opacity > 0.01;
    });
  }

  // -------------------------------------------------------------------------
  // lamps (glow at night)
  // -------------------------------------------------------------------------
  // hub lamps are built (with the street lights) in extras.js
  function lamp(x, z, withLight = true) {
    world.hubLamps.push({ x, z, light: withLight });
  }

  // -------------------------------------------------------------------------
  // spawn plaza: big voxel name + welcome board
  // -------------------------------------------------------------------------
  const nameStr = profile.name.toUpperCase();
  const v = 0.62;
  const letterW = v * 6.2;
  const nameColors = ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#06b6d4', null, '#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#ec4899'];
  const startX = -((nameStr.length - 1) * letterW) / 2;
  world.letters = [];
  [...nameStr].forEach((ch, i) => {
    if (!GLYPHS[ch]) return;
    const m = new THREE.Mesh(voxelLetter(ch, v), mat(nameColors[i % nameColors.length] || '#ffffff', { roughness: 0.5 }));
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.set(startX + i * letterW, 0, -5);
    root.add(m);
    world.letters.push(physics.addBody(m, { r: 1.45, h: 4.4, mass: 2.2, mode: 'yaw', groundY: 0, sleeping: true }));
  });
  groundText(profile.role.toUpperCase(), 22, 2.1, 0, 0.6, root, { color: '#334155', opacity: 0.85 });
  groundText(profile.stack, 14, 1.1, 0, 2.9, root, { color: '#64748b', opacity: 0.8 });



  // -------------------------------------------------------------------------
  // EDUCATION — campus hall with columns + floating grad cap
  // -------------------------------------------------------------------------
  {
    const cx = -46;
    const cz = -54;
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    root.add(g);
    box(17, 0.5, 12, '#d6cfc2', 0, 0.25, 0, g);
    box(16, 0.5, 11, '#e2dccf', 0, 0.75, 0.3, g);
    box(14, 6, 8, '#f3e7cf', 0, 4, -0.5, g);
    // roof prism
    const shape = new THREE.Shape([new THREE.Vector2(-8, 0), new THREE.Vector2(8, 0), new THREE.Vector2(0, 3.2)]);
    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: false });
    roofGeo.translate(0, 0, -5);
    mesh(roofGeo, mat('#b45309'), 0, 7, -0.2, g);
    box(16.4, 0.4, 10.4, '#92400e', 0, 7.05, -0.2, g);
    // columns
    for (let i = 0; i < 6; i++) cyl(0.38, 0.45, 6, '#fafaf9', -6 + i * 2.4, 4, 4.2, g, 10);
    box(15, 0.5, 1.2, '#fafaf9', 0, 7.0, 4.2, g);
    // door
    box(2.4, 3.6, 0.2, '#5b3a1e', 0, 2.8, 3.55, g);
    // sign
    const tex = signTexture('EDUCATION', { bg: '#1e3a8a', fg: '#ffffff', sub: 'B.Tech · Computer Science', subFg: '#bfdbfe' });
    signPlane(tex, 7, 1.75, 0, 8.6, 5.25, g);
    // grad cap
    const cap = new THREE.Group();
    cap.position.set(0, 13.5, 0);
    g.add(cap);
    box(3.4, 0.22, 3.4, '#111827', 0, 0, 0, cap).rotation.y = Math.PI / 4;
    cyl(1.0, 1.1, 0.9, '#111827', 0, -0.5, 0, cap, 16);
    cyl(0.04, 0.04, 1.5, '#f59e0b', 1.2, -0.7, 0, cap, 4);
    mesh(new THREE.SphereGeometry(0.2, 8, 6), mat('#f59e0b'), 1.2, -1.5, 0, cap);
    world.updaters.push((t) => {
      cap.rotation.y = t * 0.6;
      cap.position.y = 13.5 + Math.sin(t * 1.3) * 0.4;
    });
    physics.addBox(cx, cz + 0.3, 17, 12);
    // a few books stacked like a little monument
    const books = new THREE.Group();
    books.position.set(cx + 10, 0, cz + 10);
    root.add(books);
    ['#dc2626', '#2563eb', '#16a34a', '#f59e0b'].forEach((c, i) => {
      const b = box(2.6 - i * 0.2, 0.5, 1.8, c, 0, 0.25 + i * 0.5, 0, books);
      b.rotation.y = (i % 2 ? 0.25 : -0.15) + i * 0.1;
    });
    physics.addCircle(cx + 10, cz + 10, 1.5);

    addZone({ id: 'education', title: 'Education', hint: 'B.Tech Computer Science', panel: 'education', x: -46, z: -38, r: 4.2, color: '#3b82f6', spawn: [-46, -30, Math.PI] });
    lamp(-53, -33);
  }

  // -------------------------------------------------------------------------
  // EXPERIENCE — three towers, growing taller along the career path
  // -------------------------------------------------------------------------
  {
    const heights = [9, 13, 18];
    const xs = [30, 45, 60];
    const cz = -59;
    experience.forEach((job, i) => {
      const h = heights[i];
      const x = xs[i];
      const floors = Math.round(h / 2.2);
      const { map, emissive } = facadeTextures('#e5e7eb', floors, 4);
      const side = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: emissive, emissiveIntensity: 0, roughness: 0.6, metalness: 0.1 });
      world.nightMats.push({ m: side, day: 0, night: 1.4 });
      const roof = mat('#9ca3af');
      const tower = new THREE.Mesh(new THREE.BoxGeometry(9, h, 9), [side, side, roof, roof, side, side]);
      tower.position.set(x, h / 2 + 0.4, cz);
      tower.castShadow = tower.receiveShadow = true;
      root.add(tower);
      box(10, 0.4, 10, '#6b7280', x, 0.2, cz, root);
      // accent band + canopy in company colour
      box(9.1, 0.5, 9.1, job.color, x, h + 0.65, cz, root);
      box(5, 0.3, 2.2, job.color, x, 3.2, cz + 5.4, root);
      box(2.6, 2.8, 0.2, '#1f2937', x, 1.8, cz + 4.55, root);
      // rooftop sign
      const sTex = signTexture(job.company, { bg: job.color, fg: '#ffffff', sub: job.role, subFg: 'rgba(255,255,255,0.9)' });
      const sign = signPlane(sTex, 8, 2, x, h + 2.6, cz + 1, root, { doubleSided: true, emissive: 0.25 });
      world.nightMats.push({ m: sign.material, day: 0.25, night: 0.9 });
      box(0.2, 1.2, 0.2, '#374151', x - 3, h + 1.2, cz + 1, root);
      box(0.2, 1.2, 0.2, '#374151', x + 3, h + 1.2, cz + 1, root);
      // facade period plaque
      const pTex = signTexture(job.period, { bg: '#0f172a', fg: '#e2e8f0', w: 1024, h: 160 });
      signPlane(pTex, 5, 0.8, x, 4.2, cz + 4.52, root);
      physics.addBox(x, cz, 10, 10);
      addZone({
        id: 'exp-' + job.id,
        title: job.company,
        hint: `${job.role} · ${job.period}`,
        panel: 'exp:' + job.id,
        x,
        z: -46,
        r: 3.6,
        color: job.color,
        spawn: [x, -38, Math.PI],
      });
    });
    // career-path chevrons
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Shape([new THREE.Vector2(0, 0.7), new THREE.Vector2(0.9, 0), new THREE.Vector2(0, -0.7), new THREE.Vector2(0.4, 0)]);
        const cg = new THREE.ShapeGeometry(s);
        cg.rotateX(-Math.PI / 2);
        const c = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));
        c.position.set(xs[i] + 5.3 + k * 1.3, 0.06, -46);
        root.add(c);
      }
    }
    groundText('CAREER PATH →', 11, 1.1, 45, -40.5, root, { color: '#1f2937', opacity: 0.55 });
    lamp(52, -38);
  }

  // -------------------------------------------------------------------------
  // SKILLS — a pyramid of knock-able tech cubes
  // -------------------------------------------------------------------------
  {
    const size = 1.8;
    const cubeGeo = new THREE.BoxGeometry(size, size, size);
    const order = [...skillCubes];
    let idx = 0;
    const baseX = 56;
    const baseZ = 10;
    world.cubes = [];
    for (let row = 0; row < 5; row++) {
      const n = 5 - row;
      for (let k = 0; k < n; k++) {
        const s = order[idx++ % order.length];
        const tex = cubeTexture(s.label, s.color, s.text);
        const m = new THREE.Mesh(cubeGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }));
        m.castShadow = m.receiveShadow = true;
        m.position.set(baseX + (k - (n - 1) / 2) * (size + 0.04), size / 2 + row * size, baseZ);
        root.add(m);
        world.cubes.push(physics.addBody(m, { r: size / 2, h: size, mass: 1, mode: 'roll', groundY: size / 2, sleeping: true }));
      }
    }
    // sign
    const sg = new THREE.Group();
    sg.position.set(56, 0, 2);
    root.add(sg);
    cyl(0.15, 0.15, 4, '#334155', -3.2, 2, 0, sg, 8);
    cyl(0.15, 0.15, 4, '#334155', 3.2, 2, 0, sg, 8);
    const tex = signTexture('SKILLS', { bg: '#0f172a', fg: '#ffffff', sub: 'Smash the stack!', subFg: '#38bdf8' });
    signPlane(tex, 7, 1.75, 0, 4.2, 0, sg, { doubleSided: true });
    physics.addCircle(52.8, 2, 0.3);
    physics.addCircle(59.2, 2, 0.3);
    addZone({ id: 'skills', title: 'Skills', hint: 'Languages, frameworks & tools', panel: 'skills', x: 44, z: 10, r: 4.2, color: '#06b6d4', spawn: [34, 10, Math.PI / 2] });
    lamp(40, 3.5);
  }

  // -------------------------------------------------------------------------
  // PROJECTS — two giant billboards
  // -------------------------------------------------------------------------
  {
    const xs = [9, 33];
    const z = 54;
    projects.forEach((p, i) => {
      const x = xs[i];
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      root.add(g);
      box(0.6, 6, 0.6, '#334155', -4.5, 3, -0.4, g);
      box(0.6, 6, 0.6, '#334155', 4.5, 3, -0.4, g);
      box(12.6, 7.8, 0.5, '#111827', 0, 8.2, -0.3, g);
      box(12.6, 0.35, 0.8, p.color, 0, 4.25, -0.2, g);
      const tex = projectScreenTexture(p);
      const screen = signPlane(tex, 12, 7.5, 0, 8.2, 0, g, { emissive: 0.35 });
      world.nightMats.push({ m: screen.material, day: 0.35, night: 1.1 });
      physics.addBox(x, z - 0.4, 12.6, 1);
      addZone({
        id: 'proj-' + p.id,
        title: p.title,
        hint: p.stack.slice(0, 4).join(' · '),
        panel: 'proj:' + p.id,
        x,
        z: z + 7,
        r: 3.8,
        color: p.color,
        spawn: [x, z + 12, Math.PI],
      });
    });
    lamp(26, 66, true);
    lamp(16, 66, false);
  }

  // -------------------------------------------------------------------------
  // CERTIFICATIONS — trophy pedestals
  // -------------------------------------------------------------------------
  {
    const items = [
      ...certifications.map((c) => ({ title: c.title, color: '#f59e0b' })),
      ...extracurricular.map((e) => ({ title: `${e.org} · ${e.role}`, color: '#a855f7', star: true })),
    ];
    const z = 57;
    const gold = mat('#fbbf24', { metalness: 0.75, roughness: 0.25 });
    const trophyGeo = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.7, 0],
        [0.7, 0.2],
        [0.2, 0.35],
        [0.15, 1.0],
        [0.7, 1.4],
        [0.85, 2.3],
        [0.75, 2.3],
        [0.6, 1.5],
        [0, 1.3],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      16
    );
    items.forEach((it, i) => {
      const x = -38 - i * 7;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      root.add(g);
      cyl(1.3, 1.5, 0.6, '#e5e7eb', 0, 0.3, 0, g, 16);
      cyl(1.0, 1.1, 2.2, '#f8fafc', 0, 1.7, 0, g, 16);
      box(2.2, 0.9, 0.1, '#0f172a', 0, 1.8, 1.06, g);
      const tex = signTexture(it.title, { bg: '#0f172a', fg: '#fde68a', w: 1024, h: 360, radius: 12 });
      signPlane(tex, 2.1, 0.74, 0, 1.8, 1.12, g);
      let award;
      if (it.star) {
        const starShape = new THREE.Shape();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 0.45 : 1.0;
          const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
          k ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        const sg = new THREE.ExtrudeGeometry(starShape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 });
        sg.center();
        award = mesh(sg, mat('#c084fc', { metalness: 0.6, roughness: 0.3, emissive: '#7e22ce', emissiveIntensity: 0.25 }), 0, 4, 0, g);
      } else {
        award = mesh(trophyGeo, gold, 0, 2.8, 0, g);
      }
      const phase = i;
      world.updaters.push((t) => {
        award.rotation.y = t * 0.9 + phase;
      });
      physics.addCircle(x, z, 1.5);
    });
    addZone({ id: 'certs', title: 'Certifications', hint: 'Certificates & extracurricular', panel: 'certs', x: -28, z: 57, r: 4.2, color: '#f59e0b', spawn: [-28, 66, Math.PI] });
    lamp(-22, 60);
  }

  // -------------------------------------------------------------------------
  // CONTACT — mailbox + signposts
  // -------------------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.position.set(-62, 0, 0);
    root.add(g);
    // mailbox
    cyl(0.18, 0.2, 2.6, '#7c5a3a', 0, 1.3, 0, g, 8);
    box(1.6, 1.1, 2.4, '#2563eb', 0, 3.0, 0, g);
    const top = mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.4, 16, 1, false, 0, Math.PI), mat('#2563eb'), 0, 3.55, 0, g);
    top.rotation.z = Math.PI / 2;
    top.rotation.y = Math.PI / 2;
    box(1.2, 0.8, 0.1, '#1e3a8a', 0, 3.1, 1.22, g);
    const flagPole = box(0.12, 1.4, 0.12, '#dc2626', 0.86, 3.6, -0.4, g);
    const flag = box(0.1, 0.5, 0.8, '#dc2626', 0.86, 4.1, -0.05, g);
    world.updaters.push((t) => {
      flag.rotation.x = Math.sin(t * 3) * 0.08;
      flagPole.rotation.x = 0;
    });
    physics.addCircle(-62, 0, 1.6);

    // signpost
    const sp = new THREE.Group();
    sp.position.set(-56, 0, -7);
    root.add(sp);
    cyl(0.18, 0.2, 6.4, '#7c5a3a', 0, 3.2, 0, sp, 8);
    const boards = [
      ['EMAIL', '#ef4444', 5.4, 0.2],
      ['LINKEDIN', '#0a66c2', 4.2, -0.25],
      ['GITHUB', '#111827', 3.0, 0.15],
    ];
    for (const [label, color, y, rot] of boards) {
      const b = new THREE.Group();
      b.position.y = y;
      b.rotation.y = rot;
      sp.add(b);
      const tex = signTexture(label, { bg: color, fg: '#ffffff', w: 768, h: 192, radius: 20 });
      box(3.2, 0.85, 0.15, color, 0.9, 0, 0, b);
      signPlane(tex, 3.1, 0.78, 0.9, 0, 0.09, b, { emissive: 0.2 });
    }
    physics.addCircle(-56, -7, 0.5);


    addZone({ id: 'contact', title: 'Contact', hint: 'Email · LinkedIn · GitHub', panel: 'contact', x: -52, z: 4, r: 4.2, color: '#ef4444', spawn: [-42, 4, -Math.PI / 2] });
    lamp(-48, -2);
  }

  // About ring on the plaza
  addZone({ id: 'about', title: 'About me', hint: profile.role, panel: 'about', x: -11, z: 9, r: 3.4, color: '#8b5cf6', spawn: [0, 14, Math.PI] });

  // -------------------------------------------------------------------------
  // nature: trees, rocks, bushes, flowers (instanced, avoiding roads & zones)
  // -------------------------------------------------------------------------
  const blockers = [
    [0, 0, 22],
    [-46, -50, 15],
    [45, -55, 22],
    [56, 9, 12],
    [21, 56, 18],
    [-48, 55, 15],
    [-28, 57, 7],
    [-60, 2, 14],
    ...EXTRA_BLOCKERS,
  ];
  const free = (x, z, pad) => {
    if (Math.hypot(x, z) > WORLD_RADIUS - 3) return false;
    for (const [bx, bz, r] of blockers) if (Math.hypot(x - bx, z - bz) < r + pad) return false;
    for (const r of world.roads) if (distToSegment(x, z, r.x1, r.z1, r.x2, r.z2) < 6 + pad) return false;
    return true;
  };

  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6);
  trunkGeo.translate(0, 0.8, 0);
  const pineGeo = mergeGeometries([
    new THREE.ConeGeometry(1.6, 2.4, 7).translate(0, 2.4, 0),
    new THREE.ConeGeometry(1.25, 2.0, 7).translate(0, 3.6, 0),
    new THREE.ConeGeometry(0.85, 1.6, 7).translate(0, 4.6, 0),
  ]);
  const roundGeo = new THREE.IcosahedronGeometry(1.7, 0).translate(0, 3, 0);
  const treeSpots = [];
  const tr = rng(42);
  let tries = 0;
  while (treeSpots.length < 150 && tries++ < 6000) {
    const a = tr() * Math.PI * 2;
    const d = 8 + Math.sqrt(tr()) * (WORLD_RADIUS - 8);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!free(x, z, 1)) continue;
    if (treeSpots.some((p) => Math.hypot(p.x - x, p.z - z) < 3.4)) continue;
    treeSpots.push({ x, z, s: 0.8 + tr() * 0.6, type: tr() > 0.45 ? 'pine' : 'round', rot: tr() * 6 });
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, mat('#7c5a3a'), treeSpots.length);
  const pines = treeSpots.filter((t) => t.type === 'pine');
  const rounds = treeSpots.filter((t) => t.type === 'round');
  const pineMesh = new THREE.InstancedMesh(pineGeo, mat('#2f8f4e'), pines.length);
  const roundMesh = new THREE.InstancedMesh(roundGeo, mat('#4caf50'), rounds.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  treeSpots.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    physics.addCircle(t.x, t.z, 0.55 * t.s);
  });
  [
    [pines, pineMesh, ['#2f8f4e', '#3a9d57', '#287a43']],
    [rounds, roundMesh, ['#4caf50', '#66bb55', '#8bc34a']],
  ].forEach(([list, im, cols]) => {
    list.forEach((t, i) => {
      dummy.position.set(t.x, 0, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, col.set(cols[i % cols.length]));
    });
  });
  for (const im of [trunks, pineMesh, roundMesh]) {
    im.castShadow = true;
    im.receiveShadow = true;
    root.add(im);
  }
  world.trees = treeSpots;

  // rocks
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rr = rng(99);
  for (let i = 0; i < 30; i++) {
    const a = rr() * Math.PI * 2;
    const d = 25 + rr() * 60;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!free(x, z, 1)) continue;
    const s = 0.5 + rr() * 1.1;
    const r = mesh(rockGeo, mat(rr() > 0.5 ? '#9ca3af' : '#a8a29e'), x, s * 0.4, z, root);
    r.scale.set(s * 1.3, s, s * 1.1);
    r.rotation.set(rr() * 3, rr() * 3, rr() * 3);
    if (s > 0.8) physics.addCircle(x, z, s * 1.1);
  }

  // bushes + flowers (no collision)
  const bushGeo = new THREE.IcosahedronGeometry(0.8, 0);
  const flowerGeo = new THREE.ConeGeometry(0.18, 0.35, 5);
  const br = rng(5);
  const bushes = [];
  const flowers = [];
  for (let i = 0; i < 500; i++) {
    const a = br() * Math.PI * 2;
    const d = 6 + br() * (WORLD_RADIUS - 6);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!free(x, z, -1.5)) continue;
    (br() > 0.6 ? bushes : flowers).push({ x, z, s: 0.6 + br() * 0.7 });
  }
  const bushMesh = new THREE.InstancedMesh(bushGeo, mat('#5aa84a'), bushes.length);
  bushes.forEach((b, i) => {
    dummy.position.set(b.x, 0.35 * b.s, b.z);
    dummy.rotation.set(br(), br(), br());
    dummy.scale.set(b.s, b.s * 0.8, b.s);
    dummy.updateMatrix();
    bushMesh.setMatrixAt(i, dummy.matrix);
  });
  bushMesh.castShadow = bushMesh.receiveShadow = true;
  root.add(bushMesh);
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, new THREE.MeshStandardMaterial({ flatShading: true }), flowers.length);
  const fCols = ['#f472b6', '#facc15', '#f87171', '#ffffff', '#a78bfa'];
  flowers.forEach((f, i) => {
    dummy.position.set(f.x, 0.17, f.z);
    dummy.rotation.set(Math.PI, 0, 0);
    dummy.scale.setScalar(f.s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    flowerMesh.setColorAt(i, col.set(fCols[i % fCols.length]));
  });
  root.add(flowerMesh);

  // -------------------------------------------------------------------------
  // clouds
  // -------------------------------------------------------------------------
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.95 });
  const cloudGeo = new THREE.IcosahedronGeometry(1, 0);
  const clouds = [];
  const cr = rng(3);
  for (let i = 0; i < 12; i++) {
    const c = new THREE.Group();
    const n = 3 + Math.floor(cr() * 3);
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(cloudGeo, cloudMat);
      const s = 2 + cr() * 2.5;
      p.scale.set(s * 1.3, s * 0.8, s);
      p.position.set(k * 2.6 - n, cr() * 1.2, cr() * 2);
      p.castShadow = true;
      c.add(p);
    }
    c.position.set(-150 + cr() * 300, 32 + cr() * 10, -150 + cr() * 300);
    root.add(c);
    clouds.push({ c, v: 1 + cr() * 1.5 });
  }
  world.clouds = clouds;
  world.cloudMat = cloudMat;
  world.updaters.push((t, dt) => {
    for (const cl of clouds) {
      cl.c.position.x += cl.v * dt;
      if (cl.c.position.x > 170) cl.c.position.x = -170;
    }
  });

  // floating glow sprites for night ambience (fireflies)
  const ffTex = radialTexture('rgba(255,240,150,1)', 'rgba(255,240,150,0)');
  const fireflies = [];
  const fr = rng(11);
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ffTex, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(0.6);
    const a = fr() * Math.PI * 2;
    const d = 10 + fr() * 70;
    s.position.set(Math.cos(a) * d, 1 + fr() * 3, Math.sin(a) * d);
    s.userData.base = s.position.clone();
    s.userData.ph = fr() * 10;
    root.add(s);
    fireflies.push(s);
  }
  world.fireflies = fireflies;
  world.updaters.push((t) => {
    for (const f of fireflies) {
      const b = f.userData.base;
      const p = f.userData.ph;
      f.position.set(b.x + Math.sin(t * 0.5 + p) * 1.5, b.y + Math.sin(t * 1.3 + p) * 0.5, b.z + Math.cos(t * 0.4 + p) * 1.5);
      f.material.opacity = world.nightAmount * (0.5 + Math.sin(t * 3 + p) * 0.5);
    }
  });
  world.nightAmount = 0;

  world.update = (t, dt) => {
    for (const u of world.updaters) u(t, dt);
  };

  return world;
}
