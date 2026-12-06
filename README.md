# Rubik's Cube solver — make.fun bounty, 6 December 2026

A from-scratch Kociemba two-phase solver in Node 22, no dependencies.
One program answers all 10 instances of a set within a single 60-second
wall budget, deterministically (fixed node budget, never the clock).

## How it works

- `cube.mjs` — cubie model (corner/edge permutation + orientation), the 18
  face turns, Kociemba facelet order (U, R, F, D, L, B).
- `coords.mjs` — two-phase coordinates and their move tables: phase 1
  (corner twist 2187, edge flip 2048, slice 495), phase 2 (corner perm
  40320, U/D-edge perm 40320, slice perm 24).
- `tables.mjs` — pruning tables built at runtime by BFS (never shipped, so
  the repo stays far under the 1 MiB cap).
- `search.mjs` — two-phase IDA* with a fixed node budget per cube:
  a guaranteed ≤22-move fallback first, then shorter lengths (21, 20, 19)
  while budget remains. Move pruning skips same-face repeats and
  face–opposite–face patterns. Phase-1 pruning takes the max of the
  coordinate tables and an extra twist×flip table (2187×2048, BFS max depth
  9). The last 25% of the budget runs an inverse-cube pass: it solves the
  inverse cube for strictly shorter lengths (floor 15) while budget
  remains.
- `main.ts` — reads `/input/<id>/cube.txt`, writes
  `/output/<id>/solution.txt` (moves separated by spaces, half-turn metric).

## Practice score

702,992 on the kit practice set (house baseline two-phase 1.0.0: 585,405;
ratio 1.201×), all 10 instances solved, ~35 s for the whole set (60 s
limit).

## Local run

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Or grade it exactly like the server does:

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver process
```
