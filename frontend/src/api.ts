/** Sends a request to the backend and returns its JSON answer. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init)
  if (!response.ok) {
    throw new Error(`The server answered with error ${response.status}`)
  }
  return response.json() as Promise<T>
}
