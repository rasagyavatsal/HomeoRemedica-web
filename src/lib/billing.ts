import { getApps, initializeApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

export const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  'https://homeoremedica-619837289655.asia-south1.run.app'
).replace(/\/+$/, '')

export interface AuthConfig {
  apiKey: string
  authDomain: string
  projectId: string
  emulator?: string
}

export interface ClientConfig {
  auth: AuthConfig | null
  minAndroidVersionCode: number
  billingEnabled: boolean
}

export interface UsageQuota {
  fastUsed: number
  fastLimit: number | null
  deepUsed: number
  deepLimit: number
  periodEnd: string
}

export interface BillingStatus {
  enabled: boolean
  plan: 'free' | 'pro'
  status:
    | 'none'
    | 'pending'
    | 'active'
    | 'on_hold'
    | 'paused'
    | 'cancelled'
    | 'failed'
    | 'expired'
    | 'past_due'
  cancelAtPeriodEnd: boolean
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  usage: UsageQuota
  priceLabel: string
  canManage: boolean
}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok) {
    const detail = typeof payload?.detail === 'string' ? payload.detail : 'Something went wrong. Please try again.'
    throw new ApiError(detail, response.status)
  }
  if (!payload) {
    throw new ApiError('The server returned an unexpected response.', response.status)
  }
  return payload as T
}

export function initFirebaseAuth(config: AuthConfig): Auth {
  const appName = `web-${config.projectId}`
  const existing = getApps().find((app) => app.name === appName)
  const app = existing ?? initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain, projectId: config.projectId }, appName)
  return getAuth(app)
}

export async function fetchClientConfig(): Promise<ClientConfig> {
  return readJson<ClientConfig>(await fetch(`${API_BASE_URL}/api/config`))
}

export async function fetchBillingStatus(token: string): Promise<BillingStatus> {
  return readJson<BillingStatus>(
    await fetch(`${API_BASE_URL}/api/billing/status`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  )
}

export async function createCheckoutSession(token: string): Promise<string> {
  const result = await readJson<{ checkoutUrl: string }>(
    await fetch(`${API_BASE_URL}/api/billing/checkout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),
  )
  return assertHttpsUrl(result.checkoutUrl)
}

export async function createPortalSession(token: string): Promise<string> {
  const result = await readJson<{ portalUrl: string }>(
    await fetch(`${API_BASE_URL}/api/billing/portal`, {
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
