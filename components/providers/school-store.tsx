'use client'

import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react'
import { createSeedState } from '@/lib/seed'
import { schoolReducer, type SchoolAction } from '@/lib/store-reducer'
import { createLookups, type Lookups } from '@/lib/school-utils'
import { detectConflicts } from '@/lib/scheduling'
import type { Conflict, SchoolState } from '@/lib/types'

interface SchoolStore {
  state: SchoolState
  dispatch: (action: SchoolAction) => void
  lookups: Lookups
  conflicts: Conflict[]
}

const SchoolStoreContext = createContext<SchoolStore | null>(null)

export function SchoolStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(schoolReducer, undefined, createSeedState)
  const lookups = useMemo(() => createLookups(state), [state])
  const conflicts = useMemo(() => detectConflicts(state), [state])
  const value = useMemo(() => ({ state, dispatch, lookups, conflicts }), [state, lookups, conflicts])
  return <SchoolStoreContext.Provider value={value}>{children}</SchoolStoreContext.Provider>
}

export function useSchool() {
  const store = useContext(SchoolStoreContext)
  if (!store) throw new Error('useSchool must be used inside SchoolStoreProvider')
  return store
}
