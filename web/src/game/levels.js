// levels.js — Piffle level database loader
// Parses real Piffle levelBake format from IPA asset files
// levelBake commands: _dbc, _dbp, _dbsv1, _dsr, _dlr, _dlv3
import { BlockType, parseBlockTypeStr, isBallPickup } from './blocktypes.js';

const COLS = 7;

// HP scaling — mirrors LevelRowMeta.regularHPFactor logic
// rawHp is the integer from _dsr cell; factor = 5 matches observed block HP
function _calcHp(type, rawHp) {
  if (isBallPickup(type)) return 0;
  if (type === BlockType.unbreakable) return 999;
  return Math.max(1, Math.round((rawHp || 1) * 5));
}

// Parse a single _dsr row into an array of COLS grid cells
// _dsr format: col0 | col1 | ... | col6  (pipe-separated)
// each cell: "typeName:hp" or "typeName" or empty
function _parseDsrRow(rowStr) {
  const cells = rowStr.split('|');
  const out = Array(COLS).fill(null);
  for (let c = 0; c < COLS && c < cells.length; c++) {
    const cell = cells[c].trim();
    if (!cell || cell === 'none' || cell === '0') continue;

    // cell formats seen in Piffle levelBake:
    //   "square:3"  "ballCrate"  "bombSquare:1"  "unbreakable"  "ball_standard"
    let typeStr = cell, rawHp = 1;
    const colon = cell.indexOf(':');
    if (colon !== -1) {
      typeStr = cell.slice(0, colon);
      rawHp = parseInt(cell.slice(colon + 1), 10) || 1;
    }

    // map "ball_standard" → ballCrate
    if (typeStr === 'ball_standard' || typeStr === 'ball') typeStr = 'ballCrate';

    const type = parseBlockTypeStr(typeStr);
    out[c] = { type, hp: _calcHp(type, rawHp) };
  }
  return out;
}

// A single loaded level
class LevelData {
  constructor(num, balls, rows) {
    this.num = num;      // 0-indexed level number
    this.balls = balls;  // starting ball count (LevelMeta.startingBallCount)
    this.grid = rows;    // array of ROWS arrays of COLS cells
  }
}

// Parse a level file (the levelBake text format)
// File has blocks of commands; each level is separated by _dbc (define block count?)
// Format overview:
//   _dlv3 <tab> id <tab> levelNum <tab> ... <tab> ballCount <tab> ...
//   _dlr  <tab> rowIndex <tab> ... (row meta)
//   _dsr  <tab> rowIndex <tab> rowData
//   _dbsv1 <tab> ...  (block set)
//   _dbp <tab> ...    (block params)
//   _dbc <tab> ...    (block count / separator)
function _parseLevelBakeText(text) {
  const levels = [];
  const lines = text.split('\n');

  // We collect rows per level; _dlv3 starts a new level record
  let curBalls = 1;
  let curNum = 0;
  let curRows = {}; // rowIndex → cell array

  function flushLevel() {
    if (Object.keys(curRows).length === 0) return;
    // Compose into 9-row grid (Piffle always uses 9 visible rows)
    const ROWS = 9;
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (const [ridx, cells] of Object.entries(curRows)) {
      const r = parseInt(ridx, 10);
      if (r >= 0 && r < ROWS) grid[r] = cells;
    }
    levels.push(new LevelData(curNum, curBalls, grid));
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split('\t');
    const cmd = parts[0];

    if (cmd === '_dlv3') {
      // flush previous level
      flushLevel();
      curRows = {};
      // _dlv3 params (from LevelMeta field order in C# dump):
      // p[0]=cmd, p[1]=levelID, p[2]=mapId, p[3]=revision,
      // p[4]=levelNumber(0-idx), p[5]=startRowAdvance, p[6]=rowAdvance,
      // p[7]=starsToUnlock, ... p[16]=startingBallCount
      curNum = parseInt(parts[4], 10) || (levels.length);
      curBalls = parseInt(parts[16], 10) || 1;
    } else if (cmd === '_dsr') {
      // _dsr <tab> rowIndex <tab> rowData
      if (parts.length >= 3) {
        const rowIndex = parseInt(parts[1], 10);
        const rowData = parts[2] || '';
        curRows[rowIndex] = _parseDsrRow(rowData);
      }
    }
    // _dlr, _dbsv1, _dbp, _dbc — skip for now (block set info, not needed for MVP)
  }
  flushLevel();
  return levels;
}

// LevelDB — holds all loaded levels
export class LevelDB {
  constructor() {
    this._levels = [];
  }

  // Load from a fetched text string (the .levelBake file content)
  parseFile(text) {
    const parsed = _parseLevelBakeText(text);
    this._levels.push(...parsed);
    return parsed.length;
  }

  get length() { return this._levels.length; }

  get(index) { return this._levels[index] || null; }

  // Build a level suitable for PiffleGame.startLevel()
  buildLevel(index) {
    return this.get(index);
  }
}

// loadLevelDB — fetch and parse all level files from the given paths
// Returns a resolved LevelDB instance
export async function loadLevelDB(levelPaths) {
  const db = new LevelDB();
  const results = await Promise.allSettled(
    levelPaths.map(async (path) => {
      const resp = await fetch(path);
      if (!resp.ok) throw new Error(`Failed to fetch level: ${path} (${resp.status})`);
      const text = await resp.text();
      return db.parseFile(text);
    })
  );
  const errors = results.filter(r => r.status === 'rejected');
  if (errors.length) {
    console.warn(`[LevelDB] ${errors.length} level file(s) failed to load`);
  }
  console.log(`[LevelDB] Loaded ${db.length} levels total`);
  return db;
}
