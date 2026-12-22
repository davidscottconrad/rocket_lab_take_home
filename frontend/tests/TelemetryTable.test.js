import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TelemetryTable from '../src/components/TelemetryTable.vue'
import { useTelemetryStore } from '../src/stores/telemetry.js'
import { deferred, entry, fakeFetch, mountWithStore, page } from './helpers.js'

async function mountLoaded() {
  const wrapper = mountWithStore(TelemetryTable)
  await useTelemetryStore().loadEntries()
  return wrapper
}

const deleteButtons = (wrapper) => wrapper.findAll('button[aria-label^="Delete"]')

const dialogButton = (wrapper, text) =>
  wrapper.findAll('dialog button').find((button) => button.text() === text)

describe('TelemetryTable', () => {
  it('shows the time in UTC', async () => {
    fakeFetch(page([entry(1)]))
    const wrapper = await mountLoaded()
    expect(wrapper.text()).toContain('2026-03-01 12:30:15')
  })

  it('asks first, and sends nothing when cancelled', async () => {
    const calls = fakeFetch(page([entry(1)]))
    const wrapper = await mountLoaded()

    await deleteButtons(wrapper)[0].trigger('click')
    expect(wrapper.find('dialog').text()).toContain('entry for SAT-1')
    await dialogButton(wrapper, 'Cancel').trigger('click')

    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(calls).toHaveLength(1)
  })

  it('deletes the chosen row once confirmed, then reloads', async () => {
    const calls = fakeFetch(
      page([entry(1), entry(2)]),
      new Response(null, { status: 204 }),
      page([entry(1)]),
    )
    const wrapper = await mountLoaded()

    await deleteButtons(wrapper)[1].trigger('click')
    await dialogButton(wrapper, 'Delete').trigger('click')
    await flushPromises()

    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/telemetry/2' })
    expect(calls[2].method).toBe('GET')
    expect(deleteButtons(wrapper)).toHaveLength(1)
  })

  it.each([
    ['Timestamp', 'timestamp', 'asc', 'ascending'],
    ['Altitude', 'altitude', 'desc', 'descending'],
    ['Velocity', 'velocity', 'desc', 'descending'],
  ])('sorts by %s and marks only that column', async (label, sortBy, order, ariaSort) => {
    const calls = fakeFetch(page(), page())
    const wrapper = await mountLoaded()

    const header = wrapper.findAll('th button').find((button) => button.text().includes(label))
    await header.trigger('click')
    await flushPromises()

    expect(calls[1].query).toMatchObject({ sortBy, order })
    const sorted = wrapper.findAll('th[aria-sort]')
    expect(sorted.map((th) => th.attributes('aria-sort'))).toEqual([ariaSort])
    expect(sorted[0].text()).toContain(label)
  })

  it('says "No entries." only once an empty load has finished', async () => {
    const reply = deferred()
    fakeFetch(reply.promise)
    const wrapper = mountWithStore(TelemetryTable)
    const load = useTelemetryStore().loadEntries()
    await flushPromises()
    expect(wrapper.text()).not.toContain('No entries.')

    reply.resolve(page())
    await load
    await flushPromises()
    expect(wrapper.text()).toContain('No entries.')
  })
})
