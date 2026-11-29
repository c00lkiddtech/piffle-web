// levels.js — levelBake parser + LevelDB (real Piffle format)
//
// levelBake format per file (levelBake_N.txt):
//   _dbc  id r g b a r2 g2 b2        — color definition (gradient start+end, 0-100 scale)
//   _dbp  id v0 v1 v2 v3 v4 v5 v6    — physics (per-column weights, unused for now)
//   _dbsv1 id shape1 w1 shape2 w2 …  — block shape set (weighted)
//   _dsr  id col0 col1 … col6         — simple spatial row (7 cols, "none"/"square"/"t:ball_standard"/etc)
//   _dlsv1 id [col:colorId …]         — legacy spatial row (unused)
//   _dlr  levelSetId rowNum colorId physId shapeId layoutId hp type … — row reference
//         layoutId="X" uses colorId/physId/shapeId for the row's blocks
//         layoutId=ref → _dsr id used for per-cell types
//   _dlv3 levelNum theme goalType [score balls]… totalBalls cols startRow ballCount turnCount params blockSetList
//         blockSetList = comma-separated levelSetIds (last tab field)

export class LevelDB {
  constructor() {
    this._colors   = new Map(); // id -> css hex string
    this._physics  = new Map(); // id -> number[] (7 weights)
    this._shapes   = new Map(); // id -> string (primary shape name)
    this._srRows   = new Map(); // id -> string[] (7 cell-type strings per col)
    this._setRows  = new Map(); // setId -> { rowNum, colorId, physId, shapeId, layoutId, hp }[]
    this._levelDefs= new Map(); // levelNum -> { blockSets: string[], balls: number }
    this.levels    = [];        // ordered, 0-indexed
  }

  parseFile(text, _fileIndex) {
    for (const rawLine of text.split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;
      const p = line.split('\t');
      const cmd = p[0];

      if (cmd === '_dbc') {
        // _dbc id r g b a r2 g2 b2  (0-100 scale)
        const [, id, r, g, b] = p;
        const hex = '#' + [r, g, b].map(v => {
          const n = Math.round(parseFloat(v || 0) * 255 / 100);
          return n.toString(16).padStart(2, '0');
        }).join('');
        this._colors.set(id, hex);

      } else if (cmd === '_dbp') {
        const [, id, ...vals] = p;
        this._physics.set(id, vals.map(Number));

      } else if (cmd === '_dbsv1') {
        const [, id, shape1] = p;
        this._shapes.set(id, shape1 || 'square');

      } else if (cmd === '_dsr') {
        // _dsr id col0 col1 col2 col3 col4 col5 col6
        const [, id, ...cols] = p;
        this._srRows.set(id, cols); // 7 strings: "none","square","t:ball_standard","bombsquare",etc

      } else if (cmd === '_dlr') {
        // _dlr setId rowNum colorId physId shapeId layoutId hp type ...
        const [, setId, rowNum, colorId, physId, shapeId, layoutId, hp] = p;
        if (!this._setRows.has(setId)) this._setRows.set(setId, []);
        this._setRows.get(setId).push({
          rowNum: parseInt(rowNum) || 0,
          colorId, physId, shapeId, layoutId,
          hp: parseFloat(hp) || 1
        });

      } else if (cmd === '_dlv3') {
        // _dlv3 levelNum theme goalType [score balls]* ballCount cols startRow ballCount2 turns params blockSetList
        // blockSetList is last tab field, comma-separated set IDs
        const levelNum = parseInt(p[1]);
        // last tab field is blockSetList
        const blockSetList = p[p.length - 1];
        const blockSets = blockSetList ? blockSetList.split(',').filter(Boolean) : [];
        // balls available = field at index 11 (ballCount)
        const balls = parseInt(p[11]) || 1;
        if (!isNaN(levelNum)) {
          this._levelDefs.set(levelNum, { blockSets, balls });
        }
      }
    }
  }

  buildLevel(num) {
    const def = this._levelDefs.get(num);
    if (!def) return null;

    // A "level" in Piffle = initial board state from first blockset
    // The blockSets list defines rows that scroll in over turns.
    // For our web port: build the initial grid from the first blockset.
    // If there are multiple blocksets, stack them (the grid starts with all visible rows).

    const COLS = 7;
    const grid = []; // array of rows, each row = array of 7 cells (or null)

    for (const setId of def.blockSets) {
      const rows = this._setRows.get(setId);
      if (!rows) continue;

      // Sort rows by rowNum
      const sorted = [...rows].sort((a, b) => a.rowNum - b.rowNum);

      for (const row of sorted) {
        const gridRow = Array(COLS).fill(null);

        if (row.layoutId && row.layoutId !== 'X' && this._srRows.has(row.layoutId)) {
          // spatial row: each col has its own cell type
          const cols = this._srRows.get(row.layoutId);
          for (let c = 0; c < COLS; c++) {
            const cellType = cols[c] || 'none';
            gridRow[c] = _parseCellType(cellType, row);
          }
        } else if (row.colorId !== 'X' && row.colorId) {
          // uniform row: all cols same color/shape
          const color  = this._colors.get(row.colorId) || '#888';
          const shape  = this._shapes.get(row.shapeId) || 'square';
          for (let c = 0; c < COLS; c++) {
            gridRow[c] = { shape, hp: Math.max(1, Math.round(row.hp * 5)), color, isBomb: false, isBallPickup: false };
          }
        }
        // only add row if it has at least one block
        if (gridRow.some(Boolean)) grid.push(gridRow);
      }
    }

    if (!grid.length) return null;
    return { num, grid, balls: def.balls };
  }
}

function _parseCellType(cellType, row) {
  if (!cellType || cellType === 'none') return null;
  if (cellType.startsWith('t:ball_standard')) {
    // ball pickup
    return { shape: 'ballPickup', hp: 0, color: '#7ee8fa', isBomb: false, isBallPickup: true };
  }
  const isBomb = cellType.includes('bomb');
  return {
    shape: cellType,
    hp: 5,
    color: '#888',
    isBomb,
    isBallPickup: false,
  };
}

export async function loadLevelDB(textFetcher, maxLevels = 500, db = null) {
  if (!db) db = new LevelDB();

  // Load files in parallel
  const promises = [];
  for (let i = 0; i < maxLevels; i++) {
    const idx = i;
    promises.push(
      Promise.resolve(textFetcher(`gamedata/text/levelBake_${idx}.txt`))
        .then(r => typeof r === 'string' ? r : (r && r.ok ? r.text() : null))
        .then(text => { if (text) db.parseFile(text, idx); })
        .catch(() => {})
    );
  }
  await Promise.all(promises);

  // Build ordered levels array (compact, skip nulls)
  for (let i = 0; i < maxLevels; i++) {
    const lvl = db.buildLevel(i);
    if (lvl) db.levels.push(lvl);
  }
  return db;
}
