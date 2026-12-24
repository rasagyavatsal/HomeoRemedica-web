/** Sign-in through Firebase Authentication, loaded only when the server has accounts. */

import type { AuthConfig } from './contracts.ts'
import { ShownError } from './api.ts'
import { readMigratedStorage, writeStorage } from '../lib/storage.ts'

export interface Account {
  uid: string
  email: string | null
  name: string | null
  /** Chats sync only once the email address is verified; Google sign-ins always are. */
  verified: boolean
  /** Whether this is a silent guest session backed by Firebase Anonymous Auth. */
  anonymous: boolean
}

export interface AuthClient {
  /** Calls `listener` with the signed-in account, or null, now and after every change. */
  subscribe(listener: (account: Account | null) => void): () => void
  /** A current ID token for the API. */
  token(): Promise<string>
  /** Start a silent anonymous guest session when no user is signed in yet. */
  signInAnonymously(): Promise<void>
  /** The previous anonymous session's ID token waiting to be merged into the signed-in account, if any. */
  pendingMergeToken(): string | null
  /** Forget `token` once its anonymous session has been merged. */
  clearPendingMergeToken(token: string): void
  signIn(email: string, password: string): Promise<void>
  /** Create the account (linking any anonymous guest session) and send its email verification link. */
  signUp(email: string, password: string): Promise<void>
  signInWithGoogle(): Promise<void>
  /** Send the signed-in account another email verification link. */
  sendVerification(): Promise<void>
  /** Check whether the email address has been verified since sign-in, perhaps in another tab. */
  refresh(): Promise<boolean>
  resetPassword(email: string): Promise<void>
  signOut(): Promise<void>
}

const connectedEmulators = new WeakSet<object>()
const PENDING_MERGE_KEY = 'HomeoRemedica.pendingMerge'
const LEGACY_PENDING_MERGE_KEY = 'homeoremedica.pendingMerge'
let fallbackPendingMerge: string | null = null

export function rememberPendingMergeToken(token: string | null): void {
  fallbackPendingMerge = token
  try {
    writeStorage(sessionStorage, PENDING_MERGE_KEY, token, LEGACY_PENDING_MERGE_KEY)
  } catch {
    // Fallback remains in memory when sessionStorage is unavailable.
  }
}

export function getPendingMergeToken(): string | null {
  try {
    return readMigratedStorage(sessionStorage, PENDING_MERGE_KEY, LEGACY_PENDING_MERGE_KEY) ?? fallbackPendingMerge
  } catch {
    return fallbackPendingMerge
  }
}

export function clearPendingMergeToken(token: string): void {
  if (getPendingMergeToken() === token) rememberPendingMergeToken(null)
}

export async function connectAuth({ emulator, ...config }: AuthConfig): Promise<AuthClient> {
  const [{ getApps, initializeApp }, firebase] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ])
  const existing = getApps().find((app) => app.name === '[DEFAULT]')
  const app = existing ?? initializeApp(config)
  const auth = firebase.getAuth(app)
  if (emulator && !connectedEmulators.has(auth)) {
    try {
      firebase.connectAuthEmulator(auth, emulator, { disableWarnings: true })
    } catch {
      // Emulator may already be attached on this instance.
    }
    connectedEmulators.add(auth)
  }
  auth.useDeviceLanguage()

  let anonInFlight: Promise<void> | null = null
  let refreshing: Promise<boolean> | null = null
  let isRefreshing = false
  const listeners = new Set<(account: Account | null) => void>()

  const toAccount = (user: typeof auth.currentUser): Account | null =>
    user && {
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      verified: user.emailVerified,
      anonymous: user.isAnonymous,
    }

  const notifyAll = () => {
    const snapshot = toAccount(auth.currentUser)
    for (const listener of listeners) listener(snapshot)
  }

  const currentAnonymousToken = async (): Promise<string | null> => {
    const user = auth.currentUser
    if (!user?.isAnonymous) return null
    try {
      return await user.getIdToken(false)
    } catch {
      return null
    }
  }

  return {
    // ID token changes include sign-in, sign-out, and the refresh after an email is verified.
    // While `refresh()` is upgrading an unverified session, wait until `getIdToken(true)` completes
    // so downstream API calls carry `email_verified: true` instead of the stale token from `reload()`.
    subscribe: (listener) => {
      listeners.add(listener)
      const unsubscribe = firebase.onIdTokenChanged(auth, (user) => {
        if (isRefreshing && user?.emailVerified) return
        listener(toAccount(user))
      })
      return () => {
        listeners.delete(listener)
        unsubscribe()
      }
    },
    async token() {
      if (refreshing) await refreshing
      const user = auth.currentUser
      if (!user) throw new ShownError('Please sign in again.')
      if (user.emailVerified && !user.isAnonymous) {
        const result = await user.getIdTokenResult()
        if (result.claims.email_verified !== true) return user.getIdToken(true)
        return result.token
      }
      return user.getIdToken()
    },
    async signInAnonymously() {
      if (auth.currentUser) return
      if (!anonInFlight) {
        anonInFlight = firebase
          .signInAnonymously(auth)
          .then(() => {})
          .finally(() => {
            anonInFlight = null
          })
      }
      await anonInFlight
    },
    pendingMergeToken: getPendingMergeToken,
    clearPendingMergeToken,
    async signIn(email, password) {
      const anonToken = await currentAnonymousToken()
      if (anonToken) rememberPendingMergeToken(anonToken)
      try {
        await firebase.signInWithEmailAndPassword(auth, email, password)
      } catch (error) {
        if (anonToken) clearPendingMergeToken(anonToken)
        throw error
      }
    },
    async signUp(email, password) {
      const anonymous = auth.currentUser?.isAnonymous ? auth.currentUser : null
      const user = anonymous
        ? (await firebase.linkWithCredential(anonymous, firebase.EmailAuthProvider.credential(email, password))).user
        : (await firebase.createUserWithEmailAndPassword(auth, email, password)).user
      // The account exists either way; a link that fails to send can be sent again from the menu.
      await firebase.sendEmailVerification(user).catch(() => {})
    },
    async signInWithGoogle() {
      const provider = new firebase.GoogleAuthProvider()
      const anonymous = auth.currentUser?.isAnonymous ? auth.currentUser : null
      if (!anonymous) {
        await firebase.signInWithPopup(auth, provider)
        return
      }
      try {
        await firebase.linkWithPopup(anonymous, provider)
      } catch (error) {
        const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
        if (code !== 'auth/credential-already-in-use' && code !== 'auth/email-already-in-use') {
          throw error
        }
        // This Google account already exists: sign into it and merge the anonymous guest session on the server.
        const anonToken = await currentAnonymousToken()
        if (anonToken) rememberPendingMergeToken(anonToken)
        try {
          const existingCredential = firebase.GoogleAuthProvider.credentialFromError(error as Parameters<typeof firebase.GoogleAuthProvider.credentialFromError>[0])
          if (existingCredential) {
            await firebase.signInWithCredential(auth, existingCredential)
          } else {
            await firebase.signInWithPopup(auth, provider)
          }
        } catch (signInError) {
          if (anonToken) clearPendingMergeToken(anonToken)
          throw signInError
        }
      }
    },
    async sendVerification() {
      const user = auth.currentUser
      if (!user) throw new ShownError('Please sign in again.')
      await firebase.sendEmailVerification(user)
    },
    async refresh() {
      const user = auth.currentUser
      if (!user) return false
      if (user.emailVerified) return true
      if (!refreshing) {
        isRefreshing = true
        refreshing = (async () => {
          await user.reload()
          // Fetch a fresh ID token with the verified claim before callers hit the API.
          if (user.emailVerified) await user.getIdToken(true)
          return user.emailVerified
        })().finally(() => {
          isRefreshing = false
          refreshing = null
          notifyAll()
        })
      }
      return refreshing
    },
    resetPassword: (email) => firebase.sendPasswordResetEmail(auth, email),
    async signOut() {
      rememberPendingMergeToken(null)
      await firebase.signOut(auth)
    },
  }
}

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'The email or password is incorrect.',
  'auth/wrong-password': 'The email or password is incorrect.',
  'auth/user-not-found': 'The email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/credential-already-in-use': 'An account with this email already exists. Sign in instead.',
  'auth/weak-password': 'Choose a password of at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/network-request-failed': 'The sign-in service could not be reached. Check your connection.',
  'auth/popup-blocked': 'Allow pop-ups for this site to sign in with Google.',
  'auth/operation-not-allowed': 'This way of signing in is not available.',
  'auth/user-disabled': 'This account has been disabled.',
}

// Closing the Google pop-up is a choice, not a failure.
const SILENT_CODES = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

/** A message for a failed sign-in, or null when there is nothing to report. */
export function authErrorMessage(error: unknown): string | null {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  if (SILENT_CODES.has(code)) return null
  if (error instanceof ShownError) return error.message
  return AUTH_MESSAGES[code] ?? 'Signing in failed. Please try again.'
}
