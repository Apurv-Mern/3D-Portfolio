import * as THREE from 'three';
import { radialTexture } from './textures.js';
import { groundHeight, rampSlope } from './extras.js';

export const PAINTS = [
  { name: 'Racing Red', color: '#e11d2e', stripe: '#ffffff', glow: '#22d3ee' },
  { name: 'Electric Blue', color: '#1d4ed8', stripe: '#ffffff', glow: '#38bdf8' },
  { name: 'Sunburst Yellow', color: '#facc15', stripe: '#111827', glow: '#f97316' },
  { name: 'Midnight Black', color: '#16181d', stripe: '#ef4444', glow: '#ef4444' },
  { name: 'Pearl White', color: '#f1f5f9', stripe: '#111827', glow: '#a78bfa' },
  { name: 'Lime Green', color: '#65a30d', stripe: '#111827', glow: '#a3e635' },
  { name: 'Hot Pink', color: '#db2777', stripe: '#ffffff', glow: '#f472b6' },
];

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, flatShading: true, ...opts });

export class Car {
  constructor(scene) {
    this.scene = scene;
    this.pos = new THREE.Vector3(0, 0, 14);
    this.vel = new THREE.Vector3();
    this.heading = Math.PI; // facing -Z (north)
    this.steerVis = 0;
    this.speed = 0; // signed forward speed
    this.radius = 1.6;
    this.braking = false;
    this.drifting = false;
    this.y = 0;
    this.vy = 0;
    this.groundVy = 0;
    this.groundY = 0;
    this.air = false;
    this.turbo = 0;

    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    this.body = new THREE.Group();
    this.group.add(this.body);
    this.build();
    scene.add(this.group);

    this.initSmoke();
    let saved = 0;
    try {
      saved = +localStorage.getItem('ag-paint') || 0;
    } catch {}
    this.setPaint(saved);
    this.sync();
  }

  build() {
    const add = (geo, m, x, y, z, parent = this.body) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // ---- paint & trim materials (paint colour can be switched) ----
    this.paint = new THREE.MeshStandardMaterial({ color: '#e11d2e', roughness: 0.28, metalness: 0.45 });
    this.stripe = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.2 });
    const trim = mat('#111827', { roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: '#0f1b2d', roughness: 0.08, metalness: 0.9 });
    const chrome = mat('#d1d5db', { metalness: 0.9, roughness: 0.2 });

    // ---- body: a side profile with wheel arches, extruded and bevelled ----
    const pts = [[-2.2, 0.34]];
    const arch = (c) => {
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI - (k / 8) * Math.PI;
        pts.push([c + Math.cos(a) * 0.62, 0.42 + Math.sin(a) * 0.62]);
      }
    };
    arch(-1.35);
    pts.push([-0.7, 0.3], [0.7, 0.3]);
    arch(1.35);
    pts.push([2.2, 0.32], [2.33, 0.52], [2.1, 0.76], [1.05, 0.98], [0.35, 1.46], [-0.55, 1.43], [-1.35, 0.98], [-1.95, 0.9], [-2.28, 0.8]);
    const shape = new THREE.Shape(pts.map(([u, y]) => new THREE.Vector2(u, y)));
    const W = 1.84;
    const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 3, curveSegments: 8 });
    bodyGeo.translate(0, 0, -W / 2);
    bodyGeo.rotateY(-Math.PI / 2);
    add(bodyGeo, this.paint, 0, 0, 0);

    // side windows: the greenhouse shape, a hair wider than the body
    const gh = new THREE.Shape([new THREE.Vector2(-1.22, 1.0), new THREE.Vector2(-0.55, 1.36), new THREE.Vector2(0.32, 1.39), new THREE.Vector2(0.95, 1.01)]);
    const ghGeo = new THREE.ExtrudeGeometry(gh, { depth: W + 0.18, bevelEnabled: false });
    ghGeo.translate(0, 0, -(W + 0.18) / 2);
    ghGeo.rotateY(-Math.PI / 2);
    add(ghGeo, glass, 0, 0, 0).castShadow = false;
    // B-pillar
    add(new THREE.BoxGeometry(W + 0.2, 0.36, 0.1), trim, 0, 1.2, -0.15);

    // flat pieces laid along a profile segment (windshield, stripes…)
    const onSegment = (p1, p2, width, thick, m, lift = 0.02) => {
      const dz = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      let a = Math.atan2(-dy, dz);
      if (Math.cos(a) < 0) a += Math.PI;
      const len = Math.hypot(dz, dy);
      const mesh = add(new THREE.BoxGeometry(width, thick, len), m, 0, 0, 0);
      mesh.rotation.x = a;
      mesh.position.set(0, (p1[1] + p2[1]) / 2 + Math.cos(a) * lift, (p1[0] + p2[0]) / 2 + Math.sin(a) * lift);
      return mesh;
    };
    onSegment([1.0, 1.01], [0.4, 1.42], 1.62, 0.02, glass, 0.06).castShadow = false; // windshield
    onSegment([-1.3, 1.01], [-0.6, 1.39], 1.5, 0.02, glass, 0.06).castShadow = false; // rear window
    // racing stripes: hood, roof, trunk
    for (const sx of [-0.2, 0.2]) {
      for (const [a, b] of [
        [[2.08, 0.77], [1.1, 0.98]],
        [[0.32, 1.47], [-0.52, 1.44]],
        [[-1.38, 0.99], [-1.93, 0.91]],
      ]) {
        onSegment(a, b, 0.22, 0.02, this.stripe, 0.08).position.x = sx;
      }
    }

    // spoiler
    add(new THREE.BoxGeometry(2.0, 0.07, 0.48), trim, 0, 1.27, -2.0);
    add(new THREE.BoxGeometry(0.08, 0.1, 0.5), this.paint, 1.0, 1.29, -2.0);
    add(new THREE.BoxGeometry(0.08, 0.1, 0.5), this.paint, -1.0, 1.29, -2.0);
    for (const sx of [-0.6, 0.6]) add(new THREE.BoxGeometry(0.07, 0.36, 0.14), trim, sx, 1.07, -1.95);
    // grille, splitter, diffuser
    add(new THREE.BoxGeometry(1.3, 0.16, 0.08), trim, 0, 0.42, 2.35);
    add(new THREE.BoxGeometry(2.0, 0.06, 0.3), trim, 0, 0.28, 2.2);
    add(new THREE.BoxGeometry(1.6, 0.14, 0.12), trim, 0, 0.36, -2.3);
    // exhausts
    const pipe = new THREE.CylinderGeometry(0.085, 0.085, 0.24, 10);
    pipe.rotateX(Math.PI / 2);
    for (const sx of [-0.42, 0.42]) add(pipe, chrome, sx, 0.4, -2.36);
    // mirrors
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.22, 0.12, 0.2), this.paint, sx * 1.06, 1.08, 0.82);

    // ---- lights ----
    this.headMat = new THREE.MeshStandardMaterial({ color: '#fff8d6', emissive: '#fff3b0', emissiveIntensity: 0.6 });
    this.tailMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ff2020', emissiveIntensity: 0.4 });
    for (const sx of [-0.62, 0.62]) {
      const h = add(new THREE.BoxGeometry(0.55, 0.11, 0.16), this.headMat, sx, 0.64, 2.2);
      h.rotation.x = 0.7;
      h.rotation.y = sx > 0 ? 0.25 : -0.25;
    }
    add(new THREE.BoxGeometry(1.86, 0.09, 0.06), this.tailMat, 0, 0.7, -2.31); // light bar

    this.headlights = [];
    for (const sx of [-0.62, 0.62]) {
      const s = new THREE.SpotLight('#fff2c4', 0, 38, 0.55, 0.5, 1.2);
      s.position.set(sx, 0.7, 2.2);
      s.target.position.set(sx * 2, 0, 12);
      this.group.add(s, s.target);
      this.headlights.push(s);
    }

    // ---- wheels ----
    const tire = mat('#0b0f17', { roughness: 0.9 });
    const rim = mat('#e5e7eb', { metalness: 0.85, roughness: 0.2 });
    const caliper = mat('#facc15');
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.42, 20);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.44, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.46, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.45, 0.07, 0.52);
    this.wheels = [];
    for (const [x, z, front] of [
      [0.98, 1.35, true],
      [-0.98, 1.35, true],
      [0.98, -1.35, false],
      [-0.98, -1.35, false],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.48, z);
      const spin = new THREE.Group();
      pivot.add(spin);
      const t = new THREE.Mesh(wheelGeo, tire);
      t.castShadow = true;
      spin.add(t, new THREE.Mesh(rimGeo, rim), new THREE.Mesh(hubGeo, trim));
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Mesh(spokeGeo, trim);
        sp.rotation.x = (k / 5) * Math.PI;
        sp.scale.set(1, 1, 0.9);
        spin.add(sp);
      }
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.3), caliper);
      cal.position.set(x > 0 ? -0.05 : 0.05, 0.12, 0.12);
      pivot.add(cal);
      this.group.add(pivot);
      this.wheels.push({ pivot, spin, front });
    }

    // ---- soft shadow + neon underglow ----
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.6),
      new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.45)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.03;
    this.group.add(blob);
    this.blob = blob;
    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.4),
      new THREE.MeshBasicMaterial({ map: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color: '#22d3ee', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = 0.05;
    blob.add(this.glow);
    this.glow.rotation.x = 0;
    this.glow.position.set(0, 0, 0.01);
  }

  /** Apply one of PAINTS by index. */
  setPaint(i) {
    const p = PAINTS[((i % PAINTS.length) + PAINTS.length) % PAINTS.length];
    this.paintIndex = PAINTS.indexOf(p);
    this.paint.color.set(p.color);
    this.stripe.color.set(p.stripe);
    this.glow.material.color.set(p.glow);
    return p;
  }

  initSmoke() {
    const tex = radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
    this.smoke = [];
    for (let i = 0; i < 60; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      this.scene.add(s);
      this.smoke.push({ s, life: 0, vy: 0 });
    }
    this.smokeIdx = 0;
    this.smokeTimer = 0;
  }

  puff(x, z, size = 1) {
    const p = this.smoke[this.smokeIdx++ % this.smoke.length];
    p.life = 1;
    p.size = size;
    p.vy = 0.8 + Math.random() * 0.6;
    p.s.position.set(x + (Math.random() - 0.5) * 0.4, 0.4, z + (Math.random() - 0.5) * 0.4);
    p.s.visible = true;
  }

  clearAir() {
    this.y = this.vy = this.groundVy = this.groundY = this.turbo = 0;
    this.air = false;
  }

  reset() {
    this.clearAir();
    this.pos.set(0, 0, 14);
    this.vel.set(0, 0, 0);
    this.heading = Math.PI;
    this.speed = 0;
  }

  teleport(x, z, heading) {
    this.clearAir();
    this.pos.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this.speed = 0;
  }

  update(dt, input, physics, ramps = []) {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);

    let fwd = this.vel.x * fx + this.vel.z * fz;
    let lat = this.vel.x * rx + this.vel.z * rz;

    const throttle = this.air ? 0 : input.throttle;
    const boost = input.boost;
    const hand = input.handbrake && !this.air;
    this.turbo = Math.max(0, this.turbo - dt);
    const maxF = this.turbo > 0 ? 38 : boost ? 30 : 21;
    if (this.turbo > 0 && fwd > 0) fwd += 50 * dt;
    const maxR = 9;
    this.braking = false;

    if (throttle > 0) {
      if (fwd < -0.5) {
        fwd += 40 * dt;
        this.braking = true;
      } else fwd += (boost ? 26 : 17) * throttle * dt;
    } else if (throttle < 0) {
      if (fwd > 0.5) {
        fwd -= 40 * dt;
        this.braking = true;
      } else fwd += 14 * throttle * dt;
    } else if (!this.air) {
      fwd *= Math.exp(-0.9 * dt);
      if (Math.abs(fwd) < 0.05) fwd = 0;
    }
    if (hand) {
      fwd *= Math.exp(-1.6 * dt);
      this.braking = true;
    }
    if (fwd > maxF) fwd += (maxF - fwd) * Math.min(1, 3 * dt);
    if (fwd < -maxR) fwd = -maxR;

    // lateral grip — weak grip while handbraking makes the car drift
    const grip = this.air ? 0.3 : hand ? 1.6 : 9;
    lat *= Math.exp(-grip * dt);

    // steering
    const target = input.steer;
    this.steerVis += (target - this.steerVis) * Math.min(1, 10 * dt);
    const speedFactor = Math.max(-1, Math.min(1, fwd / 5));
    const highSpeedDamp = 1 - 0.45 * Math.min(1, Math.abs(fwd) / maxF);
    const turnRate = this.steerVis * 2.6 * speedFactor * highSpeedDamp * (hand ? 1.35 : 1) * (this.air ? 0.35 : 1);
    this.heading += turnRate * dt;

    const nfx = Math.sin(this.heading);
    const nfz = Math.cos(this.heading);
    const nrx = Math.cos(this.heading);
    const nrz = -Math.sin(this.heading);
    this.vel.x = nfx * fwd + nrx * lat;
    this.vel.z = nfz * fwd + nrz * lat;

    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;

    // static collisions — bounce off with some speed loss
    const hit = physics.resolveStatic(this.pos, this.radius);
    let impact = 0;
    if (hit) {
      const vn = this.vel.x * hit.nx + this.vel.z * hit.nz;
      if (vn < 0) {
        this.vel.x -= 1.3 * vn * hit.nx;
        this.vel.z -= 1.3 * vn * hit.nz;
        this.vel.multiplyScalar(0.8);
        impact = -vn;
      }
    }
    impact = Math.max(impact, physics.collideCar(this, this.radius));

    // vertical: ramps launch the car, gravity brings it back
    const g = groundHeight(ramps, this.pos.x, this.pos.z);
    this.groundY = g;
    this.landed = 0;
    if (this.air) {
      this.vy -= 32 * dt;
      this.y += this.vy * dt;
      if (this.y <= g) {
        this.landed = -this.vy;
        this.y = g;
        this.vy = 0;
        this.air = false;
      }
    } else if (g < this.y - 0.25) {
      this.air = true;
      this.vy = Math.max(0, this.groundVy) * 1.1 + 1.5;
    } else {
      const ny = g > this.y ? this.y + (g - this.y) * Math.min(1, 25 * dt) : g;
      this.groundVy = (ny - this.y) / dt;
      this.y = ny;
    }
    if (this.landed > 6) {
      for (let k = 0; k < 6; k++) this.puff(this.pos.x + (Math.random() - 0.5) * 3, this.pos.z + (Math.random() - 0.5) * 3, 1.6);
      impact = Math.max(impact, this.landed);
    }
    const slope = this.air ? Math.atan2(this.vy, Math.max(6, Math.abs(fwd))) * 0.6 : Math.atan(rampSlope(ramps, this.pos.x, this.pos.z, this.heading));
    this.pitch = (this.pitch || 0) + (-slope - (this.pitch || 0)) * Math.min(1, 12 * dt);

    this.speed = this.vel.x * nfx + this.vel.z * nfz;
    this.drifting = Math.abs(lat) > 3.5 && Math.abs(this.speed) > 4;
    this.animate(dt, throttle, lat);
    this.sync();
    return impact;
  }

  animate(dt, throttle, lat) {
    // wheels
    for (const w of this.wheels) {
      w.spin.rotation.x += (this.speed * dt) / 0.46;
      if (w.front) w.pivot.rotation.y = this.steerVis * 0.5;
    }
    // body lean
    const rollTarget = THREE.MathUtils.clamp(-this.steerVis * this.speed * 0.006 + lat * 0.012, -0.12, 0.12);
    const pitchTarget = THREE.MathUtils.clamp(-throttle * 0.04 + (this.braking ? 0.05 : 0), -0.06, 0.06);
    this.body.rotation.z += (rollTarget - this.body.rotation.z) * Math.min(1, 6 * dt);
    this.body.rotation.x += (pitchTarget - this.body.rotation.x) * Math.min(1, 6 * dt);
    this.body.position.y = Math.sin(performance.now() * 0.02) * 0.012 * Math.min(1, Math.abs(this.speed) / 5);

    this.tailMat.emissiveIntensity = this.braking || this.speed < -0.5 ? 2.2 : this.night ? 0.9 : 0.4;

    // smoke while drifting / launching
    this.smokeTimer -= dt;
    const launching = (throttle > 0 && this.speed > 0 && this.speed < 7) || this.turbo > 0;
    if ((this.drifting || launching) && !this.air && this.smokeTimer <= 0) {
      this.smokeTimer = 0.03;
      const bx = this.pos.x - Math.sin(this.heading) * 1.4;
      const bz = this.pos.z - Math.cos(this.heading) * 1.4;
      const ox = Math.cos(this.heading) * 0.95;
      const oz = -Math.sin(this.heading) * 0.95;
      this.puff(bx + ox, bz + oz, this.drifting ? 1.4 : 0.8);
      this.puff(bx - ox, bz - oz, this.drifting ? 1.4 : 0.8);
    }
    for (const p of this.smoke) {
      if (p.life <= 0) continue;
      p.life -= dt * 1.1;
      p.s.position.y += p.vy * dt;
      const sc = (1.5 - p.life) * 1.6 * p.size;
      p.s.scale.set(sc, sc, sc);
      p.s.material.opacity = Math.max(0, p.life) * 0.55;
      if (p.life <= 0) p.s.visible = false;
    }
  }

  setNight(on) {
    this.night = on;
    this.headMat.emissiveIntensity = on ? 3 : 0.6;
    this.glow.material.opacity = on ? 0.85 : 0.25;
    for (const h of this.headlights) h.intensity = on ? 160 : 0;
  }

  sync() {
    this.group.position.set(this.pos.x, this.y, this.pos.z);
    this.group.rotation.y = this.heading;
    this.group.rotation.x = this.pitch || 0;
    this.blob.position.y = this.groundY - this.y + 0.03;
    const s = Math.max(0.4, 1 - (this.y - this.groundY) * 0.12);
    this.blob.scale.set(s, s, 1);
  }
}
