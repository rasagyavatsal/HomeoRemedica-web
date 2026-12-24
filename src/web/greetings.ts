// The empty chat's greeting, by the part of the day on the device's clock. The Android app uses the same rule.

/** Extract a concise display name for the greeting, avoiding stopping after an honorific like "Dr.". */
export function greetingName(name?: string | null): string | null {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? []
  if (parts.length === 0) return null
  if (parts.length >= 2 && parts[0]!.endsWith('.')) return `${parts[0]} ${parts[1]}`
  return parts[0]!
}

/** The time-of-day salutation for `hour` (0 to 23): morning from 5, afternoon from 12, evening from 17. */
export function salutationAt(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Greeting for `now`, personalized with the reader's name when available. */
export function greeting(now = new Date(), name?: string | null): string {
  const salutation = salutationAt(now.getHours())
  const shortName = greetingName(name)
  return shortName ? `${salutation}, ${shortName}` : salutation
}
