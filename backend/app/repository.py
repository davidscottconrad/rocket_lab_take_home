import threading

from app.schemas import Status, Telemetry, TelemetryCreate


class TelemetryRepository:
    def __init__(self):
        self._entries: dict[int, Telemetry] = {}
        self._next_id = 1
        # FastAPI runs plain def endpoints in several threads at once.
        self._lock = threading.Lock()

    def add(self, data: TelemetryCreate) -> Telemetry:
        with self._lock:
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

        if satellite_id is not None:
            entries = [e for e in entries if e.satellite_id == satellite_id]
        if status is not None:
            entries = [e for e in entries if e.status == status]

        # Ties are ordered by id: newest entry first when descending, oldest when ascending.
        entries.sort(
            key=lambda e: (getattr(e, sort_by), e.id), reverse=order == "desc"
        )

        start = (page - 1) * page_size
        return entries[start : start + page_size], len(entries)
