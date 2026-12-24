const PROD_FIREBASE_HOST = 'homoeolm-app.firebaseapp.com'
const DEV_FIREBASE_HOST = 'homoeolm-dev.firebaseapp.com'

function targetHost(hostname) {
  return hostname === 'homoeolm-dev.pages.dev' || hostname.endsWith('.homoeolm-dev.pages.dev')
    ? DEV_FIREBASE_HOST
    : PROD_FIREBASE_HOST
}

export async function onRequest({ request }) {
  const url = new URL(request.url)
  const upstream = new URL(url.pathname + url.search, `https://${targetHost(url.hostname)}`)

  const headers = new Headers(request.headers)
  headers.delete('host')

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
  }

  return fetch(upstream.toString(), init)
}
