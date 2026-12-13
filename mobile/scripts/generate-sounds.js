/**
 * Generates 5 crisp, valid 44.1kHz 16-bit mono PCM .wav notification sounds
 * into mobile/assets/sounds/.
 *
 * Run via: node scripts/generate-sounds.js
 */
const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 44100;
const OUTPUT_DIR = path.resolve(__dirname, '..', 'assets', 'sounds');

/**
 * Encodes normalized float samples (-1.0 to 1.0) into a standard 16-bit mono PCM WAV buffer.
 */
function encodeWav(samples) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8, 'ascii');

  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16); // PCM subchunk size
  buffer.writeUInt16LE(1, 20); // AudioFormat: PCM
  buffer.writeUInt16LE(1, 22); // NumChannels: Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // ByteRate
  buffer.writeUInt16LE(2, 32); // BlockAlign
  buffer.writeUInt16LE(16, 34); // BitsPerSample

  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataSize, 40);

  // Peak normalize slightly below 0dBFS (-1.2dB) to guarantee zero clipping
  let maxAbs = 0;
  for (let i = 0; i < numSamples; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) maxAbs = abs;
  }
  const gain = maxAbs > 0 ? 0.87 / maxAbs : 1;

  for (let i = 0; i < numSamples; i++) {
    const scaled = Math.max(-1, Math.min(1, samples[i] * gain));
    buffer.writeInt16LE(Math.round(scaled * 32767), 44 + i * 2);
  }

  return buffer;
}

/**
 * Smooth raised-cosine attack and tail fade to eliminate clicks/pops.
 */
function envelope(t, duration, attackSec, decayRate) {
  if (t < 0 || t > duration) return 0;
  const attack = t < attackSec ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attackSec) : 1;
  const tailSec = 0.04;
  const tail =
    t > duration - tailSec
      ? 0.5 + 0.5 * Math.cos((Math.PI * (t - (duration - tailSec))) / tailSec)
      : 1;
  return attack * Math.exp(-decayRate * t) * tail;
}

function generateBell() {
  const duration = 2.2;
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float64Array(numSamples);
  const f0 = 587.33; // D5

  const partials = [
    { ratio: 1.0, amp: 0.65, decay: 2.2 },
    { ratio: 2.0, amp: 0.35, decay: 3.1 },
    { ratio: 2.76, amp: 0.22, decay: 4.5 },
    { ratio: 4.07, amp: 0.14, decay: 6.2 },
    { ratio: 5.4, amp: 0.08, decay: 8.5 },
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const p of partials) {
      v += p.amp * Math.sin(2 * Math.PI * f0 * p.ratio * t) * envelope(t, duration, 0.008, p.decay);
    }
    samples[i] = v;
  }
  return samples;
}

function generateChime() {
  const duration = 2.4;
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float64Array(numSamples);

  // C5 -> E5 -> G5 -> C6 gentle arpeggiated chime
  const notes = [
    { start: 0.0, freq: 523.25, amp: 0.5 },
    { start: 0.18, freq: 659.25, amp: 0.55 },
    { start: 0.36, freq: 783.99, amp: 0.6 },
    { start: 0.56, freq: 1046.5, amp: 0.7 },
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const note of notes) {
      const nt = t - note.start;
      if (nt >= 0) {
        const rem = duration - note.start;
        const fundamental = Math.sin(2 * Math.PI * note.freq * nt) * envelope(nt, rem, 0.01, 2.3);
        const overtone =
          0.25 * Math.sin(2 * Math.PI * note.freq * 2 * nt) * envelope(nt, rem, 0.008, 4.8);
        v += note.amp * (fundamental + overtone);
      }
    }
    samples[i] = v;
  }
  return samples;
}

function generateSoftDing() {
  const duration = 1.6;
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float64Array(numSamples);
  const f0 = 880.0; // A5

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    const p1 = 0.75 * Math.sin(2 * Math.PI * f0 * t) * envelope(t, duration, 0.006, 3.0);
    const p2 = 0.25 * Math.sin(2 * Math.PI * f0 * 2 * t) * envelope(t, duration, 0.005, 6.5);
    const p3 = 0.1 * Math.sin(2 * Math.PI * f0 * 3 * t) * envelope(t, duration, 0.004, 10.0);
    samples[i] = p1 + p2 + p3;
  }
  return samples;
}

function generateZenGong() {
  const duration = 3.0;
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float64Array(numSamples);
  const f0 = 220.0; // A3

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    // Slight dual-frequency shimmer typical of singing bowls / temple gongs
    const shimmer = 0.85 + 0.15 * Math.sin(2 * Math.PI * 1.8 * t);
    const body = 0.7 * Math.sin(2 * Math.PI * f0 * t) * envelope(t, duration, 0.035, 1.15);
    const fifth = 0.28 * Math.sin(2 * Math.PI * (f0 * 1.498) * t) * envelope(t, duration, 0.025, 1.65);
    const octave = 0.2 * Math.sin(2 * Math.PI * (f0 * 2.005) * t) * envelope(t, duration, 0.02, 2.2);
    const high = 0.08 * Math.sin(2 * Math.PI * (f0 * 3.12) * t) * envelope(t, duration, 0.015, 3.5);
    samples[i] = shimmer * (body + fifth) + octave + high;
  }
  return samples;
}

function generateClassicAlarm() {
  const duration = 2.2;
  const numSamples = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float64Array(numSamples);

  // 3 clean double-pulses (friendly crisp study chime alert)
  const pulses = [
    0.0, 0.18,
    0.72, 0.9,
    1.44, 1.62,
  ];
  const pulseLen = 0.12;

  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    let v = 0;
    for (const start of pulses) {
      const pt = t - start;
      if (pt >= 0 && pt <= pulseLen) {
        const env = envelope(pt, pulseLen, 0.008, 3.5);
        const tone =
          0.65 * Math.sin(2 * Math.PI * 1046.5 * pt) +
          0.35 * Math.sin(2 * Math.PI * 1318.5 * pt);
        v += tone * env;
      }
    }
    samples[i] = v;
  }
  return samples;
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const specs = [
    { file: 'bell.wav', generator: generateBell },
    { file: 'chime.wav', generator: generateChime },
    { file: 'soft_ding.wav', generator: generateSoftDing },
    { file: 'zen_gong.wav', generator: generateZenGong },
    { file: 'classic_alarm.wav', generator: generateClassicAlarm },
  ];

  for (const spec of specs) {
    const samples = spec.generator();
    const wav = encodeWav(samples);
    const targetPath = path.join(OUTPUT_DIR, spec.file);
    fs.writeFileSync(targetPath, wav);
    console.log(`Generated ${spec.file} (${wav.length} bytes)`);
  }
}

main();
