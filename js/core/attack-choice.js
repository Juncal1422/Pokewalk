import { game } from './state.js';
import { attackElement } from './abilities.js';
import { combatBenefits } from './benefits.js';

const tackle = {range: 1, tackle: true};

// Fija una sola elección por ataque. La IA la conserva mientras se acerca a su alcance.
export function chooseBasic(owner) {
  const held = combatBenefits(owner) ?? new Set();
  const types = game.pokemon.get(owner.dex).types;
  const ids = [...held].reverse();
  const horn = held.has('rhyhorn_horn') || held.has('spiky');
  let move;
  if (horn) {
    const element = attackElement(owner) ?? (types.includes('ice') ? 'ice' : null);
    if (held.has('rhyhorn_horn') && held.has('spiky'))
      move = {kind:'repeat_fang', range:1, element, power:1.5, contact:true, tint:true};
    else if (element === 'ice') move = {kind:'ice_spike', range:2, element};
    else if (element) move = {kind:'radiant_spike', range:1, element, tint:true};
  }
  const weapon = ids.map(id => game.benefits.get(id)?.weapon).find(Boolean);
  if (!move && !weapon && !horn) {
    for (const id of ids) {
      const spec = game.benefits.get(id)?.alternate;
      if (!spec) continue;
      const element = spec.element ?? types.find(type => spec.types.includes(type));
      if (element) { move = {...spec, element}; break; }
    }
  }
  if (!move) {
    const legacy = weapon || horn || ids.some(id => ['ancient','acuatic','rock_thrower'].includes(id));
    move = {legacy, range:['iron_bomb','bone_throw'].includes(weapon) ? 2 : 1};
    if (!legacy) return move;
  }
  return !owner.isPlayer && Math.random() < .30 ? tackle : move;
}
