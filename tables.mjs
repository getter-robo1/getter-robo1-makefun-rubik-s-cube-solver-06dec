// Pruning tables by BFS. Written from scratch for this bounty.
// Depths are admissible (never overestimate): a table entry is the exact
// minimum moves to solve that coordinate (or coordinate pair) alone.
function bfsSingle(n, move, moves, start) {
  const d = new Int8Array(n).fill(-1);
  d[start] = 0;
  const q = new Int32Array(n);
  let head = 0, tail = 0;
  q[tail++] = start;
  while (head < tail) {
    const s = q[head++];
    const ds = d[s] + 1;
    const base = s * moves.length;
    for (let j = 0; j < moves.length; j++) {
      const t = move[base + j];
      if (d[t] < 0) { d[t] = ds; q[tail++] = t; }
    }
  }
  return d;
}

function bfsPair(n1, n2, move1, move2, moves, start) {
  const n = n1 * n2;
  const d = new Int8Array(n).fill(-1);
  d[start] = 0;
  const q = new Int32Array(n);
  let head = 0, tail = 0;
  q[tail++] = start;
  while (head < tail) {
    const s = q[head++];
    const a = (s / n2) | 0, b = s % n2;
    const ds = d[s] + 1;
    const ba = a * moves.length, bb = b * moves.length;
    for (let j = 0; j < moves.length; j++) {
      const t = move1[ba + j] * n2 + move2[bb + j];
      if (d[t] < 0) { d[t] = ds; q[tail++] = t; }
    }
  }
  return d;
}

export function buildPruningTables(mt) {
  const all18 = [...Array(18).keys()];
  const p2 = [...Array(10).keys()];
  const t0 = Date.now();
  const twistD = bfsSingle(2187, mt.twistMove, all18, 0);
  const flipD = bfsSingle(2048, mt.flipMove, all18, 0);
  // Solved slice index is 494 (slice edges at positions 8,9,10,11), not 0.
  const sliceD = bfsSingle(495, mt.sliceMove, all18, 494);
  const flipSliceD = bfsPair(2048, 495, mt.flipMove, mt.sliceMove, all18, 494);
  const twistSliceD = bfsPair(2187, 495, mt.twistMove, mt.sliceMove, all18, 494);
  // twist x flip pair: 2187*2048 = 4.478.976 states, the strongest phase-1
  // pair table (max depth ~10-11 vs 9 for the slice pairs).
  const twistFlipD = bfsPair(2187, 2048, mt.twistMove, mt.flipMove, all18, 0);
  const cpD = bfsSingle(40320, mt.cpMove2, p2, 0);
  const epD = bfsSingle(40320, mt.epMove2, p2, 0);
  const cpSliceD = bfsPair(40320, 24, mt.cpMove2, mt.spMove2, p2, 0);
  const epSliceD = bfsPair(40320, 24, mt.epMove2, mt.spMove2, p2, 0);
  const maxOf = (a) => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; };
  return {
    twistD, flipD, sliceD, flipSliceD, twistSliceD, twistFlipD,
    cpD, epD, cpSliceD, epSliceD,
    genMs: Date.now() - t0,
    maxDepth: {
      twist: maxOf(twistD), flip: maxOf(flipD), slice: maxOf(sliceD),
      flipSlice: maxOf(flipSliceD), twistSlice: maxOf(twistSliceD),
      twistFlip: maxOf(twistFlipD),
      cp: maxOf(cpD), ep: maxOf(epD),
      cpSlice: maxOf(cpSliceD), epSlice: maxOf(epSliceD),
    },
  };
}
