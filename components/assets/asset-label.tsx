'use client'

import { MapPin } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { ASSET_LABEL_INK, type AssetLabelAsset, type AssetLabelSize } from '@/lib/asset-labels'
import { PRIORITY_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'

const labelBase =
  'asset-label relative shrink-0 overflow-hidden border-[1.5px] border-[#101828] bg-white font-sans text-[#101828]'

function qrTitle(asset: AssetLabelAsset) {
  return `QR code that opens ${asset.asset_number} — ${asset.name} in TaskLoop`
}

export function AssetLabel({
  asset,
  size,
  url,
  className,
}: {
  asset: AssetLabelAsset
  size: AssetLabelSize
  url: string
  className?: string
}) {
  const ink = ASSET_LABEL_INK[asset.criticality] ?? ASSET_LABEL_INK.medium
  const priorityLabel = PRIORITY_LABELS[asset.criticality] ?? asset.criticality
  const equipmentMeta = [asset.equipment_type, asset.category].filter(Boolean).join(' · ')

  if (size === 'slim') {
    return (
      <div className={cn(labelBase, 'flex h-[96px] w-[288px] rounded-[8px]', className)}>
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[6px]" style={{ backgroundColor: ink.stripe }} />
        <div className="flex w-[80px] shrink-0 items-center justify-center pl-[6px]">
          <QRCodeSVG
            value={url}
            size={68}
            level="M"
            marginSize={2}
            fgColor="#000000"
            bgColor="#ffffff"
            title={qrTitle(asset)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center border-l border-dashed border-[#101828]/25 py-2 pl-2.5 pr-3">
          <div className="flex items-center justify-between gap-1.5">
            <p className="truncate text-[6.5px] font-bold uppercase leading-none tracking-[0.18em] text-[#5b6577]">
              Asset tag
            </p>
            <p
              className="shrink-0 text-[6.5px] font-bold uppercase leading-none tracking-[0.12em]"
              style={{ color: ink.priorityText }}
            >
              {priorityLabel}
            </p>
          </div>
          <p className="mt-[5px] truncate font-mono text-[15px] font-bold leading-none tracking-[-0.02em]">
            {asset.asset_number}
          </p>
          <p className="mt-[4px] line-clamp-2 break-words font-display text-[11.5px] font-semibold leading-[1.15]">
            {asset.name}
          </p>
          <p className="mt-[4px] flex items-center gap-1 text-[8.5px] font-medium leading-none text-[#2d3748]">
            <MapPin className="h-2.5 w-2.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span className="truncate">{asset.location || 'No location set'}</span>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={cn(labelBase, 'flex h-[192px] w-[384px] rounded-[10px]', className)}>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[9px]" style={{ backgroundColor: ink.stripe }} />
      <div className="flex min-w-0 flex-1 flex-col py-[15px] pl-[25px] pr-4">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[8px] font-bold uppercase leading-none tracking-[0.2em] text-[#5b6577]">
            TaskLoop · Asset tag
          </p>
          <span
            className="shrink-0 rounded-full border px-[7px] py-[3px] text-[7.5px] font-bold uppercase leading-none tracking-[0.12em]"
            style={{ backgroundColor: ink.chipBackground, borderColor: ink.chipBorder, color: ink.chipText }}
          >
            {priorityLabel}
          </span>
        </div>
        <p className="mt-[11px] truncate font-mono text-[24px] font-bold leading-none tracking-[-0.02em]">
          {asset.asset_number}
        </p>
        <p className="mt-[7px] line-clamp-2 break-words font-display text-[16px] font-semibold leading-[1.18]">
          {asset.name}
        </p>
        <div className="mt-auto space-y-1">
          <p className="flex items-center gap-1.5 text-[10.5px] font-medium leading-none text-[#2d3748]">
            <MapPin className="h-3 w-3 shrink-0" strokeWidth={2.25} aria-hidden="true" />
            <span className="truncate">{asset.location || 'No location set'}</span>
          </p>
          <p className="truncate pl-[18px] text-[8.5px] font-semibold uppercase leading-none tracking-[0.14em] text-[#5b6577]">
            {equipmentMeta || 'No equipment type'}
          </p>
        </div>
      </div>
      <div className="flex w-[112px] shrink-0 flex-col items-center justify-center gap-[7px] border-l border-dashed border-[#101828]/25 pr-3.5">
        <div className="rounded-[7px] border border-[#101828]/15 bg-white p-[4px]">
          <QRCodeSVG
            value={url}
            size={86}
            level="M"
            marginSize={2}
            fgColor="#000000"
            bgColor="#ffffff"
            title={qrTitle(asset)}
          />
        </div>
        <p className="text-[7px] font-bold uppercase leading-none tracking-[0.18em] text-[#5b6577]">Scan to open</p>
      </div>
    </div>
  )
}
