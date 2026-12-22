import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TelemetryPagination from '../src/components/TelemetryPagination.vue'
import { useTelemetryStore } from '../src/stores/telemetry.js'
import { fakeFetch, mountWithStore, page } from './helpers.js'

describe('TelemetryPagination', () => {
  it('moves between pages and stops at both ends', async () => {
    // 40 entries make two pages.
    const reply = (number) => page([], { total: 40, page: number })
    const calls = fakeFetch(reply(1), reply(2), reply(1))
    const wrapper = mountWithStore(TelemetryPagination)
    await useTelemetryStore().loadEntries()
    const [previous, next] = wrapper.findAll('button')
    const disabled = () => [previous.element.disabled, next.element.disabled]
    expect(disabled()).toEqual([true, false])

    await next.trigger('click')
    await flushPromises()
    expect(calls[1].query.page).toBe('2')
    expect(disabled()).toEqual([false, true])

    await previous.trigger('click')
    await flushPromises()
    expect(calls[2].query.page).toBe('1')
    expect(disabled()).toEqual([true, false])
  })
})
