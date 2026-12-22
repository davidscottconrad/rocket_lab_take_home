const BASE_URL = '/telemetry'
// These are read by people using the dashboard, so no status codes or jargon.
const UNREACHABLE =
  "We couldn't connect. Check your internet connection, or try again in a few minutes."
const SOMETHING_WRONG = 'Something went wrong on our end. Please try again.'
const FULL = 'The list is full. Delete an entry to make room for a new one.'

// The API's field names, as the screen labels them.
const FIELD_NAMES = {
  satelliteId: 'satellite ID',
  timestamp: 'date and time',
  altitude: 'altitude',
  velocity: 'velocity',
  status: 'health status',
}

// Turns a failed response into a sentence that can be shown to the user.
async function errorMessage(response) {
  // Vite's proxy answers 502 when the API is down.
  if ([502, 503, 504].includes(response.status)) {
    return UNREACHABLE
  }
  if (response.status === 409) {
    return FULL
  }
  if (response.status === 422) {
    return rejectedMessage(response)
  }
  return SOMETHING_WRONG
}

// Names the fields the API refused, leaving out its technical explanation.
async function rejectedMessage(response) {
  let names = []
  try {
    const body = await response.json()
    // loc is a path such as ["body", "altitude"]; its end names the field.
    names = body.detail.map((item) => FIELD_NAMES[item.loc.at(-1)]).filter(Boolean)
  } catch {
    // Not the API's JSON, so there are no fields to name.
  }
  if (names.length === 0) return SOMETHING_WRONG
  return `Please check the ${names.join(' and ')}, then try again.`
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
