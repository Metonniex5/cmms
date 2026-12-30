'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from 'motion/react'
import { cn } from '@/lib/utils'

export const EASE_OUT = [0.16, 1, 0.3, 1] as const
export const SPRING_SOFT = { type: 'spring', stiffness: 320, damping: 32, mass: 0.9 } as const
export const SPRING_SNAPPY = { type: 'spring', stiffness: 460, damping: 36, mass: 0.7 } as const

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

export function Reveal({
  children,
  className,
  delay = 0,
  y = 14,
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  )
}

const containerVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.04 } },
}

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
}

const itemVariants = STAGGER_ITEM

export function Stagger({
  children,
  className,
  instant = false,
}: {
  children: ReactNode
  className?: string
  instant?: boolean
}) {
  if (instant) {
    return (
      <motion.div
        className={className}
        variants={containerVariants}
        initial="hidden"
        animate="show"
      >
        {children}
      </motion.div>
    )
  }
  return (
    <motion.div
      className={className}
      variants={containerVariants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-40px' }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({
  children,
  className,
  as = 'div',
  layout = false,
}: {
  children: ReactNode
  className?: string
  as?: 'div' | 'li' | 'section'
  layout?: boolean
}) {
  const Comp = motion[as] as typeof motion.div
  return (
    <Comp className={className} variants={itemVariants} layout={layout}>
      {children}
    </Comp>
  )
}

export function AnimatedNumber({
  value,
  format,
  duration = 0.9,
  delay = 0,
  className,
}: {
  value: number
  format?: (value: number) => string
  duration?: number
  delay?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-30px' })
  const reduce = useReducedMotion()
  const formatRef = useRef(format)
  formatRef.current = format
  const fromRef = useRef(0)

  const render = (n: number) =>
    formatRef.current ? formatRef.current(n) : Math.round(n).toLocaleString('en-US')

  const [text, setText] = useState(() => render(reduce ? value : 0))

  useEffect(() => {
    if (!inView) return
    const formatValue = (n: number) => (formatRef.current ? formatRef.current(n) : Math.round(n).toLocaleString('en-US'))
    if (reduce) {
      fromRef.current = value
      setText(formatValue(value))
      return
    }
    const from = fromRef.current
    fromRef.current = value
    const controls = animate(from, value, {
      duration,
      delay,
      ease: EASE_OUT,
      onUpdate: (latest) => setText(formatValue(latest)),
      onComplete: () => setText(formatValue(value)),
    })
    return () => controls.stop()
  }, [inView, value, reduce, duration, delay])

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {text}
    </span>
  )
}

/** Renders numbers and numeric strings (like "84%", "$12.4K", "1,204") as a count-up. */
export function AnimatedValue({ value, className }: { value: ReactNode; className?: string }) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return <AnimatedNumber value={value} className={className} />
  }
  if (typeof value === 'string') {
    const match = value.match(/^([^\d-]*?)(-?[\d,]*\.?\d+)(.*)$/)
    if (match) {
      const [, prefix, raw, suffix] = match
      const numeric = Number(raw.replace(/,/g, ''))
      if (Number.isFinite(numeric)) {
        const decimals = raw.includes('.') ? raw.split('.')[1].length : 0
        const grouping = raw.includes(',')
        return (
          <span className={cn('tabular-nums', className)}>
            {prefix}
            <AnimatedNumber
              value={numeric}
              format={(n) =>
                new Intl.NumberFormat('en-US', {
                  minimumFractionDigits: decimals,
                  maximumFractionDigits: decimals,
                  useGrouping: grouping,
                }).format(n)
              }
            />
            {suffix}
          </span>
        )
      }
    }
  }
  return <>{value}</>
}

export function AnimatedBar({
  value,
  className,
  barClassName,
  delay = 0,
}: {
  value: number
  className?: string
  barClassName?: string
  delay?: number
}) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-muted', className)} aria-hidden="true">
      <motion.div
        className={cn('h-full rounded-full', barClassName)}
        initial={{ width: 0 }}
        whileInView={{ width: `${clamped}%` }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay, ease: EASE_OUT }}
      />
    </div>
  )
}

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  )
}

export function LiveDot({
  className,
  tone = 'success',
}: {
  className?: string
  tone?: 'success' | 'warning' | 'primary' | 'destructive'
}) {
  const color =
    tone === 'success'
      ? 'bg-success'
      : tone === 'warning'
        ? 'bg-warning'
        : tone === 'destructive'
          ? 'bg-destructive'
          : 'bg-primary'
  return (
    <span className={cn('relative flex h-2 w-2 shrink-0', className)} aria-hidden="true">
      <span className={cn('absolute inline-flex h-full w-full rounded-full animate-pulse-ring', color)} />
      <span className={cn('relative inline-flex h-2 w-2 rounded-full', color)} />
    </span>
  )
}

export function Shimmer({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-muted/70', className)} aria-hidden="true">
      <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-foreground/10 to-transparent" />
    </div>
  )
}
