/**
 * In-browser text-to-speech engines. Models download once from Hugging Face
 * and are cached by the browser; synthesis runs locally on WebGPU or WASM.
 */

export interface TtsEngine {
  name: string
  sampleRate: number
  voices: { id: string; label: string }[]
  synth(text: string, opts: { voice: string; speed: number }): Promise<Float32Array>
}

export type Device = 'webgpu' | 'wasm'

export interface LoadProgress {
  file?: string
  loaded?: number
  total?: number
  status?: string
}

// Loaded from a CDN at runtime so the bundler never touches the ONNX runtime.
// The self-contained web build bundles transformers.js and the phonemizer.
const KOKORO_URL = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js'
const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'

export const kokoroVoices = [
  { id: 'af_heart', label: 'Heart (US, female, warm)' },
  { id: 'af_nicole', label: 'Nicole (US, female, soft and breathy)' },
  { id: 'af_bella', label: 'Bella (US, female)' },
  { id: 'bf_emma', label: 'Emma (UK, female)' },
  { id: 'bf_isabella', label: 'Isabella (UK, female)' },
  { id: 'am_michael', label: 'Michael (US, male)' },
  { id: 'bm_george', label: 'George (UK, male)' },
  { id: 'bm_lewis', label: 'Lewis (UK, male, deep)' },
]

export function hasWebGPU(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator
}

interface KokoroInstance {
  generate(text: string, o: { voice: string; speed: number }): Promise<{ audio: Float32Array; sampling_rate: number }>
}

export async function loadKokoro(device: Device, onProgress?: (p: LoadProgress) => void): Promise<TtsEngine> {
  const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ KOKORO_URL)) as {
    KokoroTTS: { from_pretrained(id: string, o: object): Promise<KokoroInstance> }
  }
  const tts = await mod.KokoroTTS.from_pretrained(KOKORO_MODEL, {
    // fp32 is the reliable choice on WebGPU; q8 is small and fast on CPU.
    dtype: device === 'webgpu' ? 'fp32' : 'q8',
    device,
    progress_callback: onProgress,
  })
  return {
    name: 'Kokoro-82M',
    sampleRate: 24000,
    voices: kokoroVoices,
    async synth(text, { voice, speed }) {
      const out = await tts.generate(text, { voice, speed })
      return out.audio
    },
  }
}
