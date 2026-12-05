import {drawTintedSprite} from './tinted-sprite.js';
import {attackReach} from './stats.js';
import {actorRule} from './modifiers.js';
import { assetUrl } from './asset-url.js';
import { drawWorldNotices } from './world-notices.js';
import { synergyActive } from './benefits.js';
import { gameTime } from './clock.js';
import { drawEffects, drawFang, attackTint } from './abilities.js';
import { attackMotion } from './attack-motion.js';
import { drawItems } from './items.js';
import { drawHud } from './hud.js';
import { PLAYER_GRACE_MS, FADE_MS, DIR_VEC, MAP_H, MAP_W, TILE, RTILE, ZOOM } from './constants.js';
import { game } from './state.js';

import { loadTileset, drawTerrainTile } from './tileset-atlas.js';
let tilesetRequestNumber = 0;

// Activa el atlas solicitado y descarta respuestas de peticiones anteriores.
export async function changeBiome(biome) {
  const request = ++tilesetRequestNumber;
  if(game.tileSheet && game.currentBiome?.tileset===biome.tileset){
    game.currentBiome=biome;
    return;
  }
  try {
    const sheet = await loadTileset(biome);
    if (tilesetRequestNumber !== request) return;
    game.tileSheet = sheet;
    game.currentBiome = biome;
    console.debug('[Render] Atlas preparado', biome.name, biome.terrain);
  } catch (error) {
    if (tilesetRequestNumber !== request) return;
    throw new Error(`No se pudo cargar el tileset de ${biome.name}`, {
      cause: error,
    });
  }
}

const portalImage = new Image();
portalImage.src = assetUrl('../../tiled/tilesets/Teleporter.png', import.meta.url).href;

const missImage = new Image();
missImage.src = assetUrl('../../assets/ui/miss.png', import.meta.url).href;
const stairsImage = new Image();
stairsImage.src = assetUrl('../../tiled/tilesets/Stairs.png', import.meta.url).href;
const objectiveImage = new Image();
objectiveImage.src = assetUrl('../../assets/items/parcel.png', import.meta.url).href;

// Espera a los recursos de las salidas, el paquete y la indicación de fallo.
export function preparePortal() {
  return Promise.all([portalImage, stairsImage, objectiveImage, missImage].map(image => image.decode()));
}

const terrainView={};

// Los bloques se rasterizan a resolución nativa al entrar en cámara y se reutilizan durante todo el piso.
const chunkSize = 8;
function drawTerrainChunk(target, cx, cy, phase, sparkle, cameraX, cameraY) {
  const left = cx*chunkSize, top = cy*chunkSize;
  const key = cy*Math.ceil(MAP_W/chunkSize)+cx;
  let chunk = terrainView.chunks.get(key);
  function paint(x,y) {
    const value = game.grid[y][x];
    const material = value === 0 ? 'floor' : value === 1 ? game.currentBiome.wallMaterial ?? 'wall' : game.currentBiome.terrain;
    return drawTerrainTile(chunk.ctx,game.tileSheet,game.autotileGrid[y][x].mask,material,
      game.variantGrid[y][x],phase,(x-left)*TILE,(y-top)*TILE,TILE,sparkle);
  }
  if (!chunk) {
    const image = document.createElement('canvas');
    image.width = Math.min(chunkSize,MAP_W-left)*TILE;
    image.height = Math.min(chunkSize,MAP_H-top)*TILE;
    chunk = {image,ctx:image.getContext('2d'),animated:[],phase,sparkle};
    terrainView.chunks.set(key,chunk);
    for (let y=top;y<Math.min(top+chunkSize,MAP_H);y++)
      for (let x=left;x<Math.min(left+chunkSize,MAP_W);x++)
        if (paint(x,y)) chunk.animated.push([x,y]);
  } else if (chunk.phase !== phase || chunk.sparkle !== sparkle) {
    for (const [x,y] of chunk.animated) {
      chunk.ctx.clearRect((x-left)*TILE,(y-top)*TILE,TILE,TILE);
      paint(x,y);
    }
    chunk.phase=phase;
    chunk.sparkle=sparkle;
  }
  target.drawImage(chunk.image,left*RTILE-cameraX,top*RTILE-cameraY,
    chunk.image.width*ZOOM,chunk.image.height*ZOOM);
}

// Proyecta el piso, ordena combatientes por profundidad y compone efectos, avisos y HUD.
export function draw() {
  const { player, tileSheet, ctx: drawingContext, canvas } = game;
  if (!player || !tileSheet) return;
  const theme = game.canvasTheme;
  drawingContext.imageSmoothingEnabled = false;
  drawingContext.fillStyle = theme.dungeonVoid;
  drawingContext.fillRect(0, 0, canvas.width, canvas.height);

  // Fuera del mapa se ve el fondo para mantener siempre al jugador centrado.
  const cameraX = Math.floor(player.x * ZOOM - canvas.width / 2);
  const cameraY = Math.floor(player.y * ZOOM - canvas.height / 2);
  const colStart = Math.max(0, Math.floor(cameraX / RTILE));
  const colEnd = Math.min(
    MAP_W - 1,
    Math.ceil((cameraX + canvas.width) / RTILE),
  );
  const rowStart = Math.max(0, Math.floor(cameraY / RTILE));
  const rowEnd = Math.min(
    MAP_H - 1,
    Math.ceil((cameraY + canvas.height) / RTILE),
  );
  const paletteTime=tileSheet.animated ? gameTime()*.8 : 0;
  const palettePhase = Math.floor(paletteTime / (game.currentBiome.paletteStepMs ?? 133));
  const sparklePhase = Math.floor(paletteTime / (game.currentBiome.sparkleStepMs ?? game.currentBiome.paletteStepMs ?? 133));
  if (terrainView.grid!==game.grid || terrainView.tiles!==tileSheet || terrainView.biome!==game.currentBiome)
    Object.assign(terrainView,{grid:game.grid,tiles:tileSheet,biome:game.currentBiome,chunks:new Map()});
  for (let cy=Math.floor(rowStart/chunkSize);cy<=Math.floor(rowEnd/chunkSize);cy++)
    for (let cx=Math.floor(colStart/chunkSize);cx<=Math.floor(colEnd/chunkSize);cx++)
      drawTerrainChunk(drawingContext,cx,cy,palettePhase,sparklePhase,cameraX,cameraY);
  // Los avisos se dibujan sobre el suelo, detrás de todos los cuerpos y objetos.
  drawingContext.save();
  const friendlyArea = 'rgba(115,210,255,.32)';
  for (const entity of game.entities) {
    drawingContext.fillStyle = entity.isPlayer ? friendlyArea : 'rgba(255,60,55,.23)';
    const w = entity.warning;
    if (!w || !entity.hp || gameTime() >= w.until) continue;
    if (w.projectile) {
      if (w.projectile.finishedImpact || w.projectile.cancelled || !game.effects.includes(w.projectile)) continue;
    } else if (w.cast ? (entity.isPlayer ? game.cast : entity.abilityCast) !== w.cast : !w.preparing && entity.state !== 'Attack') continue;
    const x = w.x * ZOOM - cameraX, y = w.y * ZOOM - cameraY;
    drawingContext.save();
    drawingContext.translate(x,y);
    drawingContext.beginPath();
    if (w.area) drawingContext.arc(0,0,w.reach*ZOOM,0,Math.PI*2);
    else {
      const [dx,dy] = DIR_VEC[w.dir];
      drawingContext.rotate(Math.atan2(dy,dx));
      if (w.cut) {
        const radius=w.reach*ZOOM, center=.65*radius;
        drawingContext.rect(0,-radius,center+radius,2*radius);
        drawingContext.clip();
        drawingContext.beginPath();
        drawingContext.arc(center,0,radius,0,Math.PI*2);
      } else {
        const radius=w.width*ZOOM, end=w.reach*ZOOM;
        drawingContext.moveTo(0,-radius);
        drawingContext.arc(end,0,radius,-Math.PI/2,Math.PI/2);
        drawingContext.lineTo(0,radius);
        drawingContext.closePath();
      }
    }
    drawingContext.fill();
    drawingContext.restore();
  }
  drawingContext.fillStyle = friendlyArea;
  for (const fx of game.effects) {
    if (!(fx.owner ?? fx.visualOwner)?.isPlayer || fx.cancelled || fx.finishedImpact) continue;
    const radius = fx.warningRadius;
    if (!radius) continue;
    const origin = fx.follow ?? fx;
    drawingContext.beginPath();
    drawingContext.arc(origin.x*ZOOM-cameraX,origin.y*ZOOM-cameraY,radius*ZOOM,0,Math.PI*2);
    drawingContext.fill();
  }
  const charge=player.heldAttack;
  if (charge && gameTime()-charge.start>=charge.move.holdMs) {
    drawingContext.beginPath();
    drawingContext.arc(player.x*ZOOM-cameraX,player.y*ZOOM-cameraY,attackReach(player.stats)*charge.move.range*ZOOM,0,Math.PI*2);
    drawingContext.fill();
  }
  drawingContext.restore();
  if(game.portal){
    const icon={stairs:stairsImage,objective:objectiveImage,portal:portalImage}[game.portal.kind];
    drawingContext.drawImage(icon,game.portal.x*RTILE-cameraX,game.portal.y*RTILE-cameraY,RTILE,RTILE);
  }

  drawItems(drawingContext, ZOOM, cameraX, cameraY);
  for (const entity of [...game.entities].sort((firstEntity, secondEntity) => firstEntity.y - secondEntity.y)) {
    drawingContext.save();
    if (entity.hp === 0) drawingContext.globalAlpha = Math.max(0, 1 - (gameTime() - entity.deathAt) / FADE_MS);
    const screenX = Math.floor(entity.x * ZOOM - cameraX),
      groundY = Math.floor(entity.y * ZOOM - cameraY),
      screenY = groundY - actorRule(entity,'floatHeight')*ZOOM;
    drawingContext.fillStyle = entity.isPlayer
      ? theme.playerShadow
      : theme.otherPokemonShadow;
    drawingContext.beginPath();
    drawingContext.ellipse(screenX, groundY + 7, 15, 7, 0, 0, Math.PI * 2);
    drawingContext.fill();

    const usesWeaponEffect = entity.state === 'Attack' && entity.fangStrike;
    const animation = entity.state === 'Attack' ? entity.attackAnimation ?? entity.anims.Attack : entity.anims[entity.state] || entity.anims.Idle;
    const offset = entity.state === 'Attack' ? attackMotion(entity, animation) : { x: 0, y: 0 };
    const scale = ZOOM * entity.stats.size / 100;
    const spriteWidth = animation.fw * scale, spriteHeight = animation.fh * scale;
    const row = Math.min(
      entity.dir,
      Math.floor(animation.img.height / animation.fh) - 1,
    );
    const correction = entity.state === 'Attack' && !usesWeaponEffect ? animation.offsets?.[row]?.[entity.frame] : null;
    const stationary = (!!entity.basicMove?.kind || entity.basicMove?.id==='manaphy_egg') && entity.state==='Attack' || !!entity.relicWeapon && entity.state==='Attack' || usesWeaponEffect || (entity.state === 'Attack' && entity.attackAnimation === entity.anims.Shoot);
    const shiftX = (stationary ? 0 : offset.x*ZOOM) + (correction?.x ?? 0)*scale;
    const shiftY = (stationary ? 0 : offset.y*ZOOM) + (correction?.y ?? 0)*scale;
    const now = gameTime();
    const elapsed = now - entity.lastHit;
    drawingContext.save();
    if (entity.isPlayer && elapsed < PLAYER_GRACE_MS && Math.floor(elapsed / 40) % 2)
      drawingContext.globalAlpha *= theme.graceOpacity;

    // Dorado es el tinte base del jugador. Las señales temporales tienen prioridad.

    if (actorRule(entity,'tropicalEssence')) drawingContext.filter=theme.tropicalFilter;
    const filters = entity.isPlayer ? [...game.inventory].map(id=>game.items[id]?.spriteFilter).filter(Boolean) : [];
    if (entity.shiny && !entity.shinySheet) filters.push('hue-rotate(100deg) saturate(1.45)');
    if (filters.length) drawingContext.filter=[drawingContext.filter==='none'?'':drawingContext.filter,...filters].join(' ').trim();
    if(entity.shellUntil>now)drawingContext.filter=theme.shellFilter;

    if (entity.evasionUntil > now) drawingContext.filter = theme.evasionFilter;
    if (elapsed < 110) drawingContext.filter = theme.hitFilter;
    const flash = now - entity.championFlash;
    if (flash >= 0 && flash < 405) drawingContext.filter = theme.leaderFlashFilters[Math.floor(flash / 45) % 3];
    if (entity.isPlayer) {
      const tint=[drawingContext.filter==='none'?'':drawingContext.filter,
        game.runRelics?.has('jade_pearl')?'sepia(1) saturate(3) hue-rotate(78deg)':'',
        game.held.has('golden')?theme.goldenFilter:''].filter(Boolean).join(' ');
      drawingContext.filter=tint || 'none';
    }
    const element = entity.state === 'Attack' && !entity.basicMove?.tackle ? entity.basicMove?.element : null;
    if ((entity.state==='Spin' || entity.state==='Charge') && actorRule(entity,'poisonAttack'))
      drawingContext.filter=attackTint('poison');
    const hasWeapon = entity.basicMove?.kind || entity.relicWeapon || usesWeaponEffect ||
      ['ancient','acuatic','rock_thrower'].includes(entity.basicMove?.id);
    if(entity.shockUntil>now)drawingContext.filter='sepia(1) saturate(8) brightness(1.25)';
    if (element && !hasWeapon) drawingContext.filter=attackTint(element);
    if ((entity.isPlayer ? game.amuletUntil : entity.buffUntil) > now) drawingContext.filter = theme.amuletFilter;
    drawTintedSprite(drawingContext,
      animation.img,
      entity.frame * animation.fw,
      row * animation.fh,
      animation.fw,
      animation.fh,
      Math.floor(screenX + shiftX - spriteWidth / 2),
      Math.floor(screenY + shiftY - spriteHeight / 2),
      spriteWidth,
      spriteHeight,
    );

    drawingContext.restore();
    if (usesWeaponEffect) {
      const horn = entity.basicMove.id === 'rhyhorn_horn';
      const gold = entity.isPlayer && synergyActive(horn?'goldHorn':'goldSpike');
      drawFang(drawingContext,entity.dir,screenX+(offset.x+(!horn && [2,6].includes(entity.dir)?(entity.dir===2?1:-1)*8:0))*ZOOM,screenY+offset.y*ZOOM,
        ZOOM,offset.opacity,actorRule(entity,'fireAttack')?'fire_spike':horn?'fang':'spine',attackTint(element) ?? (gold?theme.goldenWeaponFilter:'none'));
    }
    if (!entity.isPlayer && gameTime() - entity.lastHit < 3000) {
      const fraction = entity.hp / entity.stats.hpMax;
      const x = screenX - 19, y = Math.round(screenY - spriteHeight / 2 - 7);
      drawingContext.fillStyle = theme.enemyHealthEmpty;
      drawingContext.fillRect(x, y, 38, 6);
      drawingContext.fillStyle = fraction < 0.25 ? theme.healthLow : fraction <= 0.5 ? theme.healthMedium : theme.healthFull;
      drawingContext.fillRect(x + 1, y + 1, Math.round(36 * fraction), 4);
    }
    const hits=(entity.hitNumbers??[]).filter(hit=>gameTime()-hit.time<750);
    for(const [line,hitNumber] of hits.entries()){
      const risePixels = (gameTime() - hitNumber.time) / 45 + line*16;
      drawingContext.font = 'bold 17px Wondermail';
      drawingContext.textAlign = 'center';
      drawingContext.lineWidth = 3;
      drawingContext.strokeStyle = theme.damageOutline;
      drawingContext.fillStyle = hitNumber.critical ? theme.criticalDamageText : theme.damageText;
      drawingContext.strokeText(hitNumber.damage, screenX, screenY - spriteHeight / 2 - risePixels);
      drawingContext.fillText(hitNumber.damage, screenX, screenY - spriteHeight / 2 - risePixels);
    }
    if (entity.missUntil > gameTime()) drawingContext.drawImage(missImage, screenX - 15, screenY - spriteHeight / 2 - 22, 30, 16);
    drawingContext.restore();
  }
  drawingContext.save();
  drawEffects(drawingContext, ZOOM, cameraX, cameraY);
  // Los avisos se superponen a todos los combatientes y efectos, incluso cuando cambia la profundidad del jugador.
  drawWorldNotices(drawingContext, ZOOM, cameraX, cameraY);

  // Escala sólo el HUD; las coordenadas lógicas conservan el anclaje a las cuatro esquinas.
  drawingContext.save();
  drawingContext.scale(theme.hudScale, theme.hudScale);
  drawHud(drawingContext, {width:canvas.width/theme.hudScale, height:canvas.height/theme.hudScale}, player);
  drawingContext.restore();
  drawingContext.restore();
}
