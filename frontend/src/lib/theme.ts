// The light or dark mode. The script in index.html sets it before anything is drawn.
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** The same key as in index.html */
const KEY = 'accountable-theme'

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const current = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function change(theme: Theme) {
  const root = document.documentElement
  if (theme === 'dark') {
    root.dataset.theme = 'dark'
    // For the browser's own controls, such as date pickers and scrollbars
    root.style.colorScheme = 'dark'
  } else {
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  }
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Storage can be turned off. The mode still changes, and lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener())
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current)
  return { theme, toggle: () => change(theme === 'dark' ? 'light' : 'dark') }
}
