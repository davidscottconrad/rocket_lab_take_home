"""Example entries, so that the demo isn't empty."""

import math
import random
from datetime import datetime, timedelta, timezone

from app.repository import TelemetryRepository
from app.schemas import Status, TelemetryCreate

# Satellite ID and typical altitude in km.
SATELLITES = [
    ("AURORA-1", 420),  # LEO
    ("KESTREL-2", 550),  # LEO
    ("PELICAN-3", 790),  # LEO
    ("MERIDIAN-4", 20200),  # MEO
    ("COMPASS-5", 23220),  # MEO
    ("HORIZON-6", 35786),  # GEO
]


# Speed in km/s of a circular orbit: sqrt(Earth's gravity constant / radius).
def orbital_velocity(altitude: float) -> float:
    return math.sqrt(398600 / (6371 + altitude))


def seed(repository: TelemetryRepository, count: int = 45):
    # A fixed seed gives the same readings and statuses on every start.
    rng = random.Random(1)
    now = datetime.now(timezone.utc).replace(microsecond=0)

    # Oldest first, so that ids increase with time.
    for age in range(count, 0, -1):
        satellite_id, typical_altitude = SATELLITES[age % len(SATELLITES)]
        altitude = typical_altitude + rng.uniform(-3, 3)
        repository.add(
            TelemetryCreate(
                satellite_id=satellite_id,
                timestamp=(now - timedelta(minutes=17 * age)).isoformat(),
                altitude=round(altitude, 1),
                velocity=round(orbital_velocity(altitude), 3),
                status=rng.choices(list(Status), weights=[80, 14, 6])[0],
            )
        )
