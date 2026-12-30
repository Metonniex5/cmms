'use client'

import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Info, Printer, QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field } from '@/components/shared/form'
import { AssetLabel } from '@/components/assets/asset-label'
import {
  ASSET_LABEL_SIZES,
  MAX_LABEL_COPIES,
  MAX_PRINT_LABELS,
  assetRecordUrl,
  type AssetLabelAsset,
  type AssetLabelSize,
} from '@/lib/asset-labels'
import { cn } from '@/lib/utils'

type LabelEntry = { key: string; asset: AssetLabelAsset }

function clampCopies(value: string) {
  const parsed = Math.floor(Number(value))
  if (!Number.isFinite(parsed)) return 1
  return Math.min(MAX_LABEL_COPIES, Math.max(1, parsed))
}

export function AssetLabelDialog({
  assets,
  onClose,
}: {
  assets: AssetLabelAsset[]
  onClose: () => void
}) {
  const [size, setSize] = useState<AssetLabelSize>('standard')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(assets.map((asset) => asset.id)))
  const [copiesInput, setCopiesInput] = useState('1')
  const [origin] = useState(() => (typeof window !== 'undefined' ? window.location.origin : ''))
  const titleBeforePrint = useRef<string | null>(null)

  const singleAsset = assets.length === 1
  const copies = singleAsset ? clampCopies(copiesInput) : 1
  const selectedAssets = useMemo(
    () => assets.filter((asset) => selectedIds.has(asset.id)),
    [assets, selectedIds],
  )

  const labels = useMemo<LabelEntry[]>(() => {
    const entries: LabelEntry[] = []
    for (const asset of selectedAssets) {
      for (let copy = 0; copy < copies; copy += 1) {
        entries.push({ key: `${asset.id}:${copy}`, asset })
      }
    }
    return entries
  }, [selectedAssets, copies])

  const labelCount = labels.length
  const tooMany = labelCount > MAX_PRINT_LABELS
  const sizeSpec = ASSET_LABEL_SIZES[size]
  const allSelected = assets.length > 0 && selectedAssets.length === assets.length
  const someSelected = selectedAssets.length > 0 && !allSelected

  const toggleAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(assets.map((asset) => asset.id)))
  }

  const toggleOne = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const restoreTitle = () => {
    if (titleBeforePrint.current !== null) {
      document.title = titleBeforePrint.current
      titleBeforePrint.current = null
    }
  }

  // Browsers use the document title as the default "Save as PDF" file name.
  const handlePrint = () => {
    if (labelCount === 0 || tooMany) return
    titleBeforePrint.current = document.title
    document.title = `${labelCount === 1 ? 'Asset label' : `${labelCount} asset labels`} - TaskLoop`
    window.addEventListener('afterprint', restoreTitle, { once: true })
    window.print()
    window.setTimeout(restoreTitle, 2000)
  }

  return (
    <>
      <Dialog
        open
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
      >
        <DialogContent className="max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 overflow-hidden sm:max-w-2xl">
          <DialogHeader className="shrink-0">
            <DialogTitle>{singleAsset ? 'Print asset label' : 'Print asset labels'}</DialogTitle>
            <DialogDescription>
              Each label carries a QR code that opens the asset record in TaskLoop. Scanning it asks the viewer to
              sign in, then takes them straight to the asset.
            </DialogDescription>
          </DialogHeader>

          <div className="-mr-2 min-h-0 space-y-4 overflow-y-auto pr-2">
            <div className={cn('grid gap-4', singleAsset && 'sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-start')}>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Label size">
                {(Object.keys(ASSET_LABEL_SIZES) as AssetLabelSize[]).map((key) => {
                  const option = ASSET_LABEL_SIZES[key]
                  const active = size === key
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSize(key)}
                      className={cn(
                        'rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        active
                          ? 'border-primary bg-primary/10'
                          : 'border-border bg-card hover:border-primary/40',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn('text-sm font-medium', active ? 'text-primary' : 'text-foreground')}>
                          {option.name}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">{option.dimensions}</span>
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-muted-foreground">{option.description}</span>
                    </button>
                  )
                })}
              </div>

              {singleAsset && (
                <Field label="Copies" htmlFor="label-copies" hint={`Up to ${MAX_LABEL_COPIES}.`}>
                  <Input
                    id="label-copies"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_LABEL_COPIES}
                    value={copiesInput}
                    onChange={(event) => setCopiesInput(event.target.value)}
                    className="w-28"
                  />
                </Field>
              )}
            </div>

            {!singleAsset && (
              <fieldset className="overflow-hidden rounded-lg border border-border">
                <legend className="sr-only">Choose assets to label</legend>
                <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-primary"
                      checked={allSelected}
                      ref={(element) => {
                        if (element) element.indeterminate = someSelected
                      }}
                      onChange={toggleAll}
                    />
                    Select all
                  </label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {selectedAssets.length} of {assets.length} selected
                  </span>
                </div>
                <ul
                  className={cn(
                    'divide-y divide-border overflow-y-auto',
                    assets.length > 4 && 'max-h-40',
                  )}
                >
                  {assets.map((asset) => (
                    <li key={asset.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors hover:bg-muted/50">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 shrink-0 accent-primary"
                          checked={selectedIds.has(asset.id)}
                          onChange={() => toggleOne(asset.id)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="font-mono text-[11px] text-muted-foreground">{asset.asset_number}</span>
                            <span className="truncate text-sm text-foreground">{asset.name}</span>
                          </span>
                          {asset.location && (
                            <span className="block truncate text-xs text-muted-foreground">{asset.location}</span>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium text-foreground">Preview</h3>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {labelCount === 1 ? '1 label' : `${labelCount} labels`} · {sizeSpec.dimensions}
                </span>
              </div>

              {labelCount === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-10 text-center">
                  <QrCode className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-foreground">No assets selected</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Tick at least one asset above to build a label sheet.
                  </p>
                </div>
              ) : tooMany ? (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  {labelCount} labels is over the {MAX_PRINT_LABELS}-label limit for one print run. Reduce copies or
                  deselect some assets.
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-muted/60 p-4">
                  <div className="flex max-h-[320px] flex-wrap items-start gap-3 overflow-auto">
                    {labels.map((entry) => (
                      <AssetLabel
                        key={entry.key}
                        asset={entry.asset}
                        size={size}
                        url={assetRecordUrl(entry.asset.id, origin)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Print at 100% scale on white label stock. On a thermal label printer, set the paper size to{' '}
                  {sizeSpec.dimensions} and margins to none.
                </span>
              </p>
            </div>
          </div>

          <DialogFooter className="shrink-0 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="button" onClick={handlePrint} disabled={labelCount === 0 || tooMany}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              {labelCount > 0 && !tooMany
                ? `Print ${labelCount} ${labelCount === 1 ? 'label' : 'labels'}`
                : 'Print labels'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {typeof document !== 'undefined' && labelCount > 0 && !tooMany
        ? createPortal(
            <div className="asset-label-print-root" aria-hidden="true">
              <div className="flex flex-wrap content-start gap-[3mm]">
                {labels.map((entry) => (
                  <AssetLabel
                    key={entry.key}
                    asset={entry.asset}
                    size={size}
                    url={assetRecordUrl(entry.asset.id, origin)}
                  />
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
