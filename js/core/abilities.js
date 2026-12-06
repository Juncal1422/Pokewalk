import {drawTintedSprite} from './tinted-sprite.js';
import {applyLiveStats} from './stats.js';
import { checkRelicThresholds, relics } from './collection.js';
import { assetUrl } from './asset-url.js';
import { playSound } from './audio.js';
import { gameTime, cooldownTime } from './clock.js';
import { game } from './state.js';
import { DIR_VEC, TILE } from './constants.js';
import { hasSight } from './terrain.js';
import { settleStats, playerStats, synergyActive } from './benefits.js';
import { attackReach, damageFor } from './stats.js';
import {
  bodyRadius,
  canMove,
  dodgeChance,
  inflictDamage,
  setState,
  showToast,
} from './entities.js';

import { effectSheets } from '../data/effect-atlas.js';
import { criticalHit, actorRule, affinity } from './modifiers.js';
import { dropNewItem, refreshEssenceAttack } from './items.js';
import { essenceNames } from './hud.js';

const effectAtlas = new Image();
// Todos los efectos comparten una textura; el catálogo localiza su celda y origen.
export async function loadEffects() {
  effectAtlas.src = assetUrl(
    '../../assets/effects/effects_transparent.png',
    import.meta.url,
  ).href;
  await effectAtlas.decode();
}
// Registra en el piso un efecto con origen, orientación, duración y hora de inicio.
export function effect(
  kind,
  x,
  y,
  durationMs,
  directionIndex = 0,
  basicOwner = null,
) {
  const sprite = {
    kind,
    x,
    y,
    ms: kind === 'rock_aura' ? 1000 : durationMs * 2,
    dir: directionIndex,
    start: gameTime(),
  };
  console.debug('[Animación de efecto]', {
    kind,
    x,
    y,
    directionIndex,
    durationMs: sprite.ms,
    frames: effectSheets[kind].columns,
    framesPerSecond: (1000 * effectSheets[kind].columns) / sprite.ms,
    start: sprite.start,
  });
  game.effects.push(sprite);
  if (basicOwner) {
    sprite.visualOwner = basicOwner;
    sprite.attackTint = basicOwner.basicMove?.element;
    sprite.fixedElement = true;
  } else playSound({ fangaround: 'spin', purple: 'machinery' }[kind] ?? kind);
  return sprite;
}

// Vincula el efecto de recogida al cuerpo del jugador para acompañarlo mientras dura.
export function pickupEffect(player, kind) {
  effect(kind, player.x, player.y, 650).follow = player;
}

// Selecciona el fotograma por tiempo de simulación y proyecta el efecto con su escala y filtro.
export function drawEffects(drawingContext, renderZoom, cameraX, cameraY) {
  const simulationTime = gameTime();
  for (const visualEffect of game.effects) {
    if (visualEffect.kind==='spineCollision') continue;
    const sheet = effectSheets[visualEffect.kind];
    const progress = Math.max(
      0,
      Math.min(1, (simulationTime - visualEffect.start) / visualEffect.ms),
    );
    const count = visualEffect.frameCount ?? sheet.columns;
    const frame =
      visualEffect.kind === 'triple_punch' ? Math.floor((simulationTime-visualEffect.start)*count*1.5/440)%count : visualEffect.kind === 'bone_throw'
        ? Math.floor((simulationTime - visualEffect.spinStart) / 45) % count
        : (visualEffect.firstFrame ?? 0) +
          Math.min(
            count - 1,
            Math.floor(
              (visualEffect.reverse ? 1 - progress : progress) * count * (visualEffect.kind==='aural_sphere' ? 1.5/1.15 : 1),
            ),
          );
    const x = (visualEffect.follow?.x ?? visualEffect.x) * renderZoom - cameraX;
    const actor =
      visualEffect.follow ??
      visualEffect.owner ??
      visualEffect.visualOwner ??
      visualEffect.chain?.owner;
    const lift = actor ? actorRule(actor, 'floatHeight') : 0;
    const y =
      ((visualEffect.follow?.y ?? visualEffect.y) - lift) * renderZoom -
      cameraY;
    const poison =
      actor && !visualEffect.fixedElement &&
      actorRule(actor, 'poisonAttack') &&
      ![
        'heal',
        'grow',
        'boost',
        'revive',
        'frozen',
        'webshield',
        'purple',
      ].includes(visualEffect.kind);
    const scale =
      ((renderZoom * (visualEffect.follow?.stats.size ?? 100)) / 100) *
      (visualEffect.kind === 'mine' ? 2.4 : 1);
    if (['spine','fang'].includes(visualEffect.kind)) {
      const fiery =
        visualEffect.owner && actorRule(visualEffect.owner, 'fireAttack');
      drawFang(
        drawingContext,
        visualEffect.dir,
        x,
        y,
        scale,
        visualEffect.weapon ? 1 : 1 - progress,
        fiery ? 'fire_spike' : visualEffect.kind,
        visualEffect.filter ?? (poison
          ? attackTint('poison')
          : fiery
            ? 'none'
            : 'sepia(1) saturate(6) hue-rotate(65deg)'),
      );
      continue;
    }
    const sizeFactor = (visualEffect.kind === 'repeat_fang') ? .5 : 1;
    const width = (visualEffect.diameter
        ? visualEffect.diameter * renderZoom
        : sheet.width * scale * (visualEffect.kind === 'bird' ? .375 : 1)) * sizeFactor,
      height = visualEffect.diameter ? width : sheet.height * scale * (visualEffect.kind === 'bird' ? .375 : 1) * sizeFactor;
    drawingContext.save();
    if (
      visualEffect.owner &&
      !visualEffect.fixedElement && actorRule(visualEffect.owner, 'fireAttack') &&
      (visualEffect.weapon || visualEffect.kind === 'flare')
    )
      drawingContext.filter = game.canvasTheme.fireFilter;
    if (
      visualEffect.kind === 'rock_throw' &&
      visualEffect.owner.isPlayer &&
      synergyActive('goldRock')
    )
      drawingContext.filter = goldFilter;
    if (
      (visualEffect.owner ?? visualEffect.follow)?.isPlayer &&
      visualEffect.kind === 'fangaround' &&
      synergyActive('goldSpin')
    )
      drawingContext.filter = goldFilter;
    if (poison || visualEffect.attackTint)
      drawingContext.filter = attackTint(visualEffect.attackTint ?? 'poison');
    if (visualEffect.filter) drawingContext.filter = visualEffect.filter;
    const base = sheet.base ?? sheet.height / 2;
    const row = visualEffect.row ?? (
      sheet.rows === 8
        ? visualEffect.kind === 'peck'
          ? (visualEffect.dir + 2) % 8
          : visualEffect.dir
        : 0);
    if (visualEffect.shadowReach) {
      const dir = visualEffect.dir,
        [dx, dy] = DIR_VEC[dir],
        diagonal = dx && dy;
      const reach =
        visualEffect.shadowReach * renderZoom * (diagonal ? Math.SQRT1_2 : 1);
      const originY = [8, 9, 34, 62, 64, 62, 34, 9][dir];
      const sx = reach / (diagonal ? 64 : 60),
        sy = reach / (diagonal ? 57 : 60);
      drawTintedSprite(drawingContext,
        effectAtlas,
        sheet.x + frame * sheet.width,
        sheet.y + row * sheet.height,
        sheet.width,
        sheet.height,
        x - 76 * sx,
        y + 2 * renderZoom - originY * sy,
        sheet.width * sx,
        sheet.height * sy,
      );
      drawingContext.restore();
      continue;
    }
    drawTintedSprite(drawingContext,
      effectAtlas,
      sheet.x + frame * sheet.width,
      sheet.y + row * sheet.height,
      sheet.width,
      sheet.height,
      x - width / 2 + sheet.offsetX * scale,
      y - (height * base) / sheet.height + sheet.offsetY * scale,
      width,
      height,
    );
    drawingContext.restore();
  }
}

// La hoja usa parejas abajo/arriba, izquierda/derecha y diagonales.
const goldFilter = 'sepia(1) saturate(5)';
// Recorta la dirección correspondiente en la hoja de armas y conserva el estado del canvas.
export function drawFang(
  drawingContext,
  directionIndex,
  x,
  y,
  scale,
  opacity,
  kind = 'fang',
  filter = 'none',
) {
  const directionCell = [0, 5, 3, 7, 1, 6, 2, 4][directionIndex];
  drawingContext.save();
  drawingContext.globalAlpha *= opacity;
  drawingContext.filter = filter;
  const sheet = effectSheets[kind];
  const col =
    kind === 'fire_spike'
      ? Math.floor(gameTime() / 60) % sheet.columns
      : directionCell % 2;
  const row =
    kind === 'fire_spike' ? directionIndex : Math.floor(directionCell / 2);
  drawTintedSprite(drawingContext,
    effectAtlas,
    sheet.x + col * sheet.width,
    sheet.y + row * sheet.height,
    sheet.width,
    sheet.height,
    x + (sheet.offsetX - 8) * scale,
    y + (sheet.offsetY - 20) * scale,
    16 * scale,
    16 * scale,
  );
  drawingContext.restore();
}

// Selecciona suelo libre del piso o de la sala que contiene al lanzador.
// En un pasillo la perla toma como referencia la habitación más cercana.
function landing(owner, roomOnly) {
  const tileX = Math.floor(owner.x / TILE),
    tileY = Math.floor(owner.y / TILE);
  const contains = (room, x, y) =>
    x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h;
  const rooms = game.rooms.filter((room) => !room.isNode && room.w > 1);
  const room =
    roomOnly &&
    rooms.length > 0 &&
    (rooms.find((room) => contains(room, tileX, tileY)) ??
      rooms.reduce((best, next) =>
        Math.hypot(next.cx - tileX, next.cy - tileY) <
        Math.hypot(best.cx - tileX, best.cy - tileY)
          ? next
          : best,
      ));
  const sites = [];
  game.grid.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (
        tile ||
        (x === tileX && y === tileY) ||
        (room && !contains(room, x, y))
      )
        return;
      const site = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
      if (canMove(owner, site.x, site.y)) sites.push(site);
    }),
  );
  return sites[Math.floor(Math.random() * sites.length)];
}

function machinerySite(owner) {
  let anchors = [
    ...game.drops.filter((drop) => drop.id),
    ...game.entities.filter(
      (e) => e.hp && !e.ally && e.isPlayer !== owner.isPlayer,
    ),
  ];
  if (
    owner.isPlayer &&
    synergyActive('vipWarp') &&
    ['stairs', 'portal'].includes(game.portal?.kind)
  ) {
    anchors = [
      { x: (game.portal.x + 0.5) * TILE, y: (game.portal.y + 0.5) * TILE },
    ];
  }
  const sites = [];
  for (const anchor of anchors)
    for (const [dx, dy] of DIR_VEC) {
      const col = Math.floor(anchor.x / TILE) + dx,
        row = Math.floor(anchor.y / TILE) + dy;
      const x = (col + 0.5) * TILE,
        y = (row + 0.5) * TILE;
      if (game.grid[row]?.[col] === 0 && canMove(owner, x, y))
        sites.push({ x, y });
    }
  return sites[Math.floor(Math.random() * sites.length)];
}

export function paralyze(target, ms) {
  if (target.dash?.until > gameTime() || target.fangGuardUntil>gameTime()) return;
  target.shockUntil = gameTime() + ms;
  target.paralyzedUntil = Math.max(
    target.paralyzedUntil ?? 0,
    target.shockUntil,
  );
  target.impactPending = false;
  target.abilityCast = null;
  target.rockUntil = 0;
  if (target.isPlayer) game.cast = null;
  setState(target, 'Charge');
}
// Ejecuta las activas sin proyectil mediante el mismo comportamiento para ambas IAs y Ditto.
function utilityCast(id, owner, destination) {
  if (id === 'transparent') {
    owner.evasionUntil = gameTime() + 7000;
    return;
  }
  if (id === 'royalty') {
    for (const target of game.entities) {
      if (!target.hp || target.dash?.until > gameTime() || target.fangGuardUntil>gameTime() || target.ally || target === owner)
        continue;
      if (
        Math.hypot(owner.x - target.x, owner.y - target.y) <=
        2 * attackReach(owner.stats) + bodyRadius(target)
      )
        target.paralyzedUntil = gameTime() + 1500;
    }
    return;
  }
  const site = id === 'machinery' ? destination : landing(owner, true);
  if (!site) return;
  for (const position of [owner, site]) {
    const fx = effect('purple', position.x, position.y, 624);
    fx.visualOwner = owner;
    if (id === 'machinery') fx.filter = 'grayscale(1)';
  }
  Object.assign(owner, site);
  if (id === 'machinery')
    for (const enemy of game.entities) {
      if (
        enemy.hp &&
        !enemy.ally &&
        enemy !== owner &&
        Math.hypot(enemy.x - owner.x, enemy.y - owner.y) <=
          attackReach(owner.stats)
      )
        paralyze(enemy, 1000);
    }
}
const utilities = new Set([
  'machinery',
  'spoink_pearl',
  'transparent',
  'royalty',
]);

// La misma reducción de recarga se aplica a beneficios y reliquias.
function cooldownDuration(seconds) {
  return (
    seconds *
    1000 *
    (1 - actorRule(game.player, 'cooldownReduction')) *
    (game.held.has('heritage_water') ? 0.9 : 1) *
    (.85 ** [...game.inventory].filter(id=>id==='boost_steroids').length) *
    (game.inventory.has('golden_disk') ? 0.5 : 1) *
    (synergyActive('royalCrown') ? 0.5 : 1)
  );
}

function wildEnemies() {
  return game.entities.filter((e) => !e.isPlayer && !e.ally && e.hp > 0);
}

// Encuentra la primera casilla de suelo conectada al jugador y libre de enemigos.
function ejectSite(owner) {
  const start = {
    x: Math.floor(owner.x / TILE),
    y: Math.floor(owner.y / TILE),
  };
  const seen = new Set([start.x + ',' + start.y]),
    queue = [start];
  for (let i = 0; i < queue.length; i++)
    for (const [dx, dy] of [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ]) {
      const x = queue[i].x + dx,
        y = queue[i].y + dy,
        key = x + ',' + y;
      if (seen.has(key) || game.grid[y]?.[x] !== 0) continue;
      seen.add(key);
      queue.push({ x, y });
      if (
        !game.entities.some(
          (e) =>
            e.hp &&
            Math.floor(e.x / TILE) === x &&
            Math.floor(e.y / TILE) === y,
        )
      )
        return { x, y };
    }
}

function activateRelic(id, owner) {
  if (
    !owner.hp ||
    game.changingLevel ||
    game.cast ||
    !['Idle', 'Walk'].includes(owner.state)
  )
    return;
  const config = relics[id],
    now = cooldownTime(),
    remaining = (game.cooldowns[id] ?? 0) - now;
  if (remaining > 0)
    return showToast('Recarga: ' + Math.ceil(remaining / 1000) + ' s');
  const site = id === 'eject_button' ? ejectSite(owner) : null;
  if (id === 'eject_button' && !site)
    return showToast('No hay espacio para el teletransportador.');
  const balances = game.essences;
  if (config.cost) {
    const available = config.essence
      ? (balances[config.essence] ?? 0)
      : Object.values(balances).reduce((a, b) => a + b, 0);
    if (available < config.cost) return showToast('Faltan '+(config.cost-available)+' esencias'+(config.essence==='flying'?' de Volador':''));
    for (let i = 0; i < config.cost; i++) {
      const types = Object.keys(balances).filter((k) => balances[k] > 0);
      balances[
        config.essence ?? types[Math.floor(Math.random() * types.length)]
      ]--;
    }
    refreshEssenceAttack();
  }
  game.cooldownDurations[id] = cooldownDuration(config.cooldown);
  game.cooldowns[id] = now + game.cooldownDurations[id];
  const reach = attackReach(owner.stats);
  if (id === 'death_flute') {
    game.cast = { id, start: gameTime(), dir: owner.dir };
    setState(owner, 'Charge');
    playSound('charge');
  } else if (id === 'eject_button') {
    game.mission.failed = game.mission.ejected = true;
    game.portal = { ...site, kind: 'portal', entered: false };
    playSound('machinery');
  } else if (id === 'pressure_pill') {
    effect('tornado', owner.x, owner.y, 300).follow = owner;
    for (const target of wildEnemies()) {
      if (target.fangGuardUntil>gameTime()) continue;
      target.windPush = {
        x: owner.x,
        y: owner.y,
        remaining: 10 * reach,
        step: (10 * reach) / 30,
      };
      setState(target, 'Hurt');
    }
  } else {
    const wave = effect('void_zone', owner.x, owner.y, 350);
    Object.assign(wave, {
      owner,
      radius: 3 * reach,
      warningRadius: 3 * reach,
      hit: new Set(),
      diameter: 1,
    });
  }
}

// Valida la tecla, el estado del jugador y el coste antes de iniciar el lanzamiento y su recarga.
export function useActive(slot) {
  const player = game.player,
    simulationTime = gameTime();
  if (
    player.dash?.until > simulationTime ||
    player.frozenUntil > simulationTime ||
    player.paralyzedUntil > simulationTime ||
    player.rockUntil > simulationTime
  )
    return;
  if (slot === 'r') {
    const id = [...(game.runRelics ?? [])].find(
      (key) => relics[key]?.slot === 'r',
    );
    if (id && id !== 'depleted_battery') return activateRelic(id, player);
    if (id !== 'depleted_battery') return;
    if (
      !player.hp ||
      game.changingLevel ||
      game.cast ||
      !['Idle', 'Walk'].includes(player.state)
    )
      return;
    if (game.batteryEnergy < 4)
      return showToast(
        'Faltan ' + (4-game.batteryEnergy) + ' esencias eléctricas',
      );
    game.batteryEnergy -= 4;
    const radius = attackReach(player.stats) * 3;
    Object.assign(effect('battery', player.x, player.y, 650), {
      warningRadius: radius,
      visualOwner: player,
      diameter: radius * 2,
    });
    for (const enemy of game.entities)
      if (
        !enemy.isPlayer &&
        !enemy.ally &&
        enemy.hp &&
        Math.hypot(enemy.x - player.x, enemy.y - player.y) <=
          radius + bodyRadius(enemy)
      )
        elementalHit(player, enemy, 4 * player.stats.attack, 'electric');
    return;
  }
  const benefitId = [...game.held].reverse().find(
    (key) => game.benefits.get(key).slot === slot,
  );
  if (
    !benefitId ||
    !player.hp ||
    game.changingLevel ||
    game.cast ||
    !['Idle', 'Walk'].includes(player.state)
  )
    return;
  const benefit = game.benefits.get(benefitId);
  if ((game.cooldowns[benefitId] ?? 0) > cooldownTime())
    return showToast(
      'Recarga: ' +
        Math.ceil((game.cooldowns[benefitId] - cooldownTime()) / 1000) +
        ' s',
    );
  const destination = benefitId === 'machinery' ? machinerySite(player) : null;
  if (benefitId === 'machinery' && !destination)
    return showToast('No hay un destino disponible.');
  if (!payEssences(player, benefitId)) return;
  if (benefitId === 'seer') {
    const cost=Math.ceil(player.stats.hpMax/4);
    if (player.hp <= cost) return showToast('Faltan '+(cost+1-player.hp)+' HP para activar Oráculo');
    player.hp -= cost;
  }
  // La reducción de cada fuente se multiplica una vez, al iniciar la recarga de esta tecla.
  const duration = cooldownDuration(benefit.amount);
  game.cooldownDurations[benefitId] = duration;
  game.cooldowns[benefitId] = cooldownTime() + duration;
  game.cast = {
    id: benefitId,
    destination,
    start: simulationTime,
    dir: player.dir,
    hit: new Set(),
  };
  setState(
    player,
    ['dealer', 'mamoswine_fang'].includes(benefitId) ? 'Spin' : 'Charge',
  );

  warnCast(player, benefitId, game.cast);
  if (benefitId === 'dealer') effect('crupier_gamble',player.x,player.y,benefit.rules.shuffleMs/2).follow=player;
  if (benefitId === 'mamoswine_fang') beginFangSpin(player);
}

// Distancias en píxeles del mapa por milisegundo de simulación.
const projectileSpeeds = {
  iron_bomb: 50 / (520 / 1.5),
  bone_throw: 50 / (520 / 1.5),
  watergun: 25 / (520 / 1.5),
  fire_spike: 25 / (520 / 1.5),
  rock_throw: 0.10,
  aural_sphere: 0.115,
  flare: 0.12,
  spineCollision: 32 / (1360 / 1.5),
};

function setProjectileTravel(projectile, owner) {
  projectile.speed = (projectileSpeeds[projectile.kind] ?? 0.1)
    * (1 + actorRule(owner, 'projectileBonus'));
  projectile.ms = projectile.reach / projectile.speed;
}

// Fija el origen, alcance y daño del proyectil en el instante del disparo.
function launchFlare(owner, directionIndex) {
  const projectile = effect('flare', owner.x, owner.y, 750, directionIndex);
  if (!owner.isPlayer && owner.warning) owner.warning.projectile = projectile;
  const fiery = game.pokemon.get(owner.dex).types.includes('fire');
  Object.assign(projectile, {
    owner,
    originX: owner.x,
    originY: owner.y,
    reach: 4 * attackReach(owner.stats),
    element: 'fire',
    damage: Math.round(owner.stats.attack * (fiery ? 1.5 : 1)),
  });
  setProjectileTravel(projectile, owner);
}

// Solo los efectos tipados consultan afinidades. Los dos tipos defensivos
// se combinan multiplicando, con resistencia parcial de Tierra a Eléctrico.
export function elementalHit(
  owner,
  target,
  power,
  element,
  ownerAbility = true,
  critical = false,
  fixedElement = false,
) {
  const chart = {
    fire: {
      grass: 2,
      ice: 2,
      bug: 2,
      steel: 2,
      fire: 0.5,
      water: 0.5,
      rock: 0.5,
      dragon: 0.5,
    },
    water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
    grass: {
      water: 2,
      ground: 2,
      rock: 2,
      fire: 0.5,
      grass: 0.5,
      poison: 0.5,
      flying: 0.5,
      bug: 0.5,
      dragon: 0.5,
      steel: 0.5,
    },
    rock: {
      fire: 2,
      ice: 2,
      flying: 2,
      bug: 2,
      fighting: 0.5,
      ground: 0.5,
      steel: 0.5,
    },
    poison: {
      grass: 2,
      poison: 0.5,
      ground: 0.5,
      rock: 0.5,
      ghost: 0.5,
      steel: 0.5,
    },
    psychic: { fighting: 2, poison: 2, psychic: 0.5, steel: 0.5, dark: 0.5 },
    ground: {
      electric: 2,
      fire: 2,
      rock: 2,
      steel: 2,
      poison: 2,
      grass: 0.5,
      bug: 0.5,
      flying: 0.5,
    },
    steel: {
      rock: 2,
      ice: 2,
      steel: 0.5,
      fire: 0.5,
      water: 0.5,
      electric: 0.5,
    },
    dark: { psychic: 2, ghost: 2, dark: 0.5, fighting: 0.5 },
    ghost: { ghost: 2, psychic: 2, dark: 0.5, normal: 0.5 },
    flying: {
      grass: 2,
      fighting: 2,
      bug: 2,
      electric: 0.5,
      rock: 0.5,
      steel: 0.5,
    },
    normal: {rock:.5, steel:.5, ghost:.5},
    ice: {grass:2, ground:2, flying:2, dragon:2, fire:.5, water:.5, ice:.5, steel:.5},
    fighting: {normal:2, ice:2, rock:2, dark:2, steel:2, poison:.5, flying:.5, psychic:.5, bug:.5, ghost:.5},
    electric: {
      water: 2,
      flying: 2,
      electric: 0.5,
      grass: 0.5,
      dragon: 0.5,
      ground: 0.5,
    },
  };
  if (!ownerAbility && !fixedElement) element = attackElement(owner) ?? element;
  const factor =
    affinity(element, target) *
    [...new Set([...game.pokemon.get(target.dex).types,...(actorRule(target,'poisonAttack')?['poison']:[])])].reduce((value, type) => value * (chart[element]?.[type] ?? 1), 1);
  const damage = inflictDamage(
    owner,
    target,
    power * factor,
    critical,
    ownerAbility,
  );
  const scorched =
    damage > 0 &&
    target.isPlayer &&
    element === 'fire' &&
    [...game.inventory].find((id) => game.items[id]?.burnsOn === element);
  if (scorched) {
    game.inventory.delete(scorched);
    applyLiveStats(target,playerStats(
      game.pokemon.get(target.dex),
      game.progress,
      target.bonuses,
    ));
    showToast('El fuego ha quemado ' + game.items[scorched].name + '.');
    playSound('inflame');
  }
  return damage;
}

// El ataque elemental se comparte entre contacto, proyectiles y habilidades.
export function attackElement(owner) {
  const held = owner.isPlayer ? game.held : owner.benefits;
  for (const id of [...(held ?? [])].reverse()) {
    const element = game.benefits.get(id)?.element;
    if (element) return element;
  }
  if (actorRule(owner, 'poisonAttack')) return 'poison';
  if (actorRule(owner, 'fireAttack')) return 'fire';
  if (actorRule(owner, 'psychicAttack')) return 'psychic';
}
export function attackTint(element) {
  if (element === 'water') return 'sepia(1) saturate(6) hue-rotate(165deg)';
  if (element === 'grass') return 'sepia(1) saturate(6) hue-rotate(67deg)';
  return element === 'poison'
    ? game.canvasTheme.poisonFilter
    : element === 'fire'
      ? game.canvasTheme.fireFilter
      : element === 'psychic'
        ? game.canvasTheme.psychicFilter
        : null;
}
// Crea ocho proyectiles equidistantes cuyo daño depende de la defensa al recibir el crítico.
export function releaseSpines(owner) {
  effect('spiked',owner.x,owner.y,200).follow=owner;
  for (let directionIndex = 0; directionIndex < 8; directionIndex++) {
    const projectile = {kind:'spineCollision',start:gameTime(),dir:directionIndex,x:owner.x,y:owner.y};
    game.effects.push(projectile);
    Object.assign(projectile, {
      owner,
      originX: owner.x,
      originY: owner.y,
      reach: 32,
      damage: Math.max(1, Math.round(owner.stats.defense * 0.1)),
    });
    setProjectileTravel(projectile, owner);
  }
}

// Resuelve la explosión circular, incluido el daño que recibe su propietario.
function blast(owner) {
  Object.assign(effect('mine', owner.x, owner.y, 1000), { owner, warningRadius:72 });
  for (const target of game.entities) {
    if (
      target.ally ||
      !target.hp
    )
      continue;
    if (
      Math.hypot(target.x - owner.x, target.y - owner.y) <=
      72 + (target === owner ? 0 : bodyRadius(target))
    ) {
      inflictDamage(
        owner,
        target,
        damageFor(owner, target, false),
        false,
        true,
      );
    }
  }
}

function beginFangSpin(owner) {
  owner.fangGuardUntil=gameTime()+660;
  owner.windPush=null;
  effect('fangaround',owner.x,owner.y,280).follow=owner;
}

// Gira al atacante y registra a quién ha alcanzado para evitar impactos repetidos durante las dos vueltas.
function spin(owner, activeCast, elapsed) {
  owner.dir =
    (activeCast.dir + Math.min(16, Math.floor((16 * elapsed) / 560))) % 8;
  for (const target of game.entities) {
    if (
      target.ally ||
      target === owner ||
      !target.hp ||
      activeCast.hit.has(target)
    )
      continue;
    if (
      Math.hypot(target.x - owner.x, target.y - owner.y) >
      attackReach(owner.stats) + bodyRadius(target)
    )
      continue;
    activeCast.hit.add(target);
    inflictDamage(owner, target, owner.stats.attack, false, true);
  }
}

// El retroceso recorre pasos cortos y se detiene ante paredes o cuerpos.
export function knockback(owner, target, steps) {
  if (target.dash?.until > gameTime() || target.fangGuardUntil>gameTime()) return;
  const dx = target.x - owner.x,
    dy = target.y - owner.y,
    length = Math.hypot(dx, dy) || 1;
  for (let step = 0; step < steps; step++) {
    const x = target.x + dx / length,
      y = target.y + dy / length;
    if (!canMove(target, x, y)) break;
    target.x = x;
    target.y = y;
  }
}

// Un ataque a distancia sustituye al contacto. El primer cuerpo absorbe el proyectil.
export function launchWeapon(owner, kind, move = null) {
  const projectile = effect(kind, owner.x, owner.y, 260, owner.dir, owner);
  const relicShot = ['bone_throw', 'iron_bomb'].includes(kind);
  Object.assign(projectile, {
    owner,
    originX: owner.x,
    originY: owner.y,
    reach: attackReach(owner.stats) * (move?.range ?? (relicShot ? 2 : 1)),
    fixedElement: true,
    element: move?.element ?? {
      fire_spike: 'fire',
      watergun: 'water',
      rock_throw: 'rock',
      bone_throw: 'ground',
      iron_bomb: 'steel',
    }[kind],
    weapon: true,
    relicShot,
  });
  if (['fighter','spiky','rhyhorn_horn','ofidio'].includes(move?.id)) {
    projectile.hit = new Set();
    projectile.power = move.power ?? 1;
    if (kind === 'repeat_fang') projectile.diameter = 2 * projectile.reach;
  }
  if (move) projectile.attackTint = move.tint ? move.element : null;
  if (kind === 'fireball') projectile.frameCount = 2;
  setProjectileTravel(projectile, owner);
  if (kind === 'bone_throw') {
    projectile.spinStart = projectile.start;
    owner.boneInFlight = projectile;
    projectile.hit = new Set();
  }
  if (kind === 'fire_spike' || kind === 'swift_star') {
    projectile.hit = new Set();
    projectile.attackTint = null;
  }
  if (kind === 'iron_bomb') projectile.frameCount = 9;
  if (owner.warning) owner.warning.projectile = projectile;
  return projectile;
}

// Cada tramo tiene su propio registro de impactos. El regreso persigue al lanzador.
function advanceBone(fx, fraction, now) {
  const owner = fx.owner;
  if (!owner.hp) {
    owner.boneInFlight = null;
    return false;
  }
  const [dx, dy] = DIR_VEC[fx.dir],
    scale = fx.reach / Math.hypot(dx, dy);
  let destX = fx.returning ? owner.x : fx.originX + dx * scale * fraction;
  let destY = fx.returning ? owner.y : fx.originY + dy * scale * fraction;
  const wall = !fx.returning && !hasSight(fx, { x: destX, y: destY });
  if (wall) {
    destX = fx.x;
    destY = fx.y;
  }
  const vx = destX - fx.x,
    vy = destY - fx.y,
    length = Math.hypot(vx, vy);
  const step = fx.returning
    ? Math.min(length, fx.speed * (now - fx.lastStep))
    : length;
  for (const target of game.entities) {
    if (
      target === owner ||
      target.ally ||
      !target.hp ||
      fx.hit.has(target) || target.dash?.until > now
    )
      continue;
    const along = length
      ? Math.max(
          0,
          Math.min(
            step,
            ((target.x - fx.x) * vx + (target.y - fx.y) * vy) / length,
          ),
        )
      : 0;
    if (
      Math.hypot(
        target.x - fx.x - (vx * along) / (length || 1),
        target.y - fx.y - (vy * along) / (length || 1),
      ) >
        bodyRadius(target) + 5 ||
      !hasSight(fx, target)
    )
      continue;
    fx.hit.add(target);
    if (Math.random() < dodgeChance(target)) continue;
    const crit = criticalHit(owner, target);
    elementalHit(
      owner,
      target,
      damageFor(owner, target, crit) *
        (1 + actorRule(owner, 'projectileBonus')),
      'ground',
      false,
      crit,
      true,
    );
    projectileImpact(fx, target.x, target.y,target);
  }
  fx.x += (vx * step) / (length || 1);
  fx.y += (vy * step) / (length || 1);
  fx.lastStep = now;
  if (fx.returning && step >= length) {
    owner.boneInFlight = null;
    return false;
  }
  if (!fx.returning && (fraction >= 1 || wall)) {
    fx.returning = true;
    fx.hit.clear();
    fx.start = now;
  }
  return true;
}

// Impacto terminal de un proyectil. La bomba reserva los fotogramas 10–12 para la explosión.
function projectileImpact(projectile, x, y, target=null) {
  const kind=['bone_throw','rock_throw'].includes(projectile.kind) ? 'bone_impact' : projectile.kind+'_impact';
  if (effectSheets[kind]) effect(kind,x,y,180,projectile.dir,projectile.owner).follow=target;
  if (projectile.kind === 'fireball') {
    const impact = effect('fireball', x, y, 175, projectile.dir, projectile.owner);
    Object.assign(impact, {firstFrame:2, frameCount:10, attackTint:null, fixedElement:true});
  }

  if (projectile.kind === 'iron_bomb') {
    const blast = effect('iron_bomb', x, y, 140, 0, projectile.owner);
    blast.firstFrame = 9;
    blast.frameCount = 3;
  }
}

// Emplumado interrumpe los efectos ofensivos del adversario y reinicia su tiempo de reacción.
export function featherStun(owner) {
  effect('featherfall', owner.x, owner.y, 450).follow = owner;
  const now = gameTime();
  for (const target of game.entities) {
    if (
      !target.hp || target.dash?.until > now || target.fangGuardUntil>now ||
      target.ally ||
      target === owner ||
      Math.hypot(target.x - owner.x, target.y - owner.y) >
        attackReach(owner.stats)
    )
      continue;
    target.interruptedAt = now;
    target.rockUntil = 0;
    target.paralyzedUntil = Math.max(target.paralyzedUntil ?? 0, now + 500);
    target.impactPending = false;
    target.abilityCast = null;
    target.aimSince = null;
    target.nextAttackAt = Math.max(target.nextAttackAt ?? 0, now + 300);
    if (target.isPlayer) game.cast = null;
    for (const fx of game.effects)
      if (fx.owner === target || fx.follow === target) fx.cancelled = true;
    setState(target, 'Idle');
  }
}

// Los costes se validan completos antes de descontar una sola unidad.
function payEssences(owner, id) {
  const balances = owner.isPlayer
    ? game.essences
    : (owner.essences ??= { bug: 20 });
  const rules = game.benefits.get(id)?.rules;
  const cost = rules?.essenceCost ?? rules?.lootCost ?? (id==='silken'?10:id==='regenerative'?20:0);
  if (id==='regenerative' && owner.hp>=owner.stats.hpMax) {
    if (owner.isPlayer) showToast('HP completos');
    return false;
  }
  const available=id==='silken' ? balances.bug??0 : Object.values(balances).reduce((sum,n)=>sum+n,0);
  if (available<cost) {
    if (owner.isPlayer) showToast('Faltan '+(cost-available)+' esencias'+(id==='silken'?' de Bicho':''));
    return false;
  }
  for (let i=0;i<cost;i++) {
    const types=Object.keys(balances).filter(type=>balances[type]>0);
    const type=id==='silken'?'bug':types[Math.floor(Math.random()*types.length)];
    balances[type]--;
  }
  if (owner.isPlayer) refreshEssenceAttack();
  return true;
}

// Aplica el beneficio al concluir la carga. El área de roca alcanza una vez a cada rival.
function releaseSpecial(owner, id) {
  const config = game.benefits.get(id)?.rules ?? {};
  if (config.shellMs) {
    owner.shellUntil = gameTime() + config.shellMs;
    playSound('shell');
  } else if (config.shuffleMs) {
    const balances = owner.isPlayer ? game.essences : owner.essences;
    const total = Object.values(balances).reduce((sum, n) => sum + n, 0);
    for (const type of Object.keys(balances)) balances[type] = 0;
    for (let i = 0; i < total; i++) {
      const type =
        essenceNames[Math.floor(Math.random() * essenceNames.length)];
      balances[type] = (balances[type] ?? 0) + 1;
    }
    if (owner.isPlayer) refreshEssenceAttack();
    playSound('dealer');
  } else if (config.lootCost) {
    const [dx, dy] = DIR_VEC[owner.dir],
      step = TILE / Math.hypot(dx, dy);
    const fx = effect(
      'cover',
      owner.x + dx * step,
      owner.y + dy * step,
      350,
      owner.dir,
    );
    fx.reverse = true;
    fx.dropOnFinish = true;
  } else if (config.burstRange) {
    const radius = config.burstRange * attackReach(owner.stats);
    Object.assign(effect('water_burst', owner.x, owner.y, 350), {
      warningRadius: radius,
      visualOwner: owner,
      diameter: radius * 2,
    });
    for (const target of game.entities) {
      if (
        !target.hp ||
        target.ally ||
        target === owner ||
        Math.hypot(target.x - owner.x, target.y - owner.y) >
          radius + bodyRadius(target)
      )
        continue;
      if (elementalHit(owner, target, owner.stats.attack, 'water'))
        knockback(owner, target, config.push);
    }
  } else if (config.eruptionStep) {
    const chain = {
      owner,
      dir: owner.dir,
      step: config.eruptionStep,
      speed: 0.065,
      damage: config.power * owner.stats.attack,
      hit: new Set(),
    };
    erupt(owner.x, owner.y, chain);
  } else if (id === 'rock_core') {
    const radius = 50;
    const aura = effect('rock_aura', owner.x, owner.y, 1000);
    aura.warningRadius = radius;
    Object.assign(aura, {
      owner,
      follow: owner,
      diameter: 2 * radius,
      radius,
      hit: new Set(),
    });
    owner.rockUntil = gameTime() + 1000;
    setState(owner, 'Charge');
  } else if (id === 'silken') {
    if (owner.isPlayer) {
      owner.bonuses.defense += 3;
      owner.stats = settleStats(
        game.pokemon.get(owner.dex),
        game.progress,
        owner.bonuses,
        owner.stats,
      );
    } else owner.stats.defense += 3;
    effect('webshield', owner.x, owner.y, 400).follow = owner;
  } else if (id === 'regenerative') {
    owner.hp = Math.min(
      owner.stats.hpMax,
      owner.hp + Math.ceil(owner.stats.hpMax * 0.3),
    );
    effect('heal', owner.x, owner.y, 400).follow = owner;
    playSound('regenerative');
  }
}
// Cada segmento atraviesa cuerpos. El segundo cuadro inicia el siguiente segmento.
function erupt(x, y, chain) {
  const fx = effect('erupt', x, y, 180, chain.dir);
  fx.visualOwner = chain.owner;
  fx.warningRadius = chain.step/2;
  fx.chain = chain;
  for (const target of game.entities) {
    if (
      !target.hp ||
      target.ally ||
      target === chain.owner ||
      chain.hit.has(target)
    )
      continue;
    if (
      Math.hypot(target.x - x, target.y - y) >
        chain.step / 2 + bodyRadius(target) ||
      !hasSight({ x, y }, target)
    )
      continue;
    chain.hit.add(target);
    elementalHit(chain.owner, target, chain.damage, 'fire');
  }
}
const specials = new Set([
  'rock_core',
  'regenerative',
  'silken',
  'shelders_shell',
  'dealer',
  'linoone_loot',
  'groudons_scale',
  'kingdra_scale',
]);

// El efecto se resuelve a su hora; la pose especial puede necesitar más fotogramas.
function finishCastAnimation(owner) {
  if (owner.animationCompleted) setState(owner, 'Idle');
  else owner.finishingSpecial = true;
}

const hostileCasts = new Set(['machinery','royalty','rock_core','gunpowder_core','mamoswine_fang',
  'kingdra_scale','hooh_brooch','groudons_scale']);

function castReach(owner, id) {
  if (id === 'rock_core') return 50;
  if (id === 'gunpowder_core') return 72;
  const multiplier = id === 'hooh_brooch' ? 4 : id === 'royalty' ? 2 : game.benefits.get(id)?.rules?.burstRange ?? 1;
  return attackReach(owner.stats) * multiplier;
}

function warnCast(owner, id, cast) {
  if (!hostileCasts.has(id)) return;
  const aimed = ['hooh_brooch','groudons_scale'].includes(id);
  const origin = cast.destination ?? owner;
  let reach = castReach(owner, id);
  if (id === 'groudons_scale') {
    const [dx,dy] = DIR_VEC[cast.dir], length = Math.hypot(dx,dy);
    const step = game.benefits.get(id).rules.eruptionStep;
    reach = 0;
    while (hasSight({x:owner.x+dx*reach/length,y:owner.y+dy*reach/length},
                    {x:owner.x+dx*(reach+step)/length,y:owner.y+dy*(reach+step)/length})) reach += step;
  }
  owner.warning = {x:origin.x, y:origin.y, dir:cast.dir, area:!aimed,
    reach, width:id === 'groudons_scale' ? 8 : 10, cast, until:gameTime()+700};
}

// Cada salvaje anuncia su activa durante 500 ms y comprueba la presa,
// la distancia y la visibilidad antes de empezar. La recarga es la mitad de la del jugador.
export function updateWildAbility(wild) {
  const benefitId = wild.activeBenefit,
    player = game.player,
    simulationTime = gameTime();
  if (benefitId === 'dealer' || wild.frozenUntil > simulationTime || !benefitId || !wild.hp || !player.hp)
    return false;
  const distance = Math.hypot(player.x - wild.x, player.y - wild.y);
  const range = castReach(wild, benefitId) + bodyRadius(player);
  let activeCast = wild.abilityCast;
  if (!activeCast) {
    if (
      (benefitId === 'seer' && wild.hp <= Math.ceil(wild.stats.hpMax/4)) ||
      wild.bossResponse || wild.warning?.preparing || simulationTime < (wild.reactAfter ?? 0) ||
      wild.sidestep ||
      simulationTime < (wild.abilityReadyAt ?? 0) ||
      distance > range ||
      !hasSight(wild, player)
    )
      return false;

    wild.dir =
      (Math.round(
        Math.atan2(player.x - wild.x, player.y - wild.y) / (Math.PI / 4),
      ) +
        8) %
      8;
    const destination = benefitId === 'machinery' ? machinerySite(wild) : null;
    if (benefitId === 'machinery' && !destination) return false;
    if (!payEssences(wild, benefitId)) return false;
    playSound('charge');
    console.debug('[IA] Preparar habilidad', {
      dex: wild.dex,
      benefitId,
      x: wild.x,
      y: wild.y,
      distance,
      range,
    });
    wild.abilityCast = {
      destination,
      start: simulationTime,
      dir: wild.dir,
      hit: new Set(),
    };
    warnCast(wild, benefitId, wild.abilityCast);
    wild.path = [];
    setState(wild, 'Charge');
    return true;
  }
  if (!activeCast.released && simulationTime < (wild.reactAfter ?? 0)) return true;
  // La onda de roca concede un segundo de reacción; el resto mantiene su aviso habitual.
  if (benefitId === 'dealer')
    wild.dir =
      (activeCast.dir + Math.floor((simulationTime - activeCast.start) / 100)) %
      8;
  const chargeDuration =
    game.benefits.get(benefitId)?.rules?.shuffleMs ??
    (benefitId === 'rock_core' ? 300 : 500);
  if (simulationTime - activeCast.start < chargeDuration) return true;
  if (!activeCast.released) {
    activeCast.released = true;
    if (benefitId === 'mamoswine_fang') {
      setState(wild, 'Spin');
      activeCast.spinStart = simulationTime;
      beginFangSpin(wild);
    } else if (benefitId === 'hooh_brooch') {
      launchFlare(wild, activeCast.dir);
    } else if (benefitId === 'gunpowder_core') {
      blast(wild);
    } else if (benefitId === 'seer') {
      if (wild.hp <= Math.ceil(wild.stats.hpMax/4)) { wild.abilityCast=null; finishCastAnimation(wild); return true; }
      wild.hp -= Math.ceil(wild.stats.hpMax/4);
      wild.unbuffedStats = { ...wild.stats };
      for (const key of ['attack', 'speed', 'attackSpeed'])
        wild.stats[key] += 50;
      effect('curse', wild.x, wild.y, 350).follow = wild;
      wild.buffUntil = simulationTime + 10000;
    } else if (specials.has(benefitId)) releaseSpecial(wild, benefitId);
    else if (utilities.has(benefitId))
      utilityCast(benefitId, wild, activeCast.destination);
  }
  if (wild.state === 'Spin') {
    spin(wild, activeCast, simulationTime - activeCast.spinStart);
    if (simulationTime - activeCast.spinStart < 560) return true;
  }
  if (!(wild.abilityReadyAt > simulationTime))
    wild.abilityReadyAt =
      simulationTime +
      game.benefits.get(benefitId).amount *
        500 *
        (1 - actorRule(wild, 'cooldownReduction'));
  wild.abilityCast = null;
  wild.dir = activeCast.dir;
  if (wild.hp && !(wild.rockUntil > simulationTime) && wild.state !== 'Hurt')
    finishCastAnimation(wild);
  return true;
}

// Actualiza lanzamientos, bonificaciones temporales y colisiones continuas de proyectiles.
export function tickAbilities() {
  const simulationTime = gameTime(),
    player = game.player,
    activeCast = game.cast;
  // El reloj de simulación pausa también la duración de los atributos temporales.
  if (game.amuletUntil && simulationTime >= game.amuletUntil) {
    game.amuletUntil = 0;
    applyLiveStats(player,playerStats(
      game.pokemon.get(player.dex),
      game.progress,
      player.bonuses,
    ));
  }
  for (const enemy of game.entities)
    if (enemy.buffUntil && simulationTime >= enemy.buffUntil) {
      enemy.stats = enemy.unbuffedStats;
      enemy.buffUntil = 0;
    }
  if (activeCast && (!player.hp || player.state === 'Hurt')) game.cast = null;
  else if (activeCast && !(player.frozenUntil > simulationTime)) {
    const castElapsedMs = simulationTime - activeCast.start;
    if (activeCast.id === 'mamoswine_fang')
      spin(player, activeCast, castElapsedMs);
    if (activeCast.id === 'dealer')
      player.dir = (activeCast.dir + Math.floor(castElapsedMs / 100)) % 8;
    if (
      castElapsedMs >=
      (relics[activeCast.id]?.charge ??
        game.benefits.get(activeCast.id)?.rules?.shuffleMs ??
        (activeCast.id === 'mamoswine_fang'
          ? 560
          : activeCast.id === 'rock_core' ? 300 : activeCast.id === 'seer'
            ? 500
            : activeCast.id === 'gunpowder_core'
              ? 350
              : 200))
    ) {
      if (activeCast.id === 'death_flute') {
        effect('death_chant', player.x, player.y, 600).follow = player;
        for (const enemy of wildEnemies())
          inflictDamage(player, enemy, enemy.hp, false, false, true);
      } else if (specials.has(activeCast.id))
        releaseSpecial(player, activeCast.id);
      else if (utilities.has(activeCast.id))
        utilityCast(activeCast.id, player, activeCast.destination);
      else if (activeCast.id === 'seer') {
        effect('curse', player.x, player.y, 350).follow = player;
        game.amuletUntil = simulationTime + 10000;
        applyLiveStats(player,playerStats(
          game.pokemon.get(player.dex),
          game.progress,
          player.bonuses,
        ));
        checkRelicThresholds();
      } else if (activeCast.id === 'gunpowder_core') blast(player);
      else if (activeCast.id === 'hooh_brooch')
        launchFlare(player, activeCast.dir);
      player.dir = activeCast.dir;
      game.cast = null;
      if (
        player.hp &&
        !(player.rockUntil > simulationTime) &&
        player.state !== 'Hurt'
      )
        finishCastAnimation(player);
    }
  }
  // Una colisión puede crear espinas. Se acumulan aparte hasta el paso siguiente.
  const previousEffects = game.effects;
  game.effects = [];
  const survivingEffects = previousEffects.filter((visualEffect) => {
    const lifetimeFraction = Math.max(
      0,
      Math.min(1, (simulationTime - visualEffect.start) / visualEffect.ms),
    );
    if (visualEffect.kind==='manaphyegg' && lifetimeFraction>=1 && !visualEffect.exploded) {
      for (const target of game.entities) {
        if (target.isPlayer || target.ally || !target.hp) continue;
        if (Math.hypot(target.x-visualEffect.x,target.y-visualEffect.y)<=visualEffect.radius+bodyRadius(target))
          elementalHit(visualEffect.owner,target,visualEffect.damage,visualEffect.element,false,false,true);
      }
      Object.assign(visualEffect,{exploded:true,firstFrame:5,frameCount:effectSheets.manaphyegg.columns-5,
        diameter:visualEffect.radius*2,start:simulationTime,ms:600});
      return true;
    }
    // Tras un impacto o interrupción, termina la secuencia visual sin volver a aplicar daño.
    if (
      visualEffect.finishedImpact ||
      visualEffect.cancelled ||
      visualEffect.kind!=='manaphyegg' && (visualEffect.owner ?? visualEffect.follow)?.interruptedAt >=
        visualEffect.start
    ) {
      if (
        visualEffect.kind === 'bone_throw' &&
        visualEffect.owner.boneInFlight === visualEffect
      )
        visualEffect.owner.boneInFlight = null;
      return lifetimeFraction < 1;
    }
    if (visualEffect.dropOnFinish && lifetimeFraction >= 1) {
      dropNewItem(visualEffect);
      return false;
    }
    if (visualEffect.kind === 'bone_throw')
      return advanceBone(visualEffect, lifetimeFraction, simulationTime);
    if (
      visualEffect.chain &&
      !visualEffect.chained &&
      simulationTime - visualEffect.start >= visualEffect.chain.step / visualEffect.chain.speed
    ) {
      visualEffect.chained = true;
      const chain = visualEffect.chain,
        [dx, dy] = DIR_VEC[chain.dir],
        length = Math.hypot(dx, dy);
      const dest = {
        x: visualEffect.x + (chain.step * dx) / length,
        y: visualEffect.y + (chain.step * dy) / length,
      };
      if (hasSight(visualEffect, dest)) erupt(dest.x, dest.y, chain);
    }
    if (visualEffect.kind === 'void_zone' && visualEffect.hit) {
      const radius = visualEffect.radius * lifetimeFraction;
      visualEffect.diameter = Math.max(1, 2 * radius);
      for (const target of wildEnemies()) {
        if (
          visualEffect.hit.has(target) ||
          Math.hypot(target.x - visualEffect.x, target.y - visualEffect.y) >
            radius + bodyRadius(target)
        )
          continue;
        visualEffect.hit.add(target);
        if (
          elementalHit(
            visualEffect.owner,
            target,
            visualEffect.owner.stats.attack,
            'dark',
          )
        )
          knockback(visualEffect, target, visualEffect.radius);
      }
    }
    if (visualEffect.kind === 'rock_aura') {
      for (const target of game.entities) {
        if (
          !target.hp ||
          target.ally ||
          target === visualEffect.owner || target.dash?.until > simulationTime ||
          visualEffect.hit.has(target)
        )
          continue;
        if (
          Math.hypot(
            target.x - visualEffect.owner.x,
            target.y - visualEffect.owner.y,
          ) >
          visualEffect.radius + bodyRadius(target)
        )
          continue;
        visualEffect.hit.add(target);
        if (
          elementalHit(
            visualEffect.owner,
            target,
            3 * visualEffect.owner.stats.attack,
            'rock',
          )
        )
          knockback(visualEffect.owner, target, 16);
      }
    }
    if (
      visualEffect.weapon ||
      visualEffect.kind === 'flare' ||
      visualEffect.kind === 'spineCollision'
    ) {
      const [deltaX, deltaY] = DIR_VEC[visualEffect.dir],
        directionLength = Math.hypot(deltaX, deltaY);
      const travel = visualEffect.reach * lifetimeFraction,
        previousDistance = visualEffect.travel ?? 0;
      visualEffect.x =
        visualEffect.originX + (deltaX / directionLength) * travel;
      visualEffect.y =
        visualEffect.originY + (deltaY / directionLength) * travel;
      // Colisión continua del proyectil aunque un fotograma tarde en llegar.
      const contacts = [];
      let closestTarget,
        nearestDistance = Infinity;
      for (const enemy of game.entities) {
        if (
          enemy.dash?.until > simulationTime || visualEffect.hit?.has(enemy) ||
          enemy === visualEffect.owner ||
          (enemy.ally && !(visualEffect.weapon && visualEffect.owner.prey === enemy)) ||
          !enemy.hp
        )
          continue;
        const x = enemy.x - visualEffect.originX,
          y = enemy.y - visualEffect.originY,
          along = (x * deltaX + y * deltaY) / directionLength;
        if (along < 0 || along > visualEffect.reach + bodyRadius(enemy))
          continue;
        const closestDistance = Math.max(
          previousDistance,
          Math.min(travel, along),
        );
        if (
          Math.hypot(
            x - (closestDistance * deltaX) / directionLength,
            y - (closestDistance * deltaY) / directionLength,
          ) <=
            10 + bodyRadius(enemy) &&
          (visualEffect.hit || along < nearestDistance)
        ) {
          contacts.push({enemy, along});
          closestTarget = enemy;
          nearestDistance = along;
        }
      }
      if (
        !visualEffect.hit && !hasSight(
          { x: visualEffect.originX, y: visualEffect.originY },
          closestTarget ?? visualEffect,
        )
      ) {
        if (visualEffect.relicShot || visualEffect.kind === 'fireball') {
          projectileImpact(
            visualEffect,
            visualEffect.originX +
              (previousDistance * deltaX) / directionLength,
            visualEffect.originY +
              (previousDistance * deltaY) / directionLength,
          );
          return false;
        }
        return false;
      }
      const targets = visualEffect.hit ? contacts.sort((a,b)=>a.along-b.along).map(c=>c.enemy) : [closestTarget].filter(Boolean);
      for (const target of targets) {
        if (!hasSight({x:visualEffect.originX,y:visualEffect.originY},target)) return false;
        visualEffect.hit?.add(target);
        visualEffect.travel = travel;
        projectileImpact(visualEffect, target.x, target.y,target);
        if (visualEffect.weapon && Math.random() < dodgeChance(target)) {
          target.missUntil = simulationTime + 750;
          playSound('miss');
          if (visualEffect.hit) continue;
          visualEffect.finishedImpact = true;
          return !effectSheets[visualEffect.kind+'_impact'] && visualEffect.kind !== 'fireball' && !visualEffect.relicShot && lifetimeFraction < 1;
        }
        const critical =
          visualEffect.weapon && criticalHit(visualEffect.owner, target);
        const power =
          (visualEffect.weapon
            ? damageFor(visualEffect.owner, target, critical)
            : visualEffect.damage) *
          (visualEffect.power ?? 1) * (1 + actorRule(visualEffect.owner, 'projectileBonus'));
        if (
          elementalHit(
            visualEffect.owner,
            target,
            power,
            visualEffect.element,
            !visualEffect.weapon,
            critical,
            visualEffect.fixedElement || visualEffect.kind === 'fire_spike',
          ) &&
          visualEffect.weapon
        ) {
          knockback(
            visualEffect.owner,
            target,
            visualEffect.kind === 'rock_throw' ? 20 : 10,
          );
        }
        if (visualEffect.hit) continue;
        visualEffect.finishedImpact = true;
        return !effectSheets[visualEffect.kind+'_impact'] && visualEffect.kind !== 'fireball' && !visualEffect.relicShot && lifetimeFraction < 1;
      }
      if (visualEffect.hit && !hasSight({x:visualEffect.originX,y:visualEffect.originY},visualEffect)) return false;
      visualEffect.travel = travel;
    }
    return lifetimeFraction < 1;
  });
  game.effects = survivingEffects.concat(game.effects);
}
