'use client'

import { Wrench } from 'lucide-react'
import { motion } from 'motion/react'

export function BootScreen({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-grid-fade opacity-70" aria-hidden="true" />
      <motion.div
        className="relative flex flex-col items-center gap-5"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="relative flex h-16 w-16 items-center justify-center">
          <motion.span
            className="absolute inset-0 rounded-2xl border border-primary/40"
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          />
          <motion.span
            className="absolute inset-1.5 rounded-xl border border-accent/50 border-t-transparent"
            animate={{ rotate: -360 }}
            transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
          />
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground btn-glow">
            <Wrench className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
        </div>
        <div className="text-center">
          <p className="font-display text-lg font-bold tracking-tight text-foreground">TaskLoop</p>
          <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        </div>
        <div className="h-0.5 w-40 overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full w-1/3 rounded-full bg-primary"
            animate={{ x: ['-120%', '320%'] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </motion.div>
    </div>
  )
}
