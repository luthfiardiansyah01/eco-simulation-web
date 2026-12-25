'use client'

import { useGuidedTour } from '@/components/ui/use-guided-tour'
import { floodTourSteps, hasSeenTour, markTourSeen } from '@/lib/flood/tour'

/** The guide on /flood. */
export function useFloodTour(): () => void {
  return useGuidedTour({ steps: floodTourSteps, hasSeen: hasSeenTour, markSeen: markTourSeen })
}
