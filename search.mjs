// Two-phase IDA* search with a fixed node budget (deterministic: never the
// clock). Written from scratch for this bounty.
// Phase 1: (twist, flip, slice) -> G1, depth at most 12. Phase 2: inside G1
// with the 10 G1 moves, coordinates (corner perm, U/D-edge perm, slice perm).
import { Cube, faceOf, oppositeFace, invMove, inverseCube } from './cube.mjs';
import { PHASE2_MOVES, twistOf, flipOf, sliceOf, cpOf, epUDOf, slicePermOf } from './coords.mjs';

const SOLVED_SLICE = 494;
// Phase-1 prefixes are capped at 12: deeper prefixes explode the DFS tree
// (a cap of 18 made even L=20 unfindable in 30M nodes), while the shortest
// G1 prefix of a random cube is 8-10, so 12 leaves ample headroom.
const MAX_PHASE1 = 12;

export class Searcher {
  constructor(mt, pt) {
    this.mt = mt; this.pt = pt;
    this.nodes = 0; this.limit = 0; this.aborted = false;
  }

  // Pruning value for phase 1: min moves from here to G1.
  prune1(tw, fl, sl) {
    const p = this.pt;
    let v = p.twistD[tw];
    if (p.flipD[fl] > v) v = p.flipD[fl];
    if (p.sliceD[sl] > v) v = p.sliceD[sl];
    const fs = p.flipSliceD[fl * 495 + sl];
    if (fs > v) v = fs;
    const ts = p.twistSliceD[tw * 495 + sl];
    if (ts > v) v = ts;
    const tf = p.twistFlipD[tw * 2048 + fl];
    if (tf > v) v = tf;
    return v;
  }

  // Pruning value for phase 2: min moves from here to solved, inside G1.
  prune2(cp, ep, sp) {
    const p = this.pt;
    let v = p.cpD[cp];
    if (p.epD[ep] > v) v = p.epD[ep];
    const cs = p.cpSliceD[cp * 24 + sp];
    if (cs > v) v = cs;
    const es = p.epSliceD[ep * 24 + sp];
    if (es > v) v = es;
    return v;
  }

  // Phase-2 DFS. `path` is the move list being built (appends on success).
  dfs2(cp, ep, sp, depth, maxDepth, path, prevFace, prevPrevFace) {
    if (this.aborted) return false;
    if (++this.nodes > this.limit) { this.aborted = true; return false; }
    if (cp === 0 && ep === 0 && sp === 0) return true;
    if (depth === maxDepth) return false;
    if (this.prune2(cp, ep, sp) > maxDepth - depth) return false;
    const mt = this.mt;
    for (let j = 0; j < 10; j++) {
      const m = PHASE2_MOVES[j];
      const f = faceOf(m);
      if (f === prevFace) continue;
      if (prevPrevFace >= 0 && f === prevPrevFace && oppositeFace(prevFace) === f) continue;
      path.push(m);
      if (this.dfs2(mt.cpMove2[cp * 10 + j], mt.epMove2[ep * 10 + j], mt.spMove2[sp * 10 + j],
        depth + 1, maxDepth, path, f, prevFace)) return true;
      path.pop();
      if (this.aborted) return false;
    }
    return false;
  }

  // Phase-1 DFS. On reaching G1, replays the path and tries phase 2.
  dfs1(tw, fl, sl, depth, maxDepth, totalL, path, prevFace, prevPrevFace, startCube) {
    if (this.aborted) return false;
    if (++this.nodes > this.limit) { this.aborted = true; return false; }
    if (tw === 0 && fl === 0 && sl === SOLVED_SLICE) {
      const cube2 = startCube.clone().apply(path);
      const rem = totalL - depth;
      if (this.prune2(cpOf(cube2), epUDOf(cube2), slicePermOf(cube2)) <= rem) {
        const p2 = [];
        if (this.dfs2(cpOf(cube2), epUDOf(cube2), slicePermOf(cube2), 0, rem, p2, -1, -1)) {
          path.push(...p2);
          return true;
        }
        if (this.aborted) return false;
      }
      // A G1 node that phase 2 cannot finish still extends phase 1: fall through.
    }
    if (depth === maxDepth) return false;
    if (this.prune1(tw, fl, sl) > maxDepth - depth) return false;
    const mt = this.mt;
    for (let m = 0; m < 18; m++) {
      const f = faceOf(m);
      if (f === prevFace) continue;
      if (prevPrevFace >= 0 && f === prevPrevFace && oppositeFace(prevFace) === f) continue;
      path.push(m);
      if (this.dfs1(mt.twistMove[tw * 18 + m], mt.flipMove[fl * 18 + m], mt.sliceMove[sl * 18 + m],
        depth + 1, maxDepth, totalL, path, f, prevFace, startCube)) return true;
      path.pop();
      if (this.aborted) return false;
    }
    return false;
  }

  // First solution of length <= maxLen, or null when the budget runs out.
  // `budget` is a node count for this call.
  search(cube, maxLen, budget) {
    this.nodes = 0; this.limit = budget; this.aborted = false;
    const tw = twistOf(cube), fl = flipOf(cube), sl = sliceOf(cube);
    const lo = this.prune1(tw, fl, sl);
    if (lo > maxLen) return null;
    const path = [];
    const d1 = Math.min(maxLen, MAX_PHASE1);
    if (this.dfs1(tw, fl, sl, 0, d1, maxLen, path, -1, -1, cube)) {
      return { moves: path.slice(), nodes: this.nodes };
    }
    return this.aborted ? null : null;
  }
}

// Driver: guaranteed fallback first (L=22), then shorter lengths, best wins.
// Order: 21 first (cheapest to find, most reliable), then 20, then 19.
// A failing length must never starve an easier one: i007's L=20 search burns
// 20M nodes proving nothing exists, while its L=21 needs only 7.2M.
// The main ladder uses 75% of the budget; the last 25% tries the INVERSE
// cube for a strictly shorter solution (two-phase is asymmetric, so the
// inverse often yields a different, sometimes shorter, solution).
export function solveCube(cube, searcher, totalBudget) {
  const mainBudget = Math.floor(totalBudget * 0.75);
  const fallbackCap = Math.min(1000000, Math.floor(mainBudget * 0.1));
  let best = searcher.search(cube, 22, fallbackCap);
  if (!best) {
    const retry = searcher.search(cube, 22, Math.floor(mainBudget * 0.5));
    if (retry) best = retry;
    else return null;
  }
  let remaining = mainBudget - searcher.nodes;
  const ladder = [
    { L: 21, share: 0.45 },
    { L: 20, share: 0.55 },
    { L: 19, share: 1.0 },
  ];
  for (const { L, share } of ladder) {
    if (best && best.moves.length <= L) continue;
    if (remaining <= 100000) break;
    const cap = Math.max(200000, Math.floor(remaining * share));
    const got = searcher.search(cube, L, cap);
    remaining -= searcher.nodes;
    if (got && (!best || got.moves.length < best.moves.length)) best = got;
  }
  // If 19 was reached, spend what is left chasing 18.
  if (best && best.moves.length <= 19 && remaining > 500000) {
    const got = searcher.search(cube, 18, remaining);
    if (got && got.moves.length < best.moves.length) best = got;
  }
  // Inverse-cube pass: only a strictly shorter solution counts. Loop while
  // the budget lasts: each success lowers the bar for the next attempt.
  // Floor lowered 18 -> 15: the inverse often finds what the forward search
  // cannot (e.g. i010's 16-move solution, found in 2.3M nodes per step).
  // First inverse attempt keeps the full 10M (it is the one that finds
  // ladder-improving solutions, e.g. i001's 19 in 8.1M nodes); later
  // attempts are capped at 3M, since aborted ones used to burn the whole
  // remainder for nothing.
  let invRemaining = totalBudget - mainBudget;
  let firstInv = true;
  while (best && best.moves.length > 15 && invRemaining > 100000) {
    const cap = firstInv ? Math.min(invRemaining, 10000000) : Math.min(invRemaining, 3000000);
    firstInv = false;
    const got = searcher.search(inverseCube(cube), best.moves.length - 1, cap);
    invRemaining -= searcher.nodes;
    if (!got) break;
    const invMoves = got.moves.slice().reverse().map(invMove);
    if (invMoves.length < best.moves.length) best = { moves: invMoves, nodes: got.nodes };
    else break;
  }
  return best;
}
