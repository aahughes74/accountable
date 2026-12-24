import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
} from 'recharts'
import { monthName } from '../../lib/dates'
import { money, shortMoney } from '../../lib/money'
import type { Dashboard } from '../types'

type Months = Dashboard['months']

const axis = { fontSize: 11.5, fontFamily: 'var(--font-mono)', fill: 'var(--color-muted)' }
const strong = {
  fontSize: 12.5,
  fontWeight: 600,
  fontFamily: 'var(--font-mono)',
  fill: 'var(--color-ink)',
}
const tooltip = {
  contentStyle: {
    background: 'var(--color-midnight)',
    border: 0,
    borderRadius: 8,
    color: 'white',
    fontSize: 12.5,
  },
  itemStyle: { color: 'white' },
  labelStyle: { color: 'var(--color-mist)' },
}
const label = (month: unknown) => `${monthName(String(month))} ${String(month).slice(0, 4)}`

export function RevenueChart({ months }: { months: Months }) {
  const last = months.length - 1
  // The figure goes under the dot when the line comes down to it, unless the axis is too close
  const { revenue } = months[last]
  const highest = Math.max(...months.map((month) => month.revenue))
  const below = months[last - 1].revenue > revenue && revenue > highest * 0.15
  /** The newest month has a larger dot, with its figure beside it. */
  const dot = ({ cx, cy, index, key }: DotItemDotProps) => (
    <g key={key}>
      <circle
        cx={cx}
        cy={cy}
        r={index === last ? 6 : 4}
        fill="var(--color-green)"
        stroke="var(--color-page)"
        strokeWidth={2}
      />
      {index === last && (
        <text x={(cx ?? 0) + 8} y={(cy ?? 0) + (below ? 22 : -13)} textAnchor="end" {...strong}>
          {shortMoney(revenue)}
        </text>
      )}
    </g>
  )

  return (
    <ResponsiveContainer width="100%" height={262} initialDimension={{ width: 640, height: 262 }}>
      <LineChart
        data={months}
        margin={{ top: 26, right: 22, bottom: 0, left: 0 }}
        title="Revenue won by month"
      >
        <CartesianGrid vertical={false} stroke="var(--color-grid)" />
        <XAxis
          dataKey="month"
          tickFormatter={monthName}
          tick={axis}
          tickLine={false}
          axisLine={false}
          interval={0}
          padding={{ left: 12 }}
        />
        <YAxis
          tickFormatter={shortMoney}
          tick={axis}
          tickLine={false}
          axisLine={false}
          width={62}
          allowDecimals={false}
        />
        <Tooltip
          {...tooltip}
          labelFormatter={label}
          formatter={(value) => [money(Number(value)), 'Revenue won']}
        />
        <Line
          dataKey="revenue"
          stroke="var(--color-green)"
          strokeWidth={4}
          dot={dot}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function DealsChart({ months }: { months: Months }) {
  return (
    <ResponsiveContainer width="100%" height={190} initialDimension={{ width: 640, height: 190 }}>
      <BarChart
        data={months}
        margin={{ top: 24, right: 0, bottom: 0, left: 0 }}
        title="Deals won by month"
      >
        <XAxis
          dataKey="month"
          tickFormatter={monthName}
          tick={axis}
          tickLine={false}
          axisLine={{ stroke: 'var(--color-axis)' }}
          interval={0}
        />
        <Tooltip
          {...tooltip}
          cursor={{ fill: 'var(--color-panel)' }}
          labelFormatter={label}
          formatter={(value) => [value, 'Deals won']}
        />
        <Bar
          dataKey="deals"
          fill="var(--color-cerulean)"
          barSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        >
          <LabelList dataKey="deals" position="top" offset={7} {...strong} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
