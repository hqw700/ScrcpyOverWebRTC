// No description means Annex B parameter sets travel in-band with keyframes.
export const hevcConfig = { codec: 'hev1.1.6.L120.B0', optimizeForLatency: true }

export async function preferredWsCodec(preference) {
  if (preference === 'h265' && globalThis.VideoDecoder?.isConfigSupported) {
    try {
      if ((await VideoDecoder.isConfigSupported(hevcConfig)).supported) return 'h265'
    } catch { /* Decoder unavailable in this runtime. */ }
  }
  return 'h264'
}
