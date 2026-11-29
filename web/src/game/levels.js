// levels.js — levelBake parser + LevelDB
// levelBake commands: _dbc _dbp _dbsv1 _dsr _dlsv1 _dlr _dlv3

export class LevelDB {
  constructor() {
    this._colors = new Map();      // id -> hex string
    this._physics = new Map();     // id -> {bounce, mass}
    this._shapes = new Map();      // id -> string
    this._rows = new Map();        // id -> array of cell defs
    this._spatialRows = new Map(); // id -> array of cell defs
    this._levelDefs = new Map();   // id -> {rows:[rowId,...], goal}
    this.levels = [];              // ordered level array
  }

  parseFile(text, fileIndex) {
    for (const rawLine of text.split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;
      const parts = line.split('\t');
      const cmd = parts[0];

      if (cmd === '_dbc') {
        // color: _dbc\tid\tr\tg\tb\ta
        const [, id, r, g, b] = parts;
        const hex = '#' + [r,g,b].map(v => parseInt(v).toString(16).padStart(2,'0')).join('');
        this._colors.set(id, hex);

      } else if (cmd === '_dbp') {
        // physics: _dbp\tid\tbounce\tmass
        const [, id, bounce, mass] = parts;
        this._physics.set(id, { bounce: parseFloat(bounce), mass: parseFloat(mass) });

      } else if (cmd === '_dbsv1') {
        // shape: _dbsv1\tid\tshapeName
        const [, id, shapeName] = parts;
        this._shapes.set(id, shapeName || 'square');

      } else if (cmd === '_dsr') {
        // row definition: _dsr\tid\t[cell...] each cell: colorId:shapeId:hp:flags
        const [, id, ...cells] = parts;
        this._rows.set(id, cells.map(c => _parseCell(c)));

      } else if (cmd === '_dlsv1') {
        // spatial row: _dlsv1\tid\t[col:colorId:shapeId:hp:flags ...]
        const [, id, ...cells] = parts;
        this._spatialRows.set(id, cells.map(c => _parseSpatialCell(c)));

      } else if (cmd === '_dlr') {
        // level row ref: _dlr\tlevelId\trowId
        const [, levelId, rowId] = parts;
        if (!this._levelDefs.has(levelId)) this._levelDefs.set(levelId, { rows: [], goal: 1 });
        this._levelDefs.get(levelId).rows.push(rowId);

      } else if (cmd === '_dlv3') {
        // level def: _dlv3\tid\tgoal\t[rowId...]
        const [, id, goal, ...rows] = parts;
        this._levelDefs.set(id, { rows, goal: parseInt(goal) || 1 });
      }
    }
  }

  buildLevel(num) {
    // try direct numeric key, or index into levels array
    const key = String(num);
    let def = this._levelDefs.get(key);
    if (!def && this.levels[num]) def = this.levels[num];
    if (!def) return null;

    // build 9-row grid (rows from top)
    const grid = Array.from({ length: 9 }, () => Array(7).fill(null));
    const rowDefs = def.rows || [];

    for (let r = 0; r < Math.min(rowDefs.length, 9); r++) {
      const rowId = rowDefs[r];
      const cells = this._rows.get(rowId) || this._spatialRows.get(rowId) || [];
      for (const cell of cells) {
        const col = cell.col !== undefined ? cell.col : cells.indexOf(cell);
        if (col >= 0 && col < 7) {
          grid[r][col] = {
            shape: this._shapes.get(cell.shapeId) || 'square',
            hp: cell.hp || 1,
            color: this._colors.get(cell.colorId) || '#888',
            isBomb: !!(cell.flags & 1),
            isBallPickup: !!(cell.flags & 2),
          };
        }
      }
    }

    return { num, grid, goal: def.goal };
  }
}

function _parseCell(str) {
  if (!str) return { colorId:'', shapeId:'', hp:1, flags:0 };
  const [colorId='', shapeId='', hp='1', flags='0'] = str.split(':');
  return { colorId, shapeId, hp: parseInt(hp)||1, flags: parseInt(flags)||0 };
}

function _parseSpatialCell(str) {
  if (!str) return { col:0, colorId:'', shapeId:'', hp:1, flags:0 };
  const [col='0', colorId='', shapeId='', hp='1', flags='0'] = str.split(':');
  return { col: parseInt(col)||0, colorId, shapeId, hp: parseInt(hp)||1, flags: parseInt(flags)||0 };
}

export async function loadLevelDB(textFetcher, maxLevels = 500, db = null) {
  if (!db) db = new LevelDB();
  const promises = [];
  for (let i = 0; i < maxLevels; i++) {
    const idx = i;
    promises.push(
      Promise.resolve(textFetcher(`gamedata/text/levelBake_${idx}.txt`))
        .then(r => typeof r === 'string' ? r : (r && r.ok ? r.text() : ''))
        .then(text => { if (text) { db.parseFile(text, idx); } })
        .catch(() => {})
    );
  }
  await Promise.all(promises);
  // Build ordered levels list
  for (let i = 0; i < maxLevels; i++) {
    const lvl = db.buildLevel(i);
    if (lvl) db.levels.push(lvl);
  }
  return db;
}
