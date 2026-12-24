import { useState } from 'react'

import { readMigratedStorage, writeStorage } from '@/lib/storage'
import { Dialog } from './Dialog.tsx'
import { LegalLinks } from './Legal.tsx'

export const NOTICE_KEY = 'HomeoRemedica.practitioner-notice'
const LEGACY_NOTICE_KEY = 'homeoremedica.practitioner-notice'

function acknowledged(): boolean {
  try {
    return readMigratedStorage(localStorage, NOTICE_KEY, LEGACY_NOTICE_KEY) !== null
  } catch {
    return false
  }
}

/** Historical reference disclaimer, shown until this browser has acknowledged it. */
export function PractitionerNotice() {
  const [open, setOpen] = useState(() => !acknowledged())
  if (!open) return null

  const acknowledge = () => {
    try {
      writeStorage(localStorage, NOTICE_KEY, new Date().toISOString(), LEGACY_NOTICE_KEY)
    } catch {
      // Not remembering only costs the notice showing again on the next visit.
    }
    setOpen(false)
  }

  return (
    <Dialog title="Historical reference only" onClose={acknowledge}>
      <p>
        HomeoRemedica is a reference tool for classical homeopathic texts. It is not intended for self-treatment or
        medical advice.
      </p>
      <p>
        Do not enter personal details, such as names, contact details, ID numbers or anything else that identifies
        anyone. Ask questions in general terms.
      </p>
      <p>
        By using HomeoRemedica, you agree to the <LegalLinks />.
      </p>
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={acknowledge} data-autofocus>
          I understand
        </button>
      </div>
    </Dialog>
  )
}
