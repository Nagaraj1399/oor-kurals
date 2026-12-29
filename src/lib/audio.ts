const TARGET_SAMPLE_RATE = 16000;

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === TARGET_SAMPLE_RATE) {
    return input;
  }
  const ratio = inputSampleRate / TARGET_SAMPLE_RATE;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j += 1) {
      sum += input[j];
      count += 1;
    }
    output[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)];
  }
  return output;
}

export function encodeMono16kWav(chunks: Float32Array[], inputSampleRate: number): Blob {
  let totalLength = 0;
  for (const chunk of chunks) {
    totalLength += chunk.length;
  }
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const samples = downsampleTo16k(merged, inputSampleRate);
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataBytes, true);

  let writeOffset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(writeOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    writeOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export interface WavRecorderSession {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export async function startWavRecording(
  onLevel: (level: number) => void
): Promise<WavRecorderSession> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('MIC_UNSUPPORTED');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.65;

  const chunks: Float32Array[] = [];
  const processor = audioCtx.createScriptProcessor(4096, 1, 1);
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0;

  processor.onaudioprocess = (event) => {
    const channelData = event.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(channelData));
  };

  source.connect(analyser);
  analyser.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(audioCtx.destination);

  const timeDomain = new Uint8Array(analyser.fftSize);
  let rafId = 0;
  let active = true;

  const sampleLevel = () => {
    if (!active) return;
    analyser.getByteTimeDomainData(timeDomain);
    let sumSq = 0;
    for (let i = 0; i < timeDomain.length; i += 1) {
      const normalized = (timeDomain[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / timeDomain.length);
    const boosted = Math.min(1, rms * 4.2);
    onLevel(boosted);
    rafId = requestAnimationFrame(sampleLevel);
  };
  rafId = requestAnimationFrame(sampleLevel);

  const cleanup = () => {
    active = false;
    cancelAnimationFrame(rafId);
    try {
      processor.disconnect();
      analyser.disconnect();
      source.disconnect();
      silentGain.disconnect();
    } catch {
      // Ignore disconnect errors on already-closed nodes
    }
    for (const track of stream.getTracks()) {
      track.stop();
    }
    audioCtx.close().catch(() => {});
  };

  return {
    stop: async () => {
      const sampleRate = audioCtx.sampleRate || 48000;
      cleanup();
      return encodeMono16kWav(chunks, sampleRate);
    },
    cancel: () => {
      cleanup();
    },
  };
}

export interface AudioPlaybackController {
  stop: () => void;
}

export function playBase64WavSequence(
  audios: readonly string[],
  onEnded?: () => void
): AudioPlaybackController {
  let stopped = false;
  let currentAudio: HTMLAudioElement | null = null;
  let currentUrl: string | null = null;

  const revokeCurrent = () => {
    if (currentUrl) {
      URL.revokeObjectURL(currentUrl);
      currentUrl = null;
    }
  };

  const playIndex = (idx: number) => {
    if (stopped || idx >= audios.length) {
      revokeCurrent();
      if (!stopped) onEnded?.();
      return;
    }

    try {
      const raw = audios[idx].replace(/^data:audio\/wav;base64,/, '');
      const binary = atob(raw);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'audio/wav' });
      revokeCurrent();
      currentUrl = URL.createObjectURL(blob);
      const el = new Audio(currentUrl);
      currentAudio = el;

      el.onended = () => playIndex(idx + 1);
      el.onerror = () => playIndex(idx + 1);
      el.play().catch(() => {
        playIndex(idx + 1);
      });
    } catch {
      playIndex(idx + 1);
    }
  };

  playIndex(0);

  return {
    stop: () => {
      stopped = true;
      if (currentAudio) {
        currentAudio.pause();
        currentAudio.src = '';
        currentAudio = null;
      }
      revokeCurrent();
    },
  };
}
