/** Encode mono or stereo float PCM as a 16-bit WAV file. */
export function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  return new Blob([encodeWavBuffer(channels, sampleRate)], { type: 'audio/wav' })
}

export function encodeWavBuffer(channels: Float32Array[], sampleRate: number): ArrayBuffer {
  const numCh = channels.length
  const length = channels[0].length
  const bytesPerSample = 2
  const dataSize = length * numCh * bytesPerSample
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const writeStr = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numCh, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numCh * bytesPerSample, true)
  view.setUint16(32, numCh * bytesPerSample, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)
  let o = 44
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true)
      o += 2
    }
  }
  return buffer
}

/**
 * Scale channels together so the RMS of non-silent samples hits `targetDb`,
 * capped so peaks stay under `peakDb`. Returns the gain applied.
 */
export function normalize(channels: Float32Array[], targetDb: number, peakDb = -1): number {
  let sum = 0
  let n = 0
  let peak = 0
  for (const data of channels) {
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i])
      if (a > peak) peak = a
      if (a > 0.001) {
        sum += data[i] * data[i]
        n++
      }
    }
  }
  if (n === 0 || peak === 0) return 1
  const rms = Math.sqrt(sum / n)
  const gain = Math.min(Math.pow(10, targetDb / 20) / rms, Math.pow(10, peakDb / 20) / peak)
  for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= gain
  return gain
}
