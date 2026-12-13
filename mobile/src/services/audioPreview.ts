import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { SOUND_ASSETS } from '../constants/soundAssets';
import type { SoundKey } from '../constants/soundCatalog';

let activePlayer: AudioPlayer | null = null;
let activeKey: SoundKey | null = null;

export async function previewSound(key: SoundKey): Promise<void> {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
    });
  } catch {
    // Ignore on platforms where audio mode isn't needed
  }

  const asset = SOUND_ASSETS[key];
  if (!asset) return;

  if (activePlayer) {
    try {
      if (activeKey === key && activePlayer.playing) {
        activePlayer.pause();
        activeKey = null;
        return;
      }
      activePlayer.pause();
      activePlayer.replace(asset);
      await activePlayer.seekTo(0);
      activePlayer.play();
      activeKey = key;
      return;
    } catch {
      try {
        activePlayer.remove();
      } catch {
        // Ignore cleanup failure
      }
      activePlayer = null;
    }
  }

  activePlayer = createAudioPlayer(asset);
  activeKey = key;
  activePlayer.play();
}

export function stopPreviewSound(): void {
  if (!activePlayer) return;
  try {
    activePlayer.pause();
  } catch {
    // Ignore
  }
  activeKey = null;
}
