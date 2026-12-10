import * as THREE from 'three';
import { radialTexture } from './textures.js';

// Rain mode: dark storm clouds gather over the car and pour rain, the island's
// own clouds darken and rain too, plus splashes, puddles, wet roads and lightning.

const WHITE = new THREE.Color('#ffffff');
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();
const AREA = 64; // side of the rain box around the player
const TOP = 26;
const COL_H = 22; // height of a cloud's rain column (scaled per cloud)

function rainLines(count, spawn) {
  const pos = new Float32Array(count * 6);
  const drops = [];
  for (let i = 0; i < count; i++) {
    const d = spawn({});
    d.y = Math.random() * d.top;
    d.v = 26 + Math.random() * 12;
    drops.push(d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return { geo, pos, drops };
}

export class Weather {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.rain = false;
    this.amount = 0; // 0..1, eased
    this.flash = 0; // lightning brightness, read by main.js
    this.nextStrike = 4;
    this.onThunder = null;

    const lineMat = new THREE.LineBasicMaterial({ color: '#c3d8ef', transparent: true, opacity: 0.55, depthWrite: false });
    this.lineMat = lineMat;

    // --- rain around the player -------------------------------------------
    this.center = new THREE.Vector3();
    const near = rainLines(3200, (d) => {
      d.x = (Math.random() - 0.5) * AREA;
      d.z = (Math.random() - 0.5) * AREA;
      d.top = TOP;
      return d;
    });
    this.near = near;
    this.nearLines = new THREE.LineSegments(near.geo, lineMat);
    this.nearLines.frustumCulled = false;
    this.nearLines.visible = false;
    scene.add(this.nearLines);

    // --- one shared rain column, drawn under every cloud -------------------
    const col = rainLines(260, (d) => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 6;
      d.x = Math.cos(a) * r * 1.4;
      d.z = Math.sin(a) * r;
      d.top = COL_H;
      return d;
    });
    this.col = col;
    const colMat = lineMat.clone();
    colMat.opacity = 0.45;
    this.colMat = colMat;
    this.columns = [];
    const addColumn = (cloud) => {
      const m = new THREE.LineSegments(col.geo, colMat);
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
      this.columns.push({ m, cloud });
    };

    // --- storm clouds that gather around the car ---------------------------
    this.storm = [];
    const cloudGeo = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const m = new THREE.MeshStandardMaterial({ color: '#59616e', flatShading: true, roughness: 1, transparent: true, opacity: 0 });
      const n = 4 + (i % 3);
      for (let k = 0; k < n; k++) {
        const p = new THREE.Mesh(cloudGeo, m);
        const s = 2.4 + Math.random() * 2.4;
        p.scale.set(s * 1.4, s * 0.75, s);
        p.position.set(k * 2.7 - n * 1.3, Math.random() * 1.2, (Math.random() - 0.5) * 2.5);
        p.castShadow = true;
        g.add(p);
      }
      g.visible = false;
      scene.add(g);
      // spread over the top and sides of the view (the camera sits to the south)
      const ang = -Math.PI * 0.1 - (i / 6) * Math.PI * 0.8;
      // sx: where along the top edge of the screen this cloud hangs (-1 left … 1 right)
      const st = { g, m, ang, r: 18, sx: -0.92 + (i / 6) * 1.84, sy: 1.0 + (i % 2) * 0.07, y: 13 + (i % 3) * 1.2, ph: Math.random() * 6 };
      this.storm.push(st);
      addColumn({ group: g, get y() { return g.position.y; } });
    }
    for (const cl of world.clouds || []) addColumn({ group: cl.c, get y() { return cl.c.position.y; } });

    // --- splashes ------------------------------------------------------------
    const ringGeo = new THREE.RingGeometry(0.08, 0.16, 14);
    ringGeo.rotateX(-Math.PI / 2);
    this.splashes = [];
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e0ecff', transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      scene.add(m);
      this.splashes.push({ m, life: 0 });
    }
    this.splashIdx = 0;

    // --- puddles on the roads and plaza -------------------------------------
    this.puddleMat = new THREE.MeshBasicMaterial({ color: '#9fb0c4', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const puddleGeo = new THREE.CircleGeometry(1, 18);
    puddleGeo.rotateX(-Math.PI / 2);
    let seed = 17;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const spots = [];
    for (const r of world.roads || []) {
      const len = Math.hypot(r.x2, r.z2);
      for (let k = 0; k < 3; k++) {
        const d = 22 + rnd() * (len - 26);
        const off = (rnd() - 0.5) * 4;
        spots.push([(r.x2 / len) * d + (r.z2 / len) * off, (r.z2 / len) * d - (r.x2 / len) * off]);
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = rnd() * Math.PI * 2;
      const d = 6 + rnd() * 11;
      spots.push([Math.cos(a) * d, Math.sin(a) * d + 3]);
    }
    for (const [x, z] of spots) {
      const p = new THREE.Mesh(puddleGeo, this.puddleMat);
      p.position.set(x, 0.06, z);
      p.scale.set(1.2 + rnd() * 1.6, 1, 0.8 + rnd() * 1.1);
      p.rotation.y = rnd() * Math.PI;
      p.receiveShadow = true;
      scene.add(p);
    }

    // --- lightning bolt ------------------------------------------------------
    this.boltMat = new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.bolt = null;
    this.boltGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture('rgba(220,235,255,1)', 'rgba(220,235,255,0)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.boltGlow.scale.setScalar(26);
    scene.add(this.boltGlow);
    this.boltLife = 0;
  }

  setRain(on) {
    this.rain = on;
    if (on) this.nextStrike = 3 + Math.random() * 3;
  }

  splash(x, z) {
    const s = this.splashes[this.splashIdx++ % this.splashes.length];
    s.life = 1;
    s.m.position.set(x, 0.07, z);
    s.m.visible = true;
  }

  strike() {
    const st = this.storm[Math.floor(Math.random() * this.storm.length)];
    const top = st.g.position.clone();
    top.y -= 1;
    const pts = [top];
    const steps = 9;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      pts.push(new THREE.Vector3(top.x + (Math.random() - 0.5) * 3.5 * (1 - k * 0.3), top.y * (1 - k), top.z + (Math.random() - 0.5) * 3.5));
    }
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    if (this.bolt) {
      this.scene.remove(this.bolt);
      this.bolt.geometry.dispose();
    }
    this.bolt = new THREE.Mesh(new THREE.TubeGeometry(path, steps * 4, 0.13, 4, false), this.boltMat);
    this.scene.add(this.bolt);
    this.boltGlow.position.copy(top);
    this.boltLife = 0.45;
    this.flash = 1;
    const ground = pts[pts.length - 1];
    for (let k = 0; k < 6; k++) this.splash(ground.x + (Math.random() - 0.5) * 2, ground.z + (Math.random() - 0.5) * 2);
    this.onThunder?.(Math.hypot(top.x - this.center.x, top.z - this.center.z));
  }

  update(t, dt, center, camera) {
    this.center.copy(center);
    const target = this.rain ? 1 : 0;
    this.amount += (target - this.amount) * Math.min(1, dt * 0.8);
    if (Math.abs(this.amount - target) < 0.003) this.amount = target;
    const a = this.amount;
    const active = a > 0.01;

    // island clouds darken
    if (this.world.cloudMat) this.world.cloudMat.color.setRGB(1 - a * 0.6, 1 - a * 0.57, 1 - a * 0.52);
    // wet, shiny roads
    for (const m of this.world.wetMats || []) {
      m.roughness = 0.95 - a * 0.65;
      m.metalness = 0.05 + a * 0.3;
    }
    this.puddleMat.opacity = a * 0.55;
    if (this.scene.background?.isColor) this.puddleMat.color.copy(this.scene.background).lerp(WHITE, 0.25);
    this.lineMat.opacity = 0.55 * a;
    this.colMat.opacity = 0.45 * a;

    // storm clouds follow the car loosely
    for (const st of this.storm) {
      st.g.visible = active;
      if (!active) continue;
      let tx;
      let tz;
      if (camera) {
        // cast through the top band of the screen down to the cloud's height
        _ndc.set(st.sx + Math.sin(t * 0.07 + st.ph) * 0.04, st.sy);
        _ray.setFromCamera(_ndc, camera);
        _plane.constant = -st.y;
        if (_ray.ray.intersectPlane(_plane, _hit)) {
          tx = _hit.x;
          tz = _hit.z;
        }
      }
      if (tx === undefined) {
        const ang = st.ang + Math.sin(t * 0.05 + st.ph) * 0.15;
        tx = center.x + Math.cos(ang) * st.r;
        tz = center.z + Math.sin(ang) * st.r;
      }
      if (st.m.opacity < 0.02) st.g.position.set(tx, st.y + 18, tz);
      st.g.position.x += (tx - st.g.position.x) * Math.min(1, dt * 0.6);
      st.g.position.z += (tz - st.g.position.z) * Math.min(1, dt * 0.6);
      const ty = st.y + (1 - a) * 18 + Math.sin(t * 0.4 + st.ph) * 0.4;
      st.g.position.y += (ty - st.g.position.y) * Math.min(1, dt * 1.5);
      st.m.opacity = a * 0.93;
    }

    // falling drops
    this.nearLines.visible = active;
    if (active) {
      const { drops, pos } = this.near;
      const half = AREA / 2;
      const wind = 0.12;
      const visibleCount = Math.floor(drops.length * a);
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        d.y -= d.v * dt;
        d.x -= d.v * dt * wind;
        if (d.y < 0) {
          if (i < visibleCount && Math.random() < 0.12) this.splash(center.x + d.x, center.z + d.z);
          d.y += TOP;
          d.x = (Math.random() - 0.5) * AREA;
          d.z = (Math.random() - 0.5) * AREA;
        }
        // keep the box around the player
        const wx = center.x + d.x;
        const wz = center.z + d.z;
        const o = i * 6;
        pos[o] = wx;
        pos[o + 1] = d.y;
        pos[o + 2] = wz;
        pos[o + 3] = wx + 0.12;
        pos[o + 4] = d.y + 1.0;
        pos[o + 5] = wz;
        if (d.x < -half) d.x += AREA;
      }
      this.near.geo.attributes.position.needsUpdate = true;
      this.near.geo.setDrawRange(0, visibleCount * 2);

      const c = this.col;
      for (let i = 0; i < c.drops.length; i++) {
        const d = c.drops[i];
        d.y -= d.v * dt;
        if (d.y < 0) d.y += COL_H;
        const o = i * 6;
        c.pos[o] = d.x;
        c.pos[o + 1] = d.y;
        c.pos[o + 2] = d.z;
        c.pos[o + 3] = d.x + 0.1;
        c.pos[o + 4] = d.y + 1.1;
        c.pos[o + 5] = d.z;
      }
      c.geo.attributes.position.needsUpdate = true;
    }
    for (const col of this.columns) {
      col.m.visible = active && col.cloud.group.visible !== false;
      if (!col.m.visible) continue;
      const g = col.cloud.group;
      col.m.position.set(g.position.x, 0, g.position.z);
      col.m.scale.set(1, Math.max(0.1, (col.cloud.y - 1) / COL_H), 1);
    }

    // splashes
    for (const s of this.splashes) {
      if (s.life <= 0) continue;
      s.life -= dt * 3;
      const k = 1 - s.life;
      s.m.scale.setScalar(1 + k * 5);
      s.m.material.opacity = Math.max(0, s.life) * 0.7 * Math.max(a, 0.6);
      if (s.life <= 0) s.m.visible = false;
    }

    // lightning
    if (this.rain && a > 0.7) {
      this.nextStrike -= dt;
      if (this.nextStrike <= 0) {
        this.strike();
        this.nextStrike = 6 + Math.random() * 9;
      }
    }
    if (this.boltLife > 0) {
      this.boltLife -= dt;
      // flicker twice
      const on = this.boltLife > 0.3 || (this.boltLife > 0.12 && this.boltLife < 0.22);
      this.boltMat.opacity = on ? 1 : 0;
      this.boltGlow.material.opacity = on ? 0.8 : 0;
      if (this.boltLife <= 0 && this.bolt) this.bolt.visible = false;
      else if (this.bolt) this.bolt.visible = true;
    }
    this.flash = Math.max(0, this.flash - dt * 2.5);
  }
}
