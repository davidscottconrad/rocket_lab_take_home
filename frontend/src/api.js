const BASE_URL = '/telemetry'
const UNREACHABLE = "Can't reach the server. Check that it is running and try again."

// Turns a failed response into a sentence that can be shown to the user.
async function errorMessage(response) {
  // Vite's proxy answers 502 when the API is down.
  if ([502, 503, 504].includes(response.status)) {
    return UNREACHABLE
  }
  try {
    if (response.status === 409) {
      const { detail } = await response.json()
      // The API's detail is already a sentence for the user.
      if (typeof detail === 'string') return detail
    }
    if (response.status === 422) {
      const body = await response.json()
      // loc is a path such as ["body", "altitude"]; its end names the field.
      return body.detail.map((item) => `${item.loc.at(-1)}: ${item.msg}`).join('; ')
    }
  } catch {
    // Not the API's JSON, so use the general message below.
  }
  return `Something went wrong (status ${response.status}). Please try again.`
}

async function request(url, options) {
  let response
  try {
    response = await fetch(url, options)
  } catch {
    // fetch only rejects when no response arrived at all.
    throw new Error(UNREACHABLE)
  }
  if (!response.ok) {
    const error = new Error(await errorMessage(response))
    error.status = response.status
    throw error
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

export function searchSatellites(search) {
  return request(`/satellites?${new URLSearchParams({ search })}`)
}
