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
        // _dbc id r g b a r2 g2 b2  (0-100 scale RGB)
        // r2 g2 b2 = gradient end color — use end when start is very dark
        const [, id, r, g, b, , r2, g2, b2] = p;
        const toHex = v => Math.round(parseFloat(v || 0) * 255 / 100).toString(16).padStart(2, '0');
        const brightness = parseFloat(r||0) + parseFloat(g||0) + parseFloat(b||0);
        // prefer gradient end color when start is near-black (sum < 30 on 0-100 scale)
        const [cr, cg, cb] = brightness < 30 && r2 ? [r2, g2, b2] : [r, g, b];
        const hex = '#' + [cr, cg, cb].map(toHex).join('');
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
        // _dlr setId rowNum colorId physId shapeId dlsv1Ref hp spatialRef ...
        // p[6]=dlsv1Ref (legacy, ignored), p[7]=hp, p[8]=spatialRef (none=uniform, else _dsr id)
        const setId    = p[1];
        const rowNum   = p[2];
        const colorId  = p[3];
        const physId   = p[4];
        const shapeId  = p[5];
        // p[6] = dlsv1 ref (skip)
        const hp        = p[7];
        const spatialRef = p[8] || 'none'; // 'none' = uniform; _dsr id = spatial row
        if (!this._setRows.has(setId)) this._setRows.set(setId, []);
        this._setRows.get(setId).push({
          rowNum: parseInt(rowNum) || 0,
          colorId, physId, shapeId,
          spatialRef,
          hp: parseFloat(hp) || 1
        });

      } else if (cmd === '_dlv3') {
        // _dlv3 levelNum theme goalType [score balls]* ballCount cols startRow ballCount2 turns params blockSetList
        // blockSetList is last tab field, comma-separated set IDs
        const levelNum = parseInt(p[1]);
        // last tab field is blockSetList; second-to-last is params pipe string
        const blockSetList = p[p.length - 1];
        const blockSets = blockSetList ? blockSetList.split(',').filter(Boolean) : [];
        // p[16] = starting ball count (confirmed from levelBake format analysis)
        // Structure: p[4..11] = star thresholds, p[12]=maxRows?, p[13]=cols,
        //            p[14]=?, p[15]=startRow, p[16]=ballCount, p[17]=params, p[18]=blockSets
        const balls = parseInt(p[16]) || 1;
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

        if (row.spatialRef && row.spatialRef !== 'none' && this._srRows.has(row.spatialRef)) {
          // spatial row: each col has its own cell type from _dsr definition
          const cols = this._srRows.get(row.spatialRef);
          for (let c = 0; c < COLS; c++) {
            const cellType = cols[c] || 'none';
            gridRow[c] = _parseCellType(cellType, row);
          }
        } else if (row.colorId && row.colorId !== 'X' && row.colorId !== 'none') {
          // uniform row: all cols same color/shape from _dbc/_dbsv1 definitions
          const color  = this._colors.get(row.colorId) || '#8888ff';
          const shape  = this._shapes.get(row.shapeId) || 'square';
          const hp     = Math.max(1, Math.round(row.hp * 5));
          for (let c = 0; c < COLS; c++) {
            gridRow[c] = { shape, hp, color, isBomb: false, isBallPickup: false };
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
