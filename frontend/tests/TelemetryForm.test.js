import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TelemetryForm from '../src/components/TelemetryForm.vue'
import { entry, fakeFetch, json, mountWithStore, page } from './helpers.js'

const VALID = {
  '#satellite-id': '  SAT-1  ',
  '#timestamp': '2026-03-01T12:30:15',
  '#altitude': '550.5',
  '#velocity': '7.6',
  '#status': 'warning',
}

// Empty values are left untouched, as a user would leave them.
async function mountFilled(values) {
  const wrapper = mountWithStore(TelemetryForm)
  for (const [field, value] of Object.entries(values)) {
    if (value) await wrapper.find(field).setValue(value)
  }
  return wrapper
}

async function submit(wrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

const errorTexts = (wrapper) => wrapper.findAll('.error').map((error) => error.text())
const typedValues = (wrapper) =>
  Object.keys(VALID).map((field) => wrapper.find(field).element.value)

describe('TelemetryForm', () => {
  it.each([
    ['a blank satellite ID', '#satellite-id', '   ', 'Enter a satellite ID.'],
    ['a 65-character satellite ID', '#satellite-id', 'x'.repeat(65), 'Satellite ID can be up to 64 characters.'],
    ['a missing timestamp', '#timestamp', '', 'Enter both a date and a time.'],
    ['an empty altitude', '#altitude', '', 'Enter an altitude above 0.'],
    ['a zero altitude', '#altitude', '0', 'Enter an altitude above 0.'],
    ['a negative altitude', '#altitude', '-1', 'Enter an altitude above 0.'],
    ['an empty velocity', '#velocity', '', 'Enter a velocity above 0.'],
    ['a zero velocity', '#velocity', '0', 'Enter a velocity above 0.'],
    ['a negative velocity', '#velocity', '-1', 'Enter a velocity above 0.'],
    ['no status', '#status', '', 'Choose a health status.'],
  ])('rejects %s without sending anything', async (_, field, value, message) => {
    const calls = fakeFetch()
    const wrapper = await mountFilled({ ...VALID, [field]: value })
    await submit(wrapper)

    expect(errorTexts(wrapper)).toEqual([message])
    expect(calls).toEqual([])
  })

  it('shows all five errors for an empty form', async () => {
    const calls = fakeFetch()
    const wrapper = await mountFilled({})
    await submit(wrapper)

    expect(errorTexts(wrapper)).toHaveLength(5)
    expect(calls).toEqual([])
  })

  it('sends the typed time as UTC, then clears the form', async () => {
    // Guards the test itself: in UTC, a local-time bug would not show.
    expect(new Date().getTimezoneOffset()).not.toBe(0)
    const calls = fakeFetch(json(entry(1), 201), page([entry(1)]))
    const wrapper = await mountFilled(VALID)
    await submit(wrapper)

    expect(calls[0]).toMatchObject({ method: 'POST', path: '/telemetry' })
    expect(calls[0].body).toStrictEqual({
      satelliteId: 'SAT-1',
      timestamp: '2026-03-01T12:30:15Z',
      altitude: 550.5,
      velocity: 7.6,
      status: 'warning',
    })
    expect(typedValues(wrapper)).toEqual(['', '', '', '', ''])
  })

  it('keeps the input and shows why a save failed, until a retry works', async () => {
    fakeFetch(
      json({ detail: [{ loc: ['body', 'altitude'], msg: 'Too high' }] }, 422),
      json(entry(1), 201),
      page([entry(1)]),
    )
    const wrapper = await mountFilled(VALID)
    await submit(wrapper)

    expect(errorTexts(wrapper)).toEqual(['Please check the altitude, then try again.'])
    expect(typedValues(wrapper)).toEqual(Object.values(VALID))

    await submit(wrapper)
    expect(errorTexts(wrapper)).toEqual([])
  })

  it('removes a message once its field is edited', async () => {
    fakeFetch()
    const wrapper = await mountFilled({})
    await submit(wrapper)
    await wrapper.find('#altitude').setValue('400')

    expect(errorTexts(wrapper)).toHaveLength(4)
    expect(errorTexts(wrapper)).not.toContain('Enter an altitude above 0.')
  })

  it('sends one POST when submitted twice', async () => {
    const calls = fakeFetch(json(entry(1), 201), page([entry(1)]))
    const wrapper = await mountFilled(VALID)
    wrapper.find('form').trigger('submit')
    await submit(wrapper)

    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1)
  })
})
