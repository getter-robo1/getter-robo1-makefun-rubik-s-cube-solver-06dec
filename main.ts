// Entry: rubiks-cube-solver-01-run-20261206. Node 22, no dependencies.
// Reads /input/<id>/cube.txt (or $MAKEFUN_INPUT_DIR), writes
// /output/<id>/solution.txt (or $MAKEFUN_OUTPUT_DIR). One fixed node budget
// per cube: fully deterministic, no clock, no randomness, no environment read
// that could change the output.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveNames } from './cube.mjs';
import { buildMoveTables } from './coords.mjs';
import { buildPruningTables } from './tables.mjs';
import { Searcher, solveCube } from './search.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const NODES_PER_CUBE = Number(process.env.MAKEFUN_NODE_BUDGET ?? 40000000);

const mt = buildMoveTables();
const pt = buildPruningTables(mt);
const searcher = new Searcher(mt, pt);

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const got = solveCube(cube, searcher, NODES_PER_CUBE);
  if (got === null) throw new Error(`${id}: no solution found`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moveNames(got.moves) + '\n');
}
