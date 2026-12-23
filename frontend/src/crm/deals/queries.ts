import { useQuery, useQueryClient } from '@tanstack/react-query'
import { request } from '../../api'
import type { Deal } from '../types'
import { dealsKey, moveQueue, type Move } from './moves'

export function useDeals() {
  const client = useQueryClient()
  return useQuery({
    queryKey: dealsKey,
    queryFn: async () => {
      // Deals fetched while moves are still being saved would not include them
      await moveQueue(client).idle()
      return request<Deal[]>('/deals')
    },
  })
}

const send = ({ id, stage, beforeId }: Move) =>
  request<Deal>(`/deals/${id}/move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stage, before_id: beforeId }),
  })

export function useMoveDeal(onFail: (move: Move) => void, onSaved: (move: Move) => void) {
  const client = useQueryClient()
  return (move: Move) =>
    moveQueue(client).add(move, (next) => send(next).then(() => onSaved(next)), onFail)
}
