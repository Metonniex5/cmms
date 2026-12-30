'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { AnimatedValue, EASE_OUT, LiveDot, Shimmer, SPRING_SOFT, STAGGER_ITEM } from '@/components/motion/primitives'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
    >
      <div className="min-w-0">
        {eyebrow && (
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="mt-1.5 text-balance font-display text-2xl font-semibold tracking-tight text-foreground md:text-[30px]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground text-pretty">{description}</p>
        )}
      </div>
      {actions && (
        <motion.div
          initial={{ opacity: 0, x: 8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: EASE_OUT }}
          className="flex shrink-0 flex-wrap items-center gap-2"
        >
          {actions}
        </motion.div>
      )}
    </motion.div>
  )
}

const statTones = {
  default: {
    icon: 'bg-primary/10 text-primary ring-primary/15',
    hint: 'text-muted-foreground',
    line: 'via-primary/70',
  },
  danger: {
    icon: 'bg-destructive/10 text-destructive ring-destructive/20',
    hint: 'font-medium text-destructive',
    line: 'via-destructive/70',
  },
  warning: {
    icon: 'bg-warning/15 text-accent-foreground ring-warning/30 dark:text-warning',
    hint: 'font-medium text-accent-foreground dark:text-warning',
    line: 'via-warning/80',
  },
  success: {
    icon: 'bg-success/10 text-success ring-success/20',
    hint: 'text-success',
    line: 'via-success/70',
  },
} as const

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  href?: string
  tone?: 'default' | 'danger' | 'warning' | 'success'
}) {
  const tones = statTones[tone]

  const body = (
    <motion.div variants={STAGGER_ITEM} whileHover={{ y: -3 }} transition={SPRING_SOFT} className="h-full">
      <Card
        className={cn(
          'group relative h-full flex-row items-start justify-between gap-3 overflow-hidden p-4 transition-[border-color,background-color] duration-300 md:p-5',
          href && 'hover:border-primary/40 hover:bg-card',
        )}
      >
        <span
          className={cn(
            'pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100',
            tones.line,
          )}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="min-h-7 text-[11px] font-semibold uppercase leading-tight tracking-[0.14em] text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 whitespace-nowrap font-display text-3xl font-semibold leading-none tracking-tight text-foreground">
            <AnimatedValue value={value} />
          </p>
          {hint && <div className={cn('mt-2 text-xs leading-snug', tones.hint)}>{hint}</div>}
        </div>
        <div className="flex flex-col items-end gap-2">
          {Icon && (
            <span
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-110',
                tones.icon,
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          {href && (
            <ArrowUpRight
              className="h-3.5 w-3.5 text-muted-foreground/50 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          )}
        </div>
      </Card>
    </motion.div>
  )

  if (href) {
    return (
      <Link href={href} className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {body}
      </Link>
    )
  }
  return body
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      {Icon && (
        <span className="relative mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-muted/70 text-muted-foreground">
          <span className="absolute inset-0 rounded-2xl ring-1 ring-primary/10" aria-hidden="true" />
          <Icon className="h-5 w-5 animate-float-soft" aria-hidden="true" />
        </span>
      )}
      <p className="font-display text-base font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <Card className={cn('gap-0 overflow-hidden py-0', className)}>
      <div className="flex items-start justify-between gap-3 border-b border-border/80 bg-muted/20 px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </Card>
  )
}

export function ErrorNotice({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      {message}
    </div>
  )
}

export function PageLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <LiveDot tone="primary" />
        <span>{label}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Shimmer className="h-20 rounded-xl" />
        <Shimmer className="h-20 rounded-xl" />
        <Shimmer className="h-20 rounded-xl" />
      </div>
      <Shimmer className="h-52 rounded-xl" />
    </div>
  )
}
