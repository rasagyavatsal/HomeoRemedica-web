import { type KeyboardEvent, type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react'

import { PLAY_STORE_URL } from '@/data/content'
import type { RoutePath } from '@/lib/router'
import { version } from '../../package.json'
import { errorMessage } from './api.ts'
import type { Account } from './auth.ts'
import type { BillingStatus } from './contracts.ts'
import { Dialog } from './Dialog.tsx'
import {
  CheckIcon,
  CreditCardIcon,
  DocumentIcon,
  MailIcon,
  MonitorIcon,
  MoonIcon,
  ShieldIcon,
  SignInIcon,
  SignOutIcon,
  SmartphoneIcon,
  SunIcon,
  TrashIcon,
  UserIcon,
} from './icons.tsx'
import { type Theme, useTheme } from './theme.ts'

interface AccountControlsProps {
  /** The signed-in account, null when signed out, or undefined while that is unknown. */
  account: Account | null | undefined
  /** Current subscription and usage allowance for a verified account. */
  billing?: BillingStatus | null
  /** Whether billing is enabled on this server. */
  billingEnabled?: boolean
  /** Whether the layout is narrow (opens a Settings dialog with the 3-way theme picker). */
  compact?: boolean
  /** Navigates to `/billing` inside the SPA. */
  onNavigate?: (to: RoutePath) => void
  /** Absent when the server has no accounts. */
  onSignIn: (() => void) | undefined
  onSignOut: () => void
  onResendVerification: () => void
  onDeleteAccount: () => Promise<void>
}

function formatDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** The sidebar's profile: a guest, or the signed-in account, with plan usage, links and actions. */
export function AccountControls({
  account,
  billing = null,
  billingEnabled = false,
  compact = false,
  onNavigate,
  onSignIn,
  onSignOut,
  onResendVerification,
  onDeleteAccount,
}: AccountControlsProps) {
  const [deleting, setDeleting] = useState(false)

  if (account === undefined) return null
  const isGuest = account === null || account.anonymous
  const activeBilling = !isGuest && account.verified && billing?.enabled ? billing : null
  const showBillingLink = billingEnabled || Boolean(activeBilling)
  const label = isGuest ? 'Guest' : (account.email ?? account.name ?? 'Signed in')
  const avatar = isGuest ? <UserIcon /> : label.slice(0, 1).toUpperCase()

  const navigateBilling = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate('/billing')
  }

  return (
    <>
      <AccountMenu
        label={label}
        avatar={avatar}
        guest={isGuest}
        compact={compact}
        billing={activeBilling}
        showBillingLink={showBillingLink}
        onNavigateBilling={navigateBilling}
      >
        {isGuest ? (
          onSignIn ? (
            <button type="button" role="menuitem" className="menu-item" onClick={onSignIn}>
              <SignInIcon /> Sign in to sync chats
            </button>
          ) : null
        ) : (
          <>
            {!account.verified && (
              <button type="button" role="menuitem" className="menu-item" onClick={onResendVerification}>
                <MailIcon /> Resend verification email
              </button>
            )}
            <button type="button" role="menuitem" className="menu-item" onClick={onSignOut}>
              <SignOutIcon /> Sign out
            </button>
            <button type="button" role="menuitem" className="menu-item menu-item-danger" onClick={() => setDeleting(true)}>
              <TrashIcon /> Delete account…
            </button>
          </>
        )}
      </AccountMenu>
      {deleting && (
        <DeleteAccountDialog
          showBillingLink={showBillingLink}
          onNavigateBilling={navigateBilling}
          onDelete={onDeleteAccount}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  )
}

function PlanSummary({ billing, showLink, onNavigateBilling, onClose }: {
  billing: BillingStatus
  showLink: boolean
  onNavigateBilling: (event: MouseEvent<HTMLAnchorElement>) => void
  onClose?: () => void
}) {
  const planName = billing.plan === 'pro' ? 'Pro' : 'Free'
  const fastText =
    billing.usage.fastLimit === null
      ? 'Fast: Unlimited'
      : `Fast: ${billing.usage.fastUsed} / ${billing.usage.fastLimit}`
  const deepText = `Deep: ${billing.usage.deepUsed} / ${billing.usage.deepLimit}`

  return (
    <div className="account-plan">
      <p className="account-plan-title">{planName} plan</p>
      <p className="account-plan-usage">
        {fastText} · {deepText}
      </p>
      {billing.cancelAtPeriodEnd && billing.currentPeriodEnd && (
        <p className="account-plan-meta">Ends {formatDate(billing.currentPeriodEnd)}</p>
      )}
      {showLink && (
        <a
          href="/billing"
          className="account-plan-link"
          onClick={(event) => {
            onNavigateBilling(event)
            onClose?.()
          }}
        >
          {billing.plan === 'pro' ? 'Manage subscription' : 'Upgrade or manage plan'}
        </a>
      )}
    </div>
  )
}

const THEME_OPTIONS: { value: Theme; label: string; Icon: typeof MonitorIcon }[] = [
  { value: 'system', label: 'System', Icon: MonitorIcon },
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
]

function ThemePicker() {
  const [theme, , setTheme] = useTheme()
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Appearance">
      {THEME_OPTIONS.map(({ value, label, Icon }) => {
        const selected = theme === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            className="theme-picker-option"
            data-selected={selected || undefined}
            onClick={() => setTheme(value)}
          >
            {selected ? <CheckIcon /> : <Icon />}
            <span>{label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** The profile, which opens a popup menu on wide screens and a full Settings dialog on compact screens. */
function AccountMenu({
  label,
  avatar,
  guest = false,
  compact = false,
  billing,
  showBillingLink,
  onNavigateBilling,
  children,
}: {
  label: string
  avatar: ReactNode
  guest?: boolean
  compact?: boolean
  billing: BillingStatus | null
  showBillingLink: boolean
  onNavigateBilling: (event: MouseEvent<HTMLAnchorElement>) => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open || compact) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open, compact])

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const step = event.key === 'ArrowDown' ? 1 : -1
    const index = items.indexOf(document.activeElement as HTMLElement)
    items.at((index + step) % items.length)?.focus()
  }

  return (
    <div className="account" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="account-trigger"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup={compact ? 'dialog' : 'menu'}
        aria-expanded={open}
        title={label}
      >
        <span className="account-avatar" data-guest={guest || undefined} aria-hidden="true">
          {avatar}
        </span>
        <span className="account-name">{label}</span>
      </button>
      {open && compact && (
        <Dialog title="Settings" onClose={close}>
          <div
            className="settings-content"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest('[role="menuitem"]')) setOpen(false)
            }}
          >
            <div className="settings-profile">
              <span className="account-avatar" data-guest={guest || undefined} aria-hidden="true">
                {avatar}
              </span>
              <span className="account-name">{label}</span>
            </div>

            {billing && (
              <div className="settings-section">
                <h3 className="eyebrow">Plan</h3>
                <PlanSummary
                  billing={billing}
                  showLink={showBillingLink}
                  onNavigateBilling={onNavigateBilling}
                  onClose={() => setOpen(false)}
                />
              </div>
            )}

            {children && (
              <div className="settings-section">
                <h3 className="eyebrow">Account</h3>
                <div className="settings-list" role="menu" aria-label="Account">
                  {children}
                </div>
              </div>
            )}

            <div className="settings-section">
              <h3 className="eyebrow">Appearance</h3>
              <ThemePicker />
            </div>

            <div className="settings-section">
              <h3 className="eyebrow">About</h3>
              <div className="settings-list" role="menu" aria-label="About">
                {showBillingLink && (
                  <a
                    href="/billing"
                    role="menuitem"
                    className="menu-item"
                    onClick={(event) => {
                      onNavigateBilling(event)
                      setOpen(false)
                    }}
                  >
                    <CreditCardIcon /> Plans &amp; billing
                  </a>
                )}
                <a href={PLAY_STORE_URL} target="_blank" rel="noopener" role="menuitem" className="menu-item">
                  <SmartphoneIcon /> Get the Android app
                </a>
                <a href="/terms" target="_blank" rel="noopener" role="menuitem" className="menu-item">
                  <DocumentIcon /> Terms of Use
                </a>
                <a href="/privacy" target="_blank" rel="noopener" role="menuitem" className="menu-item">
                  <ShieldIcon /> Privacy Policy
                </a>
              </div>
            </div>

            <div role="none" className="menu-version">
              v{version}
            </div>
          </div>
        </Dialog>
      )}
      {open && !compact && (
        // Choosing any item closes the menu.
        <div
          ref={menu}
          className="account-menu"
          role="menu"
          aria-label="Account"
          onKeyDown={onKeyDown}
          onClick={(event) => (event.target as HTMLElement).closest('[role="menuitem"]') && setOpen(false)}
        >
          {billing && (
            <>
              <PlanSummary
                billing={billing}
                showLink={showBillingLink}
                onNavigateBilling={onNavigateBilling}
                onClose={() => setOpen(false)}
              />
              <div role="separator" className="menu-separator" />
            </>
          )}
          {showBillingLink && (
            <a href="/billing" role="menuitem" className="menu-item" onClick={onNavigateBilling}>
              <CreditCardIcon /> Plans &amp; billing
            </a>
          )}
          <a href={PLAY_STORE_URL} target="_blank" rel="noopener" role="menuitem" className="menu-item">
            <SmartphoneIcon /> Get the Android app
          </a>
          <a href="/terms" target="_blank" rel="noopener" role="menuitem" className="menu-item">
            <DocumentIcon /> Terms of Use
          </a>
          <a href="/privacy" target="_blank" rel="noopener" role="menuitem" className="menu-item">
            <ShieldIcon /> Privacy Policy
          </a>
          {children && (
            <>
              <div role="separator" className="menu-separator" />
              {children}
            </>
          )}
          <div role="none" className="menu-version">
            v{version}
          </div>
        </div>
      )}
    </div>
  )
}

function DeleteAccountDialog({
  showBillingLink,
  onNavigateBilling,
  onDelete,
  onClose,
}: {
  showBillingLink: boolean
  onNavigateBilling: (event: MouseEvent<HTMLAnchorElement>) => void
  onDelete: () => Promise<void>
  onClose: () => void
}) {
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setWorking(true)
    setError(null)
    try {
      await onDelete()
    } catch (caught) {
      setError(errorMessage(caught))
      setWorking(false)
    }
  }

  return (
    <Dialog
      title="Delete your account?"
      description="This permanently deletes the account and every chat saved to it. It cannot be undone."
      onClose={() => {
        if (!working) onClose()
      }}
    >
      <p className="dialog-note">
        If you have an active subscription, cancel it{' '}
        {showBillingLink ? (
          <a
            href="/billing"
            onClick={(event) => {
              onNavigateBilling(event)
              onClose()
            }}
          >
            in Plans &amp; billing
          </a>
        ) : (
          'on our website'
        )}{' '}
        first so it does not renew.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button button-quiet" onClick={onClose} disabled={working}>
          Cancel
        </button>
        <button type="button" className="button button-danger" onClick={() => void confirm()} disabled={working}>
          {working ? 'Deleting…' : 'Delete account'}
        </button>
      </div>
    </Dialog>
  )
}
