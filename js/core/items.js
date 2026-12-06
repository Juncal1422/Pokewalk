import {applyShinyAppearance} from '../data/pokemon-data.js';
import {rule} from './modifiers.js';
import { assetUrl } from './asset-url.js';
import { showWorldNotice } from './world-notices.js';
import {discover,checkpoint,unlockRelic,checkRelicThresholds} from './collection.js';
import {playSound} from './audio.js';
import { limitStat, applyLiveStats, updateHealthForMax } from './stats.js';
import { levelUp } from './experience.js';
import { effect, pickupEffect } from './abilities.js';
import { gameTime } from './clock.js';
import { canMove, inflictDamage } from './entities.js';
import { essenceIcon,essenceNames } from './hud.js';
import { TILE } from './constants.js';
import { game } from './state.js';
import { settleStats, playerStats, amount, synergyActive } from './benefits.js';

// Todos los objetos que entran en el piso pasan por aquí, incluidos premios y bayas.
export function dropItem(id,site) {
  game.drops.push({id,x:site.x,y:site.y});
  playSound('itemGift');
}

export function applyTotem(enemy,key) {
  if (enemy.ally || enemy.isPlayer) return;
  for (const stats of [enemy.stats,enemy.unbuffedStats].filter(Boolean))
    stats[key]=limitStat(key,stats[key]-15);
  if (key==='hpMax') enemy.hp=Math.min(enemy.hp,enemy.stats.hpMax);
}

function repeatable(id) {
  return id.startsWith('totem_') || id.startsWith('boost_');
}

// Selecciona equipo aún disponible y el suelo libre más cercano al origen.
export function dropNewItem(origin) {
  const available=Object.keys(game.items).filter(id=>!game.items[id].consumable && !game.items[id].healFraction && !game.items[id].objective &&
    (repeatable(id) || !game.inventory.has(id)) && !game.drops.some(drop=>drop.id===id) &&
    !(game.items[id].oncePerMission && game.mission.candyPlaced));
  const id=available[Math.floor(Math.random()*available.length)]??'berry_sitrus';
  const sites=[];
  game.grid.forEach((row,y)=>row.forEach((tile,x)=>{
    if(tile===0)sites.push({x:(x+.5)*TILE,y:(y+.5)*TILE});
  }));
  sites.sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y));
  const site=sites.find(s=>!game.entities.some(e=>e.hp && Math.hypot(e.x-s.x,e.y-s.y)<12) &&
    !game.drops.some(d=>d.x===s.x && d.y===s.y))??origin;
  if(game.items[id].oncePerMission)game.mission.candyPlaced=true;
  dropItem(id,site);
}

export function refreshEssenceAttack() {
  checkRelicThresholds();
  const player=game.player;
  if (player && [...game.inventory].some(id=>game.items?.[id]?.attackEssence))
    applyLiveStats(player,playerStats(game.pokemon.get(player.dex),game.progress,player.bonuses,game.held,game.essences));
}

const images = new Map();
// Precarga las imágenes por identificador para reutilizarlas en cada piso.
export async function loadItemImages(items) {
  await Promise.all(Object.entries(items).map(async ([itemId, item]) => {
    const spriteImage = new Image();
    spriteImage.src = assetUrl('../../' + item.image, import.meta.url).href;
    await spriteImage.decode();
    images.set(itemId, spriteImage);
  }));
}

const berryRates={berry_oran:.15,berry_safre:.10,berry_meloc:.10,berry_atania:.10,berry_sitrus:.05};
export function randomBerry(totalChance=.5){
  if(synergyActive('sitrusBerries'))return 'berry_sitrus';
  const adjustment=(totalChance-.5)/5;
  let roll=Math.random()*totalChance;
  for(const [id,base] of Object.entries(berryRates)){
    roll-=base+adjustment;
    if(roll<0)return id;
  }
  return 'berry_sitrus';
}

// Las bayas tienen una tirada independiente. El cupo cuenta apariciones,
// incluso si el jugador abandona la planta sin recoger el objeto.
export function spawnFloorItems() {
  const mission = game.mission;
  const occupied = new Set(game.entities.map(combatant => Math.floor(combatant.x / TILE) + ',' + Math.floor(combatant.y / TILE)));
  const sites = [];
  game.grid.forEach((row, y) => row.forEach((tile, x) => {
    if (!tile && !occupied.has(x + ',' + y)) sites.push({ x: (x + .5) * TILE, y: (y + .5) * TILE });
  }));
  // Reserva una casilla libre del conjunto de ubicaciones y sitúa el objeto en su centro.
  function place(itemId) {
    const [site] = sites.splice(Math.floor(Math.random() * sites.length), 1);
    dropItem(itemId,site);
  }
  const berryChance=.5+rule('berryChance');
  if (sites.length && Math.random()<berryChance){
    const revive=!game.inventory.has('revive') && Math.random()<rule('reviveBerry');
    place(revive ? 'revive' : randomBerry(berryChance));
  }
  const extraRevive = rule('reviveChance');
  if (extraRevive && sites.length && !game.inventory.has('revive') &&
      !game.drops.some(drop=>drop.id==='revive') && mission.itemsPlaced < 3 && Math.random()<extraRevive) {
    place('revive');
    mission.itemsPlaced++;
  }
  const available = Object.keys(game.items).filter(itemId => {
    const item=game.items[itemId];
    return !(itemId==='revive' && (game.drops.some(drop=>drop.id==='revive'))) && (item.consumable || game.inventory.size < 75) && !item.berry && !item.objective && (repeatable(itemId) || !game.inventory.has(itemId)) && !(item.oncePerMission && mission.candyPlaced);
  });
  const guaranteed = game.floor === 1 && mission.number === 1 && !game.chronicle?.missions.length &&
    ['gifted','treasure_finder','linoone_loot'].some(id=>game.held.has(id));
  if (sites.length && available.length && mission.itemsPlaced < 3 && (guaranteed || Math.random() < .10 + (game.currentBiome.itemChanceBonus??0) + rule('itemChance'))) {
    const itemId=available[Math.floor(Math.random() * available.length)];
    place(itemId);
    if (game.items[itemId].oncePerMission) mission.candyPlaced=true;
    mission.itemsPlaced++;
  }
  const found = game.drops.some(drop => game.items[drop.id]?.berry
    ? game.held.has('collector') : game.held.has('treasure_finder'));
  if (found) effect('bounty', game.player.x + TILE / 2, game.player.y, 350);
}

// La Semilla crece sólo con las nuevas recogidas que disparan Brote acuático.
function collectEssence(player,drop,type,units){
  if (type==='electric' && game.runRelics?.has('depleted_battery')) pickupEffect(player,'charge');
  const candy = 'candy_'+(type==='fighting'?'fight':type);
  let quantity=units*(game.inventory.has(candy)?2:1);
  if(['grass','water','fire'].includes(type))quantity*=rule('tropicalEssence')||1;
  if(type==='grass' && rule('healGrass') && player.hp<player.stats.hpMax){
    const healed=Math.min(quantity,player.stats.hpMax-player.hp);
    player.hp+=healed; quantity-=healed;
    pickupEffect(player,'heal');showWorldNotice(player,healed,'HP');
    if(!quantity)return;
  }
  if(type==='water' && game.inventory.has('seed') && synergyActive('waterGrowth')){
    player.bonuses.size+=quantity;
    player.bonuses.attack+=quantity;
    applyLiveStats(player,settleStats(game.pokemon.get(player.dex),game.progress,player.bonuses,player.stats));
  }
  if(game.held.has(({water:'blooming',fire:'igneous',electric:'static'})[type])){
    if (player.hp<player.stats.hpMax) effect('grow',player.x,player.y,350).follow=player;
    const healed=Math.min(quantity,player.stats.hpMax-player.hp);
    player.hp+=healed; quantity-=healed;
    if(healed)showWorldNotice(player,healed,'HP');
    if(!quantity)return;
  }
  if(type==='electric' && game.runRelics?.has('depleted_battery'))game.batteryEnergy+=quantity;
  else game.essences[type]=(game.essences[type] || 0)+quantity;
}

// Resuelve las recogidas por contacto o alcance y aplica sus efectos antes de retirar el objeto.
export function collectItems(player, strike = null) {
  if (!player.hp || player.dash?.until > gameTime()) return;
  if (!game.drops.length) return;
  const initialCount = game.drops.length;
  const remaining = game.drops.filter(drop => {
    if (strike) {
      if (game.grid[Math.floor(drop.y / TILE)][Math.floor(drop.x / TILE)] === 0 || !strike(drop)) return true;
    } else if (Math.hypot(drop.x - player.x, drop.y - player.y) > 12) return true;
    if (drop.essence) {
      if(game.runRelics?.has('misterious_wallet')){
        const alternatives=essenceNames.filter(type=>type!==drop.essence);
        const groups=new Map();
        for(let i=0;i<drop.amount;i++){
          const type=alternatives[Math.floor(Math.random()*alternatives.length)];
          groups.set(type,(groups.get(type)??0)+1);
        }
        for(const [type,units] of groups)collectEssence(player,drop,type,units);
      }else collectEssence(player,drop,drop.essence,drop.amount);
      refreshEssenceAttack();
      return false;
    }
    const item = game.items[drop.id];
    if (!item.consumable && game.inventory.size >= 75) return true;
    if (!item.consumable && !repeatable(drop.id) && game.inventory.has(drop.id)) return false;
    const bonuses = { ...player.bonuses };
    for (const [key, delta] of Object.entries(item.stats)) bonuses[key] = (bonuses[key]??0) + delta;
    if (item.thresholdStat) {
      const {key,threshold,delta} = item.thresholdStat;
      const applies = delta < 0 ? player.stats[key] > threshold : player.stats[key] < threshold;
      bonuses[key] += applies ? delta : Math.sign(delta);
    }
    const oldStats = player.stats;
    const previous = { ...oldStats, hp: player.hp };
    if (!item.consumable) game.inventory.add(drop.id);
    player.stats = settleStats(game.pokemon.get(player.dex), game.progress, bonuses,oldStats);
    // Al crecer junto a una pared empujamos el cuerpo al punto válido más
    // cercano. Si no cabe en las inmediaciones, el objeto sigue en el suelo.
    if (player.stats.size > oldStats.size && !canMove(player, player.x, player.y)) {
      let freePosition;
      for (let searchRadius = 1; searchRadius <= TILE / 2 && !freePosition; searchRadius++) {
        for (let angleIndex = 0; angleIndex < 32; angleIndex++) {
          const angle = angleIndex * Math.PI / 16;
          const x = player.x + searchRadius * Math.cos(angle), y = player.y + searchRadius * Math.sin(angle);
          if (canMove(player, x, y)) { freePosition = { x, y }; break; }
        }
      }
      if (!freePosition) { player.stats = oldStats; if(!item.consumable)game.inventory.delete(drop.id); return true; }
      Object.assign(player, freePosition);
    }
    updateHealthForMax(player,oldStats.hpMax);
    player.bonuses = bonuses;
    if (item.frameColor) {
      game.frameColor=item.frameColor;
      const frame='textbox-b'+(item.frameColor==='blue'?'':'-'+item.frameColor)+'.png';
      document.querySelector('#poke-walk-app').style.setProperty('--textbox-blue','url("'+assetUrl('../../assets/ui/'+frame,import.meta.url).href+'")');
    }
    if (drop.id==='shiny_elixir') applyShinyAppearance(player);
    if (drop.id==='rarecandy') { game.xp=0; levelUp(); }
    if (item.essenceMultiplier) {
      for (const type of Object.keys(game.essences)) game.essences[type]*=item.essenceMultiplier;
      player.hp=player.stats.hpMax;
    }
    if (item.wildPenalty) for (const enemy of game.entities) applyTotem(enemy,item.wildPenalty);
    if (drop.id==='pearl') {
      game.collection.emblems+=10;
      game.mission.reward+=2;
    }
    if (item.essence) player.hp = Math.min(player.stats.hpMax,player.hp+(game.essences[item.essence]??0));
    refreshEssenceAttack();
    pickupEffect(player,item.berry || item.essence?'heal':'boost');
    console.info('[Objeto] Recogido', item.name);
    player.hp = Math.min(player.stats.hpMax, player.hp + Math.ceil(player.stats.hpMax * (item.healFraction || 0) * (1 + (item.healFraction?amount('minty'):0))));
    const healed = player.hp - previous.hp;
    if (item.berry && healed >= 50) unlockRelic('leftovers');
    if (item.spriteFilter || drop.id === 'shiny_elixir') unlockRelic('jade_pearl');
    if (item.berry && game.held.has('minty')) pickupEffect(player,'leaf_aura');
    if (item.berry && healed > 0 && rule('berryPulse')) for (const enemy of game.entities) {
      if (!enemy.isPlayer && !enemy.ally && enemy.hp)
        inflictDamage(player,enemy,healed,false,false,true);
    }
    // Usamos la diferencia después del límite de PV para mostrar solo la curación efectiva.
    discover('items',drop.id);checkpoint();playSound(item.berry?'berry':'item');
    if (item.healFraction || item.essence) showWorldNotice(player, player.hp - previous.hp, 'HP');
    const simulationTime = gameTime();
    for (const key of [...Object.keys(item.stats), 'hp']) {
      const delta = (key === 'hp' ? player.hp : player.stats[key]) - previous[key];
      if (delta) game.pickups.push({ key, delta, time: simulationTime });
    }
    return false;
  });
  game.drops = game.drops.length > initialCount ? remaining.concat(game.drops.slice(initialCount)) : remaining;
}

// Proyecta las posiciones de los objetos y las esencias del suelo respecto de la cámara.
export function drawItems(drawingContext, renderZoom, cameraX, cameraY) {
  for (const { id: itemId, essence, x, y } of game.drops) {
    const iconSize = essence ? 20 : itemId?.startsWith('boost_') ? 24 * .9 : 24;
    drawingContext.drawImage(essence ? essenceIcon(essence) : images.get(itemId), Math.round((x - iconSize / 2) * renderZoom - cameraX),
      Math.round((y - iconSize / 2) * renderZoom - cameraY), iconSize * renderZoom, iconSize * renderZoom);
  }
}
