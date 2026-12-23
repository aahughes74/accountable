import { useQuery } from '@tanstack/react-query'
import { request } from '../api'

/** Shows the answer to the health check. */
export default function ServerStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => request<{ status: string }>('/health'),
  })

  let message = 'Checking the server'
  if (isError) message = 'The server is not answering'
  else if (!isPending) message = `Server status: ${data.status}`

  return (
    <p role="status" className="rounded-3xl bg-white p-6">
      {message}
    </p>
  )
}
