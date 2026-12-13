import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider, focusManager } from '@tanstack/react-query'
import { AxiosError } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import api from '../api/axios'
import { queryClient } from './queryClient'
import { dashboardOptions, productsOptions, salesOptions, expensesOptions, productCatalogOptions, categoriesOptions, reportOptions } from './queries'

const product = { id: 1, name: 'Radiador teste', description: null, costPrice: 50, salePrice: 100, stock: 10, minStock: 2, active: true, categoryName: 'Radiadores' }
const expense = { id: 1, description: 'Aluguel teste', value: 20, date: '2026-12-01', categoryId: 1, categoryName: 'Fixas', notes: null }
const report = { totalRevenue: 100, totalExpenses: 20, estimatedProfit: 80, averageMargin: 80, bestSellingItems: [], mostProfitableItems: [], highestMarginItems: [], fullItemsAnalysis: [], productsBelowMinStock: [] }
const originalAdapter = api.defaults.adapter
let stock: number
let failReads: boolean
let failWrites: boolean

function page<T>(content: T[], number = 0) {
  return { content, number, totalPages: 2, totalElements: 2, size: 20, first: number === 0, last: number === 1, empty: !content.length, numberOfElements: content.length }
}

function response(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { data, status, statusText: status === 200 ? 'OK' : 'Error', config, headers: {} }
}

const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
  if ((config.method === 'get' && failReads) || (config.method !== 'get' && failWrites)) {
    throw new AxiosError('Falha de teste', 'ERR_BAD_RESPONSE', config, undefined, response(config, {}, 500))
  }
  if (config.method !== 'get') {
    stock = 9
    return response(config, { token: 'new-session' })
  }
  switch (config.url?.split('?')[0]) {
    case '/api/dashboard/summary': return response(config, { currentMonthReport: report, totalRevenue: 100, totalExpenses: 20, balance: 80, monthlyChart: [] })
    case '/products': return response(config, page([{ ...product, stock }], config.params?.page ?? 0))
    case '/categories': return response(config, [{ id: 1, name: 'Radiadores', description: null }])
    case '/sales': return response(config, page([{ id: 1, customerName: 'Cliente teste', saleDate: '2026-12-01T10:00:00', subtotal: 100, totalAmount: 100, discountValue: null, discountPercentual: null, notes: null, items: [] }], config.params?.page ?? 0))
    case '/api/expenses':
    case '/api/expenses/filter': return response(config, page([{ ...expense, id: Number(config.params?.categoryId) || 1 }], config.params?.page ?? 0))
    case '/api/expense-categories': return response(config, [{ id: 1, name: 'Fixas', description: null }])
    case '/restock/orders': return response(config, [])
    case '/api/reports': return response(config, report)
    case '/api/reports/summary': return response(config, { report, categoryRevenue: [], categoryExpenses: [], categoryProfit: [] })
    case '/api/reports/category-revenue':
    case '/api/reports/category-expenses':
    case '/api/reports/category-profit': return response(config, [])
    default: throw new Error(`Unexpected request: ${config.method} ${config.url}`)
  }
})

const reads = (url: string) => adapter.mock.calls.filter(([config]) => config.method === 'get' && config.url === url).length

function renderApp(path = '/dashboard') {
  window.history.replaceState({}, '', path)
  return render(<QueryClientProvider client={queryClient}><App /></QueryClientProvider>)
}

beforeEach(() => {
  queryClient.clear()
  queryClient.setDefaultOptions({ queries: { staleTime: 60_000, gcTime: 15 * 60_000, retry: false } })
  localStorage.setItem('token', 'test-session')
  stock = 10
  failReads = false
  failWrites = false
  adapter.mockClear()
  api.defaults.adapter = adapter
})

afterEach(() => {
  cleanup()
  queryClient.clear()
  focusManager.setFocused(undefined)
  api.defaults.adapter = originalAdapter
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('cache entre telas', () => {
  it.each([
    ['/dashboard', 'Carregando dashboard'],
    ['/produtos', 'Carregando produtos'],
    ['/vendas', 'Carregando vendas'],
    ['/despesas', 'Carregando despesas'],
    ['/reposicao', 'Carregando pedidos de reposição'],
  ])('exibe skeleton acessível durante a primeira busca em %s', async (path, label) => {
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    const handler = adapter.getMockImplementation()!
    adapter.mockImplementation(async config => { await pending; return handler(config) })
    renderApp(path)
    expect(screen.getByRole('status', { name: label }).getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByText('R$ 0,00')).toBeNull()
    await act(async () => { release() })
    await waitFor(() => expect(screen.queryByRole('status', { name: label })).toBeNull())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('mostra skeleton apenas na geração inicial do relatório', async () => {
    renderApp('/relatorios')
    let release!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    const handler = adapter.getMockImplementation()!
    adapter.mockImplementation(async config => { await pending; return handler(config) })
    fireEvent.click(screen.getByRole('button', { name: 'Gerar relatório' }))
    expect(screen.getByRole('status', { name: 'Carregando relatório' })).toBeTruthy()
    await act(async () => { release() })
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Carregando relatório' })).toBeNull())
    expect(screen.getByText('Lucro estimado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Gerar relatório' }))
    expect(screen.queryByRole('status', { name: 'Carregando relatório' })).toBeNull()
    expect(screen.getByText('Lucro estimado')).toBeTruthy()
  })

  it('gera relatório com uma chamada, reaproveita o período e invalida após despesa', async () => {
    renderApp('/relatorios')
    expect(reads('/api/reports/summary')).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Gerar relatório' }))
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Carregando relatório' })).toBeNull())
    await screen.findByRole('button', { name: 'Gerar relatório' })
    expect(reads('/api/reports/summary')).toBe(1)
    expect(reads('/api/reports')).toBe(0)
    expect(reads('/api/reports/category-revenue')).toBe(0)
    fireEvent.click(screen.getByRole('button', { name: 'Gerar relatório' }))
    expect(reads('/api/reports/summary')).toBe(1)
    await act(async () => { await api.post('/api/expenses', {}) })
    await waitFor(() => expect(reads('/api/reports/summary')).toBe(2))
    expect(screen.getByText('Lucro estimado')).toBeTruthy()
    expect(screen.queryByRole('status', { name: 'Carregando relatório' })).toBeNull()
  })

  it('separa os relatórios por período', async () => {
    const first = reportOptions('2026-01-01', '2026-01-31')
    const second = reportOptions('2026-02-01', '2026-02-28')
    const data = await queryClient.fetchQuery(first)
    expect(await queryClient.fetchQuery(first)).toBe(data)
    await queryClient.fetchQuery(second)
    expect(reads('/api/reports/summary')).toBe(2)
    expect(adapter.mock.calls.filter(([config]) => config.url === '/api/reports/summary').map(([config]) => config.params))
      .toEqual([{ start: '2026-01-01', end: '2026-01-31' }, { start: '2026-02-01', end: '2026-02-28' }])
  })

  it('reaproveita as quatro telas ao navegar e carrega catálogo apenas ao abrir nova venda', async () => {
    renderApp()
    await screen.findByRole('heading', { name: 'Dashboard' })
    for (const [route, text] of [['Produtos', 'Radiador teste'], ['Vendas', 'Cliente teste'], ['Despesas', 'Aluguel teste']]) {
      fireEvent.click(screen.getByRole('link', { name: route }))
      await screen.findAllByText(text)
    }
    for (const [route, text] of [['Dashboard', 'Dashboard'], ['Produtos', 'Radiador teste'], ['Vendas', 'Cliente teste'], ['Despesas', 'Aluguel teste']]) {
      fireEvent.click(screen.getByRole('link', { name: route }))
      expect(screen.queryByText('Carregando...')).toBeNull()
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    }
    expect(reads('/api/dashboard/summary')).toBe(1)
    expect(reads('/products')).toBe(1)
    expect(reads('/sales')).toBe(1)
    expect(reads('/api/expenses')).toBe(1)
    fireEvent.click(screen.getByRole('link', { name: 'Vendas' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Nova venda' }))
    await waitFor(() => expect(queryClient.getQueryData(productCatalogOptions().queryKey)).toBeTruthy())
    expect(adapter.mock.calls.filter(([config]) => config.url === '/products' && config.params?.size === 50)).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Nova venda' }))
    expect(adapter.mock.calls.filter(([config]) => config.url === '/products' && config.params?.size === 50)).toHaveLength(2)
  })

  it('revalida dados antigos em segundo plano ao voltar à janela', async () => {
    renderApp('/produtos')
    await screen.findByText('Radiador teste')
    const future = Date.now() + 61_000
    vi.spyOn(Date, 'now').mockReturnValue(future)
    stock = 9
    await act(async () => { focusManager.setFocused(false); focusManager.setFocused(true) })
    await waitFor(() => expect(reads('/products')).toBe(2))
    expect(screen.getByText('Radiador teste')).toBeTruthy()
    expect(screen.queryByText('Carregando...')).toBeNull()
    expect(screen.queryByRole('status', { name: 'Carregando produtos' })).toBeNull()
  })

  it('preserva os dados carregados e oferece nova tentativa quando a atualização falha', async () => {
    renderApp('/produtos')
    await screen.findByText('Radiador teste')
    failReads = true
    await act(async () => { await queryClient.invalidateQueries({ queryKey: ['products'] }) })
    expect((await screen.findByRole('alert')).textContent).toContain('últimos dados carregados')
    expect(screen.getByText('Radiador teste')).toBeTruthy()
    failReads = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  })

  it('limpa dados e token ao sair', async () => {
    renderApp()
    await screen.findByRole('heading', { name: 'Dashboard' })
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    await screen.findByRole('button', { name: 'Entrar' })
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('aplica filtros de despesas na página zero e busca por descrição sem outra requisição', async () => {
    renderApp('/despesas')
    await screen.findByText('Aluguel teste')
    fireEvent.click(screen.getByRole('button', { name: 'Próximo →' }))
    await waitFor(() => expect(adapter.mock.calls.some(([config]) => config.url === '/api/expenses' && config.params.page === 1)).toBe(true))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    await screen.findByText('Aluguel teste')
    const filtered = adapter.mock.calls.filter(([config]) => config.url === '/api/expenses/filter')
    expect(filtered).toHaveLength(1)
    expect(filtered[0][0].params).toMatchObject({ page: 0, categoryId: '1' })
    const count = adapter.mock.calls.length
    fireEvent.change(screen.getByPlaceholderText('Buscar por descrição...'), { target: { value: 'inexistente' } })
    expect(screen.queryByText('Aluguel teste')).toBeNull()
    expect(adapter.mock.calls).toHaveLength(count)
  })

  it('limpa o cache anterior antes de entrar com outra conta', async () => {
    const options = productsOptions(0, '', '')
    await queryClient.fetchQuery(options)
    renderApp('/login')
    fireEvent.change(screen.getByPlaceholderText('Login'), { target: { value: 'outra-conta' } })
    fireEvent.change(screen.getByPlaceholderText('Senha'), { target: { value: 'senha-teste' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    expect(queryClient.getQueryData(options.queryKey)).toBeUndefined()
    expect(localStorage.getItem('token')).toBe('new-session')
  })

  it('limpa cache e sessão quando a API rejeita o token atual', async () => {
    await queryClient.fetchQuery(productsOptions(0, '', ''))
    const location = { href: '/' }
    vi.stubGlobal('window', { location })
    adapter.mockImplementationOnce(async config => {
      throw new AxiosError('Não autorizado', 'ERR_BAD_REQUEST', config, undefined, response(config, {}, 401))
    })
    await expect(api.get('/private')).rejects.toThrow('Não autorizado')
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(localStorage.getItem('token')).toBeNull()
    expect(location.href).toBe('/login')
  })

  it('não encerra nova sessão ao receber 401 atrasado da conta anterior', async () => {
    let rejectOld!: () => void
    let started!: () => void
    const pending = new Promise<void>(resolve => { rejectOld = resolve })
    const beginning = new Promise<void>(resolve => { started = resolve })
    adapter.mockImplementationOnce(async config => {
      started()
      await pending
      throw new AxiosError('Token anterior expirado', 'ERR_BAD_REQUEST', config, undefined, response(config, {}, 401))
    })
    const oldRequest = api.get('/private').catch(error => error)
    await beginning
    localStorage.setItem('token', 'new-session')
    queryClient.setQueryData(['products', 'new-session'], [product])
    rejectOld()
    await oldRequest
    expect(localStorage.getItem('token')).toBe('new-session')
    expect(queryClient.getQueryData(['products', 'new-session'])).toEqual([product])
  })
})

describe('chaves e invalidação das gravações', () => {
  it('separa páginas e filtros e reaproveita buscas equivalentes', async () => {
    const a = await queryClient.fetchQuery(productsOptions(0, ' radiador ', '1'))
    expect(await queryClient.fetchQuery(productsOptions(0, 'radiador', '1'))).toBe(a)
    await queryClient.fetchQuery(productsOptions(1, 'radiador', '1'))
    await queryClient.fetchQuery(productsOptions(0, 'radiador', '2'))
    expect(reads('/products')).toBe(3)
    const first = await queryClient.fetchQuery(expensesOptions(0, { start: '2026-01-01', end: '2026-01-31', categoryId: '1' }))
    const second = await queryClient.fetchQuery(expensesOptions(1, { start: '2026-02-01', end: '2026-02-28', categoryId: '2' }))
    expect(first.content[0].id).toBe(1)
    expect(second.content[0].id).toBe(2)
    expect(second.number).toBe(1)
    expect(reads('/api/expenses/filter')).toBe(2)
  })

  it('invalida vendas, produtos e dashboard após venda, mantendo despesas e categorias', async () => {
    const options = [dashboardOptions('2026-12-01', '2026-12-31'), productsOptions(0, '', ''), productsOptions(1, '', ''), salesOptions(0), productCatalogOptions(), expensesOptions(0, { start: '', end: '', categoryId: '' }), categoriesOptions(), reportOptions('2026-12-01', '2026-12-31')]
    await Promise.all([
      queryClient.fetchQuery(dashboardOptions('2026-12-01', '2026-12-31')),
      queryClient.fetchQuery(productsOptions(0, '', '')),
      queryClient.fetchQuery(productsOptions(1, '', '')),
      queryClient.fetchQuery(salesOptions(0)),
      queryClient.fetchQuery(productCatalogOptions()),
      queryClient.fetchQuery(expensesOptions(0, { start: '', end: '', categoryId: '' })),
      queryClient.fetchQuery(categoriesOptions()),
      queryClient.fetchQuery(reportOptions('2026-12-01', '2026-12-31')),
    ])
    await api.post('/sales', { items: [] })
    for (const option of options) {
      const shouldInvalidate = ['dashboard', 'products', 'sales', 'reports'].includes(String(option.queryKey[0]))
      expect(queryClient.getQueryState(option.queryKey)?.isInvalidated).toBe(shouldInvalidate)
    }
    expect((await queryClient.fetchQuery(productsOptions(0, '', ''))).content[0].stock).toBe(9)
  })

  it('invalida despesas e dashboard após editar e excluir despesa', async () => {
    const dashboard = dashboardOptions('2026-12-01', '2026-12-31')
    const expenses = expensesOptions(0, { start: '', end: '', categoryId: '' })
    for (const method of ['put', 'delete'] as const) {
      await queryClient.fetchQuery(dashboard)
      await queryClient.fetchQuery(expenses)
      await api[method]('/api/expenses/1')
      expect(queryClient.getQueryState(dashboard.queryKey)?.isInvalidated).toBe(true)
      expect(queryClient.getQueryState(expenses.queryKey)?.isInvalidated).toBe(true)
    }
  })

  it('não invalida dados quando a gravação falha', async () => {
    const options = productsOptions(0, '', '')
    const original = await queryClient.fetchQuery(options)
    failWrites = true
    await expect(api.put('/products/1', {})).rejects.toThrow('Falha de teste')
    expect(queryClient.getQueryState(options.queryKey)?.isInvalidated).toBe(false)
    expect(await queryClient.fetchQuery(options)).toBe(original)
    expect(reads('/products')).toBe(1)
  })

  it('cancela busca inicial antiga antes de invalidar após gravação', async () => {
    let release!: () => void
    let started!: () => void
    const pending = new Promise<void>(resolve => { release = resolve })
    const beginning = new Promise<void>(resolve => { started = resolve })
    adapter.mockImplementationOnce(async config => {
      const oldData = page([{ ...product, stock: 10 }])
      started()
      await pending
      return response(config, oldData)
    })
    const options = productsOptions(0, '', '')
    const oldFetch = queryClient.fetchQuery(options).catch(() => undefined)
    await beginning
    await api.patch('/products/1/toggle-active')
    expect((await queryClient.fetchQuery(options)).content[0].stock).toBe(9)
    release()
    await oldFetch
    expect(queryClient.getQueryData(options.queryKey)?.content[0].stock).toBe(9)
  })
})
