'use client'

import { motion } from 'motion/react'
import { EASE_OUT } from '@/components/motion/primitives'

export type WorkloadSegment = { label: string; value: number; color: string }

export function WorkloadRing({
  segments,
  size = 132,
  stroke = 11,
}: {
  segments: WorkloadSegment[]
  size?: number
  stroke?: number
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const activeSegments = segments.filter((segment) => segment.value > 0)

  let offset = 0
  const arcs = segments.map((segment) => {
    const fraction = total > 0 ? segment.value / total : 0
    const length = fraction * circumference
    const arc = { ...segment, length, offset }
    offset += length
    return arc
  })

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`${total} open work orders`}
        >
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
          {activeSegments.length > 0 &&
            arcs
              .filter((arc) => arc.value > 0)
              .map((arc, index) => {
                const gap = arcs.filter((value) => value.value > 0).length > 1 ? Math.min(4, arc.length / 3) : 0
                const length = Math.max(arc.length - gap, 0.5)
                return (
                  <motion.circle
                    key={arc.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={stroke}
                    strokeDashoffset={-arc.offset}
                    initial={{ strokeDasharray: `0 ${circumference}` }}
                    animate={{ strokeDasharray: `${length} ${circumference - length}` }}
                    transition={{ duration: 0.9, delay: 0.2 + index * 0.14, ease: EASE_OUT }}
                  />
                )
              })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            key={total}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="font-display text-3xl font-semibold leading-none tabular-nums text-foreground"
          >
            {total}
          </motion.span>
          <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            open
          </span>
        </div>
      </div>

      <ul className="min-w-0 space-y-2">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center gap-2 text-xs">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: segment.color }}
              aria-hidden="true"
            />
            <span className="truncate text-muted-foreground">{segment.label}</span>
            <span className="ml-auto pl-2 font-medium tabular-nums text-foreground">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
