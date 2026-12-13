import { queryOptions } from '@tanstack/react-query'
import api from '../api/axios'
import type { Category, Expense, ExpenseCategory, Page, Product, Sale, ReportResponse } from '../types'

export interface DashboardSummary {
  currentMonthReport: ReportResponse
  totalRevenue: number
  totalExpenses: number
  balance: number
  monthlyChart: { mes: string; faturamento: number; despesas: number }[]
}

export const dashboardOptions = (start: string, end: string) => queryOptions({
  queryKey: ['dashboard', start, end],
  queryFn: async ({ signal }) => (await api.get<DashboardSummary>('/api/dashboard/summary', {
    params: { start, end }, signal,
  })).data,
})

export interface ReportSummary {
  report: ReportResponse
  categoryRevenue: { categoryName: string; totalRevenue: number }[]
  categoryExpenses: { categoryName: string; totalExpenses: number }[]
  categoryProfit: { categoryName: string; totalRevenue: number; totalProfit: number }[]
}

export const reportOptions = (start: string, end: string) => queryOptions({
  queryKey: ['reports', start, end],
  queryFn: async ({ signal }) => (await api.get<ReportSummary>('/api/reports/summary', {
    params: { start, end }, signal,
  })).data,
})

export const categoriesOptions = () => queryOptions({
  queryKey: ['categories'],
  queryFn: async ({ signal }) => (await api.get<Category[]>('/categories', { signal })).data,
})

export const productsOptions = (page: number, search: string, categoryId: string) => queryOptions({
  queryKey: ['products', 'page', { page, size: 20, sort: 'name,asc', search: search.trim(), categoryId }],
  queryFn: async ({ signal }) => (await api.get<Page<Product>>('/products', {
    params: { page, size: 20, sort: 'name,asc', search: search.trim() || undefined, categoryId: categoryId || undefined }, signal,
  })).data,
})

export const productCatalogOptions = () => queryOptions({
  queryKey: ['products', 'catalog'],
  queryFn: async ({ signal }) => {
    const products: Product[] = []
    let page = 0
    let totalPages = 1
    while (page < totalPages) {
      const { data } = await api.get<Page<Product>>('/products', {
        params: { page, size: 50, sort: 'name,asc' }, signal,
      })
      products.push(...data.content)
      totalPages = data.totalPages
      page++
    }
    return Array.from(new Map(products.map(product => [product.id, product])).values())
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
  },
})

export const salesOptions = (page: number) => queryOptions({
  queryKey: ['sales', { page, size: 20, sort: 'saleDate,desc' }],
  queryFn: async ({ signal }) => (await api.get<Page<Sale>>('/sales', {
    params: { page, size: 20, sort: 'saleDate,desc' }, signal,
  })).data,
})

export interface ExpenseFilters { start: string; end: string; categoryId: string }

export const expensesOptions = (page: number, filters: ExpenseFilters) => queryOptions({
  queryKey: ['expenses', { page, size: 50, sort: 'date,desc', ...filters }],
  queryFn: async ({ signal }) => {
    const { start, end, categoryId } = filters
    const url = start || end || categoryId ? '/api/expenses/filter' : '/api/expenses'
    return (await api.get<Page<Expense>>(url, {
      params: { page, size: 50, sort: 'date,desc', start: start || undefined, end: end || undefined, categoryId: categoryId || undefined }, signal,
    })).data
  },
})

export const expenseCategoriesOptions = () => queryOptions({
  queryKey: ['expense-categories'],
  queryFn: async ({ signal }) => (await api.get<ExpenseCategory[]>('/api/expense-categories', { signal })).data,
})
