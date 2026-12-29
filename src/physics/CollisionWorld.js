/**
 * CollisionWorld — colisões estáticas 2,5D (plano XZ + altura) com hash espacial.
 *
 * Colisores suportados:
 *   { type:'box',    minX, maxX, minZ, maxZ, h }   (caixa alinhada aos eixos)
 *   { type:'circle', x, z, r, h }                  (cilindro vertical)
 *   { type:'seg',    ax, az, bx, bz, r, h, y0 }    (parede inclinada: guard-rail, mureta, cerca)
 * `h` é a altura absoluta do topo; `y0`, quando existe, é a base (viaduto não segura quem passa embaixo).
 *
 * Personagens e veículos são aproximados por círculos. A resolução empurra o
 * círculo para fora do obstáculo e devolve a normal de contato (para
 * amortecer velocidade, tocar sons de impacto etc.).
 */
export class CollisionWorld {
  constructor(cellSize = 16) {
    this.cell = cellSize;
    this.grid = new Map();
    this.colliders = [];
    this._stamp = 0;
    this._result = { x: 0, z: 0, hit: false, nx: 0, nz: 0, depth: 0 };
  }

  _key(ix, iz) {
    return ix * 73856093 ^ iz * 19349663;
  }

  add(c) {
    c._stamp = 0;
    this.colliders.push(c);
    let minX, maxX, minZ, maxZ;
    if (c.type === 'box') {
      minX = c.minX; maxX = c.maxX; minZ = c.minZ; maxZ = c.maxZ;
    } else if (c.type === 'seg') {
      minX = Math.min(c.ax, c.bx) - c.r; maxX = Math.max(c.ax, c.bx) + c.r; minZ = Math.min(c.az, c.bz) - c.r; maxZ = Math.max(c.az, c.bz) + c.r;
    } else {
      minX = c.x - c.r; maxX = c.x + c.r; minZ = c.z - c.r; maxZ = c.z + c.r;
    }
    const s = this.cell;
    for (let ix = Math.floor(minX / s); ix <= Math.floor(maxX / s); ix++) {
      for (let iz = Math.floor(minZ / s); iz <= Math.floor(maxZ / s); iz++) {
        const k = this._key(ix, iz);
        let arr = this.grid.get(k);
        if (!arr) this.grid.set(k, (arr = []));
        arr.push(c);
      }
    }
  }

  addAll(list) {
    for (const c of list) this.add(c);
  }

  /** Colisores próximos de um círculo (sem duplicatas). */
  query(x, z, r, out = []) {
    out.length = 0;
    const s = this.cell;
    const stamp = ++this._stamp;
    for (let ix = Math.floor((x - r) / s); ix <= Math.floor((x + r) / s); ix++) {
      for (let iz = Math.floor((z - r) / s); iz <= Math.floor((z + r) / s); iz++) {
        const arr = this.grid.get(this._key(ix, iz));
        if (!arr) continue;
        for (const c of arr) {
          if (c._stamp === stamp) continue;
          c._stamp = stamp;
          out.push(c);
        }
      }
    }
    return out;
  }

  /**
   * Resolve um círculo contra o mundo. `y` = altura da base do objeto:
   * obstáculos mais baixos que y+stepHeight são ignorados (ex.: muretas sob um píer).
   * Retorna objeto reutilizado { x, z, hit, nx, nz, depth }.
   */
  resolveCircle(x, z, r, y = 0, ignoreBelow = 0.35) {
    const res = this._result;
    res.hit = false;
    res.nx = res.nz = res.depth = 0;
    const list = this.query(x, z, r, this._tmp || (this._tmp = []));
    for (let iter = 0; iter < 2; iter++) {
      for (const c of list) {
        if (c.h !== undefined && c.h < y + ignoreBelow && (c.h < 1.5 || c.y0 !== undefined)) continue;
        if (c.y0 !== undefined && y + 1.4 < c.y0) continue;
        let dist, nx, nz, pen;
        if (c.type === 'box') {
          const cx = Math.max(c.minX, Math.min(x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
          const dx = x - cx, dz = z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 > r * r) continue;
          if (d2 > 1e-8) {
            dist = Math.sqrt(d2);
            nx = dx / dist; nz = dz / dist;
            pen = r - dist;
          } else {
            // Centro dentro da caixa: sai pelo lado mais próximo
            const l = x - c.minX, rr = c.maxX - x, t = z - c.minZ, b = c.maxZ - z;
            const m = Math.min(l, rr, t, b);
            if (m === l) { nx = -1; nz = 0; pen = l + r; }
            else if (m === rr) { nx = 1; nz = 0; pen = rr + r; }
            else if (m === t) { nx = 0; nz = -1; pen = t + r; }
            else { nx = 0; nz = 1; pen = b + r; }
          }
        } else if (c.type === 'seg') {
          const ux = c.bx - c.ax, uz = c.bz - c.az, t = Math.max(0, Math.min(1, ((x - c.ax) * ux + (z - c.az) * uz) / (ux * ux + uz * uz || 1)));
          const dx = x - c.ax - ux * t, dz = z - c.az - uz * t, rr = r + c.r, d2 = dx * dx + dz * dz;
          if (d2 > rr * rr) continue;
          dist = Math.sqrt(d2) || 1e-4; nx = dx / dist; nz = dz / dist; pen = rr - dist;
        } else {
          const dx = x - c.x, dz = z - c.z;
          const rr = r + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 > rr * rr) continue;
          dist = Math.sqrt(d2) || 1e-4;
          nx = dx / dist; nz = dz / dist;
          pen = rr - dist;
        }
        x += nx * pen;
        z += nz * pen;
        if (pen > res.depth) {
          res.depth = pen;
          res.nx = nx;
          res.nz = nz;
        }
        res.hit = true;
      }
    }
    res.x = x;
    res.z = z;
    return res;
  }

  /**
   * Distância livre ao longo de um segmento 3D (usado pela câmera para não
   * atravessar prédios). Retorna fração 0..1 do segmento livre.
   */
  segmentFree(ax, ay, az, bx, by, bz, step = 0.5) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.ceil(len / step));
    const list = this.query((ax + bx) / 2, (az + bz) / 2, len / 2 + 1, this._seg || (this._seg = []));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      for (const c of list) {
        if (c.h === undefined || c.h < 2.5 || y > c.h) continue;
        if (c.type === 'box') {
          if (x > c.minX - 0.2 && x < c.maxX + 0.2 && z > c.minZ - 0.2 && z < c.maxZ + 0.2) return Math.max(0, (i - 1) / n);
        } else if (c.r > 1) {
          const ex = x - c.x, ez = z - c.z;
          if (ex * ex + ez * ez < (c.r + 0.2) ** 2) return Math.max(0, (i - 1) / n);
        }
      }
    }
    return 1;
  }
}
