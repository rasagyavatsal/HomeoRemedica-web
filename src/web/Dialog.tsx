import { type ReactNode, useEffect, useId, useRef } from 'react'

import { CloseIcon } from './icons.tsx'

interface DialogProps {
  title: string
  description?: ReactNode
  /** When omitted, the dialog is mandatory and cannot be closed via button, backdrop, or Escape. */
  onClose?: (() => void) | undefined
  children: ReactNode
}

/** A modal dialog, open while it is rendered. */
export function Dialog({ title, description, onClose, children }: DialogProps) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!element.open) element.showModal()
    // Opening focuses the first control, the close button; React's autoFocus ran before the dialog could take focus.
    element.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    // Escape closes the dialog natively; block it when mandatory, otherwise report it to the parent.
    const onCancel = (event: Event) => {
      event.preventDefault()
      close.current?.()
    }
    // Chromium's CloseWatcher can force-close after rapid Escape presses; re-open mandatory dialogs cleanly.
    const onNativeClose = () => {
      if (!close.current && element.isConnected && !element.open) {
        element.dataset.reopened = ''
        element.showModal()
      }
    }
    element.addEventListener('cancel', onCancel)
    element.addEventListener('close', onNativeClose)
    return () => {
      element.removeEventListener('cancel', onCancel)
      element.removeEventListener('close', onNativeClose)
      if (element.open) element.close()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className="dialog"
      data-mandatory={onClose ? undefined : ''}
      aria-labelledby={titleId}
      onClick={(event) => {
        if (onClose && event.target === event.currentTarget) onClose()
      }}
    >
      <div className="dialog-body">
        <header className="dialog-header">
          <h2 id={titleId}>{title}</h2>
          {onClose && (
            <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
              <CloseIcon />
            </button>
          )}
        </header>
        {description && <p className="dialog-description">{description}</p>}
        {children}
      </div>
    </dialog>
  )
}
