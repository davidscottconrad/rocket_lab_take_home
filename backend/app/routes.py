from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.repository import StorageFull, TelemetryRepository
from app.schemas import (
    ErrorResponse,
    Status,
    Telemetry,
    TelemetryCreate,
    TelemetryPage,
    ValidationErrorResponse,
)

# Replaces FastAPI's documented 422, which lists fields that our handler leaves out.
router = APIRouter(
    prefix="/telemetry",
    responses={422: {"model": ValidationErrorResponse, "description": "Validation Error"}},
)

# One instance for the whole process, because the data lives in it.
repository = TelemetryRepository()


# A dependency, so that tests can swap in an empty repository.
def get_repository() -> TelemetryRepository:
    return repository


Repository = Annotated[TelemetryRepository, Depends(get_repository)]


# Only for /docs: errors that are raised by hand are not documented otherwise.
NOT_FOUND = {404: {"model": ErrorResponse}}
STORAGE_FULL = {409: {"model": ErrorResponse}}


def not_found(entry_id: int) -> HTTPException:
    return HTTPException(404, f"Telemetry entry {entry_id} not found")


# Plain def, not async def: FastAPI runs these in a thread pool, so waiting on
# the repository lock never blocks the event loop.
@router.get("", response_model=TelemetryPage)
def list_telemetry(
    repo: Repository,
    satellite_id: Annotated[str | None, Query(alias="satelliteId")] = None,
    status: Status | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(alias="pageSize", ge=1, le=100)] = 20,
    sort_by: Annotated[
        Literal["timestamp", "altitude", "velocity"], Query(alias="sortBy")
    ] = "timestamp",
    order: Literal["asc", "desc"] = "desc",
):
    items, total = repo.list(satellite_id, status, sort_by, order, page, page_size)
    return TelemetryPage(items=items, total=total, page=page, page_size=page_size)


@router.post("", status_code=201, response_model=Telemetry, responses=STORAGE_FULL)
def create_telemetry(data: TelemetryCreate, repo: Repository):
    try:
        return repo.add(data)
    except StorageFull:
        raise HTTPException(
            409,
            f"Storage is full ({repo.max_entries} entries). "
            "Delete an entry before adding another.",
        )


@router.get("/{entry_id}", response_model=Telemetry, responses=NOT_FOUND)
def get_telemetry(entry_id: int, repo: Repository):
    entry = repo.get(entry_id)
    if entry is None:
        raise not_found(entry_id)
    return entry


@router.delete(
    "/{entry_id}", status_code=204, response_class=Response, responses=NOT_FOUND
)
def delete_telemetry(entry_id: int, repo: Repository):
    if not repo.delete(entry_id):
        raise not_found(entry_id)
