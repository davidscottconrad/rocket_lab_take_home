import json

import pytest

from app.main import app
from app.repository import TelemetryRepository
from app.routes import get_repository

FIELDS = ["satelliteId", "timestamp", "altitude", "velocity", "status"]


def payload(**overrides):
    valid = {
        "satelliteId": "SAT-1",
        "timestamp": "2026-12-22T12:00:00Z",
        "altitude": 550.5,
        "velocity": 7.6,
        "status": "healthy",
    }
    return valid | overrides


def create(client, **overrides):
    response = client.post("/telemetry", json=payload(**overrides))
    assert response.status_code == 201
    return response.json()


def listing(client, **params):
    response = client.get("/telemetry", params=params)
    assert response.status_code == 200
    return response.json()


def ids(page):
    return [item["id"] for item in page["items"]]


def assert_rejected(client, response, field):
    assert response.status_code == 422
    assert ["body", field] in [error["loc"] for error in response.json()["detail"]]
    assert listing(client)["total"] == 0


# --- create, get, delete ---


def test_create_returns_the_entry_and_stores_it(client):
    entry = create(client, satelliteId="  SAT-1  ", timestamp="2026-12-22T14:30:00+02:00")

    assert entry == payload(id=entry["id"], timestamp="2026-12-22T12:30:00Z")
    assert isinstance(entry["id"], int)
    assert client.get(f"/telemetry/{entry['id']}").json() == entry


def test_integer_numbers_are_accepted(client):
    assert create(client, altitude=550)["altitude"] == 550


def test_longest_satellite_id_is_accepted_and_spaces_do_not_count(client):
    assert create(client, satelliteId=f"  {'x' * 64}  ")["satelliteId"] == "x" * 64


def test_full_storage_is_409_until_an_entry_is_deleted(client):
    repo = TelemetryRepository(max_entries=2)
    app.dependency_overrides[get_repository] = lambda: repo
    first = create(client)
    create(client)

    response = client.post("/telemetry", json=payload())

    assert response.status_code == 409
    assert response.json() == {
        "detail": "Storage is full (2 entries). Delete an entry before adding another."
    }
    assert listing(client)["total"] == 2
    client.delete(f"/telemetry/{first['id']}")
    create(client)


def test_default_limit_is_1000():
    assert TelemetryRepository().max_entries == 1000


@pytest.mark.parametrize("field", FIELDS)
def test_missing_field_is_rejected(client, field):
    body = payload()
    del body[field]

    assert_rejected(client, client.post("/telemetry", json=body), field)


# Each value is raw JSON text, because json= cannot send NaN, Infinity or 1e400.
BAD_TIMESTAMPS = {
    "unix-int": "1700000000",
    "unix-string": '"1700000000"',
    "no-timezone": '"2026-12-22T12:00:00"',
    "date-only": '"2026-12-22"',
    "space-instead-of-T": '"2026-12-22 12:00:00Z"',
    "garbage": '"yesterday"',
    "utc-overflow": '"0001-01-01T00:00:00+14:00"',
}
# FastAPI's default error body echoes the input. NaN, Infinity, 1e400 and a lone
# surrogate cannot be written back as JSON, so without our handler the 422 would
# become a 500.
BAD_NUMBERS = {
    "zero": "0",
    "negative": "-1",
    "string": '"5"',
    "boolean": "true",
    "null": "null",
    "nan": "NaN",
    "infinity": "Infinity",
    "1e400": "1e400",
}
BAD_VALUES = {
    "timestamp": BAD_TIMESTAMPS,
    "altitude": BAD_NUMBERS,
    "velocity": BAD_NUMBERS,
    "satelliteId": {
        "empty": '""',
        "blank": '"   "',
        "number": "5",
        "surrogate": r'"\ud800"',
        "too-long": json.dumps("x" * 65),
    },
    "status": {"unknown": '"broken"', "wrong-case": '"Healthy"'},
}


@pytest.mark.parametrize(
    "field, raw",
    [
        pytest.param(field, raw, id=f"{field}-{name}")
        for field, cases in BAD_VALUES.items()
        for name, raw in cases.items()
    ],
)
def test_bad_value_is_rejected(client, field, raw):
    body = json.dumps(payload(**{field: "PLACEHOLDER"})).replace('"PLACEHOLDER"', raw)
    response = client.post("/telemetry", content=body, headers={"Content-Type": "application/json"})

    assert_rejected(client, response, field)


def test_get_unknown_id_is_404(client):
    assert client.get("/telemetry/999").status_code == 404


def test_delete(client):
    url = f"/telemetry/{create(client)['id']}"

    response = client.delete(url)

    assert response.status_code == 204
    assert response.content == b""
    assert client.get(url).status_code == 404
    assert client.delete(url).status_code == 404


def test_ids_are_not_reused(client):
    first, second = create(client)["id"], create(client)["id"]
    client.delete(f"/telemetry/{second}")

    assert create(client)["id"] not in (first, second)


# --- list ---


def test_empty_list_and_default_paging(client):
    assert listing(client) == {"items": [], "total": 0, "page": 1, "pageSize": 20}


@pytest.mark.parametrize(
    "params, expected",
    [
        pytest.param({"satelliteId": "SAT-1"}, [0, 1], id="satellite"),
        pytest.param({"satelliteId": "SAT"}, [], id="partial-satellite"),
        pytest.param({"satelliteId": ""}, [0, 1, 2], id="empty-satellite"),
        pytest.param({"status": "warning"}, [1, 2], id="status"),
        pytest.param({"satelliteId": "SAT-1", "status": "warning"}, [1], id="both"),
    ],
)
def test_filters(client, params, expected):
    rows = [("SAT-1", "healthy"), ("SAT-1", "warning"), ("SAT-10", "warning")]
    created = [create(client, satelliteId=sat, status=status)["id"] for sat, status in rows]

    page = listing(client, **params)

    assert sorted(ids(page)) == [created[i] for i in expected]
    assert page["total"] == len(expected)


# (day, altitude, velocity): each field puts these in a different order, and
# none matches the order they were added in.
SORT_ROWS = [(3, 400, 2), (1, 200, 4), (4, 100, 3), (2, 300, 1)]


def create_sort_rows(client):
    return [
        create(client, timestamp=f"2026-12-0{day}T00:00:00Z", altitude=alt, velocity=vel)["id"]
        for day, alt, vel in SORT_ROWS
    ]


# expected lists positions in SORT_ROWS, in ascending order of the field.
@pytest.mark.parametrize("order", ["asc", "desc"])
@pytest.mark.parametrize(
    "sort_by, expected",
    [("timestamp", [1, 3, 0, 2]), ("altitude", [2, 1, 3, 0]), ("velocity", [3, 0, 2, 1]), ("id", [0, 1, 2, 3])],
)
def test_sorting(client, sort_by, expected, order):
    created = create_sort_rows(client)
    if order == "desc":
        expected = expected[::-1]

    page = listing(client, sortBy=sort_by, order=order)

    assert ids(page) == [created[i] for i in expected]


def test_default_is_newest_first(client):
    created = create_sort_rows(client)

    assert ids(listing(client)) == [created[i] for i in [2, 0, 3, 1]]


@pytest.mark.parametrize("order", ["asc", "desc"])
def test_ties_are_ordered_by_id_across_pages(client, order):
    created = [create(client)["id"] for _ in range(5)]

    collected = [i for n in (1, 2, 3) for i in ids(listing(client, order=order, page=n, pageSize=2))]

    assert collected == (created if order == "asc" else created[::-1])


@pytest.mark.parametrize(
    "page, size",
    [pytest.param(1, 2, id="full"), pytest.param(2, 1, id="last-partial"), pytest.param(3, 0, id="past-end")],
)
def test_paging_counts_after_filtering(client, page, size):
    for status in ["warning", "healthy", "warning", "warning"]:
        create(client, status=status)

    result = listing(client, status="warning", page=page, pageSize=2)

    assert len(result["items"]) == size
    assert (result["total"], result["page"], result["pageSize"]) == (3, page, 2)


def test_largest_page_size_is_accepted(client):
    assert listing(client, pageSize=100)["pageSize"] == 100


@pytest.mark.parametrize(
    "query",
    ["page=0", "page=x", "pageSize=0", "pageSize=101", "sortBy=status", "order=up", "status=broken"],
)
def test_bad_query_parameter_is_rejected(client, query):
    assert client.get(f"/telemetry?{query}").status_code == 422


# --- satellite search ---


@pytest.mark.parametrize(
    "params, expected",
    [
        pytest.param({}, ["alpha-2", "KILO-1", "Kilo-1", "sky-3"], id="all"),
        pytest.param({"search": "k"}, ["KILO-1", "Kilo-1", "sky-3"], id="ignores-case"),
        pytest.param({"search": "K", "limit": 2}, ["KILO-1", "Kilo-1"], id="limit"),
        pytest.param({"search": "zz"}, [], id="no-match"),
    ],
)
def test_satellite_search(client, params, expected):
    for satellite_id in ["sky-3", "Kilo-1", "alpha-2", "KILO-1", "sky-3"]:
        create(client, satelliteId=satellite_id)

    response = client.get("/satellites", params=params)

    assert response.status_code == 200
    assert response.json() == expected


@pytest.mark.parametrize("query", [f"search={'x' * 65}", "limit=0", "limit=51"])
def test_bad_satellite_search_is_rejected(client, query):
    assert client.get(f"/satellites?{query}").status_code == 422


@pytest.mark.parametrize(
    "sent, stored",
    [
        pytest.param("2026-015T12:00:00Z", "2026-01-15T12:00:00Z", id="ordinal"),
        pytest.param("2026015T120000Z", "2026-01-15T12:00:00Z", id="ordinal-basic"),
        pytest.param("2024-366T12:00:00Z", "2024-12-31T12:00:00Z", id="ordinal-leap"),
        pytest.param("2026-W03-4T12:00:00Z", "2026-01-15T12:00:00Z", id="week"),
        pytest.param("20260115T120000Z", "2026-01-15T12:00:00Z", id="basic"),
        pytest.param("2026-01-15T24:00:00Z", "2026-01-16T00:00:00Z", id="24h"),
        pytest.param("2026-12-31T2400+01:00", "2026-12-31T23:00:00Z", id="24h-offset"),
        pytest.param("2026-01-15T12Z", "2026-01-15T12:00:00Z", id="hour-only"),
    ],
)
def test_other_iso_8601_forms_are_accepted(client, sent, stored):
    assert create(client, timestamp=sent)["timestamp"] == stored


@pytest.mark.parametrize(
    "sent",
    [
        "2026-000T12:00:00Z",
        "2026-366T12:00:00Z",
        "2026-01-15T24:30:00Z",
        "2026-01-15T24:00:01Z",
        "2026-01-15T25:00:00Z",
        "9999-12-31T24:00:00Z",
    ],
)
def test_impossible_date_times_are_rejected(client, sent):
    response = client.post("/telemetry", json=payload(timestamp=sent))

    assert_rejected(client, response, "timestamp")
