import { ServerResponse } from 'node:http'
// Plays Google and Apple: the sign-in page answers at once and the token endpoint
// returns the person described in PERSON. Loaded with --import by the tests only.
let nonce = ''
const writeHead = ServerResponse.prototype.writeHead
ServerResponse.prototype.writeHead = function (code, headers) {
  if (/^https:\/\/(accounts\.google|appleid\.apple)\.com\//.test(headers?.Location)) {
    const q = new URL(headers.Location).searchParams
    nonce = q.get('nonce')
    headers = { ...headers, Location: q.get('redirect_uri') + '?code=ok&state=' + q.get('state') }
  }
  return writeHead.call(this, code, headers)
}
globalThis.fetch = async (url, { body }) => {
  const apple = url === 'https://appleid.apple.com/auth/token'
  if (!apple && url !== 'https://oauth2.googleapis.com/token') throw new Error(url)
  const sent = new URLSearchParams(body)
  const [subject, email, verified = 'true'] = sent.get('code').split('|')
  const person = subject === 'ok' ? ['g-1', 'ayse@example.invalid'] : [subject, email]
  const claims = {
    iss: apple ? 'https://appleid.apple.com' : 'https://accounts.google.com',
    aud: sent.get('client_id'),
    exp: Date.now() / 1000 + 300,
    nonce: verified === 'nonce' ? 'başka' : nonce,
    sub: person[0],
    email: person[1],
    email_verified: verified === 'true',
    name: apple ? undefined : 'Ayşe Deneme',
  }
  const ok = apple ? sent.get('client_secret').split('.').length === 3 : !!sent.get('code_verifier')
  return Response.json(
    { id_token: 'x.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.x' },
    { status: ok ? 200 : 400 },
  )
}
