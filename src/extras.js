import * as THREE from 'three';
import { profile, education, skills, experience, certifications, extracurricular } from './data.js';
import { labelTexture, boardTexture, chevronTexture, bannerTexture, beamTexture, radialTexture } from './textures.js';
import { RAMPS, LIGHTHOUSE, BOARDS } from './layout.js';

// ---------------------------------------------------------------------------
// small helpers
// ---------------------------------------------------------------------------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, flatShading: true, ...o });
function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Everything added in v2: street lights, readable boards, floating labels,
 * ramps, boost pads, collectible stars, plane, lighthouse and confetti.
 */
export function buildExtras(scene, world, physics) {
  const root = new THREE.Group();
  scene.add(root);
  const ex = { lamps: [], pads: [], stars: [], ramps: RAMPS, updaters: [] };

  // =========================================================================
  // STREET LIGHTS
  // =========================================================================
  const poleMat = std('#2b3440', { metalness: 0.5, roughness: 0.4 });
  const headMat = std('#1f2937', { metalness: 0.4 });
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.17, 6, 8);
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.4, 8);
  const armGeo = new THREE.BoxGeometry(0.12, 0.12, 1.9);
  const headGeo = new THREE.BoxGeometry(0.6, 0.22, 1.0);
  const bulbGeo = new THREE.BoxGeometry(0.45, 0.06, 0.8);
  const glowTex = radialTexture('rgba(255,214,140,1)', 'rgba(255,214,140,0)');
  const poolTex = radialTexture('rgba(255,200,120,0.9)', 'rgba(255,200,120,0)');
  const poolGeo = new THREE.PlaneGeometry(10, 10);
  poolGeo.rotateX(-Math.PI / 2);

  function streetLamp(x, z, dirX, dirZ, withLight = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(dirX, dirZ); // local +Z points at the road
    root.add(g);
    add(g, baseGeo, poleMat, 0, 0.2, 0);
    add(g, poleGeo, poleMat, 0, 3, 0);
    add(g, armGeo, poleMat, 0, 5.95, 0.85);
    add(g, headGeo, headMat, 0, 5.9, 1.75);
    const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffcf7a', emissiveIntensity: 0.15 });
    const bulb = add(g, bulbGeo, bulbMat, 0, 5.77, 1.75);
    bulb.castShadow = false;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.setScalar(2.6);
    glow.position.set(0, 5.6, 1.75);
    g.add(glow);
    const pool = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    pool.position.set(0, 0.07, 2.2);
    g.add(pool);
    let light = null;
    if (withLight) {
      light = new THREE.PointLight('#ffcf80', 0, 24, 1.5);
      light.position.set(0, 5.3, 1.75);
      g.add(light);
    }
    physics.addCircle(x, z, 0.35);
    ex.lamps.push({ bulbMat, glow, pool, light, level: 0, delay: Math.hypot(x, z) / 40 });
  }

  // along every road, alternating sides
  for (const r of world.roads) {
    const len = Math.hypot(r.x2, r.z2);
    const fx = r.x2 / len;
    const fz = r.z2 / len;
    let side = 1;
    for (let d = 27; d < len - 8; d += 12) {
      const px = fz * side;
      const pz = -fx * side;
      streetLamp(fx * d + px * 5, fz * d + pz * 5, -px, -pz);
      side *= -1;
    }
  }
  // ring of lamps around the plaza, between the roads
  const roadAngles = world.roads.map((r) => Math.atan2(r.z2, r.x2)).sort((a, b) => a - b);
  roadAngles.forEach((a, i) => {
    let b = roadAngles[(i + 1) % roadAngles.length];
    if (b <= a) b += Math.PI * 2;
    const m = (a + b) / 2;
    const x = Math.cos(m) * 22;
    const z = Math.sin(m) * 22;
    // keep lamps from standing in front of an info board
    if (Object.values(BOARDS).some(([bx, bz, bw]) => Math.hypot(x - bx, z - bz) < bw / 2 + 5)) return;
    streetLamp(x, z, -Math.cos(m), -Math.sin(m), i % 2 === 0);
  });
  // lamps at the zone hubs (these cast real light)
  for (const h of world.hubLamps) {
    const d = Math.hypot(h.x, h.z) || 1;
    streetLamp(h.x, h.z, -h.x / d, -h.z / d, h.light);
  }
  world.lamps = ex.lamps.filter((l) => l.light).map((l) => l.light);

  // =========================================================================
  // FLOATING LABELS (always face the camera)
  // =========================================================================
  function floatLabel(text, color, x, y, z, w) {
    const { tex, aspect } = labelTexture(text, color);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(w, w / aspect, 1);
    s.position.set(x, y, z);
    s.renderOrder = 5;
    root.add(s);
    const ph = Math.random() * 6;
    ex.updaters.push((t) => {
      s.position.y = y + Math.sin(t * 1.4 + ph) * 0.35;
    });
    return s;
  }
  floatLabel('👋 About me', '#8b5cf6', -11, 6.4, 9, 6);
  floatLabel('🎓 Education', '#2563eb', -46, 19.5, -54, 12);
  floatLabel('💼 Experience', '#4f46e5', 45, 26, -59, 13);
  floatLabel('🧠 Skills', '#0891b2', 56, 12.5, 10, 9);
  floatLabel('🚀 Projects', '#db2777', 21, 16, 54, 12);
  floatLabel('🏆 Certifications', '#d97706', -45, 11, 54, 13);
  floatLabel('✉️ Contact', '#dc2626', -61, 7, 1, 8);

  // =========================================================================
  // INFO BOARDS (tilted back so the high camera reads them easily)
  // =========================================================================
  function board(x, z, w, spec, { tilt = 0.32, legs = 1.4, rotY = 0 } = {}) {
    const { tex, aspect } = boardTexture(spec);
    const h = w / aspect;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
    const frameMat = std('#1f2937', { metalness: 0.3 });
    const half = w / 2 - 0.6;
    // posts stop at the panel's centre and sit behind it, so they never poke through
    const postH = legs + (h / 2) * Math.cos(tilt);
    for (const sx of [-half, half]) add(g, new THREE.BoxGeometry(0.22, postH, 0.22), frameMat, sx, postH / 2, -0.48);
    const panel = new THREE.Group();
    panel.position.set(0, legs + (h / 2) * Math.cos(tilt), 0);
    panel.rotation.x = -tilt;
    g.add(panel);
    add(panel, new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.18), frameMat, 0, 0, -0.1);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22, roughness: 0.8 })
    );
    face.position.z = 0.01;
    panel.add(face);
    world.nightMats.push({ m: face.material, day: 0.22, night: 0.42 });
    physics.addBox(x, z, w + 0.4, 0.8);
    return g;
  }

  const strip = (u) => u.replace(/^https?:\/\/(www\.)?/, '');
  board(BOARDS.about[0], BOARDS.about[1], BOARDS.about[2], {
    title: `Hi, I'm ${profile.name.split(' ')[0]}!`,
    color: '#7c3aed',
    rows: [
      { main: profile.role, sub: profile.stack },
      { main: `Now at ${experience.at(-1).company}`, sub: experience.at(-1).role, right: `Since ${experience.at(-1).period.match(/\d{4}/)?.[0] || ''}` },
      { main: 'Stop in a glowing ring', sub: 'to open that part of my resume' },
    ],
  });
  board(BOARDS.education[0], BOARDS.education[1], BOARDS.education[2], {
    title: 'Education',
    color: '#1d4ed8',
    rows: education.map((e) => ({ main: e.degree, sub: `${e.school}, ${e.place.split(',')[0]}`, right: e.period.replace(/[A-Za-z]{3} /g, '') })),
  });
  board(BOARDS.skills[0], BOARDS.skills[1], BOARDS.skills[2], {
    title: 'Tech stack',
    color: '#0e7490',
    rows: Object.entries(skills).map(([g, list]) => ({ main: g, sub: list.join(' · ') })),
  });
  board(BOARDS.certs[0], BOARDS.certs[1], BOARDS.certs[2], {
    title: 'Certifications & extracurricular',
    color: '#b45309',
    rows: [
      ...certifications.map((c) => ({ main: c.title, right: 'Certified' })),
      ...extracurricular.map((e) => ({ main: `${e.org} — ${e.role}`, sub: e.points[0], right: e.period })),
    ],
  });
  const contactRows = [
    { main: profile.email, sub: 'Email', right: 'Write me' },
    { main: profile.phone, sub: 'Phone' },
    profile.linkedin && { main: strip(profile.linkedin), sub: 'LinkedIn' },
    profile.github && { main: strip(profile.github), sub: 'GitHub' },
    { main: profile.location, sub: 'Location' },
  ].filter(Boolean);
  board(BOARDS.contact[0], BOARDS.contact[1], BOARDS.contact[2], {
    title: "Let's connect",
    color: '#dc2626',
    rows: contactRows,
    footer: 'Open to full-time roles & freelance projects',
  });
  // one small board in front of each office tower
  [30, 45, 60].forEach((x, i) => {
    const j = experience[i];
    if (!j) return;
    board(
      x,
      -51.4,
      8.8,
      { title: j.company, color: j.color, rows: [{ main: j.role, sub: `${j.period} · ${j.place.split(',')[0]}` }] },
      { legs: 0.5, tilt: 0.45 }
    );
  });

  // =========================================================================
  // JUMP RAMPS
  // =========================================================================
  const rampMat = std('#f59e0b', { roughness: 0.5 });
  const rampSide = std('#334155');
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  for (const r of RAMPS) {
    const shape = new THREE.Shape([new THREE.Vector2(-r.len / 2, 0), new THREE.Vector2(r.len / 2, 0), new THREE.Vector2(r.len / 2, r.h)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: r.w, bevelEnabled: false });
    geo.translate(0, 0, -r.w / 2);
    geo.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, [rampSide, rampMat]);
    m.position.set(r.x, 0, r.z);
    m.rotation.y = r.ang;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    // hazard stripes on the slope
    const slope = Math.atan2(r.h, r.len);
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(r.w * 0.9, 0.35), stripeMat);
      const u = -r.len / 2 + (k + 1) * (r.len / 4);
      s.position.set(0, (r.h * (u + r.len / 2)) / r.len + 0.03, u);
      s.rotation.x = -Math.PI / 2 - slope;
      m.add(s);
    }
    // approach arrows on the ground
    const fx = Math.sin(r.ang);
    const fz = Math.cos(r.ang);
    const arrowShape = new THREE.Shape([new THREE.Vector2(-1.2, 0), new THREE.Vector2(0, 1.1), new THREE.Vector2(1.2, 0), new THREE.Vector2(0, 0.5)]);
    for (let k = 1; k <= 3; k++) {
      const ag = new THREE.ShapeGeometry(arrowShape);
      ag.rotateX(-Math.PI / 2);
      ag.rotateY(Math.PI);
      const a = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
      const d = r.len / 2 + k * 2.4;
      a.position.set(r.x - fx * d, 0.05, r.z - fz * d);
      a.rotation.y = r.ang;
      root.add(a);
    }
    floatLabel('JUMP!', '#f97316', r.x, 5.5, r.z, 4.5);
  }

  // =========================================================================
  // BOOST PADS (one on every road)
  // =========================================================================
  const chev = chevronTexture('#22d3ee');
  const padMat = new THREE.MeshBasicMaterial({ map: chev, transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -3 });
  for (const r of world.roads) {
    const len = Math.hypot(r.x2, r.z2);
    const d = len * 0.55;
    const fx = r.x2 / len;
    const fz = r.z2 / len;
    const g = new THREE.PlaneGeometry(4.6, 6);
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.PI);
    const pad = new THREE.Mesh(g, padMat);
    pad.position.set(fx * d, 0.045, fz * d);
    pad.rotation.y = Math.atan2(fx, fz);
    root.add(pad);
    ex.pads.push({ x: fx * d, z: fz * d, fx, fz });
  }
  chev.repeat.set(1, 2);
  ex.updaters.push((t) => {
    chev.offset.y = -t * 1.6;
  });

  // =========================================================================
  // COLLECTIBLE STARS
  // =========================================================================
  const starShape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 ? 0.32 : 0.75;
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    k ? starShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : starShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3, flatShading: true });
  const starGlow = radialTexture('rgba(253,224,71,0.9)', 'rgba(253,224,71,0)');

  const spots = [];
  for (const r of world.roads) {
    const len = Math.hypot(r.x2, r.z2);
    for (const f of [0.4, 0.74]) spots.push([(r.x2 / len) * len * f, 1.3, (r.z2 / len) * len * f]);
  }
  spots.push([6, 1.3, 6], [-6, 1.3, -12], [12, 1.3, -11], [-15, 1.3, 2]);
  for (const r of RAMPS) {
    const d = r.len / 2 + 7;
    spots.push([r.x + Math.sin(r.ang) * d, 3.3, r.z + Math.cos(r.ang) * d]);
  }
  // hidden ones near the beach: pick clear spots
  const probe = new THREE.Vector3();
  for (const a0 of [0.35, 1.9, 3.5, 5.0]) {
    for (let k = 0; k < 40; k++) {
      const a = a0 + k * 0.05;
      const x = Math.cos(a) * 79;
      const z = Math.sin(a) * 79;
      probe.set(x, 0, z);
      physics.resolveStatic(probe, 2.4);
      if (Math.hypot(probe.x - x, probe.z - z) < 0.01) {
        spots.push([x, 1.3, z]);
        break;
      }
    }
  }
  spots.forEach(([x, y, z], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = new THREE.Mesh(starGeo, starMat);
    m.castShadow = true;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: starGlow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
    glow.scale.setScalar(2.6);
    g.add(m, glow);
    root.add(g);
    ex.stars.push({ g, m, x, y, z, taken: false, ph: i * 0.7 });
  });
  ex.updaters.push((t, dt) => {
    for (const s of ex.stars) {
      if (s.taken) {
        if (s.g.visible) {
          s.g.scale.multiplyScalar(1 + dt * 6);
          s.g.position.y += dt * 6;
          if (s.g.scale.x > 2.2) s.g.visible = false;
        }
        continue;
      }
      s.m.rotation.y = t * 2.4 + s.ph;
      s.g.position.y = s.y + Math.sin(t * 2.2 + s.ph) * 0.25;
    }
  });
  ex.resetStars = () => {
    for (const s of ex.stars) {
      s.taken = false;
      s.g.visible = true;
      s.g.scale.setScalar(1);
      s.g.position.set(s.x, s.y, s.z);
    }
  };

  // =========================================================================
  // PLANE towing an "open to work" banner
  // =========================================================================
  {
    const plane = new THREE.Group();
    root.add(plane);
    const white = std('#f8fafc');
    const red = std('#ef4444');
    add(plane, new THREE.BoxGeometry(1.1, 1.1, 4.2), white, 0, 0, 0);
    add(plane, new THREE.BoxGeometry(0.9, 0.9, 1.0), red, 0, 0, 2.5);
    add(plane, new THREE.BoxGeometry(7.5, 0.16, 1.4), red, 0, 0.25, 0.4);
    add(plane, new THREE.BoxGeometry(2.8, 0.12, 0.8), red, 0, 0.2, -1.9);
    add(plane, new THREE.BoxGeometry(0.12, 1.1, 0.9), red, 0, 0.75, -1.9);
    add(plane, new THREE.BoxGeometry(0.7, 0.4, 0.9), std('#7dd3fc', { metalness: 0.6, roughness: 0.15 }), 0, 0.7, 0.9);
    const prop = add(plane, new THREE.BoxGeometry(2.4, 0.18, 0.06), std('#111827'), 0, 0, 3.05);
    // banner
    const btex = bannerTexture('OPEN TO WORK  ·  HIRE APURV');
    const bw = 16;
    const bh = 2;
    const bannerMatA = new THREE.MeshStandardMaterial({ map: btex, side: THREE.FrontSide, roughness: 0.9 });
    const bannerMatB = new THREE.MeshStandardMaterial({ map: btex, side: THREE.FrontSide, roughness: 0.9 });
    const banner = new THREE.Group();
    banner.position.set(0, -0.2, -6 - bw / 2);
    plane.add(banner);
    const geo = new THREE.PlaneGeometry(bw, bh, 16, 1);
    const sideA = new THREE.Mesh(geo, bannerMatA);
    sideA.rotation.y = Math.PI / 2;
    const sideB = new THREE.Mesh(geo, bannerMatB);
    sideB.rotation.y = -Math.PI / 2;
    banner.add(sideA, sideB);
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 6), std('#334155'));
    rope.position.set(0, -0.1, -3.2);
    plane.add(rope);
    const base = Float32Array.from(geo.attributes.position.array);
    const R = 58;
    ex.updaters.push((t) => {
      const a = t * 0.11;
      plane.position.set(Math.cos(a) * R, 21 + Math.sin(t * 0.7) * 1.2, Math.sin(a) * R);
      const dx = -Math.sin(a);
      const dz = Math.cos(a);
      plane.rotation.set(0, Math.atan2(dx, dz), 0);
      plane.rotateZ(-0.18);
      prop.rotation.z = t * 40;
      // flutter
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = base[i];
        pos[i + 2] = Math.sin(x * 0.6 + t * 6) * 0.25 * ((x + bw / 2) / bw);
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  // =========================================================================
  // LIGHTHOUSE with a rotating beam at night
  // =========================================================================
  {
    const [lx, lz] = LIGHTHOUSE;
    const g = new THREE.Group();
    g.position.set(lx, 0, lz);
    root.add(g);
    add(g, new THREE.CylinderGeometry(3, 3.4, 1, 10), std('#9ca3af'), 0, 0.5, 0);
    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const r0 = 2.2 - (i / segs) * 0.9;
      const r1 = 2.2 - ((i + 1) / segs) * 0.9;
      add(g, new THREE.CylinderGeometry(r1, r0, 2.4, 14), std(i % 2 ? '#ef4444' : '#f8fafc'), 0, 1 + i * 2.4 + 1.2, 0);
    }
    const top = 1 + segs * 2.4;
    add(g, new THREE.CylinderGeometry(1.9, 1.9, 0.3, 14), std('#1f2937'), 0, top + 0.15, 0);
    const lampMat = new THREE.MeshStandardMaterial({ color: '#fff7cc', emissive: '#ffd27a', emissiveIntensity: 0.3, transparent: true, opacity: 0.9 });
    add(g, new THREE.CylinderGeometry(1, 1, 1.6, 10), lampMat, 0, top + 1.1, 0);
    add(g, new THREE.ConeGeometry(1.4, 1.4, 10), std('#ef4444'), 0, top + 2.6, 0);
    physics.addCircle(lx, lz, 3.2);

    const lhTex = beamTexture();
    lhTex.center.set(0.5, 0.5);
    lhTex.rotation = Math.PI; // bright at the lamp, fading outward
    const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3c4', map: lhTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pivot = new THREE.Group();
    pivot.position.y = top + 1.1;
    g.add(pivot);
    for (const s of [1, -1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 40, 20, 1, true), beamMat);
      cone.rotation.z = (s * Math.PI) / 2;
      cone.position.x = s * 20;
      pivot.add(cone);
    }
    ex.updaters.push((t) => {
      pivot.rotation.y = t * 0.8;
      const n = world.nightAmount || 0;
      beamMat.opacity = n * 0.4;
      lampMat.emissiveIntensity = 0.3 + n * 3;
    });
  }

  // =========================================================================
  // CONFETTI / SPARKLES (one instanced pool)
  // =========================================================================
  const COUNT = 320;
  const confGeo = new THREE.PlaneGeometry(0.28, 0.42);
  const conf = new THREE.InstancedMesh(confGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), COUNT);
  conf.frustumCulled = false;
  root.add(conf);
  const parts = Array.from({ length: COUNT }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3() }));
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  dummy.scale.setScalar(0);
  dummy.updateMatrix();
  for (let i = 0; i < COUNT; i++) {
    conf.setMatrixAt(i, dummy.matrix);
    conf.setColorAt(i, col.set('#ffffff'));
  }
  let next = 0;
  ex.burst = (x, y, z, { n = 120, colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'], speed = 9, up = 10 } = {}) => {
    for (let k = 0; k < n; k++) {
      const i = next++ % COUNT;
      const q = parts[i];
      q.life = 1.6 + Math.random() * 0.8;
      q.p.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      q.v.set(Math.cos(a) * s, up * (0.5 + Math.random() * 0.7), Math.sin(a) * s);
      q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      q.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      conf.setColorAt(i, col.set(colors[k % colors.length]));
    }
    conf.instanceColor.needsUpdate = true;
  };
  ex.updaters.push((t, dt) => {
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      const q = parts[i];
      if (q.life <= 0) continue;
      any = true;
      q.life -= dt;
      q.v.y -= 14 * dt;
      q.v.multiplyScalar(Math.exp(-1.2 * dt));
      q.p.addScaledVector(q.v, dt);
      if (q.p.y < 0.05) {
        q.p.y = 0.05;
        q.v.set(0, 0, 0);
      }
      q.r.x += q.w.x * dt;
      q.r.y += q.w.y * dt;
      q.r.z += q.w.z * dt;
      dummy.position.copy(q.p);
      dummy.rotation.copy(q.r);
      dummy.scale.setScalar(q.life > 0 ? Math.min(1, q.life * 2) : 0);
      dummy.updateMatrix();
      conf.setMatrixAt(i, dummy.matrix);
    }
    if (any) conf.instanceMatrix.needsUpdate = true;
  });

  // =========================================================================
  // per-frame: lamps switch on one after another, outward from the plaza
  // =========================================================================
  ex.update = (t, dt, night, sinceToggle) => {
    for (const l of ex.lamps) {
      const target = night && sinceToggle > l.delay ? 1 : 0;
      if (l.level === target) continue;
      l.level += (target - l.level) * Math.min(1, dt * 7);
      if (Math.abs(l.level - target) < 0.01) l.level = target;
      l.bulbMat.emissiveIntensity = 0.15 + l.level * 4;
      l.glow.material.opacity = l.level * 0.9;
      l.pool.material.opacity = l.level * 0.5;
      if (l.light) l.light.intensity = l.level * 70;
    }
    for (const u of ex.updaters) u(t, dt);
  };

  return ex;
}

/** Ground height under (x, z) from the ramps. */
export function groundHeight(ramps, x, z) {
  let h = 0;
  for (const r of ramps) {
    const fx = Math.sin(r.ang);
    const fz = Math.cos(r.ang);
    const dx = x - r.x;
    const dz = z - r.z;
    const u = dx * fx + dz * fz + r.len / 2;
    const v = dx * fz - dz * fx;
    if (u >= 0 && u <= r.len && Math.abs(v) <= r.w / 2) h = Math.max(h, (r.h * u) / r.len);
  }
  return h;
}

/** Slope of the ramp under the car along its heading (for body pitch). */
export function rampSlope(ramps, x, z, heading) {
  for (const r of ramps) {
    const fx = Math.sin(r.ang);
    const fz = Math.cos(r.ang);
    const dx = x - r.x;
    const dz = z - r.z;
    const u = dx * fx + dz * fz + r.len / 2;
    const v = dx * fz - dz * fx;
    if (u >= 0 && u <= r.len && Math.abs(v) <= r.w / 2) {
      const along = Math.sin(heading) * fx + Math.cos(heading) * fz;
      return (r.h / r.len) * along;
    }
  }
  return 0;
}

