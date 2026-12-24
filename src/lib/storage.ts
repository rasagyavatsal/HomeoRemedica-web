/** Read `key` from `storage`, migrating once from `legacyKey` if `key` is absent. */
export function readMigratedStorage(
  storage: Storage | undefined,
  key: string,
  legacyKey: string,
): string | null {
  if (!storage) return null
  try {
    const current = storage.getItem(key)
    if (current !== null) return current
    const legacy = storage.getItem(legacyKey)
    if (legacy === null) return null
    try {
      storage.setItem(key, legacy)
      storage.removeItem(legacyKey)
    } catch {
      // Keep reading the legacy value if persisting the migrated key fails (for example, quota).
    }
    return legacy
  } catch {
    return null
  }
}

/** Write or clear `key` in `storage` and remove any remaining `legacyKey`. */
export function writeStorage(
  storage: Storage | undefined,
  key: string,
  value: string | null,
  legacyKey?: string,
): void {
  if (!storage) return
  if (value === null) storage.removeItem(key)
  else storage.setItem(key, value)
  if (legacyKey) storage.removeItem(legacyKey)
}
