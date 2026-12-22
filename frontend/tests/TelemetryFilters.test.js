import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TelemetryFilters from '../src/components/TelemetryFilters.vue'
import { useTelemetryStore } from '../src/stores/telemetry.js'
import { fakeFetch, mountWithStore, page } from './helpers.js'

describe('TelemetryFilters', () => {
  it('uses what was typed only after Apply or Clear', async () => {
    const calls = fakeFetch(page(), page(), page())
    const wrapper = mountWithStore(TelemetryFilters)
    const id = wrapper.find('#filter-satellite-id')
    const status = wrapper.find('#filter-status')

    await id.setValue('  SAT-1  ')
    await status.setValue('warning')
    expect(calls).toEqual([])

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(calls[0].query).toMatchObject({ satelliteId: 'SAT-1', status: 'warning' })

    await id.setValue('SAT-2')
    await useTelemetryStore().loadEntries()
    expect(calls[1].query.satelliteId).toBe('SAT-1')

    await wrapper.find('button[type="button"]').trigger('click')
    await flushPromises()
    expect([id.element.value, status.element.value]).toEqual(['', ''])
    expect(calls[2].query).not.toHaveProperty('satelliteId')
    expect(calls[2].query).not.toHaveProperty('status')
  })
})
