// Origen y tamaño de cada fotograma en effects.png. Dirección por fila, tiempo por columna.
// offsetX positivo mueve a la derecha; offsetY positivo baja el efecto antes del zoom.
export const effectSheets = {
  // Hoja de air_orb
  air_orb: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 0, "width": 32, "height": 32, "columns": 6, "rows": 1},
  // Hoja de air_vortex
  air_vortex: {"x": 192, "y": 0, "width": 24, "height": 24, "columns": 16, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de airslash
  airslash: {"offsetX": 0, "offsetY": 0, "x": 576, "y": 0, "width": 32, "height": 16, "columns": 8, "rows": 1},
  // Hoja de aural_sphere
  aural_sphere: {"offsetX": 0, "offsetY": 0, "x": 832, "y": 0, "width": 32, "height": 32, "columns": 3, "rows": 8},
  // Descarga de la batería.
  battery: {"x": 928, "y": 0, "width": 88, "height": 88, "columns": 9, "rows": 1, "offsetX": 0, "offsetY": 0, "base": 44},
  // Hoja de bell_toll
  bell_toll: {"x": 1720, "y": 0, "width": 64, "height": 64, "columns": 16, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de bird
  bird: {"offsetX": 0, "offsetY": 0, "x": 2744, "y": 0, "width": 80, "height": 64, "columns": 1, "rows": 8},
  // Hoja de bite
  bite: {"offsetX": 0, "offsetY": 0, "x": 2824, "y": 0, "width": 56, "height": 40, "columns": 4, "rows": 8},
  // Hueso olvidado: vuelo.
  bone_throw: {"x": 0, "y": 512, "width": 16, "height": 16, "columns": 8, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hueso olvidado: impacto.
  bone_impact: {"x": 128, "y": 512, "width": 56, "height": 48, "columns": 6, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Recogida de equipo.
  boost: {"x": 464, "y": 512, "width": 40, "height": 48, "columns": 15, "rows": 1, "offsetX": 0, "offsetY": -19},
  // Hoja de bounty
  bounty: {"offsetX": 0, "offsetY": 0, "x": 1064, "y": 512, "width": 16, "height": 16, "columns": 3, "rows": 1},
  // Hoja de circle_cut
  circle_cut: {"x": 1112, "y": 512, "width": 32, "height": 48, "columns": 16, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de cosmic_sphere
  cosmic_sphere: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 560, "width": 72, "height": 64, "columns": 36, "rows": 1},
  // Hoja de cover
  cover: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 624, "width": 56, "height": 40, "columns": 21, "rows": 1},
  // Hoja de curse
  curse: {"offsetX": 0, "offsetY": 0, "x": 1176, "y": 624, "width": 64, "height": 48, "columns": 19, "rows": 1},
  // Hoja de dark_cut
  dark_cut: {"x": 2392, "y": 624, "width": 32, "height": 32, "columns": 3, "rows": 8, "offsetX": 0, "offsetY": 0},
  // Hoja de dealer_slap
  dealer_slap: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 880, "width": 64, "height": 56, "columns": 23, "rows": 1},
  // Hoja de death_chant
  death_chant: {"x": 0, "y": 936, "width": 64, "height": 64, "columns": 35, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de double_fang
  double_fang: {"offsetX": 0, "offsetY": 0, "x": 2240, "y": 936, "width": 24, "height": 24, "columns": 2, "rows": 8},
  // Hoja de doubleorb
  doubleorb: {"x": 0, "y": 1128, "width": 48, "height": 24, "columns": 34, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de echo_area
  echo_area: {"offsetX": 0, "offsetY": 0, "x": 1632, "y": 1128, "width": 80, "height": 72, "columns": 15, "rows": 1},
  // Hoja de electricball
  electric_ball: {"offsetX": 0, "offsetY": 0, "x": 2832, "y": 1128, "width": 16, "height": 16, "columns": 6, "rows": 1},
  // Cadena de la escama de Groudon; el segundo cuadro propaga la siguiente erupción.
  erupt: {"x": 2928, "y": 1128, "width": 32, "height": 32, "columns": 3, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Cuerno de Rhyhorn; una celda por dirección.
  fang: {"x": 3024, "y": 1128, "width": 16, "height": 16, "columns": 2, "rows": 4, "offsetX": 0, "offsetY": 0},
  // Giro de Colmillo de Mamoswine.
  fangaround: {"x": 0, "y": 1200, "width": 56, "height": 40, "columns": 12, "rows": 1, "offsetX": 0, "offsetY": 0, "base": 29},
  // Reacción de Emplumado.
  featherfall: {"x": 672, "y": 1200, "width": 72, "height": 64, "columns": 23, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de fire_area
  fire_area: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 1264, "width": 80, "height": 80, "columns": 15, "rows": 1},
  // Hoja de fire_core_orb
  fire_core_orb: {"offsetX": 0, "offsetY": 0, "x": 1200, "y": 1264, "width": 32, "height": 32, "columns": 12, "rows": 1},
  // Ardiente con Espiga o Cuerno; una fila por dirección.
  fire_spike: {"x": 1584, "y": 1264, "width": 16, "height": 16, "columns": 4, "rows": 8, "offsetX": 0, "offsetY": 0},
  // Hoja de fireball
  fireball: {"offsetX": 0, "offsetY": -22, "x": 1648, "y": 1264, "width": 32, "height": 64, "columns": 12, "rows": 1},
  // Llamarada del broche.
  flare: {"x": 2032, "y": 1264, "width": 32, "height": 32, "columns": 12, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Atacante congelado por un bloqueo de Concha de Shellder.
  frozen: {"x": 2416, "y": 1264, "width": 32, "height": 31, "columns": 6, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de gem_aura
  gem_aura: {"x": 0, "y": 1392, "width": 48, "height": 40, "columns": 38, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Crecimiento por esencia.
  grow: {"x": 1824, "y": 1392, "width": 40, "height": 8, "columns": 8, "rows": 1, "offsetX": 0, "offsetY": -5},
  // Baya, curación de Arbóreo o Regenerativo.
  heal: {"x": 2144, "y": 1392, "width": 52, "height": 48, "columns": 13, "rows": 1, "offsetX": 0, "offsetY": -16},
  // Hoja de heal_aura
  heal_aura: {"x": 0, "y": 1440, "width": 72, "height": 64, "columns": 35, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de hydro_burst
  hydro_burst: {"offsetX": 0, "offsetY": 0, "x": 2520, "y": 1440, "width": 32, "height": 24, "columns": 2, "rows": 8},
  // Hoja de ice_spike
  ice_spike: {"offsetX": 0, "offsetY": 0, "x": 2824, "y": 1440, "width": 16, "height": 16, "columns": 1, "rows": 8},
  // Hoja de iron_bomb
  iron_bomb: {"x": 0, "y": 1760, "width": 32, "height": 32, "columns": 13, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Impacto de Ancestral.
  iron_hit: {"x": 416, "y": 1760, "width": 72, "height": 56, "columns": 5, "rows": 8, "offsetX": 0, "offsetY": 6},
  // Hoja de leaf
  leaf: {"x": 1064, "y": 1760, "width": 24, "height": 16, "columns": 20, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de leaf_aura
  leaf_aura: {"offsetX": 0, "offsetY": 0, "x": 1544, "y": 1760, "width": 48, "height": 48, "columns": 26, "rows": 1},
  // Hoja de magnet_bombing
  magnet_bombing: {"x": 0, "y": 2208, "width": 64, "height": 72, "columns": 30, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de meteorfall
  meteorfall: {"x": 1920, "y": 2208, "width": 48, "height": 56, "columns": 20, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Explosión del núcleo.
  mine: {"x": 0, "y": 2280, "width": 48, "height": 56, "columns": 9, "rows": 1, "offsetX": 0, "offsetY": 0, "base": 48},
  // Hoja de peck
  peck: {"offsetX": 0, "offsetY": 0, "x": 432, "y": 2280, "width": 64, "height": 56, "columns": 10, "rows": 8},
  // Salida y llegada de un teletransporte.
  purple: {"x": 1072, "y": 2280, "width": 32, "height": 240, "columns": 38, "rows": 1, "offsetX": 0, "offsetY": 0, "base": 228},
  // Hoja de radiant_spike
  radiant_spike: {"offsetX": 0, "offsetY": 0, "x": 2288, "y": 2280, "width": 80, "height": 24, "columns": 1, "rows": 8},
  // Hoja de repeat_fang
  repeat_fang: {"offsetX": 0, "offsetY": 0, "x": 2368, "y": 2280, "width": 40, "height": 40, "columns": 2, "rows": 8},
  // Activación de Revivir.
  revive: {"x": 0, "y": 2728, "width": 32, "height": 32, "columns": 39, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Área persistente del núcleo de roca.
  rock_aura: {"x": 1248, "y": 2728, "width": 80, "height": 56, "columns": 14, "rows": 1, "offsetX": 0, "offsetY": 0, "base": 30},
  // Hoja de rock_explosion
  rock_explosion: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 2784, "width": 72, "height": 56, "columns": 11, "rows": 2},
  // Hoja de rock_explosion/pieces
  rock_explosion_pieces: {"offsetX": 0, "offsetY": 0, "x": 792, "y": 2784, "width": 16, "height": 16, "columns": 16, "rows": 1},
  // Ataque a distancia con roca.
  rock_throw: {"x": 1048, "y": 2784, "width": 24, "height": 16, "columns": 18, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de shadow_tag
  shadow_tag: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 2896, "width": 152, "height": 72, "columns": 13, "rows": 8},
  // Hoja de silvester_orb
  silvester_orb: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 3472, "width": 64, "height": 56, "columns": 19, "rows": 1},
  // Hoja de slash
  slash: {"x": 1216, "y": 3472, "width": 32, "height": 32, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de small_explosion
  small_explosion: {"x": 1344, "y": 3472, "width": 32, "height": 32, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de smoke_explosion
  smoke_explosion: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 3528, "width": 80, "height": 72, "columns": 37, "rows": 1},
  // Espiga direccional y descarga de espinas.
  spine: {"x": 2960, "y": 3528, "width": 16, "height": 16, "columns": 2, "rows": 4, "offsetX": 0, "offsetY": 4},
  // Hoja de star_aura
  star_aura: {"x": 0, "y": 3600, "width": 56, "height": 56, "columns": 48, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de tornado
  tornado: {"x": 0, "y": 3656, "width": 56, "height": 80, "columns": 52, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de truelight
  truelight: {"x": 0, "y": 3736, "width": 64, "height": 64, "columns": 20, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Hoja de void_zone
  void_zone: {"x": 1280, "y": 3736, "width": 80, "height": 72, "columns": 13, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Área y empuje de la escama de Kingdra.
  water_burst: {"x": 2320, "y": 3736, "width": 56, "height": 56, "columns": 8, "rows": 1, "offsetX": 0, "offsetY": 0},
  // Ataque a distancia de Acuático.
  watergun: {"x": 2768, "y": 3736, "width": 32, "height": 24, "columns": 2, "rows": 8, "offsetX": 0, "offsetY": 0},
  // Hoja de waterspout
  waterspout: {"offsetX": 0, "offsetY": 0, "x": 0, "y": 3928, "width": 48, "height": 40, "columns": 7, "rows": 1},
  // Defensa de Sedal.
  webshield: {"x": 336, "y": 3928, "width": 32, "height": 40, "columns": 11, "rows": 1, "offsetX": 0, "offsetY": 0},
  crupier_gamble: {"x": 0, "y": 3968, "width": 80, "height": 88, "columns": 37, "rows": 1, "offsetX": 0, "offsetY": 0},
  fire_core_orb_impact: {"x": 0, "y": 4056, "width": 120, "height": 104, "columns": 15, "rows": 1, "offsetX": 0, "offsetY": 0},
  ice_spike_impact: {"x": 1800, "y": 4056, "width": 32, "height": 32, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  musical: {"x": 0, "y": 4160, "width": 88, "height": 72, "columns": 21, "rows": 1, "offsetX": 0, "offsetY": 0},
  spiked: {"x": 1848, "y": 4160, "width": 56, "height": 56, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  swift_star: {"x": 2968, "y": 4160, "width": 48, "height": 32, "columns": 1, "rows": 8, "offsetX": 0, "offsetY": 0},
  swift_star_pieces: {"x": 0, "y": 4416, "width": 16, "height": 16, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  triple_punch: {"x": 64, "y": 4416, "width": 48, "height": 48, "columns": 3, "rows": 8, "offsetX": 0, "offsetY": 0},
  watergun_impact: {"x": 208, "y": 4416, "width": 24, "height": 24, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
  x_scissor: {"x": 304, "y": 4416, "width": 96, "height": 80, "columns": 21, "rows": 1, "offsetX": 0, "offsetY": 0},
  rock_throw_impact: {"x": 2072, "y": 4160, "width": 48, "height": 48, "columns": 7, "rows": 1, "offsetX": 0, "offsetY": 0},
  aural_sphere_impact: {"x": 0, "y": 4800, "width": 32, "height": 32, "columns": 3, "rows": 1, "offsetX": 0, "offsetY": 0},
  charge: {"x": 96, "y": 4800, "width": 80, "height": 72, "columns": 8, "rows": 1, "offsetX": 0, "offsetY": 0},
  manaphyegg: {"x": 0, "y": 4872, "width": 88, "height": 88, "columns": 27, "rows": 1, "offsetX": 0, "offsetY": 0},
  shadow_tag_impact: {"x": 2376, "y": 4872, "width": 16, "height": 16, "columns": 4, "rows": 1, "offsetX": 0, "offsetY": 0},
};
