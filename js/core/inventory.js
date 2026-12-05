import { positionTooltip } from './message-frame.js';
import { assetUrl } from './asset-url.js';
import { benefitAttack, currentBasic, selectBasic } from './attack-choice.js';
import { cooldownTime, gameTime } from './clock.js';
import { game } from './state.js';

// Mantiene cada copia en el orden de recogida, incluida la eliminación por consumo.
export class ItemInventory {
  entries=[];
  revision=0;
  get size(){return this.entries.length}
  has(id){return this.entries.includes(id)}
  add(id){this.entries.push(id);this.revision++}
  delete(id){
    const index=this.entries.lastIndexOf(id);
    if(index<0)return false;
    this.entries.splice(index,1);this.revision++;return true;
  }
  [Symbol.iterator](){return this.entries.values()}
}

// Los iconos conservan sus nodos durante el combate para no perder el hover.
export function attachInventory(root) {
  const tooltip = root.querySelector('#equipment-tooltip');
  let previousItems, previousBenefits, previousDex, lastSelection, lastSeconds;
  const choices = new Map();
  // Compara los IDs con la instantánea del último dibujo sin serializar dos listas en cada frame.
  function unchanged(entries, previous) {
    if (!previous || entries.size !== previous.size) return false;
    for (const id of entries) if (!previous.has(id)) return false;
    return true;
  }
  const activeIcons = new Map();
  // Convierte el tiempo restante de cada activa en el ángulo sombreado de su icono.
  function updateCooldown() {
    const remaining = Math.max(0, Math.ceil((game.basicSwitchAt-gameTime())/1000));
    if (game.player && (remaining !== lastSeconds || lastSelection !== game.selectedBasic)) {
      const current = currentBasic(game.player).id;
      for (const [id,button] of choices) {
        const selected = id === current;
        button.setAttribute('aria-pressed',String(selected));
        button.setAttribute('aria-disabled',String(!selected && remaining > 0));
        button.dataset.remaining = selected && remaining ? remaining+' s' : '';
      }
      lastSeconds = remaining;
      lastSelection = game.selectedBasic;
    }
    for (const [id,icon] of activeIcons) {
      const fraction = Math.max(0,Math.min(1,((game.cooldowns[id] ?? 0)-cooldownTime())/(game.cooldownDurations[id] || 1)));
      icon.style.setProperty('--cooldown-angle',fraction*360+'deg');
    }
  }
  // Actualiza el sombreado en cada fotograma y reconstruye los nodos solo cuando cambie la colección.
  return () => {
    if (previousDex === game.player?.dex && game.inventory.revision===previousItems && unchanged(game.held, previousBenefits)) return updateCooldown();
    activeIcons.clear();
    choices.clear();
    lastSeconds = undefined;
    previousDex = game.player?.dex;
    const slotIds = new Map([...game.held].map(id=>[game.benefits.get(id)?.slot,id]));
    previousItems = game.inventory.revision;
    previousBenefits = new Set(game.held);
    tooltip.hidden = true;
    for (const [selector, entries] of [
      ['#equipment-panel', [...game.inventory].map(id => game.items[id])],
      ['#species-benefit-panel', [...game.held].map(id => game.benefits.get(id))],
    ]) {
      const panel = root.querySelector(selector);
      panel.replaceChildren();
      for (const [index,entry] of entries.entries()) {
        const iconImage = new Image();
        iconImage.src = assetUrl('../../' + entry.image, import.meta.url).href;
        iconImage.alt = entry.name;
        if (selector === '#species-benefit-panel' && game.player && entry.alternate?.types &&
            !benefitAttack(game.player,entry.id)?.kind) iconImage.classList.add('inactive-affinity');
        if (selector === '#equipment-panel') {
          iconImage.style.gridColumn = String(1 + index%25);
          iconImage.style.gridRow = String(3 - Math.floor(index/25));
        }
        // El tooltip describe el icono bajo el cursor y no captura el clic de ataque.
        iconImage.onpointerenter = event => {
          tooltip.textContent = [entry.name,entry.description].filter(Boolean).join(' · ');
          tooltip.hidden = false;
          positionTooltip(tooltip,event,iconImage);
        };
        iconImage.onpointermove = event => positionTooltip(tooltip,event,iconImage);
        // Oculta la descripción en cuanto el cursor abandona el icono.
        iconImage.onpointerleave = () => { tooltip.hidden = true; };
        let icon = iconImage;
        if (entry.active && slotIds.get(entry.slot) === entry.id) {
          const activeIcon = document.createElement('span');
          activeIcons.set(entry.id,activeIcon);
          activeIcon.dataset.key=entry.slot.toUpperCase();
          activeIcon.className = 'active-benefit-icon';
          activeIcon.append(iconImage);
          icon = activeIcon;
        }
        if (selector === '#species-benefit-panel' && game.player && benefitAttack(game.player, entry.id)) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'basic-choice';
          button.setAttribute('aria-label','Ataque básico · '+entry.name);
          button.onclick = () => {
            selectBasic(entry.id);
            updateCooldown();
            game.canvas.focus();
          };
          choices.set(entry.id,button);
          button.append(icon);
          icon = button;
        }
        panel.append(icon);
      }
    }
    updateCooldown();
  };
}
