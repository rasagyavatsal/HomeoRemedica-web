import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { useRoute } from '@/lib/router'
import { useTheme } from '@/lib/theme'
import { BillingPage } from '@/pages/BillingPage'
import { LandingPage } from '@/pages/LandingPage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { TermsPage } from '@/pages/TermsPage'

export function App() {
  const { route, navigate } = useRoute()
  const { theme, toggleTheme } = useTheme()

  return (
    <>
      <SiteHeader onNavigate={navigate} theme={theme} onToggleTheme={toggleTheme} />

      {route === '/billing' ? (
        <BillingPage />
      ) : route === '/privacy' ? (
        <PrivacyPage />
      ) : route === '/terms' ? (
        <TermsPage onNavigate={navigate} />
      ) : (
        <LandingPage />
      )}

      <SiteFooter onNavigate={navigate} />
    </>
  )
}
