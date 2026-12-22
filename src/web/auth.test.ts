import { beforeEach, describe, expect, it, vi } from 'vitest'

import { clearPendingMergeToken, connectAuth, getPendingMergeToken, rememberPendingMergeToken } from './auth.ts'

const firebaseMock = vi.hoisted(() => {
  type FakeUser = {
    uid: string
    email: string | null
    displayName: string | null
    emailVerified: boolean
    isAnonymous: boolean
    reload: () => Promise<void>
    getIdToken: (forceRefresh?: boolean) => Promise<string>
    getIdTokenResult: () => Promise<{ token: string; claims: Record<string, unknown> }>
  }
  return {
    user: null as FakeUser | null,
    listeners: new Set<(user: FakeUser | null) => void>(),
    emit() {
      for (const listener of this.listeners) listener(this.user)
    },
  }
})

vi.mock('firebase/app', () => ({
  getApps: () => [{ name: '[DEFAULT]' }],
  initializeApp: () => ({ name: '[DEFAULT]' }),
}))

vi.mock('firebase/auth', () => ({
  getAuth: () => ({
    get currentUser() {
      return firebaseMock.user
    },
    useDeviceLanguage() {},
  }),
  connectAuthEmulator: vi.fn(),
  onIdTokenChanged: (_auth: unknown, listener: (user: typeof firebaseMock.user) => void) => {
    firebaseMock.listeners.add(listener)
    listener(firebaseMock.user)
    return () => firebaseMock.listeners.delete(listener)
  },
  signInAnonymously: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  linkWithCredential: vi.fn(),
  linkWithPopup: vi.fn(),
  signInWithCredential: vi.fn(),
  signInWithPopup: vi.fn(),
  sendEmailVerification: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signOut: vi.fn(),
  EmailAuthProvider: { credential: vi.fn() },
  GoogleAuthProvider: class {
    static credentialFromError = vi.fn()
  },
}))

const CONFIG = { apiKey: 'key', authDomain: 'demo.firebaseapp.com', projectId: 'demo' }

beforeEach(() => {
  sessionStorage.clear()
  firebaseMock.listeners.clear()
  firebaseMock.user = null
})

describe('auth refresh token ordering', () => {
  it('waits for getIdToken(true) after reload() before emitting verified state or returning a token', async () => {
    let tokenVerified = false
    let releaseForceRefresh!: () => void
    const forceRefreshGate = new Promise<void>((resolve) => {
      releaseForceRefresh = resolve
    })

    const fakeUser = {
      uid: 'u1',
      email: 'doc@example.com',
      displayName: null,
      emailVerified: false,
      isAnonymous: false,
      async reload() {
        // Mirror Firebase Auth JS SDK: reload flips emailVerified and fires onIdTokenChanged with the stale token.
        fakeUser.emailVerified = true
        firebaseMock.emit()
      },
      async getIdToken(forceRefresh?: boolean) {
        if (forceRefresh) {
          await forceRefreshGate
          tokenVerified = true
          firebaseMock.emit()
        }
        return tokenVerified ? 'fresh-verified-token' : 'stale-unverified-token'
      },
      async getIdTokenResult() {
        return {
          token: tokenVerified ? 'fresh-verified-token' : 'stale-unverified-token',
          claims: { email_verified: tokenVerified },
        }
      },
    }
    firebaseMock.user = fakeUser

    const client = await connectAuth(CONFIG)
    const seen: { verified: boolean }[] = []
    client.subscribe((account) => {
      if (account) seen.push({ verified: account.verified })
    })
    expect(seen).toEqual([{ verified: false }])

    const refreshPromise = client.refresh()
    const tokenPromise = client.token()

    // Flush microtasks so reload() runs and emits the premature verified event while force-refresh is still pending.
    await Promise.resolve()
    await Promise.resolve()
    expect(seen).toEqual([{ verified: false }])

    releaseForceRefresh()
    await refreshPromise
    expect(await tokenPromise).toBe('fresh-verified-token')
    expect(seen.at(-1)).toEqual({ verified: true })
  })

  it('refreshes a cached token whose email_verified claim lags behind user.emailVerified', async () => {
    let refreshed = false
    firebaseMock.user = {
      uid: 'u2',
      email: 'doc2@example.com',
      displayName: null,
      emailVerified: true,
      isAnonymous: false,
      async reload() {},
      async getIdToken(forceRefresh?: boolean) {
        if (forceRefresh) refreshed = true
        return refreshed ? 'refreshed-token' : 'stale-token'
      },
      async getIdTokenResult() {
        return { token: 'stale-token', claims: { email_verified: false } }
      },
    }

    const client = await connectAuth(CONFIG)
    expect(await client.token()).toBe('refreshed-token')
    expect(refreshed).toBe(true)
  })
})

describe('pending merge token storage', () => {
  it('persists across routes via sessionStorage and clears only when matching', () => {
    rememberPendingMergeToken('anon-token-1')
    expect(getPendingMergeToken()).toBe('anon-token-1')
    clearPendingMergeToken('other-token')
    expect(getPendingMergeToken()).toBe('anon-token-1')
    clearPendingMergeToken('anon-token-1')
    expect(getPendingMergeToken()).toBeNull()
  })
})
