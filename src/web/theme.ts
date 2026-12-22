export {
  type ResolvedTheme,
  type ThemeChoice as Theme,
  THEME_CHOICES as THEMES,
  THEME_STORAGE_KEY,
  applyTheme,
  savedThemeChoice as savedTheme,
} from '@/lib/theme'
import { type ThemeChoice, useTheme as useSharedTheme } from '@/lib/theme'

export function useTheme(): [ThemeChoice, () => void, (next: ThemeChoice) => void] {
  const { theme, cycleTheme, setTheme } = useSharedTheme()
  return [theme, cycleTheme, setTheme]
}
