import threading

from app.schemas import Status, Telemetry, TelemetryCreate


# The demo is public with no login, so the memory it can use is limited.
MAX_ENTRIES = 1000


class StorageFull(Exception):
    pass


class TelemetryRepository:
    def __init__(self, max_entries: int = MAX_ENTRIES):
        self.max_entries = max_entries
        self._entries: dict[int, Telemetry] = {}
        self._next_id = 1
        # FastAPI runs plain def endpoints in several threads at once.
        self._lock = threading.Lock()

    def add(self, data: TelemetryCreate) -> Telemetry:
        with self._lock:
            # Checked under the lock, so two requests can't both take the last place.
            if len(self._entries) >= self.max_entries:
                raise StorageFull
            entry = Telemetry(id=self._next_id, **data.model_dump())
            self._entries[entry.id] = entry
            self._next_id += 1
            return entry

    def get(self, entry_id: int) -> Telemetry | None:
        with self._lock:
            return self._entries.get(entry_id)

    def delete(self, entry_id: int) -> bool:
        with self._lock:
            return self._entries.pop(entry_id, None) is not None

    # Above list(): below it, "list[str]" would mean that method, not the type.
    def satellite_ids(self, search: str, limit: int) -> list[str]:
        with self._lock:
            entries = list(self._entries.values())

        text = search.casefold()
        matches = {e.satellite_id for e in entries if text in e.satellite_id.casefold()}
        # IDs that differ only in case tie on casefold, so the ID itself decides.
        return sorted(matches, key=lambda i: (i.casefold(), i))[:limit]

    def list(
        self,
        satellite_id: str | None,
        status: Status | None,
        sort_by: str,
        order: str,
        page: int,
        page_size: int,
    ) -> tuple[list[Telemetry], int]:
        # Copy under the lock, then do the slower work without blocking others.
        with self._lock:
            entries = list(self._entries.values())

        # An empty value (?satelliteId=) means no filter, not "match nothing".
        if satellite_id:
            entries = [e for e in entries if e.satellite_id == satellite_id]
        if status is not None:
            entries = [e for e in entries if e.status == status]

        # Ties are ordered by id: newest entry first when descending, oldest when ascending.
        entries.sort(
            key=lambda e: (getattr(e, sort_by), e.id), reverse=order == "desc"
        )

        start = (page - 1) * page_size
        return entries[start : start + page_size], len(entries)
