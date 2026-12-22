# Satellite Telemetry Dashboard

A small web app for viewing, filtering, adding and deleting satellite telemetry. It has a REST API (Python, FastAPI) and a dashboard (Vue 3) that uses it.

Live demo: https://telemetry.ty1c5shyw0ba6.us-east-1.cs.amazonlightsail.com/

## Requirements

- Python 3.11
- Node 22.12+ or 24 (the tests need it)
- Or just Docker, which needs neither of the above

## Get the code

```sh
git clone https://github.com/davidscottconrad/rocket_lab_take_home.git
cd rocket_lab_take_home
```

## Run with Docker

From the repo root:

```sh
docker build -t telemetry .
docker run --rm -p 8000:8000 telemetry
```

The app is at http://localhost:8000 and the interactive API docs are at http://localhost:8000/docs. Example data is loaded at start; add `-e SEED_DATA=false` before the image name to start empty.

## Run locally

Backend, on port 8000 (on Windows, use `.venv\Scripts\` instead of `.venv/bin/`):

```sh
cd backend
python3.11 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --reload
```

Frontend, in a second terminal from the repo root:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The dev server forwards `/telemetry` and `/satellites` to port 8000. To use an API somewhere else, set `API_URL`, for example `API_URL=http://127.0.0.1:9000 npm run dev`.

## Tests

After the local setup above, each from the repo root:

```sh
cd backend && .venv/bin/pytest
cd frontend && npm test
```

- The backend tests call each endpoint and cover validation, filtering, sorting, paging, the entry limit, the example data and serving the frontend.
- The frontend tests cover the form, table, filters, pagination, store and API calls, with only `fetch` faked.

## API

| Endpoint | Success | Errors |
|---|---|---|
| `GET /telemetry` | 200, `{items, total, page, pageSize}` | 422 invalid parameter |
| `POST /telemetry` | 201, the new entry | 422 invalid body, 409 storage full |
| `GET /telemetry/{id}` | 200, the entry | 404 not found, 422 ID is not an integer |
| `DELETE /telemetry/{id}` | 204 | 404 not found, 422 ID is not an integer |
| `GET /satellites` | 200, array of stored satellite IDs, sorted | 422 invalid parameter |

Parameters for `GET /telemetry`, all optional:

| Parameter | Values | Default |
|---|---|---|
| `satelliteId` | exact match | all |
| `status` | `healthy`, `warning`, `critical` | all |
| `page` | 1 or more | 1 |
| `pageSize` | 1 to 100 | 20 |
| `sortBy` | `timestamp`, `altitude`, `velocity`, `id` (the order entries were added) | `timestamp` |
| `order` | `asc`, `desc` | `desc` |

Parameters for `GET /satellites`, all optional:

| Parameter | Values | Default |
|---|---|---|
| `search` | text the ID contains, ignoring case, at most 64 characters | all |
| `limit` | 1 to 50 | 10 |

Example:

```sh
curl -X POST http://localhost:8000/telemetry \
  -H 'Content-Type: application/json' \
  -d '{"satelliteId": "AURORA-1", "timestamp": "2026-01-15T12:00:00Z", "altitude": 420.5, "velocity": 7.66, "status": "healthy"}'
```

## Approach

- **Storage is a dict in memory**, which the brief allows. It sits behind a repository class, so the endpoints don't know how data is stored. FastAPI runs these endpoints in several threads, so a lock protects the dict.
- **Validation is stricter than Pydantic's defaults.** By default, Pydantic reads the number `1700000000` as a Unix timestamp and the string `"5"` as a number. The API rejects both. The form checks its fields before sending, but the API doesn't rely on that.
- **Filtering, sorting and paging happen in the API.** The browser only holds one page, so sorting there would only sort that page.
- **One container serves both the API and the built frontend.** They share an address, so no CORS setup is needed. In development, the Vite proxy does the same job.
- **The frontend uses Vue 3's Options API with Pinia.** The store holds the list, filters, sorting and errors, and all HTTP calls are in one file.
- **The list reloads after an add or delete**, instead of being changed in the browser. That keeps the order, filters and total correct. After an add, the filters are cleared and the list is sorted by last added, so the new entry is at the top. A reload button (the circular arrow) fetches the list again.

## Assumptions

- `status` is `healthy`, `warning` or `critical`. The brief names only the first and last, as examples.
- Altitude is in km and velocity in km/s. Both must be above zero.
- Timestamps are ISO 8601 (calendar, ordinal or week dates, with or without separators, including `24:00`), with `T` before the time.
- Timestamps must include a timezone and are converted to UTC. The dashboard shows UTC, and the form reads the typed time as UTC.
- `satelliteId` is 1 to 64 characters, not counting spaces at either end. Filtering on it is an exact, case-sensitive match; the dashboard's search only suggests stored IDs, ignoring case.
- "Retrieve all" means all pages: `GET /telemetry` is paginated by default.
- The API stores at most 1,000 entries, because a public demo without a login needs some limit.
- Data is lost on restart, and the API must run as one process, because each process would have its own copy.
- Example data is loaded at every start, so the dashboard isn't empty.

## Known limitations

`npm ci` reports 5 moderate vulnerabilities. It may also print a deprecated-package warning, and engine warnings on some Node 22 and 24 versions. These come from dependencies of `@vue/test-utils`, which is only used for tests. `npm audit --omit=dev` reports none, and none of those packages are in the built app. The fix npm proposes is an older version of `@vue/test-utils` that still has 4.

## What I'd do next

- A persistent database
- Authentication
- Live updates, so new entries appear without a reload
- Editing entries
- A request-size limit and rate limiting for a public deployment
- End-to-end tests in a real browser
