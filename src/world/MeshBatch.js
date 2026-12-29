/**
 * MeshBatch — acumulador de geometria que gera UMA malha por material.
 * Usado para mesclar milhares de caixas (prédios, calçadas, props) em poucos
 * draw calls. UVs são gerados em metros / tamanho do "tile" da textura, de modo
 * que janelas e pisos mantenham escala real independentemente do tamanho da caixa.
 */
import * as THREE from 'three';

const _c = new THREE.Color();

export class MeshBatch {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
  }

  get empty() {
    return this.pos.length === 0;
  }

  _color(color) {
    if (color === undefined || color === null) return [1, 1, 1];
    if (Array.isArray(color)) return color;
    _c.set(color);
    return [_c.r, _c.g, _c.b];
  }

  /** Triângulo com normal plana calculada a partir da ordem anti-horária. */
  tri(a, b, c, ua, ub, uc, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const col = this._color(color);
    for (const [p, uv] of [[a, ua], [b, ub], [c, uc]]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      this.uv.push(uv[0], uv[1]);
      this.col.push(col[0], col[1], col[2]);
    }
  }

  /** Quadrilátero p0..p3 anti-horário visto de fora. */
  quad(p0, p1, p2, p3, color, tileU = 1, tileV = 1, uvOverride = null) {
    if (uvOverride) {
      const [a, b, c, d] = uvOverride;
      this.tri(p0, p1, p2, a, b, c, color);
      this.tri(p0, p2, p3, a, c, d, color);
      return;
    }
    const uL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]) / tileU;
    const vL = Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]) / tileV;
    this.tri(p0, p1, p2, [0, 0], [uL, 0], [uL, vL], color);
    this.tri(p0, p2, p3, [0, 0], [uL, vL], [0, vL], color);
  }

  /**
   * Hexaedro genérico. c = [b0,b1,b2,b3,t0,t1,t2,t3] com
   * b0=(x0,z0) b1=(x1,z0) b2=(x1,z1) b3=(x0,z1) na base; t* idem no topo.
   * opts: { tileU, tileV, top, bottom, sides, topColor, topBatch }
   */
  hexa(c, color, opts = {}) {
    const [b0, b1, b2, b3, t0, t1, t2, t3] = c;
    const tu = opts.tileU ?? 1, tv = opts.tileV ?? 1;
    if (opts.sides !== false) {
      this.quad(b1, b0, t0, t1, color, tu, tv); // -Z
      this.quad(b3, b2, t2, t3, color, tu, tv); // +Z
      this.quad(b2, b1, t1, t2, color, tu, tv); // +X
      this.quad(b0, b3, t3, t0, color, tu, tv); // -X
    }
    if (opts.top !== false) {
      const target = opts.topBatch || this;
      target.quad(t3, t2, t1, t0, opts.topColor ?? color, opts.topTile ?? tu, opts.topTile ?? tu);
    }
    if (opts.bottom) this.quad(b0, b1, b2, b3, color, tu, tu);
  }

  /** Caixa com base em y0, centrada em (cx, cz), com rotação opcional em Y. */
  box(cx, y0, cz, w, h, d, color, opts = {}) {
    const hw = w / 2, hd = d / 2, y1 = y0 + h;
    let pts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
    if (opts.rotY) {
      const cs = Math.cos(opts.rotY), sn = Math.sin(opts.rotY);
      pts = pts.map(([x, z]) => [x * cs + z * sn, -x * sn + z * cs]);
    }
    const b = pts.map(([x, z]) => [cx + x, y0, cz + z]);
    const t = pts.map(([x, z]) => [cx + x, y1, cz + z]);
    this.hexa([...b, ...t], color, opts);
  }

  /** Tronco de pirâmide/caixa afunilada (para cabines de veículos). */
  taper(cx, y0, cz, wb, db, wt, dt, h, color, opts = {}) {
    const zo = opts.topOffsetZ || 0;
    const b = [[-wb / 2, -db / 2], [wb / 2, -db / 2], [wb / 2, db / 2], [-wb / 2, db / 2]].map(([x, z]) => [cx + x, y0, cz + z]);
    const t = [[-wt / 2, -dt / 2], [wt / 2, -dt / 2], [wt / 2, dt / 2], [-wt / 2, dt / 2]].map(([x, z]) => [cx + x, y0 + h, cz + z + zo]);
    this.hexa([...b, ...t], color, opts);
  }

  /** Prisma cilíndrico (n lados). inward = faces voltadas para dentro. */
  cylinder(cx, y0, cz, r, h, seg, color, opts = {}) {
    const y1 = y0 + h;
    const tu = opts.tileU ?? 1, tv = opts.tileV ?? 1;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r];
      const p1 = [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
      const p2 = [p1[0], y1, p1[2]];
      const p3 = [p0[0], y1, p0[2]];
      if (opts.sides !== false) {
        if (opts.inward) this.quad(p0, p1, p2, p3, color, tu, tv);
        else this.quad(p1, p0, p3, p2, color, tu, tv);
      }
      if (!opts.open) {
        const target = opts.topBatch || this;
        target.tri([cx, y1, cz], p2, p3, [0.5, 0.5], [0, 0], [1, 0], opts.topColor ?? color);
      }
    }
  }

  /** Telhado de duas águas sobre uma caixa (cumeeira ao longo de X ou Z). */
  gable(cx, y0, cz, w, d, rh, color, axis = 'x') {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + rh;
    if (axis === 'x') {
      const zc = cz;
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, zc], [x1, y1, zc], color, 2, 2);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, zc], [x0, y1, zc], color, 2, 2);
      this.tri([x1, y0, z1], [x1, y0, z0], [x1, y1, zc], [0, 0], [1, 0], [0.5, 1], color);
      this.tri([x0, y0, z0], [x0, y0, z1], [x0, y1, zc], [0, 0], [1, 0], [0.5, 1], color);
    } else {
      const xc = cx;
      this.quad([x0, y0, z0], [x0, y0, z1], [xc, y1, z1], [xc, y1, z0], color, 2, 2);
      this.quad([x1, y0, z1], [x1, y0, z0], [xc, y1, z0], [xc, y1, z1], color, 2, 2);
      this.tri([x1, y0, z0], [x0, y0, z0], [xc, y1, z0], [0, 0], [1, 0], [0.5, 1], color);
      this.tri([x0, y0, z1], [x1, y0, z1], [xc, y1, z1], [0, 0], [1, 0], [0.5, 1], color);
    }
  }

  /** Superfície horizontal voltada para cima. */
  flat(x0, z0, x1, z1, y, color, tile = 1) {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color, tile, tile);
  }

  /** Placa vertical (atlas) centrada em (x,y,z), virada para rotY. */
  plate(x, y, z, w, h, rotY, uv, color = 0xffffff, double = false) {
    const cs = Math.cos(rotY), sn = Math.sin(rotY);
    // eixo "direita" da placa quando sua normal é (sin r, 0, cos r)
    const rx = cs, rz = -sn;
    const p = (u, v) => [x + rx * u, y + v, z + rz * u];
    const hw = w / 2, hh = h / 2;
    const [u0, v0, u1, v1] = uv;
    this.quad(p(-hw, -hh), p(hw, -hh), p(hw, hh), p(-hw, hh), color, 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    if (double) {
      this.quad(p(hw, -hh), p(-hw, -hh), p(-hw, hh), p(hw, hh), color, 1, 1, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    }
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  toMesh(material, { castShadow = false, receiveShadow = true } = {}) {
    const m = new THREE.Mesh(this.toGeometry(), material);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
}
