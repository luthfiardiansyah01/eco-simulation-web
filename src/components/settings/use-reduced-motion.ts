'use client'

import { useSyncExternalStore } from 'react'
import { motionReduced, subscribeMotion } from '@/lib/motion'

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeMotion, motionReduced, () => false)
}
