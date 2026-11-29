import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/shared/auth/AuthContext'
import {
  POS_MODULES,
  normalizeHotkeyEvent,
  getModuleHotkey,
  isHotkeyMatch,
  BROWSER_RESERVED_HOTKEYS,
  cleanHotkey,
} from '@/shared/lib/posModules'

export type HotkeyToast = {
  id: number
  type: 'success' | 'blocked'
  title: string
  message: string
}

export function useModuleHotkeys() {
  const navigate = useNavigate()
  const { moduleHotkeys, hasModule } = useAuth()
  const [toast, setToast] = useState<HotkeyToast | null>(null)
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false)

  const showToast = useCallback((type: 'success' | 'blocked', title: string, message: string) => {
    const id = Date.now()
    setToast({ id, type, title, message })
    const timer = setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur))
    }, 2800)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable)

      // Allow opening cheatsheet via Shift + ? (or Alt + /)
      if (e.key === '?' && !isInput) {
        e.preventDefault()
        setCheatSheetOpen((prev) => !prev)
        return
      }

      if (e.key === 'Escape' && cheatSheetOpen) {
        setCheatSheetOpen(false)
        return
      }

      // Brauzer rezerv (F5 refresh, Ctrl+R, F11 fullscreen) — hech qachon ushlama
      const pressed = cleanHotkey(normalizeHotkeyEvent(e) || '')
      if (pressed && BROWSER_RESERVED_HOTKEYS.has(pressed)) {
        return
      }

      // Find matching module via layout-independent matcher
      const matchedMod = POS_MODULES.find((m) => {
        const assigned = getModuleHotkey(m.id, moduleHotkeys)
        if (!assigned) return false
        if (BROWSER_RESERVED_HOTKEYS.has(cleanHotkey(assigned))) return false
        return isHotkeyMatch(assigned, e)
      })

      if (!matchedMod) return

      const assignedKey = getModuleHotkey(matchedMod.id, moduleHotkeys) || normalizeHotkeyEvent(e) || 'Tugma'

      // If user is typing normal letters/digits inside an input without Alt/Ctrl/F-key, ignore
      const isFunctionKey = /^F(1[0-2]|[1-9])$/i.test(e.key) || /^F(1[0-2]|[1-9])$/i.test(e.code)
      const hasModifier = e.altKey || e.ctrlKey
      if (isInput && !isFunctionKey && !hasModifier) {
        return
      }

      e.preventDefault()
      e.stopPropagation()

      const permitted = hasModule(matchedMod.id)
      if (permitted) {
        navigate(matchedMod.path)
        showToast('success', `[${assignedKey}] ${matchedMod.name}`, 'Modulga o‘tildi')
      } else {
        showToast(
          'blocked',
          `[${assignedKey}] ${matchedMod.name}`,
          'Ushbu modulga sizda ruxsat yo‘q! Administratorga murojaat qiling.',
        )
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [moduleHotkeys, hasModule, navigate, showToast, cheatSheetOpen])

  return {
    toast,
    setToast,
    cheatSheetOpen,
    setCheatSheetOpen,
  }
}
