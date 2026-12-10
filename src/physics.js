import * as THREE from 'three';

// Lightweight 2D (XZ-plane) arcade physics: static circles/boxes + dynamic props.

export const WORLD_RADIUS = 88;

const _axis = new THREE.Vector3();
const _q = new THREE.Quaternion();

export class Physics {
  constructor() {
    this.circles = []; // { x, z, r }
    this.boxes = []; // { x, z, hw, hd }
    this.bodies = [];
  }

  addCircle(x, z, r) {
    this.circles.push({ x, z, r });
  }

  addBox(x, z, w, d) {
    this.boxes.push({ x, z, hw: w / 2, hd: d / 2 });
  }

  /**
   * Dynamic prop. mode 'roll' tumbles (cubes), 'yaw' slides and spins (letters).
   */
  addBody(mesh, { r = 1, h = 2, mass = 1, mode = 'roll', groundY = 0, sleeping = false } = {}) {
    const b = {
      mesh,
      r,
      h,
      mass,
      mode,
      groundY,
      sleeping,
      x: mesh.position.x,
      z: mesh.position.z,
      y: mesh.position.y,
      vx: 0,
      vz: 0,
      vy: 0,
      wy: 0,
      home: { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, q: mesh.quaternion.clone(), sleeping },
    };
    this.bodies.push(b);
    return b;
  }

  resetBodies() {
    for (const b of this.bodies) {
      b.x = b.home.x;
      b.z = b.home.z;
      b.y = b.home.y;
      b.vx = b.vz = b.vy = b.wy = 0;
      b.sleeping = b.home.sleeping;
      b.mesh.quaternion.copy(b.home.q);
      b.mesh.position.set(b.x, b.y, b.z);
    }
  }

  /**
   * Push a circle out of all static geometry. Returns the collision normal
   * (or null) so the caller can respond to it.
   */
  resolveStatic(p, r) {
    let hit = null;
    for (const c of this.circles) {
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      const min = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        p.x = c.x + nx * min;
        p.z = c.z + nz * min;
        hit = { nx, nz };
      }
    }
    for (const b of this.boxes) {
      const cx = Math.max(b.x - b.hw, Math.min(p.x, b.x + b.hw));
      const cz = Math.max(b.z - b.hd, Math.min(p.z, b.z + b.hd));
      let dx = p.x - cx;
      let dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        let nx;
        let nz;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          nx = dx / d;
          nz = dz / d;
          p.x = cx + nx * r;
          p.z = cz + nz * r;
        } else {
          // centre inside the box: push out along the shallowest axis
          const ox = b.hw - Math.abs(p.x - b.x);
          const oz = b.hd - Math.abs(p.z - b.z);
          if (ox < oz) {
            nx = Math.sign(p.x - b.x) || 1;
            nz = 0;
            p.x = b.x + nx * (b.hw + r);
          } else {
            nx = 0;
            nz = Math.sign(p.z - b.z) || 1;
            p.z = b.z + nz * (b.hd + r);
          }
        }
        hit = { nx, nz };
      }
    }
    // island edge
    const d = Math.hypot(p.x, p.z);
    if (d > WORLD_RADIUS - r) {
      const k = (WORLD_RADIUS - r) / d;
      p.x *= k;
      p.z *= k;
      hit = { nx: -p.x / d, nz: -p.z / d };
    }
    return hit;
  }

  /** Car (as a circle with velocity) shoves dynamic bodies. */
  collideCar(car, carR, carMass = 6) {
    let impact = 0;
    if (car.y > 1.4) return 0; // flying over the props
    for (const b of this.bodies) {
      const dx = b.x - car.pos.x;
      const dz = b.z - car.pos.z;
      const min = b.r + carR;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) continue;
      if (b.y - b.h / 2 > 1.6) continue; // flies over the car's roof
      b.sleeping = false;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      // separate (mostly move the prop)
      const overlap = min - d;
      b.x += nx * overlap * 0.85;
      b.z += nz * overlap * 0.85;
      car.pos.x -= nx * overlap * 0.15;
      car.pos.z -= nz * overlap * 0.15;
      // impulse
      const rvx = car.vel.x - b.vx;
      const rvz = car.vel.z - b.vz;
      const vn = rvx * nx + rvz * nz;
      if (vn <= 0) continue;
      const e = 0.5;
      const j = ((1 + e) * vn) / (1 / carMass + 1 / b.mass);
      b.vx += (j / b.mass) * nx;
      b.vz += (j / b.mass) * nz;
      car.vel.x -= (j / carMass) * nx;
      car.vel.z -= (j / carMass) * nz;
      // pop up & spin for fun
      if (b.mode === 'roll') b.vy += Math.min(vn * 0.45, 7);
      else b.vy += Math.min(vn * 0.12, 2);
      const tx = -nz;
      const tz = nx;
      b.wy += (rvx * tx + rvz * tz) * 0.6 + (Math.random() - 0.5) * vn * 0.3;
      impact = Math.max(impact, vn);
    }
    return impact;
  }

  step(dt) {
    const bodies = this.bodies;
    // body vs body
    for (let i = 0; i < bodies.length; i++) {
      for (let k = i + 1; k < bodies.length; k++) {
        const a = bodies[i];
        const b = bodies[k];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const min = a.r + b.r;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || d2 < 1e-6) continue;
        if (Math.abs(a.y - b.y) > (a.h + b.h) * 0.4) continue;
        if (a.sleeping && b.sleeping) continue;
        a.sleeping = b.sleeping = false;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;
        const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (vn > 0) {
          const j = (1.4 * vn) / (1 / a.mass + 1 / b.mass);
          a.vx -= (j / a.mass) * nx;
          a.vz -= (j / a.mass) * nz;
          b.vx += (j / b.mass) * nx;
          b.vz += (j / b.mass) * nz;
        }
      }
    }

    // sleeping stacked bodies wake up when their support disappears
    for (const b of bodies) {
      if (!b.sleeping || b.y <= b.groundY + 0.05) continue;
      const supported = bodies.some(
        (o) => o !== b && Math.abs(o.y + o.h / 2 - (b.y - b.h / 2)) < 0.3 && Math.hypot(o.x - b.x, o.z - b.z) < (o.r + b.r) * 0.8
      );
      if (!supported) b.sleeping = false;
    }

    for (const b of bodies) {
      if (b.sleeping) continue;
      const onGround = b.y <= b.groundY + 0.001;
      // friction (stronger on the ground)
      const fr = Math.exp(-(onGround ? 2.6 : 0.4) * dt);
      b.vx *= fr;
      b.vz *= fr;
      b.wy *= Math.exp(-2.2 * dt);
      // gravity
      b.vy -= 30 * dt;
      b.y += b.vy * dt;
      if (b.y < b.groundY) {
        b.y = b.groundY;
        b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;

      const hit = this.resolveStatic(b, b.r);
      if (hit) {
        const vn = b.vx * hit.nx + b.vz * hit.nz;
        if (vn < 0) {
          b.vx -= 1.5 * vn * hit.nx;
          b.vz -= 1.5 * vn * hit.nz;
        }
      }

      const speed = Math.hypot(b.vx, b.vz);
      if (b.mode === 'roll' && speed > 0.01) {
        // tumble around the axis perpendicular to motion
        _axis.set(b.vz, 0, -b.vx).normalize();
        _q.setFromAxisAngle(_axis, (speed * dt) / b.r);
        b.mesh.quaternion.premultiply(_q);
      }
      if (Math.abs(b.wy) > 0.001) {
        _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, b.wy * dt);
        b.mesh.quaternion.premultiply(_q);
      }
      b.mesh.position.set(b.x, b.y, b.z);
    }
  }
}
