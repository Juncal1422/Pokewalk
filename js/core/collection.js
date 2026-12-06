import {formatDescription} from './descriptions.js';
import { game } from './state.js';

const storageKey = 'pokewalk.pommedew.collection.v1';
export function isUnlocked(key,id) {
  return game.collection?.[key]?.includes(id);
}
export const relics = {
  ...Object.fromEntries([
    ['bike_ticket','Ticket bici','al alcanzar 125 de Velocidad','Las mejoras de otros atributos también aumentan la velocidad.'],
    ['exp_share','Comparte experiencia','al alcanzar el nivel 100 en una Aventura','Duplica la experiencia obtenida al vencer enemigos.'],
    ['guild_ring','Anillo del Gremio','al empezar una Aventura como una Leyenda del Gremio','Añade tres Pokémon salvajes a cada piso.'],
    ['jade_pearl','Perla de jade','al recoger un objeto que te cambie de color','Tiñe al jugador de verde jade.'],
    ['leftovers','Restos','al regenerar 50 o más HP mediante una baya','Recuperas 1 HP al subir unas escaleras.'],
    ['black_sash','Cinta Negra','al alcanzar 50 esencias de Lucha','Fija la defensa base de cada forma. La mitad de los aumentos de defensa se convierte en ataque.'],
    ['cranium','Cráneo','al alcanzar 50 esencias de Dragón','Los ataques por la espalda son críticos y bloqueas los impactos frontales.'],
    ['weighted_tail','Cola pesada','al alcanzar 50 esencias de Roca','Desactiva el dash. Todos los Pokémon recuperan el ritmo anterior de marcha y ataque.'],
    ['misterious_wallet','Cartera misteriosa','al alcanzar 50 esencias de Siniestro','Cada esencia recogida se convierte en una de otro tipo.'],
    ['death_flute','Flauta mortal','al alcanzar 50 esencias de Psíquico','{slot} Consume 50 esencias. Tras cargar 4 s vence a los salvajes del piso. {cooldown}',{slot:'r',cooldown:180,cost:50,charge:4000}],
    ['eject_button','Botón eyector','al alcanzar 50 esencias de Acero','{slot} Falla la misión y abre un teletransportador cercano. {cooldown}',{slot:'r',cooldown:600}],
    ['pressure_pill','Píldora de presión','al alcanzar 50 esencias de Volador','{slot} Consume 5 esencias de Volador. El tornado empuja 10 veces tu rango. {cooldown}',{slot:'r',cooldown:30,cost:5,essence:'flying'}],
    ['void_orb','Orbe vacío','al alcanzar 50 esencias de Fantasma','{slot} Consume 10 esencias. Una onda siniestra de triple rango daña y empuja. {cooldown}',{slot:'r',cooldown:60,cost:10}],
    ['depleted_battery','Batería agotada','al alcanzar 50 esencias Eléctricas','{slot} Cada 4 esencias eléctricas almacena una descarga de ataque ×4 y alcance ×3.',{slot:'r'}],
  ].map(([id,name,condition,description,config])=>[id,{name,requirement:'Desbloquea esta reliquia '+condition,description,...config}])),
  ...Object.fromEntries([
    ['egg_articuno','Huevo de Articuno','mt.-freeze','Monte Helado',144,'Articuno','items/gem_articuno.png'],
    ['egg_zapdos','Huevo de Zapdos','mt.-travail','Monte Esfuerzo',145,'Zapdos','items/gem_zapdos.png'],
    ['egg_moltres','Huevo de Moltres','burning-mountain','Monte Ardiente',146,'Moltres','items/gem_moltres.png'],
    ['relic_ice','Criorreliquia','relic','Reliquia Enterrada',378,'Regice','relics/relic_ice.png'],
    ['relic_rock','Petrorreliquia','relic','Reliquia Enterrada',377,'Regirock','relics/relic_rock.png'],
    ['relic_steel','Siderorreliquia','relic','Reliquia Enterrada',379,'Registeel','relics/relic_steel.png'],
  ].map(([id,name,biome,place,dex,species,image]) => [id,{name,biome,dex,image,guildEgg:id.startsWith('egg_'),price:0,
    requirement:'Desbloquea esta reliquia finalizando una Aventura con un objeto perdido.',
    description:'Desde la misión 25, '+species+' aparece como líder en '+place+'.'}])),

};

for(const relic of Object.values(relics))relic.description=formatDescription(relic);

export function biomeRequirement(biome) {
  return Object.values(game.items ?? {}).find(item => item.unlockBiome === biome.id);
}

export function biomeAvailable(biome) {
  return !biomeRequirement(biome) || isUnlocked('biomes', biome.id);
}

// El permiso permanente procede de la reliquia ganada. Equiparla activa el encuentro en la aventura.
export function biomeLeaderList(biome) {
  const leaders = new Map(Object.values(biome.leaders).flat().map(dex => [dex, {dex, available:true}]));
  for (const [relicId, relic] of Object.entries(relics)) {
    if (relic.biome === biome.id)
      leaders.set(relic.dex, {dex:relic.dex, relicId, available:isUnlocked('relics',relicId)});
  }
  return [...leaders.values()];
}

// El archivo conserva IDs y crónicas, nunca referencias a pisos, entidades o catálogos.
export function emptyCollection() {
  return {
    version: 2,
    intro: false,
    volume: 0.6,
    musicVolume: 0.6,
    showPlayerAreas: true,
    emblems: 0,
    forms: [],
    items: [],
    benefits: [],
    synergies: [],
    biomes: [],
    starterBenefits: [],
    starterBenefit: null,
    relics: [],
    unreadRelics: [],
    encounters: {},
    enabled: [],
    history: [],
  };
}

// Valida todo el documento antes de sustituir el guardado, conservando IDs de otras versiones.
export function parseCollection(text) {
  const data = JSON.parse(text);
  const list = (values, test) => Array.isArray(values) && values.every(test);
  const id = (value) => typeof value === 'string' && value.length > 0;
  const count = (value) => Number.isSafeInteger(value) && value >= 0;
  const stats = (value) =>
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every(Number.isFinite);
  if (
    !data ||
    ![1,2].includes(data.version) ||
    typeof data.intro !== 'boolean' ||
    !count(data.emblems) ||
    !Number.isFinite(data.volume) ||
    data.volume < 0 ||
    data.volume > 1 ||
    (data.musicVolume !== undefined && (!Number.isFinite(data.musicVolume) || data.musicVolume < 0 || data.musicVolume > 1)) ||
    !list(data.forms, count) ||
    !['items', 'benefits', 'synergies', 'relics', 'enabled'].every((key) =>
      list(data[key], id),
    ) ||
    !data.enabled.every((key) => data.relics.includes(key)) ||
    !list(
      data.history,
      (run) =>
        run &&
        id(run.date) &&
        id(run.status) &&
        list(run.forms, count) &&
        list(run.items, id) &&
        list(run.benefits, id) &&
        stats(run.stats) &&
        count(run.level) &&
        list(
          run.missions,
          (m) =>
            m &&
            id(m.name) &&
            id(m.biome) &&
            id(m.status) &&
            count(m.floor) &&
            count(m.floors) &&
            count(m.reward) &&
            typeof m.red === 'boolean',
        ),
    )
  )
    throw Error('El archivo no contiene una colección válida.');
  const aliases = {
    long_horn: 'rhyhorn_horn',
    cog: 'machinery',
    deep_scale: 'reinforced',
    green_scale: 'scaled',
    golden_spike: 'golden',
    green_spike: 'spiked',
    iron_tag: 'protected',
    lovefool: 'heartbreaker',
    mint_leaf: 'minty',
    silvercoat: 'swift',
    fire_brooch: 'hooh_brooch',
    spike: 'spiky',
    amulet: 'seer',
    gunpowder_rock: 'gunpowder_core',
  };
  for (const record of [data, ...data.history])
    record.benefits = [
      ...new Set(record.benefits.map((id) => aliases[id] ?? id)),
    ];
  // Traduce etiquetas históricas tanto al cargar desde el navegador como al importar.
  for (const run of data.history) {
    if (run.status === 'Rescatada') run.status = 'Fallida';
    for (const mission of run.missions) {
      if (mission.status === 'Completada') mission.status = 'Exitosa';
      if (['Derrota','Rescate fallido'].includes(mission.status)) mission.status = 'Fallida';
    }
  }
  data.biomes ??= [];
  if (!list(data.biomes,id)) throw Error('Lista de biomas desbloqueados inválida.');
  const converted = ['forgotten_bone','magnet','occult_powder','sharp_beak'];
  data.starterBenefits ??= [];
  if (!list(data.starterBenefits,id)) throw Error('Lista de beneficios iniciales inválida.');
  for (const key of converted)
    if (data.relics.includes(key) && !data.starterBenefits.includes(key)) data.starterBenefits.push(key);
  data.starterBenefit ??= data.enabled.find(key => converted.includes(key)) ?? null;
  if (!data.starterBenefits.includes(data.starterBenefit)) data.starterBenefit = null;
  if (data.version === 1) {
    // Las reliquias ordinarias venían de serie en las versiones de prueba.
    data.relics = data.relics.filter(id=>relics[id]?.biome);
    data.unreadRelics = [];
    data.encounters = {};
    data.version = 2;
  }
  data.relics = data.relics.filter(key=>Object.hasOwn(relics,key));
  data.enabled = data.enabled.filter(key=>data.relics.includes(key));
  if (!list(data.unreadRelics,key=>data.relics.includes(key)) ||
      !data.encounters || typeof data.encounters !== 'object' || Array.isArray(data.encounters) ||
      !Object.values(data.encounters).every(row=>row && list(row.wild,count) && list(row.leaders,count)))
    throw Error('Registro de descubrimientos inválido.');
  data.showPlayerAreas = data.showPlayerAreas !== false;
  data.musicVolume ??= data.volume;
  return data;
}

// El guardado se escribe como una sola operación. Los errores nunca sustituyen un archivo válido al importar.
export function saveCollection(data = game.collection) {
  localStorage.setItem(storageKey, JSON.stringify(data));
  game.collection = data;
}

// Una recarga termina la aventura anterior. El historial sirve para leerla, no para reanudarla.
export function loadCollection() {
  const saved = localStorage.getItem(storageKey);
  const data = saved === null ? emptyCollection() : parseCollection(saved);
  for (const run of data.history)
    if (run.status === 'En curso') {
      run.status = 'Interrumpida';
      const last = run.missions.at(-1);
      if (last?.status === 'En curso') last.status = 'Interrumpida';
    }
  saveCollection(data);
}

// Abre la crónica solo cuando el jugador ha aceptado su primera misión.
export function beginChronicle() {
  game.chronicle = {
    date: new Date().toISOString(),
    status: 'En curso',
    forms: [],
    items: [],
    benefits: [],
    stats: {},
    level: 5,
    missions: [],
  };
  game.collection.history.push(game.chronicle);
}

// Anota cada descubrimiento una sola vez, incluso si un consumible vuelve a aparecer.
export function discover(kind, id) {
  if (!game.chronicle) return;
  for (const list of [game.collection[kind], game.chronicle[kind]])
    if (list && !list.includes(id)) list.push(id);
}

export function seenSpecies(dex) {
  return Object.values(game.collection.encounters).some(row=>row.wild.includes(dex) || row.leaders.includes(dex));
}

export function unlockRelic(id) {
  if (!Object.hasOwn(relics,id) || isUnlocked('relics',id)) return false;
  game.collection.relics.push(id);
  game.collection.unreadRelics.push(id);
  return true;
}

const essenceRelics = {
  fighting:'black_sash', dragon:'cranium', rock:'weighted_tail', dark:'misterious_wallet',
  psychic:'death_flute', steel:'eject_button', flying:'pressure_pill', ghost:'void_orb', electric:'depleted_battery',
};

export function checkRelicThresholds() {
  if (!game.chronicle || !game.player) return;
  let changed = false;
  if (game.player.stats.speed >= 125) changed = unlockRelic('bike_ticket') || changed;
  if (game.player.level >= 100) changed = unlockRelic('exp_share') || changed;
  for (const [type,id] of Object.entries(essenceRelics))
    if (game.essences[type] >= 50) changed = unlockRelic(id) || changed;
  if (changed) saveCollection();
}

// Actualiza la instantánea legible tras una adquisición, al cambiar de piso o al terminar.
export function checkpoint() {
  if (!game.chronicle || !game.player) return;
  game.chronicle.stats = { ...game.player.stats };
  game.chronicle.level = game.player.level;
  game.chronicle.hp = game.player.hp;
  const current = game.chronicle.missions.at(-1);
  if (current && game.mission) {
    current.kills = game.mission.kills;
    current.quota = game.mission.quota;
    current.form = game.player.dex;
  }
  for (const id of game.held)
    if (!game.chronicle.benefits.includes(id)) game.chronicle.benefits.push(id);
  checkRelicThresholds();
  discover('forms', game.player.dex);
  for (const rule of game.synergies.values())
    if (
      (rule.items ?? []).every((id) => game.inventory.has(id)) &&
      rule.requires.every((id) => game.held.has(id)) &&
      (!rule.anyOf || rule.anyOf.some((id) => game.held.has(id)))
    )
      discover('synergies', rule.effect);
  saveCollection();
}

// Cada misión ocupa una fila; los pisos actualizan la misma fila.
export function recordFloor() {
  const mission = game.mission;
  const encounters = game.collection.encounters[mission.biome.id] ??= {wild:[], leaders:[]};
  for (const actor of game.entities) {
    if (actor.isPlayer || actor.ally) continue;
    const list = actor.boss ? encounters.leaders : encounters.wild;
    if (!list.includes(actor.dex)) list.push(actor.dex);
  }
  const missions = game.chronicle.missions;
  if (game.floor === 1)
    missions.push({
      number: mission.number,
      type: mission.type,
      name: mission.name,
      biomeId: mission.biome.id,
      biome: mission.biome.name,
      floors: mission.floors,
      red: mission.red,
      reward: 0,
      status: 'En curso',
      floor: 1,
    });
  missions.at(-1).floor = game.floor;
  checkpoint();
}

// El pago se registra antes de abrir las tarjetas, una sola vez aunque se reintente la transición.
export function settleMission() {
  const entry = game.chronicle.missions.at(-1);
  if (entry.status !== 'En curso') return 0;
  entry.status = game.mission.failed ? 'Fallida' : 'Exitosa';
  if (game.chronicle.missions.filter(m => m.status === 'Exitosa').length >= 50) {
    for (const id of game.inventory) {
      const item = game.items[id];
      for (const [field, key] of [['unlockRelic','relics'],['unlockBiome','biomes']]) {
        const list = game.collection[key] ??= [];
        if (field === 'unlockRelic') unlockRelic(item?.unlockRelic);
        else if (item?.[field] && !list.includes(item[field])) list.push(item[field]);
      }
    }
    game.chronicle.status = 'Exitosa';
    game.chronicle.ended = new Date().toISOString();
  }
  entry.reward = game.mission.failed ? 0 : game.mission.reward;
  game.collection.emblems += entry.reward;
  checkpoint();
  return entry.reward;
}
