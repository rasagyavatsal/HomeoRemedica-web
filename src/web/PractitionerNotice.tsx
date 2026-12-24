import { useState } from 'react'

import { Dialog } from './Dialog.tsx'
import { LegalLinks } from './Legal.tsx'

export const NOTICE_KEY = 'homeoremedica.practitioner-notice'

function acknowledged(): boolean {
  try {
    return localStorage.getItem(NOTICE_KEY) !== null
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
      localStorage.setItem(NOTICE_KEY, new Date().toISOString())
    } catch {
      // Not remembering only costs the notice showing again on the next visit.
    }
    setOpen(false)
  }

  return (
    <Dialog title="Historical reference only" onClose={acknowledge}>
      <p>
        HomeoRemedica is an educational reference tool for exploring classical homeopathic literature. It does not
        provide medical advice, diagnosis, or treatment, and is not for self-treatment.
      </p>
      <p>
        Do not enter personal or private health information, such as names, contact details, ID numbers, or medical
        records. Ask questions in general reference terms.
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
