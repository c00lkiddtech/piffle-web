// levels.js — Piffle level database loader
// Parses real Piffle levelBake format from extracted IPA text assets
//
// File format (tab-separated lines):
//   _dbc  blockCountID  ...counts...
//   _dbp  paramsID      ...params...
//   _dbsv1 blockSetID   type weight type weight ...
//   _dsr  rowSetID      col0  col1  col2  col3  col4  col5  col6   (7 cols, block type names)
//   _dlr  rowSetID  rowIndex  cntID  psID  bsID  ltID  hpFactor  specificID  regularHPFactor  ballCounter  ...
//   _dlv3 levelNum  mapId  mode  ...scores...  balls  extraData  rowSetList  (comma-separated rowSetIDs in last field)

import { BlockType, parseBlockTypeStr, isBallPickup } from './blocktypes.js';

const COLS = 7;
const GRID_ROWS = 9;

// HP scaling: regularHPFactor from _dlr × base HP per turn
// Piffle blocks survive (hpFactor * 5) hits by default
function _calcHp(type, hpFactor) {
  if (isBallPickup(type)) return 0;
  if (type === BlockType.unbreakable) return 999;
  return Math.max(1, Math.round(hpFactor * 5));
}

// Parse one levelBake text file → LevelData (or null if no _dlv3)
function parseLevelBakeFile(text) {
  const dsr = {};   // rowSetID → [col0..col6] type strings
  const dlr = {};   // rowSetID → { rowIndex → { dsrId, hpFactor } }

  let dlv3 = null;

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const p = line.split('\t');
    const cmd = p[0];

    if (cmd === '_dsr') {
      // _dsr rowSetID col0 col1 ... col6
      dsr[p[1]] = p.slice(2, 2 + COLS);
    } else if (cmd === '_dlr') {
      // _dlr rowSetID rowIndex ... regularHPFactor(p[9]) ...
      // specific row override uses _dsr id at p[8] (or 'none')
      const rsId = p[1];
      const rowIdx = parseInt(p[2], 10);
      const dsrId = p[8] && p[8] !== 'none' ? p[8] : null;
      const hpFactor = parseFloat(p[9]) || 1.0;
      if (!dlr[rsId]) dlr[rsId] = {};
      dlr[rsId][rowIdx] = { dsrId, hpFactor };
    } else if (cmd === '_dlv3') {
      dlv3 = p;
    }
  }

  if (!dlv3) return null;

  const levelNum = parseInt(dlv3[1], 10);
  const balls    = parseInt(dlv3[16], 10) || 1;
  // last tab field: comma-separated rowSet IDs defining level rows (top→bottom)
  const rowSetList = (dlv3[dlv3.length - 1] || '').split(',').filter(Boolean);

  // Build 9-row grid: rowSetList entries map to grid rows top-to-bottom
  const grid = Array.from({ length: GRID_ROWS }, () => Array(COLS).fill(null));

  rowSetList.forEach((rsId, gridRow) => {
    if (gridRow >= GRID_ROWS) return;
    const rows = dlr[rsId];
    if (!rows) return;
    // Each rowSet has rowIndex 0..N; we pack them densely into this gridRow
    // (Piffle can have multi-row rowSets but for initial grid use rowIndex 0)
    const rowData = rows[0];
    if (!rowData) return;
    const dsrId = rowData.dsrId;
    const hpFactor = rowData.hpFactor;
    const cols = dsrId ? dsr[dsrId] : null;
    if (!cols) return;

    for (let c = 0; c < COLS; c++) {
      let typeStr = (cols[c] || 'none').trim();
      if (!typeStr || typeStr === 'none') continue;
      // t:ball_standard → ballCrate
      if (typeStr.startsWith('t:')) typeStr = typeStr.slice(2);
      if (typeStr === 'ball_standard' || typeStr === 'ball') typeStr = 'ballCrate';
      const type = parseBlockTypeStr(typeStr);
      grid[gridRow][c] = { type, hp: _calcHp(type, hpFactor) };
    }
  });

  return { num: levelNum, balls, grid };
}

// LevelDB — sorted array of parsed levels
export class LevelDB {
  constructor() {
    this._levels = []; // sorted by levelNum
  }

  _add(lvl) {
    if (!lvl) return;
    // insert sorted by levelNum
    const idx = this._levels.findIndex(l => l.num >= lvl.num);
    if (idx === -1) this._levels.push(lvl);
    else if (this._levels[idx].num === lvl.num) this._levels[idx] = lvl; // replace
    else this._levels.splice(idx, 0, lvl);
  }

  get length() { return this._levels.length; }

  buildLevel(index) { return this._levels[index] || null; }

  byNum(n) { return this._levels.find(l => l.num === n) || null; }
}

// loadLevelDB — fetch all levelBake_*.txt files and parse them
// Returns sorted LevelDB
export async function loadLevelDB(paths) {
  const db = new LevelDB();
  const results = await Promise.allSettled(
    paths.map(async path => {
      const resp = await fetch(path);
      if (!resp.ok) return; // missing file = skip silently
      const text = await resp.text();
      db._add(parseLevelBakeFile(text));
    })
  );
  const failed = results.filter(r => r.status === 'rejected').length;
  if (failed) console.warn(`[LevelDB] ${failed} files had errors`);
  console.log(`[LevelDB] ${db.length} levels loaded`);
  return db;
}
