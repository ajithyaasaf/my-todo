import type { SoundKey } from './soundCatalog';

export const SOUND_ASSETS: Record<SoundKey, number> = {
  bell: require('../../assets/sounds/bell.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  soft_ding: require('../../assets/sounds/soft_ding.wav'),
  zen_gong: require('../../assets/sounds/zen_gong.wav'),
  classic_alarm: require('../../assets/sounds/classic_alarm.wav'),
};
