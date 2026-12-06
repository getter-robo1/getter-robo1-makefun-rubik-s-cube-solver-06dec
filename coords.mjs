// Two-phase coordinates + move tables. Written from scratch for this bounty.
// Phase 1: twist (co, 2187), flip (eo, 2048), slice (middle-edge positions, 495).
// Phase 2 (inside G1): corner perm (40320), U/D-edge perm (40320), slice perm (24).
import { Cube, BASIC } from './cube.mjs';

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const C = (n, k) => { // binomial, n<12, k<=4
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
};

// ---- twist: co[0..6] base 3 ----
export const twistOf = (c) => {
  let v = 0;
  for (let i = 0; i < 7; i++) v = v * 3 + c.co[i];
  return v;
};
export const twistCube = (v) => {
  const c = new Cube();
  let s = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = v % 3; s += c.co[i]; v = (v / 3) | 0; }
  c.co[7] = (3 - (s % 3)) % 3;
  return c;
};

// ---- flip: eo[0..10] base 2 ----
export const flipOf = (c) => {
  let v = 0;
  for (let i = 0; i < 11; i++) v = v * 2 + c.eo[i];
  return v;
};
export const flipCube = (v) => {
  const c = new Cube();
  let s = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = v % 2; s += c.eo[i]; v = (v / 2) | 0; }
  c.eo[11] = s % 2;
  return c;
};

// ---- slice: positions of the 4 middle edges (ep values 8..11) ----
export const sliceOf = (c) => {
  let idx = 0, k = 0;
  for (let p = 0; p < 12; p++) {
    if (c.ep[p] >= 8) { idx += C(p, k + 1); k++; }
  }
  return idx;
};
export const sliceCube = (v) => {
  const c = new Cube();
  const pos = [];
  let rem = v;
  for (let k = 4; k >= 1; k--) {
    let p = k - 1;
    while (C(p + 1, k) <= rem) p++;
    pos.push(p);
    rem -= C(p, k);
  }
  pos.sort((a, b) => a - b);
  // pos[0..3] hold slice edges 8..11; other positions hold 0..7 in order.
  let s = 0, u = 0;
  for (let p = 0; p < 12; p++) {
    if (pos.includes(p)) c.ep[p] = 8 + s++;
    else c.ep[p] = u++;
  }
  return c;
};

// ---- permutations: Lehmer code ----
const permOf = (arr) => {
  let idx = 0;
  for (let i = 0; i < arr.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < arr.length; j++) if (arr[j] < arr[i]) smaller++;
    idx += smaller * FACT[arr.length - 1 - i];
  }
  return idx;
};
const permCube = (idx, n) => {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const q = (idx / f) | 0;
    idx -= q * f;
    out[i] = avail.splice(q, 1)[0];
  }
  return out;
};
export const cpOf = (c) => permOf(c.cp);
export const cpCube = (v) => { const c = new Cube(); c.cp = permCube(v, 8); return c; };
export const epUDOf = (c) => permOf(c.ep.slice(0, 8));
export const epUDCube = (v) => { const c = new Cube(); const p = permCube(v, 8); for (let i = 0; i < 8; i++) c.ep[i] = p[i]; return c; };
export const slicePermOf = (c) => permOf(c.ep.slice(8, 12).map((x) => x - 8));
export const slicePermCube = (v) => {
  const c = new Cube();
  const p = permCube(v, 4);
  for (let i = 0; i < 4; i++) c.ep[8 + i] = 8 + p[i];
  return c;
};

// Phase-2 moves (preserve G1): U,U2,U',D,D2,D',R2,L2,F2,B2.
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

function buildTable(n, decode, encode, moves) {
  const t = new Uint16Array(n * moves.length);
  const c = new Cube();
  for (let i = 0; i < n; i++) {
    const base = decode(i);
    for (let j = 0; j < moves.length; j++) {
      const w = base.clone();
      w.turn(moves[j]);
      t[i * moves.length + j] = encode(w);
    }
  }
  return t;
}

export function buildMoveTables() {
  const all18 = [...Array(18).keys()];
  return {
    twistMove: buildTable(2187, twistCube, twistOf, all18),
    flipMove: buildTable(2048, flipCube, flipOf, all18),
    sliceMove: buildTable(495, sliceCube, sliceOf, all18),
    cpMove2: buildTable(40320, cpCube, cpOf, PHASE2_MOVES),
    epMove2: buildTable(40320, epUDCube, epUDOf, PHASE2_MOVES),
    spMove2: buildTable(24, slicePermCube, slicePermOf, PHASE2_MOVES),
  };
}
