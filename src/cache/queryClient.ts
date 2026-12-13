import { QueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 15 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: (failures, error) => {
        if (isAxiosError(error) && error.response && error.response.status >= 400 && error.response.status < 500) {
          return false
        }
        return failures < 1
      },
    },
  },
})

// Prefixes invalidate every cached page, filter and catalog for the affected resource.
export function resourcesForMutation(url: string): string[] {
  const path = new URL(url, 'http://api.local').pathname
  if (/^\/products(?:\/|$)/.test(path)) return ['products', 'dashboard', 'reports']
  if (/^\/sales(?:\/|$)/.test(path)) return ['sales', 'products', 'dashboard', 'reports']
  if (/^\/categories(?:\/|$)/.test(path)) return ['categories', 'products', 'sales', 'dashboard', 'reports']
  if (/^\/api\/expenses(?:\/|$)/.test(path)) return ['expenses', 'dashboard', 'reports']
  if (/^\/api\/expense-categories(?:\/|$)/.test(path)) return ['expense-categories', 'expenses', 'dashboard', 'reports']
  return []
}

export async function invalidateAfterMutation(url: string) {
  const resources = resourcesForMutation(url)
  if (!resources.length) return
  const filters = { predicate: (query: { queryKey: readonly unknown[] }) => resources.includes(String(query.queryKey[0])) }
  // Cancel even an initial fetch, so a pre-mutation response cannot overwrite fresh data.
  await queryClient.cancelQueries(filters)
  await queryClient.invalidateQueries(filters)
}
