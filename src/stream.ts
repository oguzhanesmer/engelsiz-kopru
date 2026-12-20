// Signing needs smooth, immediate movement more than a sharp picture. A larger picture fills the
// upload of a phone connection, and everything queued there arrives late.
export const camera = {
  width: { ideal: 640 },
  height: { ideal: 480 },
  frameRate: { ideal: 30, max: 30 },
}
const VIDEO_BITRATE = 800_000

/** Tells the encoder to keep the movement and lower the sharpness when the connection is slow. */
export function smooth(track?: MediaStreamTrack) {
  if (track && 'contentHint' in track) track.contentHint = 'motion'
}
/** Limits what is sent and asks the receiver not to hold frames back. Safe to call again. */
export async function lowDelay(pc: RTCPeerConnection) {
  for (const receiver of pc.getReceivers() as any[]) {
    if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 0
    else if ('playoutDelayHint' in receiver) receiver.playoutDelayHint = 0
  }
  const sender = pc.getSenders().find((x) => x.track?.kind === 'video')
  const settings: any = sender?.getParameters()
  if (!settings?.encodings?.length) return
  settings.encodings[0].maxBitrate = VIDEO_BITRATE
  settings.encodings[0].maxFramerate = 30
  settings.degradationPreference = 'maintain-framerate'
  // A browser that refuses one of these keeps its own defaults.
  await sender!.setParameters(settings).catch(() => {})
}
/** Waits for an address the other side can reach, not for the slowest of all candidates. */
export function reachable(pc: RTCPeerConnection, relay: boolean) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve()
    let timer = window.setTimeout(resolve, 3000)
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') resolve()
    })
    pc.addEventListener('icecandidate', ({ candidate }) => {
      if (candidate?.type !== (relay ? 'relay' : 'srflx')) return
      clearTimeout(timer)
      // Others of the same kind, such as IPv6, follow at once.
      timer = window.setTimeout(resolve, 200)
    })
  })
}
