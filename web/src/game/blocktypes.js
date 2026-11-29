// blocktypes.js — Real BlockType enum + helpers
// Values from IL2CPP C# dump: Assembly-CSharp/BlockType.cs (via Cpp2IL diffable-cs)
// Extracted from com.hipsterwhale.piffle-4.608 UnityFramework (Unity 6000.3.6f1 / IL2CPP)

export const BlockType = {
  none:0, square:1, angle:2, diamond:3, rotating:4,
  squareHard:5, squareVeryHard:6,
  giftCrate:7, ballCrate:8,
  bombSquare:9, bombHorizontal:10, bombVertical:11,
  rareDropCrate:12, iceLeftRight:13,
  blobGreen:23, edge:24, angleEdge:25, boulder:26, angleSmall:27,
  sand:28, unbreakable:29, lockBlock:30, keyBlock:31,
  boulderRolling:32, iceRolling:33, gem:35, randomizer:36,
  plusOnePowerup:37, pineapple:38, ooze:39,
  scatter:40, scatterPiece:41, pinata:42,
  armouredSquareOneSide:43, armouredSquareTwoSides:44, armouredAngle:45,
  polymorph:46, goldBallCrate:47, jelly:48,
  direction:49, knock:50, painting:51, anchor:52,
  shelled:53, sinkHole:54, sinkHoleExit:55, hermit:56
};

const BLOCK_STR_MAP = {
  'square':BlockType.square, 'angle':BlockType.angle, 'diamond':BlockType.diamond,
  'rotating':BlockType.rotating, 'squarehard':BlockType.squareHard,
  'squareveryhard':BlockType.squareVeryHard,
  'giftcrate':BlockType.giftCrate, 'ballcrate':BlockType.ballCrate,
  'ballstandard':BlockType.ballCrate, 'ball_standard':BlockType.ballCrate,
  'bombsquare':BlockType.bombSquare, 'bombhorizontal':BlockType.bombHorizontal,
  'bombvertical':BlockType.bombVertical,
  'raredropcrate':BlockType.rareDropCrate, 'iceleftright':BlockType.iceLeftRight,
  'blobgreen':BlockType.blobGreen, 'edge':BlockType.edge, 'angleedge':BlockType.angleEdge,
  'boulder':BlockType.boulder, 'anglesmall':BlockType.angleSmall,
  'sand':BlockType.sand, 'unbreakable':BlockType.unbreakable,
  'lockblock':BlockType.lockBlock, 'keyblock':BlockType.keyBlock,
  'gem':BlockType.gem, 'randomizer':BlockType.randomizer,
  'plusonepowerup':BlockType.plusOnePowerup, 'pineapple':BlockType.pineapple,
  'ooze':BlockType.ooze, 'pinata':BlockType.pinata, 'jelly':BlockType.jelly,
  'boulder_rolling':BlockType.boulderRolling, 'boulderrolling':BlockType.boulderRolling,
};

export function parseBlockTypeStr(str) {
  if (!str || str === 'none') return BlockType.none;
  const low = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  return BLOCK_STR_MAP[low] ?? BlockType.square;
}

export const isUnbreakable = t => t === BlockType.unbreakable;
export const isBallPickup  = t => t === BlockType.ballCrate || t === BlockType.goldBallCrate || t === BlockType.plusOnePowerup;
export const isBomb        = t => t === BlockType.bombSquare || t === BlockType.bombHorizontal || t === BlockType.bombVertical;
export const isBombSquare  = t => t === BlockType.bombSquare;
export const isBombHoriz   = t => t === BlockType.bombHorizontal;
export const isBombVert    = t => t === BlockType.bombVertical;

export const BLOCK_COLORS = {
  [BlockType.square]:           '#5b7bde',
  [BlockType.squareHard]:       '#c33',
  [BlockType.squareVeryHard]:   '#722',
  [BlockType.angle]:            '#3a9',
  [BlockType.diamond]:          '#c7a',
  [BlockType.bombSquare]:       '#e63',
  [BlockType.bombHorizontal]:   '#e63',
  [BlockType.bombVertical]:     '#e63',
  [BlockType.ballCrate]:        '#7ee8fa',
  [BlockType.goldBallCrate]:    '#ffd700',
  [BlockType.plusOnePowerup]:   '#7ee8fa',
  [BlockType.giftCrate]:        '#f4c',
  [BlockType.rareDropCrate]:    '#fa0',
  [BlockType.pinata]:           '#d4f',
  [BlockType.unbreakable]:      '#444',
  [BlockType.gem]:              '#0ff',
  [BlockType.jelly]:            '#8f8',
  [BlockType.sand]:             '#ca8',
  [BlockType.ooze]:             '#4b2',
  [BlockType.pineapple]:        '#fc3',
  [BlockType.boulder]:          '#876',
  [BlockType.boulderRolling]:   '#876',
  [BlockType.lockBlock]:        '#888',
  [BlockType.keyBlock]:         '#fd0',
};

export function blockColor(type, colorOverride) {
  return colorOverride || BLOCK_COLORS[type] || '#5b7bde';
}
