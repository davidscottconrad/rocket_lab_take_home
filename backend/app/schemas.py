from datetime import datetime, timezone
from enum import Enum
from typing import Annotated

from dateutil.parser import isoparser
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from pydantic.alias_generators import to_camel


MAX_SATELLITE_ID_LENGTH = 64

# ISO 8601 requires "T"; without sep, any separator is accepted.
parse_iso8601 = isoparser(sep="T").isoparse


class Status(str, Enum):
    healthy = "healthy"
    warning = "warning"
    critical = "critical"


class CamelModel(BaseModel):
    # snake_case in Python, camelCase in JSON.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# strict: "5" and true must not be accepted as numbers (ints still are).
PositiveNumber = Annotated[float, Field(strict=True, gt=0, allow_inf_nan=False)]


class TelemetryBase(CamelModel):
    satellite_id: Annotated[
        str,
        StringConstraints(
            strict=True,
            strip_whitespace=True,
            min_length=1,
            max_length=MAX_SATELLITE_ID_LENGTH,
        ),
    ]
    timestamp: datetime
    altitude: PositiveNumber  # km
    velocity: PositiveNumber  # km/s
    status: Status


# The validator lives here, not on the base: it guards input only. A stored
# entry already holds a datetime, which it would reject.
class TelemetryCreate(TelemetryBase):
    # Parsed by hand because Pydantic reads numbers, and strings such as
    # "1700000000", as Unix time.
    @field_validator("timestamp", mode="before")
    @classmethod
    def parse_timestamp(cls, value):
        if not isinstance(value, str):
            raise ValueError("timestamp must be an ISO 8601 string")
        try:
            parsed = parse_iso8601(value)
        except (ValueError, OverflowError):
            # Python's message quotes the input, which may not be encodable.
            raise ValueError("timestamp must be an ISO 8601 string")
        if parsed.utcoffset() is None:
            raise ValueError("timestamp must include a timezone")
        try:
            return parsed.astimezone(timezone.utc)
        except OverflowError:
            # Only ValueError becomes a 422; OverflowError would be a 500.
            raise ValueError("timestamp is out of range")


class Telemetry(TelemetryBase):
    id: int


class TelemetryPage(CamelModel):
    items: list[Telemetry]
    total: int
    page: int
    page_size: int


# The error bodies, so that /docs shows what is really returned.
class ErrorResponse(BaseModel):
    detail: str


class ValidationErrorItem(BaseModel):
    type: str
    loc: list[str | int]
    msg: str


class ValidationErrorResponse(BaseModel):
    detail: list[ValidationErrorItem]
