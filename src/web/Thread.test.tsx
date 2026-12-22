import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Thread } from './Thread.tsx'

const noop = () => {}

function renderQuestion(content: string) {
  render(<Thread messages={[{ id: 1, role: 'user', content }]} onRetry={noop} />)
}

afterEach(() => vi.restoreAllMocks())

describe('question', () => {
  it('folds a question too long for eight lines and opens it on a click', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(120)
    renderQuestion('A long case.')

    const toggle = screen.getByRole('button', { name: 'Expand question' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(screen.getByRole('heading', { name: 'A long case.' }))
    expect(screen.getByRole('button', { name: 'Collapse question' })).toHaveAttribute('aria-expanded', 'true')

    await userEvent.click(screen.getByRole('button', { name: 'Collapse question' }))
    expect(screen.getByRole('button', { name: 'Expand question' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('leaves a short question as it is', () => {
    renderQuestion('What is Pulsatilla like?')
    expect(screen.getByRole('heading', { name: 'What is Pulsatilla like?' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Expand question' })).not.toBeInTheDocument()
  })
})

describe('reply states', () => {
  it('shows server progress stage or Thinking… fallback while streaming', () => {
    const { rerender } = render(
      <Thread messages={[{ id: 1, role: 'assistant', content: '', status: 'streaming' }]} onRetry={noop} />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Thinking…')

    rerender(
      <Thread
        messages={[{ id: 1, role: 'assistant', content: '', status: 'streaming', progress: 'Narrowing differential…' }]}
        onRetry={noop}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Narrowing differential…')
  })

  it('renders GFM tables and Copy/Report actions without citation buttons', async () => {
    render(
      <Thread
        messages={[
          { id: 0, role: 'user', content: 'Compare Bryonia and Rhus tox' },
          {
            id: 1,
            role: 'assistant',
            content: '| Remedy | Aggravation |\n| --- | --- |\n| Bryonia | Motion [1] |\n| Rhus tox | Rest |',
          },
        ]}
        onRetry={noop}
      />,
    )

    expect(await screen.findByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Remedy' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Source 1' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy answer' })).toBeInTheDocument()
    const report = screen.getByRole('link', { name: 'Report answer' })
    expect(report.getAttribute('href')).toContain('mailto:vatsalrasagya1@gmail.com?')
  })

  it('drops unsafe links as plain text instead of styling them as clickable links', async () => {
    render(
      <Thread
        messages={[
          { id: 0, role: 'user', content: 'Test' },
          { id: 1, role: 'assistant', content: 'Try [bad link](javascript:alert(1)) or [safe](https://example.com).' },
        ]}
        onRetry={noop}
      />,
    )

    expect(await screen.findByRole('link', { name: 'safe' })).toHaveAttribute('href', 'https://example.com')
    expect(screen.getByText(/bad link/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'bad link' })).not.toBeInTheDocument()
  })

  it('shows stopped placeholders with and without partial content', () => {
    const { rerender } = render(
      <Thread messages={[{ id: 1, role: 'assistant', content: '', status: 'stopped' }]} onRetry={noop} />,
    )
    expect(screen.getByText('Stopped.')).toBeInTheDocument()

    rerender(
      <Thread
        messages={[
          { id: 0, role: 'user', content: 'Q?' },
          { id: 1, role: 'assistant', content: 'Partial answer.', status: 'stopped' },
        ]}
        onRetry={noop}
      />,
    )
    expect(screen.getByText('Stopped before the answer finished.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy answer' })).toBeInTheDocument()
  })

  it('hides Try again for non-retryable errors and shows View plans / Sign in', () => {
    const onOpenBilling = vi.fn()
    const onSignIn = vi.fn()
    const { rerender } = render(
      <Thread
        messages={[
          { id: 0, role: 'user', content: 'Q?' },
          { id: 1, role: 'assistant', content: '', status: 'error', error: 'Quota exceeded.', retryable: false, errorStatus: 402 },
        ]}
        onRetry={noop}
        onOpenBilling={onOpenBilling}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View plans' })).toHaveAttribute('href', '/billing')

    rerender(
      <Thread
        messages={[
          { id: 0, role: 'user', content: 'Q?' },
          { id: 1, role: 'assistant', content: '', status: 'error', error: 'Please sign in.', retryable: false, errorStatus: 401 },
        ]}
        onRetry={noop}
        onSignIn={onSignIn}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  })
})
