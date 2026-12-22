const BASE_URL = '/telemetry'

async function request(url, options) {
  const response = await fetch(url, options)
  // fetch only rejects on network failure, so check the status ourselves.
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }
  // 204 has no body, so there is nothing to parse.
  if (response.status === 204) {
    return null
  }
  return response.json()
}

export function fetchTelemetry(params) {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    // An empty filter means "all", and the API would reject status="".
    if (value) {
      query.append(name, value)
    }
  }
  return request(`${BASE_URL}?${query}`)
}

export function createTelemetry(entry) {
  return request(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
  })
}

export function deleteTelemetry(id) {
  return request(`${BASE_URL}/${id}`, { method: 'DELETE' })
}
