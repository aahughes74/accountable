// The top panel: the key figures, and the funnel with today's open pipeline under it.
import { Plus } from 'lucide-react'
import { Empty } from '../../components/States'
import { button } from '../../components/ui/styles'
import { money, shortMoney } from '../../lib/money'
import { useForms } from '../forms'
import { stageOf } from '../stages'
import type { Dashboard, Stage } from '../types'
import { funnelPaths } from './funnel'

const FILL: Partial<Record<Stage, string>> = {
  new: 'fill-green',
  qualified: 'fill-marigold',
  proposal: 'fill-coral',
  negotiation: 'fill-cerulean',
  won: 'fill-midnight',
}

const WIDTH = 1000
const HEIGHT = 210

const Short = ({ value }: { value: number }) => (
  <span className="font-mono font-semibold tracking-tight" title={money(value)}>
    {shortMoney(value)}
  </span>
)

function Figure({ label, value, big }: { label: string; value: number; big?: boolean }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd
        className={`font-mono font-semibold ${big ? 'text-[50px] leading-[1.1] tracking-[-0.07em]' : 'text-[26px] leading-tight tracking-tighter'}`}
      >
        {money(value)}
      </dd>
    </div>
  )
}

const plural = (count: number) => `${count} ${count === 1 ? 'deal' : 'deals'}`

export default function Summary({ data }: { data: Dashboard }) {
  const forms = useForms()
  const paths = funnelPaths(
    data.funnel.map((step) => step.value),
    WIDTH,
    HEIGHT,
  )
  const wonDeals = data.months.reduce((sum, month) => sum + month.deals, 0)

  return (
    <section aria-label="Key figures" className="rounded-3xl bg-white px-[30px] pt-7 pb-[26px]">
      <div className="mb-[26px] flex items-end gap-12">
        <dl className="flex items-end gap-12">
          <Figure label="Open pipeline" value={data.open_pipeline} big />
          <Figure label="Expected revenue" value={data.expected_revenue} />
          <Figure label="Won this month" value={data.won_this_month} />
        </dl>
        <p className="ml-auto text-right font-serif text-[22px] leading-tight">
          {plural(data.open_deals)} open, {data.late_deals} running late
        </p>
      </div>
      <h2 className="mb-3.5 text-base font-semibold">Value that reached each stage</h2>
      {data.deal_count === 0 ? (
        <Empty
          action={
            <button type="button" className={button.main} onClick={() => forms.addDeal()}>
              <Plus size={18} aria-hidden="true" />
              Add deal
            </button>
          }
        >
          No deals yet. Add your first deal.
        </Empty>
      ) : (
        <>
          <ol className="grid grid-cols-5">
            {data.funnel.map((step) => (
              <li key={step.stage}>
                <b className="font-semibold">{stageOf(step.stage).name}</b>
                <span className="block text-[17px]">
                  <Short value={step.value} />
                </span>
              </li>
            ))}
          </ol>
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            className="mt-3 block h-[210px] w-full"
            role="img"
            aria-label="Funnel of the value that reached each stage"
          >
            {data.funnel.map((step, index) => (
              <path key={step.stage} d={paths[index]} className={FILL[step.stage]}>
                <title>{`${stageOf(step.stage).name}: ${money(step.value)}`}</title>
              </path>
            ))}
          </svg>
          <ul
            aria-label="Open pipeline by stage"
            className="mt-3 grid grid-cols-5 text-[13.5px] text-muted"
          >
            {data.pipeline.map((step) => (
              <li key={step.stage}>
                <span className="sr-only">{stageOf(step.stage).name}: </span>
                Open now{' '}
                <span className="text-[13px] text-midnight">
                  <Short value={step.value} />
                </span>
                <br />
                Expected{' '}
                <span className="text-[13px] text-midnight">
                  <Short value={step.expected_revenue} />
                </span>
              </li>
            ))}
            <li>
              Last 12 months
              <br />
              <span className="font-mono text-[13px] font-semibold text-midnight">
                {plural(wonDeals)}
              </span>{' '}
              won
            </li>
          </ul>
        </>
      )}
    </section>
  )
}
