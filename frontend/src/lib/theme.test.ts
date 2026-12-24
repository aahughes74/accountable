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

/** Runs the script in index.html, which is the one without a src */
function load() {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]
  new Function(script)()
}

beforeEach(() => vi.stubGlobal('localStorage', storage()))

afterEach(() => {
  cleanup()
  delete root.dataset.theme
  root.removeAttribute('style')
  vi.unstubAllGlobals()
})

describe('on load', () => {
  test.each([
    ['nothing is saved', {}],
    ['the saved value is not recognized', { 'accountable-theme': 'purple' }],
    ['light is saved', { 'accountable-theme': 'light' }],
  ])('is light when %s', (_, saved) => {
    vi.stubGlobal('localStorage', storage(saved))
    load()
    expect(root.dataset.theme).toBeUndefined()
    expect(root.style.colorScheme).toBe('')
    expect(renderHook(useTheme).result.current.theme).toBe('light')
  })

  test('applies a saved dark choice', () => {
    vi.stubGlobal('localStorage', storage({ 'accountable-theme': 'dark' }))
    load()
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
    expect(renderHook(useTheme).result.current.theme).toBe('dark')
  })

  test('stays light, without failing, when storage throws', () => {
    vi.stubGlobal('localStorage', broken)
    expect(load).not.toThrow()
    expect(root.dataset.theme).toBeUndefined()
  })
})

describe('switching', () => {
  test('sets the mode and saves it, and switching back removes it', () => {
    const { result } = renderHook(useTheme)

    act(() => result.current.toggle())
    expect(result.current.theme).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
    expect(localStorage.getItem('accountable-theme')).toBe('dark')

    act(() => result.current.toggle())
    expect(result.current.theme).toBe('light')
    expect(root.dataset.theme).toBeUndefined()
    expect(root.style.colorScheme).toBe('')
    expect(localStorage.getItem('accountable-theme')).toBe('light')
  })

  test('still works when storage throws', () => {
    vi.stubGlobal('localStorage', broken)
    const { result } = renderHook(useTheme)
    act(() => result.current.toggle())
    expect(result.current.theme).toBe('dark')
    expect(root.dataset.theme).toBe('dark')
  })
})
