import {gameTime} from './clock.js';
import {checkpoint} from './collection.js';
import {playSound} from './audio.js';
import { game } from './state.js';
import { showWorldNotice } from './world-notices.js';
import { settleStats } from './benefits.js';
import { levelFor, statsFor, updateHealthForMax } from './stats.js';

// El coste corresponde a un nivel, no al total acumulado de la partida.
export const experienceCost = level => Math.ceil(26 * 1.105 ** (level - 5));
// Actualiza el nivel de la partida y recalcula los atributos de la forma actual respetando su límite.
export function levelUp() {
  if (game.progress >= 100) return;
  game.progress++;

  const player = game.player, species = game.pokemon.get(player.dex);
  const early=game.progress<=16;
  player.bonuses.size+=early?2:3;
  if (early) {
    const offset=player.bonuses.formLevelBonus??0;
    const natural=progress=>statsFor(species,progress,{},false,false,levelFor(species,progress)+offset);
    const before=natural(game.progress-1), after=natural(game.progress);
    for (const key of ['hpMax','attack','defense','speed','attackSpeed','range'])
      player.bonuses[key]+=2-(after[key]-before[key]);
  }
  player.level = levelFor(species, game.progress);
  const previous=player.stats;
  player.stats = settleStats(species, game.progress, player.bonuses,previous);
  updateHealthForMax(player,previous.hpMax);
  // Compara atributos efectivos: un nivel puede aumentar algunos y dejar otros en su tope.
  for (const [key,value] of Object.entries(player.stats)) {
    const delta=value-previous[key];
    if(delta>0)game.pickups.push({key,delta,time:gameTime(),duration:4000});
  }
  playSound('xp');checkpoint();
}
// Pondera la recompensa por nivel y estadísticas base y reparte el excedente entre niveles sucesivos.
export function awardExperience(enemy) {
  const stats = game.pokemon.get(enemy.dex).stats;
  const baseStatMultiplier = (stats.hpMax + stats.attack + stats.defense + stats.speed) / 500;
  const earnedExperience = Math.max(1, Math.round(enemy.level * baseStatMultiplier)) * (game.runRelics?.has('exp_share')?2:1) * (enemy.boss ? 2 : 1) * (enemy.shiny && game.inventory.has('shiny_elixir') ? 3 : 1);
  showWorldNotice(game.player, earnedExperience, 'EXP');
  game.xp += earnedExperience;
  // Una baja puede cubrir varios umbrales. Se conserva la EXP sobrante hasta llegar al nivel 100.
  while (game.progress < 100 && game.xp >= experienceCost(game.progress)) {
    game.xp -= experienceCost(game.progress);
    levelUp();
  }
  if (game.progress === 100) game.xp = 0;
}
