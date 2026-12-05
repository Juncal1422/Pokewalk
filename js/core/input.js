import { useActive } from './abilities.js';
import { setState, triggerAttack, releaseHeldAttack, startDash } from './entities.js';
import { game } from './state.js';

let previousButtons=[];
let padIndex=null;
export function pollGamepad() {
  const player=game.player;
  let pad;
  try { pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected); }
  catch { /* Algunos marcos impiden el acceso a mandos. El teclado sigue activo. */ }
  const enabled=pad && player?.hp && document.hasFocus() && !document.hidden &&
    !game.changingLevel && !document.querySelector('dialog[open]');
  game.padX=game.padY=0;
  if (!enabled || pad.index!==padIndex) {
    if (previousButtons[0]) releaseHeldAttack(player,true);
    previousButtons=enabled?[]:pad?.buttons.slice(0,4).map(b=>b.pressed)??[];
    padIndex=pad?.index??null;
    if (!enabled) return;
  }
  const pressed=i=>!!pad.buttons[i]?.pressed;
  const axis=n=>Math.abs(n)>.25?Math.sign(n):0;
  game.padX=Number(pressed(15))-Number(pressed(14)) || axis(pad.axes[0]);
  game.padY=Number(pressed(13))-Number(pressed(12)) || axis(pad.axes[1]);
  if (pressed(0) && !previousButtons[0]) triggerAttack(player);
  if (!pressed(0) && previousButtons[0]) releaseHeldAttack(player);
  for (const [i,slot] of [[1,'e'],[2,'q'],[3,'r']])
    if (pressed(i) && !previousButtons[i]) useActive(slot);
  previousButtons=pad.buttons.slice(0,4).map(b=>b.pressed);
}

// Vincula teclado, puntero y pérdida de foco al canvas y devuelve el controlador de los eventos.
export function attachInput() {
  console.debug('[Controles] Activando teclado y puntero');
  const controller = new AbortController();
  const { signal } = controller;
  const gameCanvas = game.canvas;
  // Registra cada evento con la misma señal para poder desmontar todos los controles.
  const listen = (target, type, listener) => target.addEventListener(type, listener, { signal });

  // Vacía las direcciones pulsadas y detiene la marcha al perder el foco.
  function cancelInput() {
    releaseHeldAttack(game.player,true);
    game.keys = Object.create(null);
    game.padX=game.padY=0;
    previousButtons=[];padIndex=null;
    const player = game.player;
    // Soltar movimiento detiene la marcha sin interrumpir un impacto o un ataque en curso.
    if (!player?.dash && player?.state === 'Walk') setState(player, 'Idle');
  }
  const pause = document.getElementById('mission-pause');
  listen(pause, 'cancel', event => event.preventDefault());
  listen(pause.querySelector('button'), 'click', () => {
    pause.close();
    game.paused = false;
    gameCanvas.focus();
  });
  listen(document, 'keydown', event => {
    if (event.key !== 'Escape' || event.repeat || game.changingLevel || !game.player?.hp ||
        document.querySelector('dialog[open]')) return;
    event.preventDefault();
    cancelInput();
    game.paused = true;
    pause.showModal();
  });
  // Reconoce los paneles que permiten transmitir el clic como ataque.
  const isPanel = target => !!target?.closest?.('#species-benefit-panel, #equipment-panel, #nearby-loot-panel, #floor-pokemon-panel');
  // Las acciones puntuales ignoran la repetición de tecla. El movimiento conserva su estado hasta keyup.
  listen(document, 'keydown', event => {
    if (event.target !== gameCanvas && !isPanel(event.target)) return;
    if (game.changingLevel) return;
    if (event.target.closest?.('.basic-choice') && event.key === ' ') return;
    const key = event.key.toLowerCase();
    if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e', 'r', ' '].includes(key)) return;
    event.preventDefault();
    if (event.repeat || game.changingLevel) return;
    if (['q','e','r'].includes(key)) useActive(key);
    else if (key === ' ') startDash(game.player);
    else game.keys[key] = true;
  });
  // El puntero usa coordenadas del búfer; el HUD las convierte a su escala al dibujar.
  listen(gameCanvas, 'pointermove', event => {
    const rect=gameCanvas.getBoundingClientRect();
    game.hudPointer={x:(event.clientX-rect.left)*gameCanvas.width/rect.width,
      y:(event.clientY-rect.top)*gameCanvas.height/rect.height};
  });
  listen(gameCanvas,'pointerleave',()=>{game.hudPointer=null;});
  listen(window,'pointerup',event=>{if(event.isPrimary && event.button===0)releaseHeldAttack(game.player);});
  listen(window,'pointercancel',cancelInput);
  listen(window, 'keyup', event => {
    const key = event.key.toLowerCase();
    delete game.keys[key];
  });
  listen(document, 'pointerdown', event => {
    if(event.target.closest?.('nav button, .basic-choice'))return;
    if (event.target !== gameCanvas && !isPanel(event.target)) return;
    event.preventDefault();
    if (event.button !== 0 || !event.isPrimary) return;
    gameCanvas.focus();
    if (!game.changingLevel && game.player?.hp) triggerAttack(game.player);
  });
  listen(document, 'pointerdown', event => {
    if(event.target.closest?.('nav button'))return; if (event.target !== gameCanvas && !isPanel(event.target)) cancelInput(); });
  listen(document, 'focusout', event => {
    if ((event.target === gameCanvas || isPanel(event.target)) &&
        event.relatedTarget !== gameCanvas && !isPanel(event.relatedTarget)) cancelInput();
  });
  listen(window, 'blur', cancelInput);
  listen(document, 'visibilitychange', () => { if (document.hidden) cancelInput(); });
  signal.addEventListener('abort', cancelInput, { once: true });
  gameCanvas.focus();
  return controller;
}
