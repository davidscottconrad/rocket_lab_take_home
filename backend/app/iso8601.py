"""Parses ISO 8601 date-times, including forms Python's parser leaves out."""

import re
from datetime import date, datetime, timedelta

# Year and day of the year, as in 2026-015.
ORDINAL_DATE = re.compile(r"(\d{4})-?(\d{3})", re.ASCII)

# Hour 24 means the end of the day, so minutes and seconds must be zero.
END_OF_DAY = re.compile(r"24(?=$|[Z+-]|:?00(?::?00(?:[.,]0+)?)?(?=$|[Z+-]))")


def parse_iso8601(text: str) -> datetime:
    """Raises ValueError or OverflowError if the text is not a valid date-time."""
    day, separator, time = text.partition("T")
    # fromisoformat allows any separator; ISO 8601 requires "T".
    if not separator:
        raise ValueError("missing T")

    ordinal = ORDINAL_DATE.fullmatch(day)
    if ordinal:
        year, number = int(ordinal[1]), int(ordinal[2])
        converted = date(year, 1, 1) + timedelta(days=number - 1)
        if converted.year != year:
            raise ValueError("no such day in that year")
        day = converted.isoformat()

    end_of_day = END_OF_DAY.match(time)
    if end_of_day:
        time = "00" + time[2:]

    # Covers calendar and week dates, with or without "-" and ":".
    parsed = datetime.fromisoformat(f"{day}T{time}")
    return parsed + timedelta(days=1) if end_of_day else parsed
