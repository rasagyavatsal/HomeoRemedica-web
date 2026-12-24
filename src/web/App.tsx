import { type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { RoutePath } from '@/lib/router'
import type { BillingStatus, ChatSummary, ClientConfig } from './contracts.ts'
import { AccountControls } from './AccountControls.tsx'
import { errorMessage, getJson, warmup } from './api.ts'
import { type Account, type AuthClient, authErrorMessage, connectAuth } from './auth.ts'
import { AuthDialog } from './AuthDialog.tsx'
import { Composer, type ComposerHandle } from './Composer.tsx'
import { type Conversation, type Message, newConversation } from './conversation.ts'
import { CloseIcon, MenuIcon, NewChatIcon } from './icons.tsx'
import {
  AccountLibrary,
  type ChatLibrary,
  LocalLibrary,
  UnverifiedLibrary,
  isRatingClient,
  moveIntoAccount,
  openChat,
  pendingAnswer,
} from './library.ts'
import { PractitionerNotice } from './PractitionerNotice.tsx'
import { Sidebar } from './Sidebar.tsx'
import { Thread } from './Thread.tsx'
import { useChat } from './useChat.ts'
import { useFeedback } from './useFeedback.ts'
import { Welcome } from './Welcome.tsx'
import './tokens.css'
import './styles.css'

const VERIFY_NOTICE = 'Verify your email address to sync your chats. The link is in your inbox.'
const MODEL_NAME = 'HomeoLM-1'

type SessionKind = 'guest' | 'anonymous' | 'unverified' | 'verified'

function sessionOf(account: Account | null): { kind: SessionKind; key: string; uid?: string } {
  if (!account) return { kind: 'guest', key: 'guest' }
  if (account.anonymous) return { kind: 'anonymous', key: `anon:${account.uid}`, uid: account.uid }
  if (account.verified) return { kind: 'verified', key: `verified:${account.uid}`, uid: account.uid }
  return { kind: 'unverified', key: `unverified:${account.uid}`, uid: account.uid }
}

interface NoticeState {
  text: string
  restorable?: boolean
  count: number
}

interface DeletedChat {
  chat: Conversation
  library: ChatLibrary
  open: boolean
}

interface ChatAppProps {
  onNavigate?: (to: RoutePath) => void
}

export default function App({ onNavigate }: ChatAppProps = {}) {
  const local = useMemo(() => new LocalLibrary(), [])
  const [auth, setAuth] = useState<AuthClient | null>(null)
  /** Undefined until it is known whether someone is signed in. */
  const [account, setAccount] = useState<Account | null | undefined>(undefined)
  const [library, setLibrary] = useState<ChatLibrary | null>(null)
  const [billingEnabled, setBillingEnabled] = useState(false)
  const [billing, setBilling] = useState<BillingStatus | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const [notice, setNotice] = useState<NoticeState | null>(null)
  const [workspaceKey, setWorkspaceKey] = useState(0)
  const deletedRef = useRef<DeletedChat | null>(null)
  const previousSession = useRef<{ kind: SessionKind; key: string; uid?: string } | null>(null)
  const accountRef = useRef<Account | null | undefined>(account)
  accountRef.current = account
  const authRef = useRef<AuthClient | null>(auth)
  authRef.current = auth

  const notify = useCallback((text: string, restorable = false) => {
    setNotice((prev) => ({ text, restorable, count: (prev?.count ?? 0) + 1 }))
  }, [])

  const dismissNotice = useCallback(() => {
    setNotice((prev) => {
      if (prev?.restorable) deletedRef.current = null
      return null
    })
  }, [])

  const lastWarmupAt = useRef(0)
  const warmOnFocus = useCallback(() => {
    const current = accountRef.current
    if (current === undefined) return
    const client = authRef.current
    if (client && (!current || current.anonymous || !current.verified)) return
    const now = Date.now()
    if (lastWarmupAt.current && now - lastWarmupAt.current < 30_000) return
    lastWarmupAt.current = now
    if (!client) {
      void warmup()
      return
    }
    void client
      .token()
      .then((token) => warmup(token))
      .catch(() => {
        lastWarmupAt.current = 0
      })
  }, [])

  // Accounts are optional: without them, or if they fail to load, chats stay in this browser.
  useEffect(() => {
    let active = true
    let unsubscribe = () => {}
    let prompted = false
    getJson<ClientConfig>('/api/config')
      .then(async ({ auth: config, billingEnabled: billed }) => {
        if (!active) return
        setBillingEnabled(Boolean(billed))
        if (!config) {
          setAccount(null)
          return
        }
        const client = await connectAuth(config)
        if (!active) return
        setAuth(client)
        unsubscribe = client.subscribe((next) => {
          if (!active) return
          setAccount(next)
          if (!prompted) {
            prompted = true
            if (!next || next.anonymous) setSigningIn(true)
          }
        })
      })
      .catch(() => active && setAccount(null))
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const createRemote = useCallback(
    (client: AuthClient) =>
      new AccountLibrary(() => client.token(), {
        hasSession: () => accountRef.current != null,
        ensureSession: () => client.signInAnonymously(),
      }),
    [],
  )

  const refreshBilling = useCallback(async () => {
    const client = authRef.current
    const current = accountRef.current
    if (!client || !current || current.anonymous || !current.verified) {
      setBilling(null)
      return
    }
    try {
      const token = await client.token()
      const status = await getJson<BillingStatus>('/api/billing/status', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (accountRef.current?.uid === current.uid) {
        setBilling(status)
        if (status.enabled) setBillingEnabled(true)
      }
    } catch {
      // Billing status is best-effort inside the chat menu.
    }
  }, [])

  // Keep session libraries synchronized with Android's AccountViewModel state machine.
  useEffect(() => {
    if (account === undefined) return
    if (!auth) {
      setLibrary(local)
      return
    }
    const session = sessionOf(account)
    const from = previousSession.current
    if (from?.key === session.key) return
    previousSession.current = session

    let active = true

    const apply = async () => {
      if (session.kind === 'guest') {
        const fresh = from?.kind === 'verified' || from?.kind === 'unverified'
        if (fresh) {
          openChat.set(null)
          pendingAnswer.clear()
          setWorkspaceKey((key) => key + 1)
        }
        if (local.all().length > 0) {
          setLibrary(null)
          try {
            await auth.signInAnonymously()
            // Starting an anonymous session emits session.kind === 'anonymous', which moves local chats.
            return
          } catch {
            if (active) setLibrary(local)
            return
          }
        }
        if (active) setLibrary(createRemote(auth))
        return
      }

      if (session.kind === 'anonymous') {
        const hasLocal = local.all().length > 0
        if (from?.kind === 'guest' && !hasLocal) return
        const remote = createRemote(auth)
        if (hasLocal) {
          setLibrary(null)
          const failed = await moveIntoAccount(local, remote)
          if (!active) return
          if (failed) {
            notify(`${failed === 1 ? 'One chat' : `${failed} chats`} on this device could not be moved into your account.`)
          }
        }
        if (active) setLibrary(remote)
        return
      }

      if (session.kind === 'unverified') {
        const fresh = from !== null && from.kind !== 'anonymous' && from.kind !== 'guest'
        if (fresh) {
          if (from.uid !== session.uid) {
            openChat.set(null)
            pendingAnswer.clear()
          }
          setWorkspaceKey((key) => key + 1)
        }
        if (active) setLibrary(new UnverifiedLibrary(local, createRemote(auth)))
        return
      }

      // session.kind === 'verified'
      const pendingMerge = auth.pendingMergeToken()
      const hasLocal = local.all().length > 0
      if (from?.kind === 'anonymous' && from.uid === session.uid && !pendingMerge && !hasLocal) {
        return
      }
      const switchedAccount = from !== null && from.uid !== session.uid
      if (switchedAccount) {
        const pendingId = pendingAnswer.get()?.id
        const remembered = openChat.get()
        if (
          from.kind === 'verified' ||
          from.kind === 'unverified' ||
          (pendingId && pendingId === remembered)
        ) {
          openChat.set(null)
        }
        pendingAnswer.clear()
      }
      const fresh = from !== null && from.kind !== 'anonymous' && from.uid !== session.uid
      if (fresh) setWorkspaceKey((key) => key + 1)
      setLibrary(null)
      const remote = createRemote(auth)
      if (pendingMerge) {
        try {
          await remote.merge(pendingMerge)
          auth.clearPendingMergeToken(pendingMerge)
        } catch {
          if (active) notify('Your guest chats could not be moved into your account.')
        }
      }
      const failed = await moveIntoAccount(local, remote)
      if (!active) return
      setLibrary(remote)
      if (failed) {
        notify(`${failed === 1 ? 'One chat' : `${failed} chats`} on this device could not be moved into your account.`)
      }
    }

    void apply()
    return () => {
      active = false
    }
  }, [account, auth, createRemote, local, notify])

  // Notify when an email/password account is still unverified, and refresh when returning to this tab.
  const unverifiedUid = account && !account.anonymous && !account.verified ? account.uid : undefined
  useEffect(() => {
    if (!unverifiedUid || !auth) return
    notify(VERIFY_NOTICE)
    const check = () => {
      if (document.visibilityState === 'visible') auth.refresh().catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [unverifiedUid, auth, notify])

  // Refresh billing status whenever a verified user signs in or returns to this tab.
  const verifiedUid = account && !account.anonymous && account.verified ? account.uid : undefined
  useEffect(() => {
    if (!verifiedUid || !auth) {
      setBilling(null)
      return
    }
    void refreshBilling()
    const check = () => {
      if (document.visibilityState === 'visible') void refreshBilling()
    }
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [verifiedUid, auth, refreshBilling])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(dismissNotice, 8000)
    return () => clearTimeout(timer)
  }, [notice, dismissNotice])

  const signOut = () => {
    deletedRef.current = null
    openChat.set(null)
    pendingAnswer.clear()
    auth?.signOut().catch((error: unknown) => notify(`Signing out failed. ${errorMessage(error)}`))
  }

  const resendVerification = () => {
    auth
      ?.sendVerification()
      .then(() => notify(`A new verification link was sent to ${account?.email ?? 'your email address'}.`))
      .catch((error: unknown) => notify(authErrorMessage(error) ?? 'The link could not be sent. Please try again.'))
  }

  // An unverified account has no remote-only library yet, but can still be deleted.
  const deleteAccount = async () => {
    if (!auth) return
    await new AccountLibrary(() => auth.token()).deleteAccount()
    deletedRef.current = null
    openChat.set(null)
    pendingAnswer.clear()
    await auth.signOut().catch(() => {})
    notify('Your account and its chats were deleted.')
  }

  const getToken = useCallback(async (): Promise<string | null> => {
    const client = authRef.current
    if (!client || !accountRef.current) return null
    try {
      return await client.token()
    } catch {
      return null
    }
  }, [])

  const drawer = useMediaQuery('(max-width: 52rem)')
  const [restoreSignal, setRestoreSignal] = useState(0)

  const handleUndoDelete = useCallback(() => {
    // Clear the toast without clearing deletedRef — Workspace consumes it on restoreSignal.
    setNotice(null)
    setRestoreSignal((count) => count + 1)
  }, [])

  return (
    <div className="hr-chat">
      <Workspace
        key={workspaceKey}
        library={library}
        drawer={drawer}
        notify={notify}
        deletedRef={deletedRef}
        restoreSignal={restoreSignal}
        getToken={getToken}
        onComposerFocus={warmOnFocus}
        onAnswerSettled={refreshBilling}
        onSignIn={auth ? () => setSigningIn(true) : undefined}
        onOpenBilling={onNavigate ? () => onNavigate('/billing') : undefined}
        userName={account && !account.anonymous ? account.name : null}
        account={
          <AccountControls
            account={account}
            billing={billing}
            billingEnabled={billingEnabled}
            compact={drawer}
            onNavigate={onNavigate}
            onSignIn={auth ? () => setSigningIn(true) : undefined}
            onSignOut={signOut}
            onResendVerification={resendVerification}
            onDeleteAccount={deleteAccount}
          />
        }
      />
      {signingIn && auth && <AuthDialog auth={auth} onClose={() => setSigningIn(false)} />}
      {account !== undefined && !signingIn && <PractitionerNotice />}
      {notice && (
        <div className="toast" role="alert">
          <p>{notice.text}</p>
          {notice.restorable && (
            <button type="button" className="text-button toast-action" onClick={handleUndoDelete}>
              Undo
            </button>
          )}
          <button type="button" className="icon-button" onClick={dismissNotice} aria-label="Dismiss">
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  )
}

interface WorkspaceProps {
  /** Where chats are saved; null while that is being worked out. */
  library: ChatLibrary | null
  drawer: boolean
  notify: (message: string, restorable?: boolean) => void
  deletedRef: { current: DeletedChat | null }
  restoreSignal: number
  getToken: () => Promise<string | null>
  onComposerFocus?: (() => void) | undefined
  onAnswerSettled: () => void
  onSignIn?: (() => void) | undefined
  onOpenBilling?: (() => void) | undefined
  /** Display name for the personalized empty-chat greeting, if signed in with a name. */
  userName?: string | null
  /** The guest or account profile for the sidebar. */
  account?: ReactNode
}

/** The chats in one library and the open conversation. */
function Workspace({
  library,
  drawer,
  notify: setNotice,
  deletedRef,
  restoreSignal,
  getToken,
  onComposerFocus,
  onAnswerSettled,
  onSignIn,
  onOpenBilling,
  userName,
  account,
}: WorkspaceProps) {
  const [chats, setChats] = useState<ChatSummary[] | null>(null)
  const [reopen] = useState(() => openChat.get())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const composer = useRef<ComposerHandle>(null)

  // Chats answered before there is a library to save to, saved once there is one.
  const unsaved = useRef(new Map<string, Conversation>())
  const save = useCallback(
    (conversation: Conversation) => {
      if (!conversation.messages.length) return
      if (!library) {
        unsaved.current.set(conversation.id, conversation)
        return
      }
      setChats((list) => [
        { id: conversation.id, title: conversation.title, updatedAt: conversation.updatedAt },
        ...(list ?? []).filter((chat) => chat.id !== conversation.id),
      ])
      library
        .save(conversation)
        .catch((error: unknown) => setNotice(`This chat could not be saved. ${errorMessage(error)}`))
    },
    [library, setNotice],
  )
  const chat = useChat({
    onSettled: save,
    getToken,
    onAnswerSettled,
  })
  const { conversation } = chat
  // Ratings are saved through the API for anonymous and verified accounts alike, matching Android.
  const ratingClient = isRatingClient(library) ? library : null
  const feedback = useFeedback(conversation, ratingClient, setNotice)
  const scroller = useFollow(conversation.messages)
  const composerArea = useComposerHeight()
  // The open chat, for callbacks that finish after it may have changed.
  const current = useRef(conversation)
  const chatsRef = useRef(chats)
  useEffect(() => {
    current.current = conversation
    chatsRef.current = chats
  })

  // Load the chat list, reopen the chat last open, and recover any interrupted question.
  useEffect(() => {
    setChats(null)
    if (!library) return
    let active = true
    const saving = [...unsaved.current.values()].map((conversation) =>
      library
        .save(conversation)
        .catch((error: unknown) => setNotice(`This chat could not be saved. ${errorMessage(error)}`)),
    )
    unsaved.current.clear()
    // Listed once those are saved, so the list includes them.
    Promise.all(saving)
      .then(() => library.list())
      .then(
        (list) => active && setChats(list),
        (error: unknown) => {
          if (!active) return
          setChats([])
          setNotice(`Your chats could not be loaded. ${errorMessage(error)}`)
        },
      )
    if (reopen) {
      const pending = pendingAnswer.get()
      library
        .open(reopen)
        .then(
          (saved) => {
            if (!active || current.current.messages.length) return
            const interrupted =
              pending && pending.id === reopen && (!saved || pending.messages.length > saved.messages.length)
                ? pending
                : null
            if (pending && saved && !interrupted && pending.id === saved.id) pendingAnswer.clear(saved.id)
            const toShow = interrupted ?? saved
            if (toShow) chat.open(toShow)
          },
          () => {
            if (!active || current.current.messages.length) return
            if (pending && pending.id === reopen) chat.open(pending)
          },
        )
    }
    return () => {
      active = false
    }
  }, [library, reopen, chat.open, setNotice])

  // Restore a recently deleted chat when the toast's Undo button is clicked.
  const lastRestore = useRef(restoreSignal)
  useEffect(() => {
    if (restoreSignal === lastRestore.current) return
    lastRestore.current = restoreSignal
    const deleted = deletedRef.current
    deletedRef.current = null
    if (!deleted || deleted.library !== library) return
    void deleted.library.save(deleted.chat).then(
      () => {
        const summary: ChatSummary = {
          id: deleted.chat.id,
          title: deleted.chat.title,
          updatedAt: deleted.chat.updatedAt,
        }
        setChats((list) =>
          list ? [...list.filter((item) => item.id !== summary.id), summary].sort((a, b) => b.updatedAt - a.updatedAt) : list,
        )
        if (deleted.open && !current.current.messages.length) chat.open(deleted.chat)
      },
      (error: unknown) => setNotice(`That chat could not be restored. ${errorMessage(error)}`),
    )
  }, [restoreSignal, library, deletedRef, chat.open, setNotice])

  // An empty chat leaves the remembered one alone: it may be a workspace that has not loaded yet.
  useEffect(() => {
    if (conversation.messages.length) openChat.set(conversation.id)
  }, [conversation.id, conversation.messages.length])

  const focusComposer = () => composer.current?.focus()

  const startNew = () => {
    openChat.set(null)
    pendingAnswer.clear(current.current.id)
    chat.open(newConversation())
    setSidebarOpen(false)
    focusComposer()
  }

  const openSaved = async (id: string) => {
    setSidebarOpen(false)
    if (!library || id === conversation.id) return
    try {
      const saved = await library.open(id)
      if (!saved) {
        setChats((list) => list?.filter((item) => item.id !== id) ?? null)
        setNotice('That chat no longer exists.')
        return
      }
      chat.open(saved)
    } catch (error) {
      setNotice(`That chat could not be opened. ${errorMessage(error)}`)
    }
  }

  const remove = async (id: string) => {
    if (!library) return
    const previousUpdatedAt = chatsRef.current?.find((item) => item.id === id)?.updatedAt ?? 0
    try {
      const opened = await library.open(id)
      const snapshot =
        opened && opened.updatedAt === 0 && previousUpdatedAt > 0
          ? { ...opened, updatedAt: previousUpdatedAt }
          : opened
      await library.remove(id)
      const wasOpen = id === current.current.id
      deletedRef.current = snapshot ? { chat: snapshot, library, open: wasOpen } : null
      setChats((list) => list?.filter((item) => item.id !== id) ?? null)
      if (snapshot) setNotice('Chat deleted', true)
      if (wasOpen) startNew()
      else pendingAnswer.clear(id)
    } catch (error) {
      setNotice(`That chat could not be deleted. ${errorMessage(error)}`)
    }
  }

  const sidebarShown = sidebarOpen && drawer

  useEffect(() => {
    if (!sidebarShown) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebarShown])

  return (
    <div className="app" data-sidebar={sidebarShown ? 'open' : undefined}>
      <div className="sidebar-slot" inert={drawer && !sidebarOpen}>
        <Sidebar
          chats={chats}
          activeId={conversation.id}
          drawer={drawer}
          onNew={startNew}
          onOpen={openSaved}
          onDelete={remove}
          onClose={() => setSidebarOpen(false)}
          footer={account}
        />
      </div>
      {sidebarShown && <div className="scrim scrim-sidebar" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      <main className="main" inert={sidebarShown}>
        <header className="topbar">
          <button
            type="button"
            className="icon-button topbar-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chats"
          >
            <MenuIcon />
          </button>
          <div className="topbar-heading">
            <p className="topbar-title">{conversation.title || 'New chat'}</p>
            <span className="topbar-model" aria-label={`Model: ${MODEL_NAME}`}>
              {MODEL_NAME}
            </span>
          </div>
          {drawer && conversation.messages.length > 0 && (
            <button
              type="button"
              className="icon-button topbar-new"
              onClick={startNew}
              aria-label="New chat"
              title="New chat"
            >
              <NewChatIcon />
            </button>
          )}
        </header>

        <div className="scroller" ref={scroller}>
          <div className="reading">
            {conversation.messages.length ? (
              <Thread
                key={conversation.id}
                messages={conversation.messages}
                onRetry={chat.retry}
                ratings={feedback.ratings}
                onRate={ratingClient ? feedback.rate : undefined}
                onNote={ratingClient ? feedback.note : undefined}
                onSignIn={onSignIn}
                onOpenBilling={onOpenBilling}
              />
            ) : (
              <Welcome key={conversation.id} name={userName} />
            )}
          </div>
        </div>

        <footer ref={composerArea} className="composer-area">
          <div className="reading">
            <Composer
              ref={composer}
              draft={draft}
              onDraftChange={setDraft}
              mode={chat.mode}
              onModeChange={chat.setMode}
              compact={drawer}
              busy={chat.busy}
              onAsk={chat.ask}
              onStop={chat.stop}
              onFocus={onComposerFocus}
            />
          </div>
        </footer>
      </main>
    </div>
  )
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false)
  useEffect(() => {
    const list = window.matchMedia?.(query)
    if (!list) return
    const update = () => setMatches(list.matches)
    update()
    list.addEventListener('change', update)
    return () => list.removeEventListener('change', update)
  }, [query])
  return matches
}

/**
 * Keep a scroll container at its end as messages stream in, unless the reader has scrolled up.
 * A new question, or another chat, always scrolls to the end.
 */
function useFollow(messages: readonly Message[]) {
  const ref = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const last = messages.at(-1)
  const questions = messages.filter((message) => message.role === 'user').length

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const onScroll = () => {
      pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
    }
    element.addEventListener('scroll', onScroll, { passive: true })
    return () => element.removeEventListener('scroll', onScroll)
  }, [])

  useLayoutEffect(() => {
    pinned.current = true
  }, [questions])

  useLayoutEffect(() => {
    const element = ref.current
    if (element && pinned.current) element.scrollTop = element.scrollHeight
  }, [messages.length, last?.content, last?.status, last?.progress])

  return ref
}

/** Keep `--composer-height` in step with the composer, so toasts sit just above it. */
function useComposerHeight() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => document.documentElement.style.setProperty('--composer-height', `${element.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return ref
}
