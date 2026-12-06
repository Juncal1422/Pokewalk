import { game } from './state.js';
import { gameTime } from './clock.js';
import { attackElement } from './abilities.js';
import { combatBenefits } from './benefits.js';

const tackle = {range: 1, tackle: true};
const horns = new Set(['rhyhorn_horn', 'spiky']);

// Devuelve el ataque del beneficio para la forma actual, incluidas las sinergias del cuerno.
export function benefitAttack(owner, id) {
  const benefit = game.benefits.get(id);
  const types = game.pokemon.get(owner.dex).types;
  if (horns.has(id)) {
    const held = combatBenefits(owner);
    const element = attackElement(owner) ?? (types.includes('ice') ? 'ice' : null);
    if (held.has('rhyhorn_horn') && held.has('spiky'))
      return {id, kind:'repeat_fang', range:1, element, power:1.5, tint:true};
    if (element === 'ice') return {id, kind:'ice_spike', range:2, element};
    if (element) return {id, kind:'radiant_spike', range:1, element, tint:true};
  }
  const spec = benefit?.alternate;
  if (spec && (!spec.holdMs || owner.isPlayer)) {
    const addedTypes = [...(combatBenefits(owner) ?? [])].map(other=>{
      const donor=game.benefits.get(other);
      return donor?.element ?? donor?.attackType ?? donor?.grantedType;
    });
    const element = spec.element ?? [...types,...addedTypes].find(type => spec.types.includes(type));
    const granted=owner.isPlayer && (game.inventory.has('disc') || game.inventory.has('golden_disk'));
    if (spec.types && !granted && ![...types,...addedTypes].some(type=>spec.types.includes(type))) return;
    if (element || granted) return {...spec, id, element:element??spec.types[0]};
  }
  if (benefit?.basicAttack)
    return {id, legacy:true, range:['iron_bomb','bone_throw'].includes(benefit.weapon) ? 2 : 1};
  const element = benefit?.element ?? benefit?.attackType;
  if (element) return {id, range:1, element};
}

// La elección manual tiene prioridad. La forma aporta el ataque inicial si es compatible.
export function currentBasic(owner) {
  const held = combatBenefits(owner);
  const preferred = owner.isPlayer && game.selectedBasic;
  if (preferred && held.has(preferred)) {
    const move = benefitAttack(owner,preferred);
    if (move) return move;
  }
  const donor = game.donors.get(game.pokemon.get(owner.dex).name)?.id;
  if (held?.has(donor)) {
    const move = benefitAttack(owner,donor);
    if (move) return move;
  }
  for (const id of [...(held ?? [])].reverse()) {
    const move = benefitAttack(owner,id);
    if (move) return move;
  }
  return tackle;
}

// La selección y su reloj duran toda la aventura, incluso al cambiar de piso.
export function selectBasic(id) {
  const owner = game.player;
  if (!owner?.hp || game.changingLevel || !game.held.has(id) || !benefitAttack(owner,id) ||
      gameTime() < game.basicSwitchAt || game.selectedBasic === id) return false;
  const changed = currentBasic(owner).id !== id;
  game.selectedBasic = id;
  if (changed) game.basicSwitchAt = gameTime() + 30000;
  return true;
}

// Cada salvaje conserva la misma tirada desde que apunta hasta que golpea.
export function chooseBasic(owner) {
  const move = currentBasic(owner);
  return !owner.isPlayer && !move.tackle && Math.random() < .30 ? tackle : move;
}
