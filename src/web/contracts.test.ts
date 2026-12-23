/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, it } from 'vitest'

// Vitest runs from the repository root.
const SERVER_CONTRACTS = resolve('../homoeolm-server/src/contracts.ts')

// The deploy workflow checks the same; this catches it with a homoeolm-server checkout beside this one.
it.skipIf(!existsSync(SERVER_CONTRACTS))(
  'is a copy of homoeolm-server/src/contracts.ts; run `npm run contracts` after it changes',
  () => {
    expect(readFileSync('src/web/contracts.ts', 'utf8')).toBe(readFileSync(SERVER_CONTRACTS, 'utf8'))
  },
)
