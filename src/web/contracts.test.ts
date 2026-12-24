/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, it } from 'vitest'

// Vitest runs from the repository root.
const SERVER_CONTRACTS = resolve('../homeoremedica-server/src/contracts.ts')

// The deploy workflow checks the same; this catches it with a homeoremedica-server checkout beside this one.
it.skipIf(!existsSync(SERVER_CONTRACTS))(
  'is a copy of homeoremedica-server/src/contracts.ts; run `npm run contracts` after it changes',
  () => {
    expect(readFileSync('src/web/contracts.ts', 'utf8')).toBe(readFileSync(SERVER_CONTRACTS, 'utf8'))
  },
)
