import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { request } from '../../api'
import { Loading, LoadError } from '../../components/States'
import { button } from '../../components/ui/styles'
import { useForms } from '../forms'
import type { Dashboard as Figures } from '../types'
import { DealsChart, RevenueChart } from './Charts'
import FollowUps from './FollowUps'
import RecentActivity from './RecentActivity'
import Summary from './Summary'

export default function Dashboard() {
  const { data, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => request<Figures>('/dashboard'),
  })
  const forms = useForms()

  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Dashboard</h1>
        <button type="button" className={button.main} onClick={() => forms.addDeal()}>
          <Plus size={18} aria-hidden="true" />
          Add deal
        </button>
      </header>
      {!data ? (
        isError ? (
          <LoadError what="The dashboard" retry={() => void refetch()} />
        ) : (
          <Loading what="the dashboard" rows={10} />
        )
      ) : (
        <>
          <Summary data={data} />
          <div className="mt-[30px] grid grid-cols-[minmax(0,1fr)_436px] gap-[30px]">
            <div className="grid content-start gap-[30px]">
              <section aria-label="Revenue won by month">
                <h2 className="mb-3 text-base font-semibold">Revenue won by month</h2>
                <RevenueChart months={data.months} />
              </section>
              <section aria-label="Deals won by month">
                <h2 className="mb-3 text-base font-semibold">Deals won by month</h2>
                <DealsChart months={data.months} />
              </section>
            </div>
            <FollowUps followUps={data.follow_ups} overdue={data.overdue_follow_ups} />
          </div>
          <RecentActivity entries={data.recent_activity} />
        </>
      )}
    </>
  )
}
