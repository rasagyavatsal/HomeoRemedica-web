const PROD_CONFIG = {
  projectId: 'homoeolm-app',
  appId: '1:469295265384:web:f188dd83a06070fb0caddd',
  storageBucket: 'homoeolm-app.firebasestorage.app',
  apiKey: 'AIzaSyAJEW_CqmQ5lMKEoAlureIb6iMCEzAaNWA',
  messagingSenderId: '469295265384',
}

const DEV_CONFIG = {
  projectId: 'homoeolm-dev',
  appId: '1:229691393363:web:45b148f364982273228da6',
  storageBucket: 'homoeolm-dev.firebasestorage.app',
  apiKey: 'AIzaSyApLS_phTLKLYNfwGsza1LhGqQgDK6bR_E',
  messagingSenderId: '229691393363',
}

export function onRequestGet({ request }) {
  const url = new URL(request.url)
  const isDev = url.hostname === 'homoeolm-dev.pages.dev' || url.hostname.endsWith('.homoeolm-dev.pages.dev')
  const base = isDev ? DEV_CONFIG : PROD_CONFIG
  return new Response(JSON.stringify({ ...base, authDomain: url.host }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  })
}
