import { beforeEach, describe, expect, it, vi } from 'vitest'

import { readMigratedStorage, writeStorage } from './storage.ts'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('storage key migration', () => {
  it('migrates a legacy value once and removes the legacy key', () => {
    localStorage.setItem('homeoremedica.theme', 'dark')

    expect(readMigratedStorage(localStorage, 'HomeoRemedica.theme', 'homeoremedica.theme')).toBe('dark')
    expect(localStorage.getItem('HomeoRemedica.theme')).toBe('dark')
    expect(localStorage.getItem('homeoremedica.theme')).toBeNull()
  })

  it('prefers the new key when both exist', () => {
    localStorage.setItem('homeoremedica.theme', 'dark')
    localStorage.setItem('HomeoRemedica.theme', 'light')

    expect(readMigratedStorage(localStorage, 'HomeoRemedica.theme', 'homeoremedica.theme')).toBe('light')
  })

  it('keeps the legacy value intact when writing the migrated key fails', () => {
    localStorage.setItem('homeoremedica.library.v1', '[{"id":"a"}]')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    expect(readMigratedStorage(localStorage, 'HomeoRemedica.library.v1', 'homeoremedica.library.v1')).toBe('[{"id":"a"}]')
    expect(localStorage.getItem('homeoremedica.library.v1')).toBe('[{"id":"a"}]')
  })

  it('writes and clears while cleaning up any legacy key', () => {
    sessionStorage.setItem('homeoremedica.pendingMerge', 'old')
    writeStorage(sessionStorage, 'HomeoRemedica.pendingMerge', 'new', 'homeoremedica.pendingMerge')
    expect(sessionStorage.getItem('HomeoRemedica.pendingMerge')).toBe('new')
    expect(sessionStorage.getItem('homeoremedica.pendingMerge')).toBeNull()

    sessionStorage.setItem('homeoremedica.pendingMerge', 'stale')
    writeStorage(sessionStorage, 'HomeoRemedica.pendingMerge', null, 'homeoremedica.pendingMerge')
    expect(sessionStorage.getItem('HomeoRemedica.pendingMerge')).toBeNull()
    expect(sessionStorage.getItem('homeoremedica.pendingMerge')).toBeNull()
  })
})
