import { type Auth, type User, connectAuthEmulator, getAuth } from 'firebase/auth'
import { getApps, initializeApp } from 'firebase/app'

import { ApiError, apiUrl, failure } from '@/web/api.ts'
import type {
  AuthConfig,
  BillingStatus,
  CheckoutResponse,
  ClientConfig,
  PortalResponse,
  UsageQuota,
} from '@/web/contracts.ts'

export { ApiError, type AuthConfig, type BillingStatus, type ClientConfig, type UsageQuota }

const connectedEmulators = new WeakSet<Auth>()

export function initFirebaseAuth(config: AuthConfig): Auth {
  const existing = getApps().find((app) => app.name === '[DEFAULT]')
  const app =
    existing ??
    initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
    })
  const auth = getAuth(app)
  if (config.emulator && !connectedEmulators.has(auth)) {
    try {
      connectAuthEmulator(auth, config.emulator, { disableWarnings: true })
    } catch {
      // Emulator may already have been attached before a route transition.
    }
    connectedEmulators.add(auth)
  }
  auth.useDeviceLanguage()
  return auth
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw await failure(response)
  const payload = (await response.json().catch(() => null)) as T | null
  if (!payload) throw new ApiError('The server returned an unexpected response.', response.status)
  return payload
}

export async function freshIdToken(user: User): Promise<string> {
  if (user.emailVerified && !user.isAnonymous) {
    const result = await user.getIdTokenResult()
    if (result.claims.email_verified !== true) return user.getIdToken(true)
    return result.token
  }
  return user.getIdToken()
}

export async function fetchClientConfig(): Promise<ClientConfig> {
  return readJson<ClientConfig>(await fetch(apiUrl('/api/config')))
}

export async function fetchBillingStatus(token: string): Promise<BillingStatus> {
  return readJson<BillingStatus>(
    await fetch(apiUrl('/api/billing/status'), {
      headers: { Authorization: `Bearer ${token}` },
    }),
  )
}

export async function createCheckoutSession(token: string): Promise<string> {
  const result = await readJson<CheckoutResponse>(
    await fetch(apiUrl('/api/billing/checkout'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
  )
  return assertHttpsUrl(result.checkoutUrl)
}

export async function createPortalSession(token: string): Promise<string> {
  const result = await readJson<PortalResponse>(
    await fetch(apiUrl('/api/billing/portal'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }),
  )
  return assertHttpsUrl(result.portalUrl)
}

function assertHttpsUrl(raw: string): string {
  const parsed = new URL(raw)
  if (parsed.protocol !== 'https:') {
    throw new ApiError('The payment link could not be opened.', 502)
  }
  return parsed.toString()
}
