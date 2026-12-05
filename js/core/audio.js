import { assetUrl } from './asset-url.js';
import { game } from './state.js';
const sounds = {
  select: 'Cursor', mission: 'Exclamation', upgrade: 'Use TM',
  accept: 'Correct',
  hit: 'Mach Punch',
  miss: 'Wrong',
  item: 'Pick up Item',
  berry: 'Bounce',
  xp: 'Level Up',
  stairs: 'Stairs Up',
  reward: 'Catch Item',
  rescue: 'Pokemon Joined',
  defeat: 'Disappearing 1',
  flare: 'Flamethrower',
  battery: 'Thunder',
  mine: 'Earthquake Hit',
  spin: 'Fury Swipes',
  machinery: 'Warp Orb',
  featherfall:'Fog', rock_aura:'Huge Stomp (high)',regenerative:'Healing Wish Hit',watergun:'Water Gun',rockImpact:'Rollout',
  bone_throw:'Bone Rush',bone_impact:'Giga Impact',iron_bomb:'Magnet Bomb',bombImpact:'Giga Impact',
  death_chant:'Perish Song',tornado:'Gust',void_zone:'Ominous Wind',slash:'Air Slash',dark_cut:'Night Slash',
  charge: 'Charge', itemGift:'Item Gift', frozen:'Ice Beam Hit', erupt:'Eruption',water_burst:'Whirlpool',
  shell:'Bubble',dealer:'Use TM',inflame:'Inflame',fire_spike:'Inflame',boost:'Charge',heal:'Healing Wish Hit',iron_hit:'Mach Punch',
};

// Cada voz lee el volumen actual; se reutiliza la URL del banco local de efectos.
export function playSound(event) {
  const volume = game.collection?.volume;
  // Evita crear un reproductor cuando el efecto es inaudible o el entorno no admite audio.
  if (!volume || !sounds[event] || typeof Audio === 'undefined') return;
  const voice = new Audio(
    assetUrl('../../sounds/' + sounds[event] + '.wav', import.meta.url),
  );
  voice.volume = volume;
  voice.play().catch(() => {});
}

export const menuTrack = 'Welcome To the World of Pokemon.ogg';
let music, currentTrack;

export function updateMusicVolume() {
  if (music) music.volume = game.collection.musicVolume;
}

export function playMusic(track) {
  if (typeof Audio === 'undefined' || !track || currentTrack === track) return;
  if (!music) {
    music = new Audio();
    music.loop = true;
    const resume = () => {
      if (music.paused) music.play().catch(() => {});
    };
    document.addEventListener('pointerdown', resume);
    document.addEventListener('keydown', resume);
  }
  currentTrack = track;
  music.src = assetUrl('../../sounds/music/' + track, import.meta.url).href;
  updateMusicVolume();
  music.play().catch(() => {});
}
