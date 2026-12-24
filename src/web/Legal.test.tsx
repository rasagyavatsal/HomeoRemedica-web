import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PrivacyPage } from '@/pages/PrivacyPage'
import { TermsPage } from '@/pages/TermsPage'
import { LegalLinks } from './Legal.tsx'

describe('legal pages', () => {
  it('renders inline LegalLinks to /terms and /privacy', () => {
    render(<LegalLinks />)
    expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
  })

  it('shows the privacy policy with HomoeoLM-1 and Dodo Payments billing disclosure', () => {
    render(<PrivacyPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
    expect(screen.getByText(/operated by Rasagya Vatsal, Mandi, Himachal Pradesh/)).toBeInTheDocument()
    expect(screen.getAllByText(/Dodo Payments/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/HomoeoLM-1/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'rasagyavatsal16@gmail.com' })[0]).toHaveAttribute(
      'href',
      'mailto:rasagyavatsal16@gmail.com',
    )
  })

  it('shows the terms of use with billing terms and link to privacy policy', () => {
    render(<TermsPage onNavigate={() => {}} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeInTheDocument()
    expect(screen.getByText(/Courts in Mandi, Himachal Pradesh have exclusive jurisdiction/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: 'homoeolm-app.web.app/billing' })).toHaveAttribute('href', '/billing')
  })
})
