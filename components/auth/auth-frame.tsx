'use client'

import type { ReactNode } from 'react'
import { Activity, CalendarClock, ClipboardList } from 'lucide-react'
import { motion } from 'motion/react'
import { BrandMark } from '@/components/navigation/sidebar'
import { EASE_OUT, LiveDot, STAGGER_ITEM, Stagger } from '@/components/motion/primitives'

const highlights = [
  {
    icon: ClipboardList,
    title: 'Work orders that move',
    body: 'Intake, assign, track, and close jobs without losing the thread.',
  },
  {
    icon: CalendarClock,
    title: 'Preventive on autopilot',
    body: 'Schedules raise their own work orders before equipment fails.',
  },
  {
    icon: Activity,
    title: 'A live operational pulse',
    body: 'Backlog, throughput, and stock health on one command center.',
  },
]

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="bg-grid-fade pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-transparent"
        aria-hidden="true"
      />

      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16 lg:px-8">
        <div className="hidden md:block">
          <BrandMark onDark={false} />

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_OUT }}
            className="mt-8 text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight text-foreground lg:mt-10 lg:text-5xl xl:text-6xl"
          >
            Run the shift from <span className="text-gradient">one command center.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT }}
            className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground lg:mt-5 lg:text-base"
          >
            TaskLoop keeps work orders, preventive schedules, assets, and spare parts in one loop — so the next
            breakdown never catches your team off guard.
          </motion.p>

          <Stagger className="mt-8 hidden max-w-lg space-y-4 lg:mt-10 xl:block">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <motion.div
                  key={item.title}
                  variants={STAGGER_ITEM}
                  className="flex items-start gap-4 rounded-xl border border-border/70 bg-card/50 p-4 backdrop-blur-sm"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </div>
                </motion.div>
              )
            })}
          </Stagger>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="mt-8 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground lg:mt-10"
          >
            <LiveDot tone="success" />
            Maintenance operations, always in sync
          </motion.div>
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex justify-center md:hidden">
            <BrandMark onDark={false} />
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05, ease: EASE_OUT }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </div>
  )
}
