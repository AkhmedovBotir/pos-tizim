import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'

export type Theme = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

interface ThemeContextType {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const THEME_STORAGE_KEY = 'pos_store_theme'

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    if (typeof window === 'undefined') return 'light'
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light'
  })

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => {
    if (typeof window === 'undefined') return 'light'
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as Theme | null
    if (saved === 'dark') return 'dark'
    if (saved === 'light') return 'light'
    return getSystemTheme()
  })

  useEffect(() => {
    const root = document.documentElement
    const currentResolved = theme === 'system' ? getSystemTheme() : theme
    setResolvedTheme(currentResolved)

    if (currentResolved === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }

    // 1. Update meta theme-color for web / mobile browser
    const metaThemeColor = document.querySelector('meta[name="theme-color"]')
    const targetColor = currentResolved === 'dark' ? '#0f172a' : '#ffffff'
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', targetColor)
    }

    // 2. Update Capacitor Status Bar on mobile
    if (Capacitor.isNativePlatform()) {
      try {
        if (currentResolved === 'dark') {
          // Dark theme: Dark status bar background with white icons
          StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
          if (Capacitor.getPlatform() === 'android') {
            StatusBar.setBackgroundColor({ color: '#0f172a' }).catch(() => {})
          }
        } else {
          // Light theme: Light status bar background with dark icons
          StatusBar.setStyle({ style: Style.Light }).catch(() => {})
          if (Capacitor.getPlatform() === 'android') {
            StatusBar.setBackgroundColor({ color: '#ffffff' }).catch(() => {})
          }
        }
      } catch {
        // Ignore if not supported
      }
    }
  }, [theme])

  // Listen to system changes if theme === 'system'
  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent) => {
      const nextResolved = e.matches ? 'dark' : 'light'
      setResolvedTheme(nextResolved)
      const root = document.documentElement
      if (nextResolved === 'dark') {
        root.classList.add('dark')
      } else {
        root.classList.remove('dark')
      }
      const metaThemeColor = document.querySelector('meta[name="theme-color"]')
      const targetColor = nextResolved === 'dark' ? '#0f172a' : '#ffffff'
      if (metaThemeColor) metaThemeColor.setAttribute('content', targetColor)
      if (Capacitor.isNativePlatform()) {
        StatusBar.setStyle({ style: nextResolved === 'dark' ? Style.Dark : Style.Light }).catch(() => {})
        if (Capacitor.getPlatform() === 'android') {
          StatusBar.setBackgroundColor({ color: targetColor }).catch(() => {})
        }
      }
    }
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [theme])

  const setTheme = (nextTheme: Theme) => {
    setThemeState(nextTheme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
    } catch {
      // Ignore
    }
  }

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedTheme, toggleTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? "Yorug' rejimga o'tish" : "Tungi (Dark) rejimga o'tish"}
      aria-label="Mavzuni almashtirish"
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${className}`}
    >
      {isDark ? (
        <Sun size={17} className="text-amber-400 transition-transform rotate-0" />
      ) : (
        <Moon size={17} className="text-slate-700 transition-transform rotate-0" />
      )}
    </button>
  )
}

