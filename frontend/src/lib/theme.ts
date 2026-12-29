// The theme: the person's choice, and the light or dark it comes to (M1 to M5). The script in
// index.html sets both before anything is drawn.
import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
export type Choice = Theme | 'system'

/** The same key as in index.html */
const KEY = 'accountable-theme'
const DEVICE_DARK = '(prefers-color-scheme: dark)'

const listeners = new Set<() => void>()

const current = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const chosen = () => (document.documentElement.dataset.choice as Choice | undefined) ?? 'light'

function apply(choice: Choice) {
  const root = document.documentElement
  root.dataset.choice = choice
  if (choice === 'dark' || (choice === 'system' && window.matchMedia(DEVICE_DARK).matches)) {
    root.dataset.theme = 'dark'
    // For the browser's own controls, such as date pickers and scrollbars
    root.style.colorScheme = 'dark'
  } else {
    delete root.dataset.theme
    root.style.removeProperty('color-scheme')
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const device = window.matchMedia(DEVICE_DARK)
  const follow = () => {
    if (chosen() === 'system') apply('system')
  }
  device.addEventListener('change', follow)
  return () => {
    listeners.delete(listener)
    device.removeEventListener('change', follow)
  }
}

function choose(choice: Choice) {
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    // Storage can be turned off. The theme still changes, and lasts until the page is reloaded.
  }
  apply(choice)
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current)
  const choice = useSyncExternalStore(subscribe, chosen)
  return { theme, choice, choose }
}
