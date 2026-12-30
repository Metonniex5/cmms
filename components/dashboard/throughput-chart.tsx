'use client'

import { Area, AreaChart, XAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import type { ThroughputPoint } from '@/components/dashboard/types'

const config = {
  completed: { label: 'Completed', color: 'var(--chart-3)' },
} satisfies ChartConfig

export function ThroughputChart({ data }: { data: ThroughputPoint[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-28 w-full">
      <AreaChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="throughput-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-completed)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--color-completed)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          interval="preserveStartEnd"
          padding={{ left: 14, right: 14 }}
          fontSize={10}
          tickCount={4}
        />
        <ChartTooltip cursor={{ stroke: 'var(--border)' }} content={<ChartTooltipContent indicator="line" />} />
        <Area
          type="monotone"
          dataKey="completed"
          stroke="var(--color-completed)"
          strokeWidth={2}
          fill="url(#throughput-fill)"
          animationDuration={900}
        />
      </AreaChart>
    </ChartContainer>
  )
}
