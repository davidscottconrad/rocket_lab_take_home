import { beforeEach, describe, expect, it } from 'vitest'

import { useTelemetryStore } from '../src/stores/telemetry.js'
import { deferred, entry, fakeFetch, freshPinia, json, page } from './helpers.js'

const serverError = () => new Response('', { status: 500 })
const noContent = () => new Response(null, { status: 204 })

describe('telemetry store', () => {
  let store
  beforeEach(() => {
    freshPinia()
    store = useTelemetryStore()
  })

  it('clears the rows after a failed load and retries the same request', async () => {
    const calls = fakeFetch(
      page([entry(1)], { total: 50, page: 2 }),
      serverError(),
      page([entry(2)], { total: 50, page: 2 }),
    )
    store.$patch({ filters: { status: 'warning' }, sortBy: 'altitude', order: 'asc' })
    await store.goToPage(2)
    await store.loadEntries()

    expect(store).toMatchObject({
      items: [],
      total: 0,
      page: 2,
      filters: { status: 'warning' },
      sortBy: 'altitude',
      order: 'asc',
    })
    expect(store.loadError).toContain('went wrong')

    await store.retry()

    expect(calls[2].url).toBe(calls[1].url)
    expect(store.loadError).toBeNull()
    expect(store.items).toEqual([entry(2)])
  })

  it('reloads and explains when the entry was already deleted', async () => {
    fakeFetch(page([entry(1)]), json({ detail: 'not found' }, 404), page())
    await store.loadEntries()
    await store.deleteEntry(1)

    expect(store.items).toEqual([])
    expect(store.deleteError).toBe('That entry was already deleted.')
  })

  it('keeps the rows and does not reload when a delete fails', async () => {
    const calls = fakeFetch(page([entry(1)]), serverError())
    await store.loadEntries()
    await store.deleteEntry(1)

    expect(store.items).toEqual([entry(1)])
    expect(store.deleteError).toContain('went wrong')
    expect(calls).toHaveLength(2)
  })

  it('loads the last page when the current one no longer exists', async () => {
    const calls = fakeFetch(
      noContent(),
      page([], { total: 20, page: 2 }),
      page([entry(1)], { total: 20 }),
    )
    store.page = 2
    await store.deleteEntry(21)

    expect(calls.slice(1).map((call) => call.query.page)).toEqual(['2', '1'])
    expect(store).toMatchObject({ page: 1, items: [entry(1)], loading: false })
  })

  const outcomes = [
    ['succeeds', (reply) => reply.resolve(page([entry(1)]))],
    ['fails', (reply) => reply.reject(new TypeError('offline'))],
  ]

  it.each(outcomes)('ignores an older load that %s after a newer one', async (_, finish) => {
    const older = deferred()
    fakeFetch(older.promise, page([entry(2)]))
    const first = store.loadEntries()
    await store.loadEntries()

    finish(older)
    await first

    expect(store).toMatchObject({ items: [entry(2)], loadError: null, loading: false })
  })

  it.each(outcomes)('keeps loading when an older load %s first', async (_, finish) => {
    const older = deferred()
    const newer = deferred()
    fakeFetch(older.promise, newer.promise)
    const first = store.loadEntries()
    const second = store.loadEntries()

    finish(older)
    await first
    expect(store).toMatchObject({ items: [], loadError: null, loading: true })

    newer.resolve(page([entry(2)]))
    await second
    expect(store).toMatchObject({ items: [entry(2)], loading: false })
  })

  it.each([
    ['filtering', () => store.applyFilters({ satelliteId: 'SAT-1', status: '' })],
    ['sorting', () => store.sort('velocity')],
  ])('returns to page 1 after %s', async (_, change) => {
    const calls = fakeFetch(page())
    store.page = 3
    await change()
    expect(calls[0].query.page).toBe('1')
  })

  it('flips the order on the same column and starts descending on a new one', async () => {
    const calls = fakeFetch(page(), page(), page(), page())
    await store.sort('timestamp')
    await store.sort('altitude')
    await store.sort('altitude')
    await store.sort('altitude')

    expect(calls.map(({ query }) => `${query.sortBy} ${query.order}`)).toEqual([
      'timestamp asc',
      'altitude desc',
      'altitude asc',
      'altitude desc',
    ])
  })

  it('shows everything, last added first, after an add, so the entry is not hidden', async () => {
    const calls = fakeFetch(json(entry(1), 201), page([entry(1)]))
    store.$patch({ filters: { satelliteId: 'OTHER', status: 'critical' }, sortBy: 'altitude', order: 'asc', page: 3 })
    await store.addEntry(entry(1))

    expect(calls[1].query).toMatchObject({ page: '1', sortBy: 'id', order: 'desc' })
    expect(calls[1].query).not.toHaveProperty('satelliteId')
    expect(calls[1].query).not.toHaveProperty('status')
    expect(store.addNotice).toBe('Added an entry for SAT-1.')
  })
})
