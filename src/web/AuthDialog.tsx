import { type FormEvent, useState } from 'react'

import { errorMessage } from './api.ts'
import { type AuthClient, authErrorMessage } from './auth.ts'
import { Dialog } from './Dialog.tsx'
import { GoogleMark } from './icons.tsx'
import { LegalLinks } from './Legal.tsx'

type Mode = 'sign-in' | 'sign-up' | 'reset'

const TITLES: Record<Mode, string> = {
  'sign-in': 'Sign in',
  'sign-up': 'Create an account',
  reset: 'Reset your password',
}

export function AuthDialog({
  auth,
  onClose,
  notice,
}: {
  auth: AuthClient
  /** Omit to require sign-in before entering the app. */
  onClose?: (() => void) | undefined
  notice?: string | null
}) {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [working, setWorking] = useState(false)

  async function attempt(action: () => Promise<void>, after: (() => void) | undefined = onClose) {
    setWorking(true)
    setError(null)
    try {
      await action()
      after?.()
    } catch (caught) {
      setError(authErrorMessage(caught))
    } finally {
      setWorking(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (mode === 'reset') void attempt(() => auth.resetPassword(email.trim()), () => setSent(true))
    else if (mode === 'sign-up') void attempt(() => auth.signUp(email.trim(), password))
    else void attempt(() => auth.signIn(email.trim(), password))
  }

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
    setSent(false)
  }

  return (
    <Dialog
      title={TITLES[mode]}
      description={
        mode === 'reset'
          ? undefined
          : 'Sign in with Google or a verified email address to ask questions and sync your chats.'
      }
      onClose={onClose}
    >
      {notice && !error && !sent && (
        <p className="form-success" role="status">
          {notice}
        </p>
      )}
      {mode !== 'reset' && (
        <>
          <button
            type="button"
            className="button button-outline button-block"
            onClick={() => void attempt(() => auth.signInWithGoogle())}
            disabled={working}
          >
            <GoogleMark /> Continue with Google
          </button>
          <p className="dialog-divider">
            <span>or with email</span>
          </p>
        </>
      )}

      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Email</span>
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            data-autofocus
          />
        </label>
        {mode !== 'reset' && (
          <label className="field">
            <span className="field-label">Password</span>
            <input
              type="password"
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
              required
              minLength={mode === 'sign-up' ? 6 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {sent && (
          <p className="form-success" role="status">
            If an account uses {email.trim()}, a reset link is on its way.
          </p>
        )}

        <button type="submit" className="button button-primary button-block" disabled={working}>
          {mode === 'reset' ? 'Send reset link' : TITLES[mode]}
        </button>
      </form>

      <div className="dialog-links">
        {mode === 'sign-in' && (
          <>
            <button type="button" className="text-button" onClick={() => switchTo('reset')}>
              Forgot password?
            </button>
            <span>
              New here?{' '}
              <button type="button" className="text-button" onClick={() => switchTo('sign-up')}>
                Create an account
              </button>
            </span>
          </>
        )}
        {mode !== 'sign-in' && (
          <span>
            {mode === 'sign-up' ? 'Already have an account? ' : ''}
            <button type="button" className="text-button" onClick={() => switchTo('sign-in')}>
              {mode === 'sign-up' ? 'Sign in' : 'Back to sign in'}
            </button>
          </span>
        )}
      </div>

      {mode !== 'reset' && (
        <p className="legal-links">
          By continuing, you agree to the <LegalLinks />.
        </p>
      )}
    </Dialog>
  )
}

/** Mandatory gate shown for email/password accounts until the address is verified. */
export function VerifyEmailDialog({
  email,
  auth,
  onSignOut,
  onDeleteAccount,
}: {
  email: string | null
  auth: AuthClient
  onSignOut: () => void
  onDeleteAccount: () => Promise<void>
}) {
  const [working, setWorking] = useState<'check' | 'resend' | 'delete' | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function checkVerification() {
    setWorking('check')
    setError(null)
    setStatus(null)
    try {
      const verified = await auth.refresh()
      if (!verified) {
        setStatus('Your email address is not verified yet. Open the link in your inbox and try again.')
      }
    } catch (caught) {
      setError(authErrorMessage(caught) ?? 'Could not check verification status. Please try again.')
    } finally {
      setWorking(null)
    }
  }

  async function resend() {
    setWorking('resend')
    setError(null)
    setStatus(null)
    try {
      await auth.sendVerification()
      setStatus(`A new verification link was sent to ${email ?? 'your email address'}.`)
    } catch (caught) {
      setError(authErrorMessage(caught) ?? 'The link could not be sent. Please try again.')
    } finally {
      setWorking(null)
    }
  }

  async function confirmDelete() {
    setWorking('delete')
    setError(null)
    try {
      await onDeleteAccount()
    } catch (caught) {
      setError(errorMessage(caught))
      setWorking(null)
    }
  }

  if (confirmingDelete) {
    return (
      <Dialog
        title="Delete your account?"
        description="This permanently deletes the account and every chat saved to it. It cannot be undone."
      >
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={() => {
              setConfirmingDelete(false)
              setError(null)
            }}
            disabled={working !== null}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-danger"
            onClick={() => void confirmDelete()}
            disabled={working !== null}
          >
            {working === 'delete' ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog
      title="Verify your email"
      description={
        <>
          We sent a verification link to <strong>{email ?? 'your email address'}</strong>. Open the link to ask
          questions and sync your chats.
        </>
      }
    >
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="form-success" role="status">
          {status}
        </p>
      )}

      <div className="dialog-stack">
        <button
          type="button"
          className="button button-primary button-block"
          onClick={() => void checkVerification()}
          disabled={working !== null}
          data-autofocus
        >
          {working === 'check' ? 'Checking…' : 'I verified my email'}
        </button>
        <button
          type="button"
          className="button button-outline button-block"
          onClick={() => void resend()}
          disabled={working !== null}
        >
          {working === 'resend' ? 'Sending…' : 'Resend verification email'}
        </button>
      </div>

      <div className="dialog-links">
        <button type="button" className="text-button" onClick={onSignOut} disabled={working !== null}>
          Sign out
        </button>
        <button
          type="button"
          className="text-button text-button-danger"
          onClick={() => {
            setConfirmingDelete(true)
            setError(null)
            setStatus(null)
          }}
          disabled={working !== null}
        >
          Delete account…
        </button>
      </div>

      <p className="legal-links">
        By continuing, you agree to the <LegalLinks />.
      </p>
    </Dialog>
  )
}
