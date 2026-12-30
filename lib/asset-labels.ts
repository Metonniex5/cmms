import type { Asset, Priority } from '@/lib/supabase'

export type AssetLabelAsset = Pick<
  Asset,
  'id' | 'asset_number' | 'name' | 'location' | 'equipment_type' | 'category' | 'criticality' | 'status'
>

export type AssetLabelSize = 'standard' | 'slim'

export const ASSET_LABEL_SIZES: Record<
  AssetLabelSize,
  { name: string; dimensions: string; description: string; widthPx: number; heightPx: number }
> = {
  standard: {
    name: 'Standard',
    dimensions: '4 × 2 in',
    description: 'QR on the right with the full asset details. Best for equipment fronts and cabinets.',
    widthPx: 384,
    heightPx: 192,
  },
  slim: {
    name: 'Slim',
    dimensions: '3 × 1 in',
    description: 'Compact tag with the QR on the left. Best for shelves, valves, and tight panels.',
    widthPx: 288,
    heightPx: 96,
  },
}

export const MAX_LABEL_COPIES = 20
export const MAX_PRINT_LABELS = 100

// Fixed ink colors so labels stay readable on white stock in light or dark mode.
export const ASSET_LABEL_INK: Record<
  Priority,
  { stripe: string; chipBackground: string; chipBorder: string; chipText: string; priorityText: string }
> = {
  critical: {
    stripe: '#c92a2a',
    chipBackground: '#c92a2a',
    chipBorder: '#c92a2a',
    chipText: '#ffffff',
    priorityText: '#b42318',
  },
  high: {
    stripe: '#e0a008',
    chipBackground: '#f2b632',
    chipBorder: '#e0a008',
    chipText: '#2a1c00',
    priorityText: '#8a5300',
  },
  medium: {
    stripe: '#3b5bdb',
    chipBackground: '#ffffff',
    chipBorder: '#9aa4b5',
    chipText: '#2a3345',
    priorityText: '#3b5bdb',
  },
  low: {
    stripe: '#8a94a6',
    chipBackground: '#ffffff',
    chipBorder: '#c3c9d4',
    chipText: '#4b5565',
    priorityText: '#4b5565',
  },
}

export function assetRecordPath(assetId: string) {
  return `/dashboard/assets/${assetId}`
}

export function assetRecordUrl(assetId: string, origin: string) {
  return `${origin}${assetRecordPath(assetId)}`
}
