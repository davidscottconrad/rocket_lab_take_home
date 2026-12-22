import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, onTestFinished, vi } from 'vitest'

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

export function page(items = [], { total = items.length, page = 1 } = {}) {
  return json({ items, total, page, pageSize: 20 })
}

export function entry(id, fields) {
  return {
    id,
    satelliteId: `SAT-${id}`,
    timestamp: '2026-03-01T12:30:15Z',
    altitude: 550,
    velocity: 7.6,
    status: 'healthy',
    ...fields,
  }
}

// A response the test hands over later, to control the order of arrival.
export function deferred() {
  let resolve, reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

// Replaces fetch. Each request takes the next reply: a Response, an Error to
// reject with, or a deferred promise. Returns the requests made.
export function fakeFetch(...replies) {
  const calls = []
  const unexpected = []
  vi.stubGlobal('fetch', async (url, { method = 'GET', body } = {}) => {
    const { pathname, searchParams } = new URL(url, 'http://test')
    const query = Object.fromEntries(searchParams)
    calls.push({ method, url, path: pathname, query, body: body && JSON.parse(body) })
    if (replies.length === 0) {
      unexpected.push(`${method} ${url}`)
      throw new Error('Unexpected request')
    }
    const reply = replies.shift()
    if (reply instanceof Error) throw reply
    return reply
  })
  // Checked here because api.js would turn the throw into a normal error message.
  onTestFinished(() => expect(unexpected, 'unexpected requests').toEqual([]))
  return calls
}

export function freshPinia() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return pinia
}

export function mountWithStore(component) {
  return mount(component, { global: { plugins: [freshPinia()] } })
}
