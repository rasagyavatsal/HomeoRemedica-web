import {
  EmailAuthProvider,
  GoogleAuthProvider,
  type Auth,
  type AuthError,
  type User,
  createUserWithEmailAndPassword,
  linkWithCredential,
  linkWithPopup,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
import { type FormEvent, type MouseEvent, useCallback, useEffect, useState } from 'react'

import { CONTACT_EMAIL } from '@/data/content'
import {
  ApiError,
  type BillingStatus,
  createCheckoutSession,
  createPortalSession,
  fetchBillingStatus,
  fetchClientConfig,
  freshIdToken,
  initFirebaseAuth,
} from '@/lib/billing'
import type { RoutePath } from '@/lib/router'
import { clearPendingMergeToken, rememberPendingMergeToken } from '@/web/auth.ts'

function formatDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function authErrorText(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return ''
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'The email or password is incorrect.'
    case 'auth/invalid-email':
      return 'Enter a valid email address.'
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead.'
    case 'auth/weak-password':
      return 'Choose a password of at least 6 characters.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.'
    default:
      return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
  }
}

const cardClass =
  'rounded-2xl border border-[var(--hr-border)] bg-[var(--hr-surface-raised)] p-6 md:p-7'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] bg-[var(--hr-accent)] px-5 py-2.5 text-[14.5px] font-semibold text-[var(--hr-text-on-accent)] transition-colors hover:bg-[var(--hr-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] forced-colors:border forced-colors:border-[ButtonText]'
const secondaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--hr-border-strong)] bg-[var(--hr-surface)] px-5 py-2.5 text-[14.5px] font-medium text-[var(--hr-text)] transition-colors hover:bg-[var(--hr-surface-sunken)] disabled:cursor-not-allowed disabled:opacity-60 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)] forced-colors:border forced-colors:border-[ButtonText]'
const inputClass =
  'w-full rounded-[10px] border border-[var(--hr-border-strong)] bg-[var(--hr-surface)] px-3.5 py-2.5 text-[15px] text-[var(--hr-text)] placeholder:text-[var(--hr-text-subtle)] outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]'

export function BillingPage({ onNavigate }: { onNavigate?: (to: RoutePath) => void } = {}) {
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [billingEnabled, setBillingEnabled] = useState(false)
  const [auth, setAuth] = useState<Auth | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(false)
  const [busyAction, setBusyAction] = useState<'checkout' | 'portal' | 'auth' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [returnedFromCheckout] = useState(() => new URLSearchParams(window.location.search).get('checkout') === 'return')

  useEffect(() => {
    let active = true
    fetchClientConfig()
      .then((config) => {
        if (!active) return
        setBillingEnabled(config.billingEnabled)
        if (config.auth) setAuth(initFirebaseAuth(config.auth))
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Unable to load billing right now.')
      })
      .finally(() => {
        if (active) setLoadingConfig(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!auth) return
    return onIdTokenChanged(auth, (next) => {
      setUser(next && !next.isAnonymous ? next : null)
    })
  }, [auth])

  const loadStatus = useCallback(async (signedInUser: User) => {
    setLoadingStatus(true)
    setError(null)
    try {
      const token = await freshIdToken(signedInUser)
      const next = await fetchBillingStatus(token)
      setStatus(next)
      return next
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your subscription status.')
      return null
    } finally {
      setLoadingStatus(false)
    }
  }, [])

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setStatus(null)
      return
    }
    let cancelled = false
    let timer: number | undefined
    const run = async (attemptsLeft: number) => {
      const loaded = await loadStatus(user)
      if (cancelled || !returnedFromCheckout) return
      if (loaded?.plan === 'pro') {
        setNotice('Your Pro subscription is active.')
        return
      }
      if (attemptsLeft <= 0) {
        setNotice(
          `Payment confirmation is taking longer than expected. Refresh in a minute, or contact ${CONTACT_EMAIL} if you were charged.`,
        )
        return
      }
      setNotice('Confirming your payment with Dodo Payments. Your plan updates automatically in a moment.')
      timer = window.setTimeout(() => {
        void run(attemptsLeft - 1)
      }, 3000)
    }
    void run(returnedFromCheckout ? 5 : 0)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [user, loadStatus, returnedFromCheckout])

  const handleGoogleSignIn = async () => {
    if (!auth) return
    setBusyAction('auth')
    setError(null)
    setNotice(null)
    const provider = new GoogleAuthProvider()
    const anonymous = auth.currentUser?.isAnonymous ? auth.currentUser : null
    try {
      if (!anonymous) {
        await signInWithPopup(auth, provider)
        return
      }
      try {
        await linkWithPopup(anonymous, provider)
      } catch (linkError) {
        const code = typeof linkError === 'object' && linkError !== null && 'code' in linkError ? String(linkError.code) : ''
        if (code !== 'auth/credential-already-in-use' && code !== 'auth/email-already-in-use') throw linkError
        const anonToken = await anonymous.getIdToken(false).catch(() => null)
        if (anonToken) rememberPendingMergeToken(anonToken)
        try {
          const existingCredential = GoogleAuthProvider.credentialFromError(linkError as AuthError)
          if (existingCredential) await signInWithCredential(auth, existingCredential)
          else await signInWithPopup(auth, provider)
        } catch (signInError) {
          if (anonToken) clearPendingMergeToken(anonToken)
          throw signInError
        }
      }
    } catch (err: unknown) {
      const message = authErrorText(err)
      if (message) setError(message)
    } finally {
      setBusyAction(null)
    }
  }

  const handleEmailSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!auth) return
    setBusyAction('auth')
    setError(null)
    setNotice(null)
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim())
        setNotice('Password reset link sent. Check your inbox.')
      } else if (mode === 'signup') {
        const anonymous = auth.currentUser?.isAnonymous ? auth.currentUser : null
        const cred = anonymous
          ? await linkWithCredential(anonymous, EmailAuthProvider.credential(email.trim(), password))
          : await createUserWithEmailAndPassword(auth, email.trim(), password)
        await sendEmailVerification(cred.user).catch(() => {})
        setNotice('Account created. Verify your email address from the link we sent, then refresh this page.')
      } else {
        const anonToken = auth.currentUser?.isAnonymous
          ? await auth.currentUser.getIdToken(false).catch(() => null)
          : null
        if (anonToken) rememberPendingMergeToken(anonToken)
        try {
          await signInWithEmailAndPassword(auth, email.trim(), password)
        } catch (signInError) {
          if (anonToken) clearPendingMergeToken(anonToken)
          throw signInError
        }
      }
    } catch (err: unknown) {
      const message = authErrorText(err)
      if (message) setError(message)
    } finally {
      setBusyAction(null)
    }
  }

  const handleResendVerification = async () => {
    if (!user) return
    setBusyAction('auth')
    setError(null)
    try {
      await sendEmailVerification(user)
      setNotice(`Verification link sent to ${user.email}.`)
    } catch (err: unknown) {
      setError(authErrorText(err) || 'Could not send verification email.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleRefreshVerification = async () => {
    if (!user) return
    setBusyAction('auth')
    setError(null)
    try {
      await user.reload()
      if (user.emailVerified) {
        await user.getIdToken(true)
        await loadStatus(user)
      } else {
        setNotice('Your email address is not verified yet. Open the link in your inbox and try again.')
      }
    } catch (err: unknown) {
      setError(authErrorText(err) || 'Could not refresh account status.')
    } finally {
      setBusyAction(null)
    }
  }

  const handleUpgrade = async () => {
    if (!user) return
    setBusyAction('checkout')
    setError(null)
    try {
      const token = await freshIdToken(user)
      const url = await createCheckoutSession(token)
      window.location.assign(url)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to start checkout.')
      setBusyAction(null)
    }
  }

  const handleManage = async () => {
    if (!user) return
    setBusyAction('portal')
    setError(null)
    try {
      const token = await freshIdToken(user)
      const url = await createPortalSession(token)
      window.location.assign(url)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to open billing portal.')
      setBusyAction(null)
    }
  }

  const priceLabel = status?.priceLabel || '₹1,000 / month'
  const isPro = status?.plan === 'pro'

  const handleBack = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate('/')
  }

  const switchMode = (next: 'signin' | 'signup' | 'reset') => {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  return (
    <main className="flex-1 px-5 pt-10 pb-20 md:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-3">
          <a
            href="/"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-sm text-[14px] font-medium text-[var(--hr-accent-text)] no-underline underline-offset-3 hover:underline outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]"
          >
            ← Back to chat
          </a>
          <h1 className="font-brand text-[clamp(2.1rem,4vw,3rem)] leading-[1.08] font-semibold tracking-[-0.025em] text-[var(--hr-text)]">
            Plans &amp; billing
          </h1>
          <p className="max-w-[40rem] text-[16px] leading-[1.6] text-[var(--hr-text-muted)]">
            Sign in with the same account you use in the HomeoRemedica Android app. Your plan syncs
            automatically across devices. Payments are processed by Dodo Payments as Merchant of
            Record.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-[14.5px] text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)] px-4 py-3 text-[14.5px] text-[var(--hr-accent-text)]"
          >
            {notice}
          </div>
        )}

        <section aria-label="Plans" className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className={cardClass}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-brand text-xl font-semibold text-[var(--hr-text)]">Free</h2>
              <span className="text-[15px] font-semibold text-[var(--hr-text-muted)]">₹0</span>
            </div>
            <p className="mt-2 text-[14.5px] leading-[1.55] text-[var(--hr-text-muted)]">
              Try HomeoRemedica on real clinical questions each month.
            </p>
            <ul className="mt-5 list-disc space-y-2 pl-5 text-[14.5px] text-[var(--hr-text-muted)] marker:text-[var(--hr-text-subtle)]">
              <li>15 Fast questions per month</li>
              <li>2 Deep multi-book analyses per month</li>
              <li>Synced chat history across devices</li>
            </ul>
          </div>

          <div
            className={`${cardClass} border-[var(--hr-accent-border)] bg-[var(--hr-accent-soft)]/50`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-brand text-xl font-semibold text-[var(--hr-text)]">Pro</h2>
              <span className="text-[15px] font-semibold text-[var(--hr-accent-text)]">
                {priceLabel}
              </span>
            </div>
            <p className="mt-2 text-[14.5px] leading-[1.55] text-[var(--hr-text-muted)]">
              Built for everyday practice across all five classical homoeopathic texts.
            </p>
            <ul className="mt-5 list-disc space-y-2 pl-5 text-[14.5px] text-[var(--hr-text-muted)] marker:text-[var(--hr-accent-text)]">
              <li>Unlimited Fast questions (fair-use)</li>
              <li>60 Deep multi-book analyses per billing cycle</li>
              <li>Cancel anytime; access continues through the paid period</li>
            </ul>
          </div>
        </section>

        <section aria-label="Your account" className={cardClass}>
          {loadingConfig ? (
            <p className="text-[15px] text-[var(--hr-text-muted)]">Loading account settings…</p>
          ) : !auth ? (
            <p className="text-[15px] text-[var(--hr-text-muted)]">
              Billing sign-in is not configured yet. Contact{' '}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-[var(--hr-accent-text)] underline underline-offset-3"
              >
                {CONTACT_EMAIL}
              </a>{' '}
              for help.
            </p>
          ) : !user ? (
            <div className="max-w-md space-y-5">
              <div>
                <h2 className="font-brand text-xl font-semibold text-[var(--hr-text)]">
                  {mode === 'signup'
                    ? 'Create your account'
                    : mode === 'reset'
                      ? 'Reset password'
                      : 'Sign in to manage billing'}
                </h2>
                <p className="mt-1 text-[14px] text-[var(--hr-text-muted)]">
                  Use the same Google or email account you signed into on Android.
                </p>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleGoogleSignIn}
                className={`${secondaryButtonClass} w-full`}
              >
                Continue with Google
              </button>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <label className="block space-y-1.5 text-[13.5px] font-medium text-[var(--hr-text)]">
                  Email
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className={inputClass}
                  />
                </label>

                {mode !== 'reset' && (
                  <label className="block space-y-1.5 text-[13.5px] font-medium text-[var(--hr-text)]">
                    Password
                    <input
                      type="password"
                      required
                      minLength={mode === 'signup' ? 6 : undefined}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className={inputClass}
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className={`${primaryButtonClass} w-full`}
                >
                  {mode === 'signup'
                    ? 'Create account'
                    : mode === 'reset'
                      ? 'Send reset link'
                      : 'Sign in'}
                </button>
              </form>

              <div className="flex flex-wrap gap-4 text-[13.5px] text-[var(--hr-accent-text)]">
                {mode !== 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="cursor-pointer rounded-sm underline underline-offset-3 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]"
                  >
                    Sign in instead
                  </button>
                )}
                {mode !== 'signup' && (
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="cursor-pointer rounded-sm underline underline-offset-3 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]"
                  >
                    Create account
                  </button>
                )}
                {mode !== 'reset' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="cursor-pointer rounded-sm underline underline-offset-3 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-[var(--hr-accent)]"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
            </div>
          ) : !user.emailVerified ? (
            <div className="space-y-4">
              <p className="text-[15px] text-[var(--hr-text)]">
                Signed in as <strong>{user.email}</strong>. Verify your email address to view your
                plan or subscribe.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleRefreshVerification}
                  className={primaryButtonClass}
                >
                  I verified my email
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleResendVerification}
                  className={secondaryButtonClass}
                >
                  Resend verification email
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void signOut(auth)}
                  className={secondaryButtonClass}
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] text-[var(--hr-text-subtle)]">Signed in as</p>
                  <p className="text-[15.5px] font-semibold text-[var(--hr-text)]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  className={secondaryButtonClass}
                >
                  Sign out
                </button>
              </div>

              {loadingStatus && !status ? (
                <p className="text-[15px] text-[var(--hr-text-muted)]">Checking your plan…</p>
              ) : !billingEnabled || (status && !status.enabled) ? (
                <p className="text-[15px] text-[var(--hr-text-muted)]">
                  Paid subscriptions are not open yet on this environment. Check back soon or write
                  to{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-[var(--hr-accent-text)] underline underline-offset-3"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              ) : status ? (
                <>
                  <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--hr-border)] bg-[var(--hr-surface)] p-4 sm:grid-cols-3">
                    <div>
                      <p className="text-[12.5px] text-[var(--hr-text-subtle)]">Current plan</p>
                      <p className="mt-0.5 text-[16px] font-semibold text-[var(--hr-text)]">
                        {isPro ? 'Pro' : 'Free'}
                      </p>
                      {status.cancelAtPeriodEnd && status.currentPeriodEnd && (
                        <p className="mt-1 text-[12.5px] text-[var(--hr-text-muted)]">
                          Ends {formatDate(status.currentPeriodEnd)}
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="text-[12.5px] text-[var(--hr-text-subtle)]">Fast questions</p>
                      <p className="mt-0.5 text-[16px] font-semibold text-[var(--hr-text)]">
                        {status.usage.fastLimit === null
                          ? 'Unlimited'
                          : `${status.usage.fastUsed} / ${status.usage.fastLimit}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[12.5px] text-[var(--hr-text-subtle)]">Deep analyses</p>
                      <p className="mt-0.5 text-[16px] font-semibold text-[var(--hr-text)]">
                        {status.usage.deepUsed} / {status.usage.deepLimit}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[var(--hr-text-muted)]">
                        Resets {formatDate(status.usage.periodEnd)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {!isPro && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleUpgrade}
                        className={primaryButtonClass}
                      >
                        {busyAction === 'checkout'
                          ? 'Opening checkout…'
                          : `Upgrade to Pro (${priceLabel})`}
                      </button>
                    )}
                    {status.canManage && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleManage}
                        className={secondaryButtonClass}
                      >
                        {busyAction === 'portal' ? 'Opening portal…' : 'Manage subscription'}
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
