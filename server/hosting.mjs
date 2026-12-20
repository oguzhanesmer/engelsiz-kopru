// Settings for running behind a hosting service. Nothing here applies to a local run.
const env = process.env
/** The public address, without a trailing slash. Railway and Render announce it themselves. */
export const base = (
  env.PUBLIC_ORIGIN ||
  (env.RAILWAY_PUBLIC_DOMAIN && 'https://' + env.RAILWAY_PUBLIC_DOMAIN) ||
  env.RENDER_EXTERNAL_URL ||
  ''
).replace(/\/+$/, '')
/** A permanent disk, when the service has one attached. */
export const dataDir = env.DATA_DIR || env.RAILWAY_VOLUME_MOUNT_PATH
/** Behind a proxy every connection comes from the proxy, which adds the visitor last. */
export const visitor = (req) =>
  (base && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress

const stun = [{ urls: 'stun:stun.cloudflare.com:3478' }]
const fixed = env.ICE_SERVERS ? JSON.parse(env.ICE_SERVERS) : base ? stun : []
let relay = null,
  renew = 0
/**
 * Servers that help two phones on different networks reach each other.
 * With a Cloudflare TURN key, short-lived relay credentials are fetched and renewed hourly.
 */
export async function ice() {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return fixed
  if (Date.now() > renew) {
    renew = Date.now() + 60000
    try {
      const res = await fetch(
        'https://rtc.live.cloudflare.com/v1/turn/keys/' +
          encodeURIComponent(env.TURN_KEY_ID) +
          '/credentials/generate-ice-servers',
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + env.TURN_KEY_TOKEN,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ttl: 86400 }),
          signal: AbortSignal.timeout(4000),
        },
      )
      if (!res.ok) throw new Error('HTTP ' + res.status)
      // Browsers refuse port 53.
      relay = [(await res.json()).iceServers].flat().map((x) => ({
        ...x,
        urls: [x.urls].flat().filter((u) => !/:53(\?|$)/.test(u)),
      }))
      renew = Date.now() + 3600000
    } catch (e) {
      console.error('TURN', e.message)
    }
  }
  return relay || fixed
}
