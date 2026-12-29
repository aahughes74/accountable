import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import html from '../../index.html?raw'
import { useTheme } from './theme'

const root = document.documentElement

/** A stand-in for local storage, since test tools and Node differ in how they provide it */
function storage(saved: Record<string, string> = {}) {
  return {
    getItem: (key: string) => saved[key] ?? null,
    setItem: (key: string, value: string) => {
      saved[key] = value
    },
  }
}

const broken = {
  getItem: () => {
    throw new Error('Storage is off')
  },
  setItem: () => {
    throw new Error('Storage is off')
  },
}

/** A device whose light or dark setting a test can change */
function device(dark = false) {
  const followers = new Set<() => void>()
  const state = {
    matches: dark,
    addEventListener: (_: string, follow: () => void) => followers.add(follow),
    removeEventListener: (_: string, follow: () => void) => followers.delete(follow),
  }
  vi.stubGlobal('matchMedia', () => state)
  return (next: boolean) => {
    state.matches = next
    followers.forEach((follow) => follow())
  }
}

/** Runs the script in index.html, which is the one without a src */
function load() {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]
  new Function(script)()
}

beforeEach(() => {
  vi.stubGlobal('localStorage', storage())
  device()
})

afterEach(() => {
  cleanup()
  delete root.dataset.theme
  delete root.dataset.choice
  root.removeAttribute('style')
  vi.unstubAllGlobals()
})

const theme = () => renderHook(useTheme).result

describe('on load', () => {
  test.each([
    ['nothing is saved', {}],
    ['the saved value is not recognized', { 'accountable-theme': 'purple' }],
    ['light is saved', { 'accountable-theme': 'light' }],
  ])('is light when %s, even on a dark device', (_, saved) => {
    device(true)
    vi.stubGlobal('localStorage', storage(saved))
    load()
    expect(root.dataset.theme).toBeUndefined()
    expect(root.style.colorScheme).toBe('')
    expect(theme().current).toMatchObject({ theme: 'light', choice: 'light' })
  })

  test.each([
    ['dark', false, 'dark'],
    ['system', true, 'dark'],
    ['system', false, 'light'],
  ])('with %s saved and a dark device %s, is %s', (saved, dark, expected) => {
    device(dark)
    vi.stubGlobal('localStorage', storage({ 'accountable-theme': saved }))
    load()
    expect(root.style.colorScheme).toBe(expected === 'dark' ? 'dark' : '')
    expect(theme().current).toMatchObject({ theme: expected, choice: saved })
  })

  test('stays light, without failing, when storage throws', () => {
    vi.stubGlobal('localStorage', broken)
    expect(load).not.toThrow()
    expect(root.dataset.theme).toBeUndefined()
  })
})

describe('choosing', () => {
  test('sets the theme and keeps the choice', () => {
    const result = theme()

    act(() => result.current.choose('dark'))
    expect(result.current.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')

    act(() => result.current.choose('light'))
    expect(result.current.theme).toBe('light')
    expect(root.dataset.theme).toBeUndefined()
    expect(localStorage.getItem('accountable-theme')).toBe('light')
  })

  test('system follows the device as it changes, and the others do not', () => {
    const change = device(false)
    const result = theme()

    act(() => result.current.choose('system'))
    expect(result.current.theme).toBe('light')
    act(() => change(true))
    expect(result.current).toMatchObject({ theme: 'dark', choice: 'system' })

    act(() => result.current.choose('light'))
    act(() => change(false))
    act(() => change(true))
    expect(result.current.theme).toBe('light')
  })

  test('still works when storage throws', () => {
    vi.stubGlobal('localStorage', broken)
    const result = theme()
    act(() => result.current.choose('dark'))
    expect(result.current.theme).toBe('dark')
  })
})
