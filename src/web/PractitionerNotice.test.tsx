import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { NOTICE_KEY, PractitionerNotice } from './PractitionerNotice.tsx'

beforeEach(() => {
  localStorage.clear()
})

describe('historical reference notice', () => {
  it('shows on the first visit and stays away once acknowledged', async () => {
    const { unmount } = render(<PractitionerNotice />)
    const notice = screen.getByRole('dialog', { name: 'Historical reference only' })
    expect(notice).toHaveTextContent('educational reference tool')
    expect(notice).toHaveTextContent('Do not enter personal or private health information')
    expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('button', { name: 'I understand' })).toHaveFocus()

    await userEvent.click(screen.getByRole('button', { name: 'I understand' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem(NOTICE_KEY)).not.toBeNull()

    unmount()
    render(<PractitionerNotice />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('counts closing it as acknowledging it', async () => {
    render(<PractitionerNotice />)
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem(NOTICE_KEY)).not.toBeNull()
  })
})
