import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { useRoute } from '@/lib/router'
import { useTheme } from '@/lib/theme'
import { BillingPage } from '@/pages/BillingPage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { TermsPage } from '@/pages/TermsPage'
import ChatApp from '@/web/App.tsx'

export function App() {
  const { route, navigate } = useRoute()
  const { resolvedTheme, toggleTheme } = useTheme()

  if (route === '/') {
    return <ChatApp onNavigate={navigate} />
  }

  return (
    <>
      <SiteHeader onNavigate={navigate} theme={resolvedTheme} onToggleTheme={toggleTheme} />

      {route === '/billing' ? (
        <BillingPage onNavigate={navigate} />
      ) : route === '/privacy' ? (
        <PrivacyPage />
      ) : (
        <TermsPage onNavigate={navigate} />
      )}

      <SiteFooter onNavigate={navigate} />
    </>
  )
}
