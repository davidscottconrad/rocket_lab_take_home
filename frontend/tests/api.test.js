import { describe, expect, it } from 'vitest'

import { createTelemetry, deleteTelemetry, fetchTelemetry } from '../src/api.js'
import { fakeFetch, json, page } from './helpers.js'

const UNREACHABLE = "Can't reach the server. Check that it is running and try again."

describe('api', () => {
  it.each([
    ['fetch rejects', new TypeError('Failed to fetch'), undefined],
    ['the proxy answers 502', new Response('', { status: 502 }), 502],
    ['the server answers 503', new Response('', { status: 503 }), 503],
    ['the server answers 504', new Response('', { status: 504 }), 504],
  ])('says the server cannot be reached when %s', async (_, reply, status) => {
    fakeFetch(reply)
    const error = await fetchTelemetry({}).catch((caught) => caught)
    expect([error.message, error.status]).toEqual([UNREACHABLE, status])
  })

  it('names each rejected field of a 422', async () => {
    const detail = [
      { loc: ['body', 'altitude'], msg: 'Input should be greater than 0' },
      { loc: ['body', 'status'], msg: 'Field required' },
    ]
    fakeFetch(json({ detail }, 422))

    await expect(createTelemetry({})).rejects.toMatchObject({
      message: 'altitude: Input should be greater than 0; status: Field required',
      status: 422,
    })
  })

  it('shows the detail of a 409', async () => {
    const detail = 'Storage is full (1000 entries). Delete an entry before adding another.'
    fakeFetch(json({ detail }, 409))

    await expect(createTelemetry({})).rejects.toMatchObject({ message: detail, status: 409 })
  })

  it.each([
    [409, '<html>not JSON</html>'],
    [409, '{}'],
    [422, '<html>not JSON</html>'],
    [500, 'Internal Server Error'],
  ])('gives the general message for a %i it cannot explain', async (status, body) => {
    fakeFetch(new Response(body, { status }))
    await expect(createTelemetry({})).rejects.toMatchObject({
      message: `Something went wrong (status ${status}). Please try again.`,
      status,
    })
  })

  it('leaves empty filters out of the URL', async () => {
    const calls = fakeFetch(page())
    await fetchTelemetry({ satelliteId: '', status: '', page: 2 })
    expect(calls[0].url).toBe('/telemetry?page=2')
  })

  it('accepts the empty 204 answer to a delete', async () => {
    const calls = fakeFetch(new Response(null, { status: 204 }))
    await expect(deleteTelemetry(7)).resolves.toBeNull()
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/telemetry/7' })
  })
})
