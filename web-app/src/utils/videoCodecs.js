export function availableRtcVideoCodecs(deviceCodecs) {
  const receiver = globalThis.RTCRtpReceiver?.getCapabilities?.('video')?.codecs || []
  return ['h264', ...['h265', 'av1', 'vp8', 'vp9'].filter(codec =>
    (!deviceCodecs || deviceCodecs.includes(codec)) &&
    receiver.some(cap => cap.mimeType.toLowerCase() === 'video/' + codec)
  )]
}
