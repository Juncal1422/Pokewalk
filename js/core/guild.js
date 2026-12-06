import { positionTooltip } from './message-frame.js';
import { assetUrl } from './asset-url.js';
import {game} from './state.js';
import {element,portrait,gem} from './pokemon-panel.js';
import {playSound, playMusic, updateMusicVolume, menuTrack} from './audio.js';
import {biomeRequirement,biomeAvailable,seenSpecies,isUnlocked,relics,saveCollection,emptyCollection,parseCollection} from './collection.js';
import {benefitSynergies} from './benefits.js';
import {labels,statText} from './stats.js';

// R y el ataque básico sólo admiten una sustitución equipada de cada clase.
function equipRelic(id) {
  const entry=relics[id], data=game.collection;
  data.enabled=data.enabled.filter(other=>other!==id && !(entry.slot && relics[other]?.slot===entry.slot) && !(entry.weapon && relics[other]?.weapon));
  data.enabled.push(id);
}

const story=[
  'Bienvenido a *Pommedew*, la capital de los *Gremios de Aventureros*. Ahora que todo el papeleo está finalizado ya puedes empezar a aceptar misiones y, lo mejor, reclamar sus recompensas.',
  'Sólo tienes que *Consultar el tablón* para empezar una Aventura, cuando no puedas más nuestro equipo de rescate irá a por tí y te traerá de vuelta, no cuentes con mantener tus cosas, el servicio tiene un precio jeje',
  'Puedes consultar tus *Aventuras* y descubrimientos en el menú de *Colección*. Las *Misiones* que completes te darán *Emblemas de Aventurero*, que te permitirán comprar en nuestra *Tienda del Gremio*.',
  'Eso es todo, Aventurero, suerte y cuidado con las misiones en papel rojo.'
];
const asset=path=>assetUrl('../../assets/'+path,import.meta.url).href;

const backgrounds = {Pommedew:'home',Beneficios:'benefits',Objetos:'items','Tablón de misiones':'missions','Pokédex':'pokedex',Reliquias:'relics'};
const sectionArt = {'Tienda del Gremio':'shop','Pokédex':'pokedex',Objetos:'items',Beneficios:'benefits',Reliquias:'relics'};
// Conserva una variante por visita al juego y reutiliza las imágenes ya decodificadas.
const backgroundVariables = new Map(Object.values(backgrounds).map(section =>
  [section, '--guild-' + section + '-background-' + (Math.random() < .5 ? 1 : 2)]));
const decodedBackgrounds = new Map();
const defaultBackground = '--guild-default-background';
let backgroundRequest = 0;
let lastBackground;
function decodeBackground(variable, dialog) {
  if (decodedBackgrounds.has(variable)) return decodedBackgrounds.get(variable);
  const css = getComputedStyle(dialog).getPropertyValue(variable).trim();
  const url = css.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
  if (!url) return Promise.resolve(null);
  const image = new Image();
  image.src = url;
  const ready = image.decode().then(() => image).catch(() => {
    decodedBackgrounds.delete(variable);
    return null;
  });
  decodedBackgrounds.set(variable, ready);
  return ready;
}

let warming;
export function warmGuildBackgrounds(dialog) {
  warming ??= (async () => {
    for (const variable of [backgroundVariables.get('home'), defaultBackground, ...backgroundVariables.values()])
      await decodeBackground(variable, dialog);
  })();
}

function newBadge(control) {
  const badge=icon('effects/new.png');
  badge.className='relic-new';
  control.classList.add('badge-host');
  control.append(badge);
}

function lockedCard(image, pokemon=false, requirement='') {
  const message='Desbloquea este '+(pokemon?'pokémon':'objeto')+' para ver sus detalles';
  const card=button('???',()=>{
    const dialog=document.querySelector('#guild-screen');
    dialog.querySelector('.unlock-notice')?.remove();
    const notice=element('p',message);
    notice.className='unlock-notice';
    notice.setAttribute('role','status');
    dialog.append(notice);
    setTimeout(()=>notice.remove(),2800);
  });
  image.classList.add('locked-silhouette');
  card.prepend(image);
  card.title=requirement;
  return card;
}

function silhouette(row) {
  const image=new Image();
  image.alt='';
  image.src='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+row.dex+'.png';
  image.className='locked-silhouette';
  return image;
}

// Crea un control nativo que también funciona con teclado.
function button(label,action,sound='select') {
  const control=element('button',label);
  control.onclick=()=>{playSound(sound);action()};
  return control;
}

// Usa un solo diálogo modal para impedir que los controles del mundo reciban eventos del gremio.
function screen(title) {
  const dialog=document.querySelector('#guild-screen');
  dialog.replaceChildren();
  dialog.className='';
  const section = backgrounds[title];
  const variable = backgroundVariables.get(section) ?? defaultBackground;
  const request = ++backgroundRequest;
  dialog.style.setProperty('--guild-background-image', title && lastBackground ? 'var('+lastBackground+')' : 'none');
  if (title) decodeBackground(variable, dialog).then(image => {
    if (request !== backgroundRequest) return;
    if (image) lastBackground = variable;
    dialog.style.setProperty('--guild-background-image', 'var('+(image ? variable : lastBackground ?? variable)+')');
  });
  if(title)dialog.append(element('h1',title));
  dialog.oncancel=event=>event.preventDefault();
  if(!dialog.open)dialog.showModal();
  return dialog;
}

// Un clic completa la frase; el siguiente avanza. El énfasis conserva el ritmo letra por letra.
export async function storyScreen(messages) {
  for(const message of messages) await new Promise(resolve=>{
    const dialog=screen('');
    dialog.className='guild-introduction';
    const box=element('button');box.className='guild-introduction-message';box.setAttribute('aria-label',message.replaceAll('*',''));
    const letters=[];
    message.split('*').forEach((segment,index)=>{
      const span=element(index%2?'strong':'span');box.append(span);
      for(const char of segment)letters.push([span,char]);
    });
    let position=0;
    const write=()=>{const [span,char]=letters[position++];span.append(char)};
    const timer=setInterval(()=>{if(position<letters.length)write();else clearInterval(timer)},23);
    box.onclick=()=>{playSound('select');clearInterval(timer);if(position<letters.length){while(position<letters.length)write()}else resolve()};
    dialog.append(box);box.focus();
  });
}

async function introduction() {
  await storyScreen(story);
  game.collection.intro=true;saveCollection();
}

// Pagina también las listas largas en pantallas pequeñas sin desbordar el diálogo.
function listPage(title,entries,page,back) {
  const dialog=screen(title), tiled=Object.hasOwn(sectionArt,title);

  const pageSize=tiled?96:(innerHeight<460?8:18);
  const pages=Math.max(1,Math.ceil(entries.length/pageSize));
  page=Math.min(page,pages-1);
  const body=element('section');body.className=tiled?'catalog-item-board':'guild-record-list';
  for(const build of entries.slice(page*pageSize,(page+1)*pageSize))body.append(build());
  if(tiled){
    body.style.setProperty('--catalog-art','var(--catalog-' + sectionArt[title] + '-art)');
    const tip=element('aside');tip.className='catalog-tooltip';tip.hidden=true;tip.setAttribute('role','tooltip');
    for(const cell of body.children){
      const label=cell.getAttribute('aria-label') ?? cell.textContent.trim(),detail=cell.title;
      cell.removeAttribute('title');cell.setAttribute('aria-label',label);
      for(const node of [...cell.childNodes])if(node.nodeType===3)node.remove();
      const show=event=>{tip.textContent=[label,detail].filter(Boolean).join(' · ');tip.hidden=false;positionTooltip(tip,event,cell);};
      cell.onpointermove=event=>positionTooltip(tip,event,cell);
      cell.onpointerenter=cell.onfocus=show;cell.onpointerleave=cell.onblur=()=>{tip.hidden=true;};
    }
    while(body.children.length<pageSize)body.append(element('span'));
    dialog.append(tip);
  }
  if(!tiled && !entries.length)body.append(element('p','Todavía no hay registros.'));
  dialog.append(body);
  if (title==='Tienda del Gremio') {
    const balance=element('span',String(game.collection.emblems));
    balance.className='emblem-balance';
    balance.setAttribute('aria-label',game.collection.emblems+' emblemas');
    balance.prepend(icon('ui/emblem.png'));dialog.append(balance);
  }
  const nav=element('nav');
  if(pages>1){
    for(const [step,arrow] of [[-1,'w'],[1,'e']]){
      const control=button('',()=>listPage(title,entries,page+step,back));
      control.setAttribute('aria-label',step<0?'Anterior':'Siguiente');control.disabled=page+step<0||page+step>=pages;
      control.append(icon('ui/arrow_'+arrow+'.png'));nav.append(control);
      if(step<0)nav.append(element('span',(page+1)+' / '+pages));
    }
  }
  nav.append(button('Volver',back));dialog.append(nav);
}

// Los recursos de interfaz se resuelven junto al módulo tanto en local como en el CDN.
function icon(path) {const image=new Image();image.src=asset(path);image.alt='';return image}

// La crónica reúne todas las misiones en una vista. Los iconos conservan nombres
// accesibles y una entrada antigua sigue siendo legible aunque falte su recurso.
function historyDetail(run,back) {
  const dialog=screen('Aventura · Nv. '+run.level);
  const record=element('article');record.className='adventure-summary';
  record.append(element('p',new Date(run.date).toLocaleDateString('es')+' · '+run.status));
  const stats=Object.entries(run.stats).map(([key,v])=>(labels[key]??key)+' '+statText(key,v));
  if(run.hp!=null)stats.unshift('PV restantes '+run.hp);
  record.append(element('p',stats.join(' · ')));
  for(const [title,ids,lookup,isForm] of [
    ['Formas',run.forms,id=>game.pokemon.get(id),true],
    ['Objetos',run.items,id=>game.items[id],false],
    ['Beneficios',run.benefits,id=>game.benefits.get(id),false]
  ]){
    const section=element('section');section.append(element('strong',title+' '));
    for(const id of ids){
      const entry=lookup(id);
      if(!entry){section.append(element('span',String(id)));continue;}
      const known=isForm?seenSpecies(id):isUnlocked(title==='Objetos'?'items':'starterBenefits',id);
      const image=isForm?(known?portrait(entry):silhouette(entry)):icon(entry.image.replace('assets/',''));
      if (!known) image.classList.add('locked-silhouette');
      image.alt=image.title=known?entry.name:'???';section.append(image);
    }
    record.append(section);
  }
  const missions=element('ol');
  for(const [index,mission] of run.missions.entries()){
    const row=element('li',mission.name+(mission.red?' · Roja':'')+' · '+mission.biome+' · Piso '+mission.floor+'/'+mission.floors+' · '+mission.status+' · '+mission.reward+' emblemas');
    row.value=mission.number ?? index+1;
    if(mission.kills!=null)row.append(' · '+mission.kills+' bajas');
    if(mission.quota)row.append(' · Objetivo '+mission.quota);
    missions.append(row);
  }
  record.append(missions);dialog.append(record,button('Volver',back));
  // Ajusta incluso una crónica larga en el espacio que dejan título y botón.
  function fit(){
    if(!record.isConnected)return;
    record.style.zoom=1;
    const available=dialog.clientHeight-dialog.querySelector('h1').offsetHeight-dialog.querySelector('button').offsetHeight-90;
    record.style.zoom=Math.max(.01,Math.min(1,available/Math.max(1,record.scrollHeight)));
  }
  fit();const observer=new ResizeObserver(fit);observer.observe(dialog);
  const cleanup=new MutationObserver(()=>{if(!record.isConnected){observer.disconnect();cleanup.disconnect();}});
  cleanup.observe(dialog,{childList:true});
}

// Muestra la ficha base y el don asociado con la misma fuente que usa el combate.
function speciesPage(row,back){
  const dialog=screen(row.name), card=element('section');card.className='species-profile';
  card.append(portrait(row),...row.essences.map(gem));
  for(const [key,value] of Object.entries(row.stats))card.append(element('p',(labels[key]??key)+' · '+value));
  const benefit=game.donors.get(row.name);
  if(benefit){const image=icon(benefit.image.replace('assets/',''));const known=isUnlocked('starterBenefits',benefit.id);
    if (!known) image.classList.add('locked-silhouette');
    image.alt=image.title=known?benefit.name:'???';card.append(image);}
  for (const biome of game.biomes) {
    for (const [role,roster] of [['Salvaje',biome.wild],['Líder',biome.leaders]]) {
      const special=role==='Líder' && Object.values(relics).find(r=>r.biome===biome.id && r.dex===row.dex);
      const bands=special ? [(biome.level>5?'26':'25')+'–50 · '+special.name] :
        Object.keys(roster).filter(band=>roster[band].includes(row.dex));
      if (bands.length) card.append(element('p',biome.name+' · '+role+' · Misiones '+bands.join(', ')));
    }
  }
  dialog.append(card,button('Volver',back));
}

// El mismo texto de sinergias está disponible al señalar o enfocar un icono.
function catalogCard(id,record,action){
  if(!record)return element('p',id);
  const card=button(record.name,action??(()=>{}));card.prepend(icon(record.image.replace('assets/','')));
  if (game.benefits.get(id)===record && (record.alternate || record.basicAttack || record.element || record.attackType)) {
    const colors={normal:'#bbb8a6',fire:'#ff793c',water:'#509aff',grass:'#78c950',
      electric:'#f6d63c',ice:'#83dcdf',ground:'#dfbb6d',rock:'#c4ad59',steel:'#acb9cf',
      psychic:'#fb6999',fighting:'#ce5450',flying:'#ad9afa'};
    const types=record.alternate?.types;
    const star=element('span','★');
    star.className='attack-star';
    const palette=types?.map(type=>colors[type]) ?? ['#ff6868','#ffce46','#62d891','#70a9ff','#cd85ff'];
    star.style.backgroundImage='linear-gradient(110deg,'+(palette.length===1 ? [palette[0],palette[0]] : palette).join(',')+')';
    star.title=types?.length ? 'Ataque con afinidad de tipo' : 'Ataque disponible con cualquier tipo';
    card.classList.add('has-attack-star');card.append(star);
  }
  card.title=record.description;
  return card;
}

// Las listas guardan identificadores. Los nombres e iconos se resuelven con el catálogo actual.
function collectionMenu(back) {
  const dialog=screen('Colección'),again=()=>collectionMenu(back),data=game.collection;
  const lists={
    Historial:data.history.slice().reverse().map(run=>()=>button(new Date(run.date).toLocaleDateString('es')+' · '+run.status+' · '+run.missions.length+' misiones',()=>historyDetail(run,()=>open('Historial')))),
    Pokédex:[...game.pokemon.keys()].map(id=>()=>{const row=game.pokemon.get(id);
      if(!row)return element('p',String(id));
      if (!seenSpecies(id)) return lockedCard(silhouette(row),true);
      const card=button(row.name,()=>speciesPage(row,()=>open('Pokédex')));
      card.prepend(portrait(row));return card;
    }),
    Biomas:game.biomes.map(biome=>()=> {
      const required = biomeRequirement(biome);
      const label = biome.name + (biomeAvailable(biome) ? '' : ' · Bloqueado');
      return button(label, () => {
        const found=data.encounters[biome.id];
        const rows=[];
        for (const [key,label] of [['wild','Salvaje'],['leaders','Líder']])
          for (const dex of found?.[key] ?? []) {
            const row=game.pokemon.get(dex);
            if (row) rows.push(()=>{const entry=element('p',label+' · '+row.name);entry.prepend(portrait(row));return entry});
          }
        if (required && !biomeAvailable(biome)) rows.unshift(() => element('p','Completa una aventura con '+required.name+'.'));
        listPage('Encuentros · '+biome.name, rows, 0, () => open('Biomas'));
      });
    }),
    Objetos:Object.entries(game.items).map(([id,item])=>()=>isUnlocked('items',id)
      ? catalogCard(id,item,()=>listPage(item.name,[()=>element('p',item.description)],0,()=>open('Objetos')))
      : lockedCard(icon(item.image.replace('assets/','')))),
    Beneficios:[...game.benefits].map(([id,benefit])=>()=>{
      if (!data.starterBenefits.includes(id)) return lockedCard(icon(benefit.image.replace('assets/','')));
      const card=catalogCard(id,benefit,()=>{
        const active=data.starterBenefit===id;
        const select=()=>button(active?'Desactivar beneficio inicial':'Activar como beneficio inicial',()=>{
          data.starterBenefit=active?null:id;saveCollection();open('Beneficios');
        });
        const donors=[...game.pokemon.values()].filter(row=>benefit.pokemon.includes(row.name)).map(row=>()=>{
          const known=seenSpecies(row.dex);
          const entry=element('p',known?row.name:'???');entry.prepend(known?portrait(row):silhouette(row));return entry;
        });
        listPage(benefit.name,[()=>element('p',benefit.description),select,...benefitSynergies(id).map(text=>()=>element('p',text)),...donors],0,()=>open('Beneficios'));
      });
      if (data.starterBenefit===id) {
        const marker=icon('effects/selected.png');
        marker.className='benefit-selected';card.classList.add('badge-host');card.append(marker);
      }
      return card;
    }),
    Reliquias:Object.entries(relics).map(([id,relic])=>()=>{
      const image=icon(relic.image??'relics/'+id+'.png');
      if (!isUnlocked('relics',id)) return lockedCard(image,false,relic.requirement);
      const enabled=data.enabled.includes(id);
      const control=button((enabled?'Activa · ':'Inactiva · ')+relic.name,()=>{
        if(enabled)data.enabled=data.enabled.filter(key=>key!==id);else equipRelic(id);
        saveCollection();open('Reliquias');
      });
      control.prepend(image);control.title=relic.description;control.setAttribute('aria-pressed',enabled);
      if (data.unreadRelics.includes(id)) {
        newBadge(control);
        const read=()=>{
          if (!data.unreadRelics.includes(id)) return;
          data.unreadRelics=data.unreadRelics.filter(key=>key!==id);
          control.querySelector('.relic-new')?.remove();saveCollection();
        };
        control.addEventListener('pointerenter',read);control.addEventListener('focus',read);
      }
      return control;
    })
  };
  // Reconstruye la página para reflejar inmediatamente la activación de reliquias.
  function open(name){listPage(name,lists[name],0,again)}
  const grid=element('section');grid.className='collection-menu-grid';
  for(const name of Object.keys(lists)){
    const entry=button(name,()=>open(name));if(name==='Reliquias' && data.unreadRelics.length)newBadge(entry);grid.append(entry);
  }
  dialog.append(grid);
  dialog.append(button('Volver',back));
}

// El precio y el permiso permanente del beneficio se guardan en la misma operación.
function shop(back) {
  const data=game.collection;
  const entries=[...game.benefits].map(([id,benefit])=>()=>{
    const owned=data.starterBenefits.includes(id);
    const image=icon(benefit.image.replace('assets/',''));
    const price=benefit.price??50;
    if (!owned && !benefit.price && !data.benefits.includes(id)) return lockedCard(image);
    const card=button(benefit.name,()=>{
      if (data.starterBenefits.includes(id) || data.emblems<price) return;
      data.emblems-=price;data.starterBenefits.push(id);saveCollection();shop(back);
    });
    card.prepend(image);
    card.title=owned?'Comprado':price+' emblemas';
    card.setAttribute('aria-disabled',String(owned || data.emblems<price));
    return card;
  });
  listPage('Tienda del Gremio',entries,0,back);
}

// Una acción destructiva o una importación requiere una segunda elección dentro del juego.
function confirmChange(message,accept,cancel) {
  const dialog=screen('Ajustes');
  const prompt=element('p',message);prompt.className='guild-confirmation-message';
  dialog.append(prompt,button('Cancelar',cancel),button('Confirmar',accept));
}

// Exportar e importar operan sobre el mismo formato versionado. Borrar exige confirmación.
function settings(back) {
  const dialog=screen('Ajustes'),volume=element('input'),label=element('label','Volumen de efectos ');
  volume.type='range';volume.min=0;volume.max=100;volume.value=Math.round(game.collection.volume*100);
  volume.oninput=()=>{game.collection.volume=Number(volume.value)/100;saveCollection()};volume.onchange=()=>playSound('accept');label.append(volume);
  const file=element('input');file.type='file';file.accept='.json';file.hidden=true;
  file.onchange=async()=>{try{if(!file.files.length)return;const data=parseCollection(await file.files[0].text());
    confirmChange('¿Reemplazar tu colección por la del archivo?',()=>{saveCollection(data);back()},()=>settings(back))}catch(error){dialog.append(element('p',error.message))}};
  const musicLabel=element('label','Volumen de música '), music=element('input');
  music.type='range'; music.min=0; music.max=100; music.value=Math.round(game.collection.musicVolume*100);
  music.oninput=()=>{game.collection.musicVolume=Number(music.value)/100;updateMusicVolume();saveCollection()};
  musicLabel.append(music);
  const areaLabel = () => 'Áreas de ataque del jugador · ' + (game.collection.showPlayerAreas ? 'activadas' : 'desactivadas');
  const areas = button(areaLabel(), () => {
    game.collection.showPlayerAreas = !game.collection.showPlayerAreas;
    areas.textContent = areaLabel();
    areas.setAttribute('aria-pressed', String(game.collection.showPlayerAreas));
    saveCollection();
  });
  areas.setAttribute('aria-pressed', String(game.collection.showPlayerAreas));
  dialog.append(label,musicLabel,areas,button('Exportar partida guardada',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(game.collection,null,2)],{type:'application/json'}));
    const link=element('a');link.href=url;link.download='Pommedew.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }),file,button('Importar partida guardada',()=>file.click()),button('Eliminar partida guardada',()=>{
    confirmChange('¿Eliminar la colección, el historial y todos los emblemas?',()=>{saveCollection(emptyCollection());back()},()=>settings(back))
  }),button('Volver',back));
}

// Espera una nueva aventura; las pantallas secundarias siempre vuelven al mismo menú.
export async function visitGuild() {
  playMusic(menuTrack);
  if(!game.collection.intro)await introduction();
  await new Promise(resolve=>{
    // Importar o eliminar puede cambiar si ya se ha leído la bienvenida.
    async function home(){updateMusicVolume();if(!game.collection.intro)await introduction();const dialog=screen('Pommedew');const collection=button('Colección',()=>collectionMenu(home));
      if(game.collection.unreadRelics.length)newBadge(collection);
      dialog.append(button('Nueva Aventura',resolve),button('Tienda del Gremio',()=>shop(home)),
      collection,button('Ajustes',()=>settings(home)))}
    home();
  });
}

// Conserva las ofertas generadas hasta que se selecciona una de ellas.
export function selectMission(offers) {
  return new Promise(resolve=>{
    const dialog=screen('Tablón de misiones'),grid=element('section');grid.className='mission-offer-grid';grid.style.setProperty('--mission-offer-count',offers.length);
    for(const mission of offers){
      const card=button('',()=>{dialog.close();resolve(mission)},'mission');card.className='mission-offer-card';
      if(mission.red){card.classList.add('red-mission-offer');card.append(element('small','Papel rojo · +10 niveles'))}
      card.append(element('strong',mission.name),element('span',mission.biome.name+' · '+mission.floors+' pisos'));
      const portraits=element('div');
      if(mission.type!=='leader')for(const id of mission.pool)portraits.append(portrait(game.pokemon.get(id)));
      card.append(portraits,element('b',mission.reward+' emblemas'));grid.append(card);
    }
    dialog.append(grid);
  });
}

// Mantiene visible un error de carga hasta que se vuelve al gremio.
export function guildMessage(message) {
  return new Promise(resolve=>{
    const dialog=screen('Pommedew');
    dialog.append(element('p',message),button('Volver al gremio',resolve));
  });
}
