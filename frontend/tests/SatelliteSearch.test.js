import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import TelemetryFilters from '../src/components/TelemetryFilters.vue'
import { deferred, fakeFetch, json, mountWithStore, page } from './helpers.js'

async function wait(ms = 200) {
  await vi.advanceTimersByTimeAsync(ms)
  await flushPromises()
}

function setup() {
  const wrapper = mountWithStore(TelemetryFilters)
  const input = wrapper.find('#filter-satellite-id')
  const options = () => wrapper.findAll('[role="option"]').map((option) => option.text())
  const press = async (key) => {
    await input.trigger('keydown', { key })
    await flushPromises()
  }
  return { wrapper, input, options, press }
}

describe('SatelliteSearch', () => {
  // Only the timers the debounce uses, so flushPromises still works.
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => vi.useRealTimers())

  it('searches once, after a pause in typing', async () => {
    const calls = fakeFetch(json(['KESTREL-2']))
    const { input, options } = setup()

    await input.setValue('k')
    await wait(199)
    await input.setValue(' ke ')
    await wait(199)
    expect(calls).toEqual([])
    await wait(1)

    expect(calls.map(({ path, query }) => [path, query])).toEqual([
      ['/satellites', { search: 'ke' }],
    ])
    expect(options()).toEqual(['KESTREL-2'])
    expect(input.attributes('aria-expanded')).toBe('true')
  })

  it('ignores the answer to an older search', async () => {
    const older = deferred()
    fakeFetch(older.promise, json(['KESTREL-2']))
    const { input, options } = setup()

    await input.setValue('k')
    await wait()
    await input.setValue('ke')
    await wait()
    older.resolve(json(['OLD']))
    await flushPromises()

    expect(options()).toEqual(['KESTREL-2'])
  })

  it('moves with the arrows, wraps, and applies the option chosen with Enter', async () => {
    const calls = fakeFetch(json(['A-1', 'B-2', 'C-3']), page())
    const { wrapper, input, options, press } = setup()
    await wrapper.find('#filter-status').setValue('warning')

    await press('ArrowDown') // opens at once, listing everything
    expect(calls[0].query).toEqual({ search: '' })
    const active = () => input.attributes('aria-activedescendant')
    await press('ArrowUp')
    expect(active()).toBe('filter-satellite-id-option-2')
    await press('ArrowDown')
    expect(active()).toBe('filter-satellite-id-option-0')
    await press('ArrowDown')
    await press('Enter')

    expect(input.element.value).toBe('B-2')
    expect(options()).toEqual([])
    expect(calls).toHaveLength(2)
    expect(calls[1].query).toMatchObject({ satelliteId: 'B-2', status: 'warning' })
  })

  it('applies the option that is clicked', async () => {
    const calls = fakeFetch(json(['A-1', 'B-2']), page())
    const { wrapper, input } = setup()

    await input.trigger('click')
    await flushPromises()
    await wrapper.findAll('[role="option"]')[1].trigger('click')
    await flushPromises()

    expect(input.element.value).toBe('B-2')
    expect(calls).toHaveLength(2)
    expect(calls[1].query.satelliteId).toBe('B-2')
  })

  it.each([
    ['Escape', (input) => input.trigger('keydown', { key: 'Escape' })],
    ['leaving the field', (input) => input.trigger('blur')],
  ])('closes on %s and keeps the text', async (_, leave) => {
    fakeFetch(json(['KESTREL-2']))
    const { input, options } = setup()
    await input.setValue('ke')
    await wait()

    await leave(input)

    expect(options()).toEqual([])
    expect(input.element.value).toBe('ke')
  })

  it('says when nothing matches, and closes when the field is emptied', async () => {
    fakeFetch(json([]))
    const { wrapper, input, options } = setup()
    const status = () => wrapper.find('[role="status"]').text()

    await input.setValue('zz')
    await wait()
    expect(status()).toBe('No matching satellite IDs')
    expect(options()).toEqual([])

    await input.setValue('')
    expect(status()).toBe('')
  })

  it('leaves typing and Apply working when the search fails', async () => {
    const calls = fakeFetch(new Response('', { status: 500 }), page())
    const { wrapper, input, options } = setup()

    await input.setValue('SAT-1')
    await wait()
    expect(options()).toEqual([])
    expect(wrapper.find('[role="status"]').text()).toBe('')

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(calls[1].query.satelliteId).toBe('SAT-1')
  })

  it('does not open later when submitted before the pause ends', async () => {
    const calls = fakeFetch(page())
    const { wrapper, input, options, press } = setup()

    await input.setValue('SAT-1')
    await press('Enter') // nothing active, so the browser would submit the form
    await wrapper.find('form').trigger('submit')
    await wait()

    expect(calls.map(({ path }) => path)).toEqual(['/telemetry'])
    expect(options()).toEqual([])
  })
})
