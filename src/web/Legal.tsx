/** Shared legal links used inside dialogs (opened in a new tab so open chats stay put). */

export function LegalLinks() {
  return (
    <>
      <a href="/terms" target="_blank" rel="noopener">
        Terms of Use
      </a>{' '}
      and{' '}
      <a href="/privacy" target="_blank" rel="noopener">
        Privacy Policy
      </a>
    </>
  )
}
