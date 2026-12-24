import { useCallback, useEffect, useState } from 'react'

export type RoutePath = '/' | '/billing' | '/privacy' | '/terms'

export function normalizeRoute(pathname: string): RoutePath {
  const cleaned = pathname.replace(/\/+/g, '/').replace(/\/+$/, '') || '/'
  if (cleaned === '/billing') return '/billing'
  if (cleaned === '/privacy') return '/privacy'
  if (cleaned === '/terms') return '/terms'
  return '/'
}

const ROUTE_META: Record<RoutePath, { title: string; description: string; canonical: string }> = {
  '/': {
    title: 'HomeoRemedica — Classical Homeopathy Reference',
    description:
      'An AI reference tool for exploring classical homeopathic books, materia medica, and repertories.',
    canonical: 'https://homeoremedica.com',
  },
  '/billing': {
    title: 'Plans & Billing · HomeoRemedica',
    description: 'Manage your HomeoRemedica Free or Pro subscription.',
    canonical: 'https://homeoremedica.com/billing',
  },
  '/privacy': {
    title: 'Privacy Policy · HomeoRemedica',
    description: 'Privacy Policy for HomeoRemedica.',
    canonical: 'https://homeoremedica.com/privacy',
  },
  '/terms': {
    title: 'Terms of Use · HomeoRemedica',
    description: 'Terms of Use for HomeoRemedica.',
    canonical: 'https://homeoremedica.com/terms',
  },
}

export function useRoute() {
  const [route, setRoute] = useState<RoutePath>(() => normalizeRoute(window.location.pathname))

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname))
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const meta = ROUTE_META[route]
    document.title = meta.title
    const desc = document.querySelector('meta[name="description"]')
    if (desc) desc.setAttribute('content', meta.description)
    const canonical = document.querySelector('link[rel="canonical"]')
    if (canonical) canonical.setAttribute('href', meta.canonical)
    const ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) ogTitle.setAttribute('content', meta.title)
    const ogDesc = document.querySelector('meta[property="og:description"]')
    if (ogDesc) ogDesc.setAttribute('content', meta.description)
    const ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl) ogUrl.setAttribute('content', meta.canonical)
  }, [route])

  const navigate = useCallback((to: RoutePath) => {
    if (normalizeRoute(window.location.pathname) === to) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    window.history.pushState({}, '', to)
    setRoute(to)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  return { route, navigate }
}
