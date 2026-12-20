const SIDE_GAP = 24;
const OBSTACLE_PAD = 18;
const STUB_LEN = 22;
const CORNER_RADIUS = 22;
const TURN_PENALTY = 65;
const ALIGN_PENALTY = 24;
const OBSTACLE_PENALTY = 50000;
const RAIL_GAP = 6;
const OUTER_PAD = 36;
const MAX_ASTAR_ITERS = 8000;
const BEZIER_SAMPLES = 18;

function clamp(val, a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return Math.max(lo, Math.min(hi, val));
}

function makePort(rect, side, portOffset = 0) {
  switch (side) {
    case "left":
      return {
        side,
        x: rect.x,
        y: clamp(rect.y + rect.h / 2 + portOffset, rect.y + 24, rect.y + rect.h - 24),
        dx: -1,
        dy: 0
      };
    case "top":
      return {
        side,
        x: clamp(rect.x + rect.w / 2 + portOffset, rect.x + 28, rect.x + rect.w - 28),
        y: rect.y - 6,
        dx: 0,
        dy: -1
      };
    case "bottom":
      return {
        side,
        x: clamp(rect.x + rect.w / 2 + portOffset, rect.x + 28, rect.x + rect.w - 28),
        y: rect.y + rect.h,
        dx: 0,
        dy: 1
      };
    case "right":
    default:
      return {
        side: "right",
        x: rect.x + rect.w,
        y: clamp(rect.y + rect.h / 2 + portOffset, rect.y + 24, rect.y + rect.h - 24),
        dx: 1,
        dy: 0
      };
  }
}

function pickEdgePorts(fromRect, toRect, portOffset = 0) {
  let fromSide = "right";
  let toSide = "left";

  if (toRect.x >= fromRect.x + fromRect.w + SIDE_GAP) {
    fromSide = "right";
    toSide = "left";
  } else if (fromRect.x >= toRect.x + toRect.w + SIDE_GAP) {
    fromSide = "left";
    toSide = "right";
  } else if (toRect.y + toRect.h + SIDE_GAP <= fromRect.y) {
    fromSide = "top";
    toSide = "bottom";
  } else if (fromRect.y + fromRect.h + SIDE_GAP <= toRect.y) {
    fromSide = "bottom";
    toSide = "top";
  } else {
    const fromCx = fromRect.x + fromRect.w / 2;
    const fromCy = fromRect.y + fromRect.h / 2;
    const toCx = toRect.x + toRect.w / 2;
    const toCy = toRect.y + toRect.h / 2;
    const diffX = toCx - fromCx;
    const diffY = toCy - fromCy;
    if (Math.abs(diffX) >= Math.abs(diffY)) {
      fromSide = diffX >= 0 ? "right" : "left";
      toSide = diffX >= 0 ? "left" : "right";
    } else {
      fromSide = diffY >= 0 ? "bottom" : "top";
      toSide = diffY >= 0 ? "top" : "bottom";
    }
  }

  return {
    p1: makePort(fromRect, fromSide, portOffset),
    p2: makePort(toRect, toSide, portOffset)
  };
}

function segmentIntersectsRect(x1, y1, x2, y2, box) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const checks = [
    [-dx, x1 - box.minX],
    [dx, box.maxX - x1],
    [-dy, y1 - box.minY],
    [dy, box.maxY - y1]
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
  }
  return t0 <= t1;
}

function evalCubicBezier(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y
  };
}

function tryDirectBezier(p1, p2, fromId, toId, rectsMap) {
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const ctrl = Math.max(48, Math.min(180, dist * 0.44));
  const c1 = { x: p1.x + p1.dx * ctrl, y: p1.y + p1.dy * ctrl };
  const c2 = { x: p2.x + p2.dx * ctrl, y: p2.y + p2.dy * ctrl };

  const obstacleBoxes = [];
  for (const [id, r] of rectsMap.entries()) {
    if (id === fromId || id === toId) {
      if (r.w > 6 && r.h > 6) {
        obstacleBoxes.push({
          minX: r.x + 2,
          minY: r.y + 2,
          maxX: r.x + r.w - 2,
          maxY: r.y + r.h - 2
        });
      }
    } else {
      obstacleBoxes.push({
        minX: r.x - OBSTACLE_PAD,
        minY: r.y - OBSTACLE_PAD,
        maxX: r.x + r.w + OBSTACLE_PAD,
        maxY: r.y + r.h + OBSTACLE_PAD
      });
    }
  }

  let prev = p1;
  for (let i = 1; i <= BEZIER_SAMPLES; i += 1) {
    const curr = i === BEZIER_SAMPLES ? p2 : evalCubicBezier(p1, c1, c2, p2, i / BEZIER_SAMPLES);
    for (const box of obstacleBoxes) {
      if (segmentIntersectsRect(prev.x, prev.y, curr.x, curr.y, box)) {
        return null;
      }
    }
    prev = curr;
  }

  const mid = evalCubicBezier(p1, c1, c2, p2, 0.5);
  const r = (v) => Math.round(v * 10) / 10;
  return {
    d: `M ${r(p1.x)} ${r(p1.y)} C ${r(c1.x)} ${r(c1.y)}, ${r(c2.x)} ${r(c2.y)}, ${r(p2.x)} ${r(p2.y)}`,
    labelX: mid.x,
    labelY: mid.y,
    boundsPoints: [p1, c1, c2, p2]
  };
}

function buildAxisRails(requiredValues, extraValues) {
  const rails = [];
  for (const v of requiredValues) {
    if (!Number.isFinite(v)) continue;
    if (!rails.some((existing) => Math.abs(existing - v) < 0.01)) {
      rails.push(v);
    }
  }
  for (const v of extraValues) {
    if (!Number.isFinite(v)) continue;
    if (!rails.some((existing) => Math.abs(existing - v) <= 3)) {
      rails.push(v);
    }
  }
  rails.sort((a, b) => a - b);
  return rails;
}

function findNearestIndex(arr, value) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < arr.length; i += 1) {
    const d = Math.abs(arr[i] - value);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function countOrthSegmentHits(ax, ay, bx, by, boxes) {
  let hits = 0;
  if (ay === by) {
    const segMin = Math.min(ax, bx);
    const segMax = Math.max(ax, bx);
    for (const box of boxes) {
      if (ay <= box.minY || ay >= box.maxY) continue;
      if (segMax > box.minX && segMin < box.maxX) hits += 1;
    }
  } else if (ax === bx) {
    const segMin = Math.min(ay, by);
    const segMax = Math.max(ay, by);
    for (const box of boxes) {
      if (ax <= box.minX || ax >= box.maxX) continue;
      if (segMax > box.minY && segMin < box.maxY) hits += 1;
    }
  }
  return hits;
}

class MinHeap {
  #data = [];

  get size() {
    return this.#data.length;
  }

  push(f, state) {
    const item = { f, state };
    this.#data.push(item);
    let idx = this.#data.length - 1;
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      if (this.#data[parentIdx].f <= item.f) break;
      this.#data[idx] = this.#data[parentIdx];
      idx = parentIdx;
    }
    this.#data[idx] = item;
  }

  pop() {
    if (this.#data.length === 0) return null;
    const top = this.#data[0];
    const last = this.#data.pop();
    if (this.#data.length > 0) {
      this.#data[0] = last;
      let idx = 0;
      const len = this.#data.length;
      while (true) {
        const left = idx * 2 + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < len && this.#data[left].f < this.#data[smallest].f) smallest = left;
        if (right < len && this.#data[right].f < this.#data[smallest].f) smallest = right;
        if (smallest === idx) break;
        const tmp = this.#data[idx];
        this.#data[idx] = this.#data[smallest];
        this.#data[smallest] = tmp;
        idx = smallest;
      }
    }
    return top;
  }
}

function simplifyPolyline(pts) {
  const deduped = [];
  for (const pt of pts) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.5) continue;
    deduped.push({ x: pt.x, y: pt.y });
  }
  if (deduped.length <= 2) return deduped;

  const clean = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i += 1) {
    const a = clean[clean.length - 1];
    const b = deduped[i];
    const c = deduped[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5;
    const sameY = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5;
    if (sameX || sameY) continue;
    clean.push(b);
  }
  clean.push(deduped[deduped.length - 1]);
  return clean;
}

function buildRoundedPath(pts, radius = CORNER_RADIUS) {
  if (pts.length === 0) return "";
  const r = (v) => Math.round(v * 10) / 10;
  if (pts.length === 1) return `M ${r(pts[0].x)} ${r(pts[0].y)}`;
  if (pts.length === 2) {
    return `M ${r(pts[0].x)} ${r(pts[0].y)} L ${r(pts[1].x)} ${r(pts[1].y)}`;
  }

  let d = `M ${r(pts[0].x)} ${r(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const len1 = Math.hypot(b.x - a.x, b.y - a.y);
    const len2 = Math.hypot(c.x - b.x, c.y - b.y);
    if (len1 < 1e-3 || len2 < 1e-3) {
      d += ` L ${r(b.x)} ${r(b.y)}`;
      continue;
    }
    const cr = Math.min(radius, len1 * 0.45, len2 * 0.45);
    const entryX = b.x - ((b.x - a.x) / len1) * cr;
    const entryY = b.y - ((b.y - a.y) / len1) * cr;
    const exitX = b.x + ((c.x - b.x) / len2) * cr;
    const exitY = b.y + ((c.y - b.y) / len2) * cr;
    d += ` L ${r(entryX)} ${r(entryY)} Q ${r(b.x)} ${r(b.y)}, ${r(exitX)} ${r(exitY)}`;
  }

  const last = pts[pts.length - 1];
  d += ` L ${r(last.x)} ${r(last.y)}`;
  return d;
}

function polylineMidpoint(pts) {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };

  let total = 0;
  const lengths = [];
  for (let i = 1; i < pts.length; i += 1) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lengths.push(len);
    total += len;
  }
  if (total < 1e-3) return { x: pts[0].x, y: pts[0].y };

  let target = total / 2;
  for (let i = 0; i < lengths.length; i += 1) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const ratio = lengths[i] > 1e-3 ? target / lengths[i] : 0;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * ratio,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * ratio
      };
    }
    target -= lengths[i];
  }
  return { x: pts[0].x, y: pts[0].y };
}

function routeOrthogonalAStar(p1, p2, rectsMap) {
  const s1 = { x: p1.x + p1.dx * STUB_LEN, y: p1.y + p1.dy * STUB_LEN };
  const s2 = { x: p2.x + p2.dx * STUB_LEN, y: p2.y + p2.dy * STUB_LEN };

  const allBoxes = [];
  let globalMinX = Math.min(s1.x, s2.x);
  let globalMinY = Math.min(s1.y, s2.y);
  let globalMaxX = Math.max(s1.x, s2.x);
  let globalMaxY = Math.max(s1.y, s2.y);

  for (const r of rectsMap.values()) {
    const box = {
      minX: r.x - OBSTACLE_PAD,
      minY: r.y - OBSTACLE_PAD,
      maxX: r.x + r.w + OBSTACLE_PAD,
      maxY: r.y + r.h + OBSTACLE_PAD
    };
    allBoxes.push(box);
    if (box.minX < globalMinX) globalMinX = box.minX;
    if (box.minY < globalMinY) globalMinY = box.minY;
    if (box.maxX > globalMaxX) globalMaxX = box.maxX;
    if (box.maxY > globalMaxY) globalMaxY = box.maxY;
  }

  const filterRails = rectsMap.size > 60;
  const winMinX = Math.min(s1.x, s2.x) - 450;
  const winMaxX = Math.max(s1.x, s2.x) + 450;
  const winMinY = Math.min(s1.y, s2.y) - 450;
  const winMaxY = Math.max(s1.y, s2.y) + 450;

  const extraX = [(s1.x + s2.x) / 2, globalMinX - OUTER_PAD, globalMaxX + OUTER_PAD];
  const extraY = [(s1.y + s2.y) / 2, globalMinY - OUTER_PAD, globalMaxY + OUTER_PAD];

  for (const box of allBoxes) {
    if (filterRails) {
      const inWindow =
        box.maxX >= winMinX && box.minX <= winMaxX && box.maxY >= winMinY && box.minY <= winMaxY;
      if (!inWindow) continue;
    }
    extraX.push(box.minX - RAIL_GAP, box.maxX + RAIL_GAP);
    extraY.push(box.minY - RAIL_GAP, box.maxY + RAIL_GAP);
  }

  const xs = buildAxisRails([s1.x, s2.x], extraX);
  const ys = buildAxisRails([s1.y, s2.y], extraY);
  const nx = xs.length;
  const ny = ys.length;

  const sx = findNearestIndex(xs, s1.x);
  const sy = findNearestIndex(ys, s1.y);
  const gx = findNearestIndex(xs, s2.x);
  const gy = findNearestIndex(ys, s2.y);

  const encode = (ix, iy, dir) => ((iy * nx + ix) * 3) + dir;
  const totalStates = nx * ny * 3;
  const gScore = new Float64Array(totalStates);
  gScore.fill(Infinity);
  const parent = new Int32Array(totalStates);
  parent.fill(-1);
  const closed = new Uint8Array(totalStates);

  const startState = encode(sx, sy, 0);
  gScore[startState] = 0;

  const heap = new MinHeap();
  const hStart = Math.abs(xs[gx] - xs[sx]) + Math.abs(ys[gy] - ys[sy]);
  heap.push(hStart, startState);

  const dirs = [
    { dIx: 1, dIy: 0, dx: 1, dy: 0, dirId: 1 },
    { dIx: -1, dIy: 0, dx: -1, dy: 0, dirId: 1 },
    { dIx: 0, dIy: 1, dx: 0, dy: 1, dirId: 2 },
    { dIx: 0, dIy: -1, dx: 0, dy: -1, dirId: 2 }
  ];

  let goalState = -1;
  let iters = 0;

  while (heap.size > 0 && iters < MAX_ASTAR_ITERS) {
    iters += 1;
    const node = heap.pop();
    const state = node.state;
    if (closed[state]) continue;
    closed[state] = 1;

    const dir = state % 3;
    const cell = (state - dir) / 3;
    const ix = cell % nx;
    const iy = (cell - ix) / nx;

    if (ix === gx && iy === gy) {
      goalState = state;
      break;
    }

    const ax = xs[ix];
    const ay = ys[iy];
    const baseG = gScore[state];

    for (const step of dirs) {
      const nix = ix + step.dIx;
      const niy = iy + step.dIy;
      if (nix < 0 || nix >= nx || niy < 0 || niy >= ny) continue;

      const nextState = encode(nix, niy, step.dirId);
      if (closed[nextState]) continue;

      const bx = xs[nix];
      const by = ys[niy];
      const segLen = Math.abs(bx - ax) + Math.abs(by - ay);
      const hits = countOrthSegmentHits(ax, ay, bx, by, allBoxes);

      let cost = segLen + hits * OBSTACLE_PENALTY;
      if (dir !== 0 && dir !== step.dirId) cost += TURN_PENALTY;
      if (state === startState && step.dx === -p1.dx && step.dy === -p1.dy) cost += ALIGN_PENALTY;
      if (nix === gx && niy === gy && step.dx === p2.dx && step.dy === p2.dy) cost += ALIGN_PENALTY;

      const tentativeG = baseG + cost;
      if (tentativeG < gScore[nextState]) {
        gScore[nextState] = tentativeG;
        parent[nextState] = state;
        const h = Math.abs(xs[gx] - bx) + Math.abs(ys[gy] - by);
        heap.push(tentativeG + h, nextState);
      }
    }
  }

  let aStarPts = [];
  if (goalState !== -1) {
    let cur = goalState;
    while (cur !== -1) {
      const dir = cur % 3;
      const cell = (cur - dir) / 3;
      const ix = cell % nx;
      const iy = (cell - ix) / nx;
      aStarPts.push({ x: xs[ix], y: ys[iy] });
      cur = parent[cur];
    }
    aStarPts.reverse();
  } else {
    aStarPts = [{ x: s1.x, y: s1.y }, { x: s1.x, y: s2.y }, { x: s2.x, y: s2.y }];
  }

  const pts = simplifyPolyline([p1, s1, ...aStarPts, s2, p2]);
  const mid = polylineMidpoint(pts);
  return {
    d: buildRoundedPath(pts, CORNER_RADIUS),
    labelX: mid.x,
    labelY: mid.y,
    boundsPoints: pts
  };
}

/**
 * Calcule un tracé de fil intelligent entre deux cartes :
 * - Choisit automatiquement le meilleur côté d'ancrage (haut/bas/gauche/droite).
 * - Conserve une courbe de Bézier organique si le chemin direct est dégagé.
 * - Contourne proprement les cartes obstacles avec des virages arrondis sinon.
 *
 * @param {string} fromId
 * @param {string} toId
 * @param {Map<string, {x: number, y: number, w: number, h: number}>} rectsMap
 * @param {{portOffset?: number}} [options]
 * @returns {{d: string, labelX: number, labelY: number, boundsPoints: Array<{x: number, y: number}>} | null}
 */
export function routeEdgePath(fromId, toId, rectsMap, { portOffset = 0 } = {}) {
  const fromRect = rectsMap.get(fromId);
  const toRect = rectsMap.get(toId);
  if (!fromRect || !toRect || fromId === toId) return null;

  const { p1, p2 } = pickEdgePorts(fromRect, toRect, portOffset);
  const direct = tryDirectBezier(p1, p2, fromId, toId, rectsMap);
  if (direct) return direct;

  return routeOrthogonalAStar(p1, p2, rectsMap);
}
