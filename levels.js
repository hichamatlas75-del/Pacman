/**
 * PAC-PULSE — Niveaux progressifs, thèmes de couleurs vives et paramètres de difficulté
 * Grille standardisée 19x21 :
 *   # = Mur | . = Pastille | o = Super-pastille | ' ' = Couloir vide
 *   = = Porte maison fantômes | G = Intérieur maison | P = Départ Pac-Man | F = Apparition fruit
 */
const LEVEL_THEMES = [
  {
    name: 'Riviera Électrique',
    wallStroke: '#00B4FF',
    wallCore: '#8CE6FF',
    wallGlow: 'rgba(0, 180, 255, 0.55)',
    wallFill: 'rgba(0, 90, 160, 0.22)',
    bgGlow: 'rgba(0, 180, 255, 0.14)',
    pellet: '#FFF3C4',
    power: '#FF3D68',
    accent: '#00E5FF',
    fruit: { icon: 'cherry', label: 'Cerise Néon', points: 150, color: '#FF2E54' },
    map: [
      '###################',
      '#........#........#',
      '#o##.###.#.###.##o#',
      '#.................#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '####.### # ###.####',
      '   #.#       #.#   ',
      '####.# ##=## #.####',
      '    .  #GGG#  .    ',
      '####.# ##### #.####',
      '   #.#   F   #.#   ',
      '####.# ##### #.####',
      '#........#........#',
      '#.##.###.#.###.##.#',
      '#o.#.....P.....#.o#',
      '##.#.#.#####.#.#.##',
      '#....#...#...#....#',
      '#.######.#.######.#',
      '#.................#',
      '###################'
    ]
  },
  {
    name: 'Oasis Émeraude',
    wallStroke: '#00E676',
    wallCore: '#A7FFCB',
    wallGlow: 'rgba(0, 230, 118, 0.52)',
    wallFill: 'rgba(0, 115, 62, 0.22)',
    bgGlow: 'rgba(0, 230, 118, 0.13)',
    pellet: '#FFF9D6',
    power: '#FF9100',
    accent: '#00E676',
    fruit: { icon: 'strawberry', label: 'Fraise Pulse', points: 300, color: '#FF4B72' },
    map: [
      '###################',
      '#o...............o#',
      '#.##.###.#.###.##.#',
      '#.#......#......#.#',
      '#.#.####.#.####.#.#',
      '#........#........#',
      '#.##.### # ###.##.#',
      '#....#       #....#',
      '####.# ##=## #.####',
      '    .  #GGG#  .    ',
      '####.# ##### #.####',
      '#....#   F   #....#',
      '#.##.###.#.###.##.#',
      '#..#...........#..#',
      '##.#.##.###.##.#.##',
      '#........P........#',
      '#.##.###.#.###.##.#',
      '#o##.....#.....##o#',
      '#.##.#########.##.#',
      '#.................#',
      '###################'
    ]
  },
  {
    name: 'Solaire Vermillon',
    wallStroke: '#FF3B5C',
    wallCore: '#FFB3C1',
    wallGlow: 'rgba(255, 59, 92, 0.55)',
    wallFill: 'rgba(148, 22, 48, 0.24)',
    bgGlow: 'rgba(255, 59, 92, 0.14)',
    pellet: '#FFF3C4',
    power: '#00E5FF',
    accent: '#FF3B5C',
    fruit: { icon: 'orange', label: 'Mandarine Solaire', points: 500, color: '#FF9100' },
    map: [
      '###################',
      '#....#.......#....#',
      '#o##.#.#####.#.##o#',
      '#.................#',
      '#.####.#####.####.#',
      '#.#......#......#.#',
      '#.#.#### # ####.#.#',
      '#......       ....#',
      '####.# ##=## #.####',
      '    .  #GGG#  .    ',
      '####.# ##### #.####',
      '#......  F  ......#',
      '#.####.#####.####.#',
      '#....#...#...#....#',
      '#.##.###.#.###.##.#',
      '#o.......P.......o#',
      '####.#.#####.#.####',
      '#....#...#...#....#',
      '#.##.###.#.###.##.#',
      '#.................#',
      '###################'
    ]
  },
  {
    name: 'Lagon Tropique',
    wallStroke: '#00F0B5',
    wallCore: '#B2FFF0',
    wallGlow: 'rgba(0, 240, 181, 0.52)',
    wallFill: 'rgba(0, 118, 92, 0.22)',
    bgGlow: 'rgba(0, 240, 181, 0.13)',
    pellet: '#FFF6D1',
    power: '#FFB800',
    accent: '#00F0B5',
    fruit: { icon: 'melon', label: 'Melon Émeraude', points: 750, color: '#00E676' },
    map: [
      '###################',
      '#........#........#',
      '#o######.#.######o#',
      '#.#.............#.#',
      '#.#.##.#####.##.#.#',
      '#...#....#....#...#',
      '#.#.#.## # ##.#.#.#',
      '#.....       .....#',
      '####.# ##=## #.####',
      '    .  #GGG#  .    ',
      '####.# ##### #.####',
      '#.....   F   .....#',
      '#.##.#########.##.#',
      '#..#.....#.....#..#',
      '##.#.###.#.###.#.##',
      '#........P........#',
      '#.##.#########.##.#',
      '#o.#.....#.....#.o#',
      '#..#.###.#.###.#..#',
      '#.................#',
      '###################'
    ]
  },
  {
    name: 'Or Impérial',
    wallStroke: '#FFAB00',
    wallCore: '#FFE57F',
    wallGlow: 'rgba(255, 171, 0, 0.54)',
    wallFill: 'rgba(145, 92, 0, 0.24)',
    bgGlow: 'rgba(255, 171, 0, 0.14)',
    pellet: '#FFFDF0',
    power: '#2979FF',
    accent: '#FFAB00',
    fruit: { icon: 'star', label: 'Étoile Impériale', points: 1000, color: '#00E5FF' },
    map: [
      '###################',
      '#o...#.......#...o#',
      '#.##.#.#####.#.##.#',
      '#..#...........#..#',
      '##.#.##.###.##.#.##',
      '#....#...#...#....#',
      '#.####.# # #.####.#',
      '#......       ....#',
      '####.# ##=## #.####',
      '    .  #GGG#  .    ',
      '####.# ##### #.####',
      '#....#   F   #....#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '#.######.#.######.#',
      '#o.......P.......o#',
      '#.##.###.#.###.##.#',
      '#..#.....#.....#..#',
      '#..#.#########.#..#',
      '#.................#',
      '###################'
    ]
  }
];

function getLevelConfig(levelNumber) {
  const idx = (levelNumber - 1) % LEVEL_THEMES.length;
  const cycle = Math.floor((levelNumber - 1) / LEVEL_THEMES.length);
  const theme = LEVEL_THEMES[idx];

  // Courbe de progression fluide : chaque niveau accélère et rend les fantômes plus tactiques
  const pacSpeed = Math.min(7.8, 5.5 + (levelNumber - 1) * 0.22);
  const ghostSpeed = Math.min(7.4, 4.75 + (levelNumber - 1) * 0.26);
  const frightDuration = Math.max(2.6, 7.6 - (levelNumber - 1) * 0.58);
  const scatterScale = Math.max(0.45, 1 - (levelNumber - 1) * 0.08);
  const releaseDelay = Math.max(1.2, 3.6 - (levelNumber - 1) * 0.3);
  const fruitBonus = Math.round(theme.fruit.points * (1 + cycle * 0.6));

  return {
    levelNumber,
    cycle,
    name: cycle > 0 ? `${theme.name} +${cycle}` : theme.name,
    theme,
    pacSpeed,
    ghostSpeed,
    frightSpeed: Math.max(2.6, ghostSpeed * 0.56),
    eatenSpeed: 10.5,
    frightDuration,
    scatterScale,
    releaseDelay,
    fruitBonus,
    levelClearBonus: 500 + levelNumber * 250
  };
}

window.LEVEL_THEMES = LEVEL_THEMES;
window.getLevelConfig = getLevelConfig;
