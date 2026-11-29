// levels.js — Piffle level database loader
// Handles both explicit (_dsr) and procedural (_dbc+_dbsv1) levelBake formats
import { BlockType, parseBlockTypeStr, isBallPickup } from './blocktypes.js';

const COLS = 7;
const GRID_ROWS = 9;

function _calcHp(type, hpFactor) {
  if (isBallPickup(type)) return 0;
  if (type === BlockType.unbreakable) return 999;
  return Math.max(1, Math.round(hpFactor * 5));
}

// Weighted random pick from {type: weight} map
function _weightedPick(weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (!total) return null;
  let r = Math.random() * total;
  for (const [type, w] of entries) {
    r -= w;
    if (r <= 0) return type;
  }
  return entries[0][0];
}

function parseLevelBakeFile(text) {
  // Parse all data tables
  const dsr   = {};  // rowSetID → [col0..col6] type strings (explicit)
  const dlr   = {};  // rowSetID → { rowIndex → { dsrId, ctId, bsId, hpFactor } }
  const dbc   = {};  // countID  → [col0..col6] weights (0-100)
  const dbsv1 = {};  // blockSetID → { typeStr: weight }
  let dlv3 = null;

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const p = line.split('\t');
    const cmd = p[0];

    if (cmd === '_dsr') {
      dsr[p[1]] = p.slice(2, 2 + COLS);
    } else if (cmd === '_dlr') {
      // p[1]=rsId p[2]=rowIdx p[3]=ctId p[4]=psId p[5]=bsId p[6]=ltId
      // p[7]=hpFactor p[8]=specificDsrId p[9]=regularHPFactor p[10]=ballCounter
      const rsId    = p[1];
      const rowIdx  = parseInt(p[2], 10);
      const ctId    = p[3];
      const bsId    = p[5];
      const hpFactor = parseFloat(p[9]) || 1.0;
      const dsrId   = (p[8] && p[8] !== 'none' && p[8] !== 'X') ? p[8] : null;
      if (!dlr[rsId]) dlr[rsId] = {};
      dlr[rsId][rowIdx] = { dsrId, ctId, bsId, hpFactor };
    } else if (cmd === '_dbc') {
      // p[1]=ctId p[2..8]=col weights
      dbc[p[1]] = p.slice(2, 2 + COLS).map(v => parseFloat(v) || 0);
    } else if (cmd === '_dbsv1') {
      // p[1]=bsId p[2]=type p[3]=weight p[4]=type p[5]=weight ...
      const map = {};
      for (let i = 2; i + 1 < p.length; i += 2) {
        map[p[i]] = parseFloat(p[i + 1]) || 0;
      }
      dbsv1[p[1]] = map;
    } else if (cmd === '_dlv3') {
      dlv3 = p;
    }
  }

  if (!dlv3) return null;

  const levelNum = parseInt(dlv3[1], 10);
  const balls    = parseInt(dlv3[16], 10) || 1;
  // Last tab field: comma-separated rowSet IDs, one per grid row top→bottom
  const rowSetList = (dlv3[dlv3.length - 1] || '').split(',').filter(Boolean);

  const grid = Array.from({ length: GRID_ROWS }, () => Array(COLS).fill(null));

  // Track how many times each rowSetID has appeared (to advance rowIndex)
  const rsCount = {};

  rowSetList.forEach((rsId, gridRow) => {
    if (gridRow >= GRID_ROWS) return;

    const rowIdx = rsCount[rsId] || 0;
    rsCount[rsId] = rowIdx + 1;

    const rows = dlr[rsId] || {};
    const maxIdx = Math.max(0, ...Object.keys(rows).map(Number));
    const ri = Math.min(rowIdx, maxIdx);
    const rowDef = rows[ri] || {};
    const { dsrId, ctId, bsId, hpFactor = 1.0 } = rowDef;

    if (dsrId && dsr[dsrId]) {
      // Explicit row — _dsr defines exact block types per column
      const cols = dsr[dsrId];
      for (let c = 0; c < COLS; c++) {
        let typeStr = (cols[c] || 'none').trim();
        if (!typeStr || typeStr === 'none') continue;
        if (typeStr.startsWith('t:')) typeStr = typeStr.slice(2);
        if (typeStr === 'ball_standard' || typeStr === 'ball') typeStr = 'ballCrate';
        const type = parseBlockTypeStr(typeStr);
        grid[gridRow][c] = { type, hp: _calcHp(type, hpFactor) };
      }
    } else if (ctId && dbc[ctId] && bsId && dbsv1[bsId]) {
      // Procedural row — _dbc gives per-column probability, _dbsv1 gives block type weights
      const colWeights = dbc[ctId];
      const typeWeights = dbsv1[bsId];
      for (let c = 0; c < COLS; c++) {
        if (Math.random() * 100 < colWeights[c]) {
          const typeStr = _weightedPick(typeWeights) || 'square';
          const type = parseBlockTypeStr(typeStr);
          grid[gridRow][c] = { type, hp: _calcHp(type, hpFactor) };
        }
      }
    }
  });

  return { num: levelNum, balls, grid };
}

export class LevelDB {
  constructor() { this._levels = []; }

  _add(lvl) {
    if (!lvl) return;
    const idx = this._levels.findIndex(l => l.num >= lvl.num);
    if (idx === -1) this._levels.push(lvl);
    else if (this._levels[idx].num === lvl.num) this._levels[idx] = lvl;
    else this._levels.splice(idx, 0, lvl);
  }

  get length() { return this._levels.length; }
  buildLevel(index) { return this._levels[index] || null; }
  byNum(n) { return this._levels.find(l => l.num === n) || null; }
}

export async function loadLevelDB(paths) {
  const db = new LevelDB();
  await Promise.allSettled(
    paths.map(async path => {
      const resp = await fetch(path);
      if (!resp.ok) return;
      const text = await resp.text();
      db._add(parseLevelBakeFile(text));
    })
  );
  console.log(`[LevelDB] ${db.length} levels loaded`);
  return db;
}
