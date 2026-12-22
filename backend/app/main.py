import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app import routes
from app.docs import router as docs_router
from app.seed import seed

# The built frontend. The path is the same in the repo and in the Docker image.
FRONTEND_DIR = Path(__file__).resolve().parents[2] / "frontend" / "dist"


# Runs once when the server starts. Data is lost on restart, so without this
# the demo would come back empty.
@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.getenv("SEED_DATA", "true").lower() != "false":
        seed(routes.repository)
    yield


# The built-in docs page is replaced by the one in docs.py.
app = FastAPI(title="Satellite Telemetry API", docs_url=None, lifespan=lifespan)
app.include_router(routes.router)
app.include_router(routes.satellites_router)
app.include_router(docs_router)


# The default 422 body echoes the rejected input. NaN, Infinity or a lone
# surrogate ("\ud800") can't be written back as JSON, which turns the 422 into
# a 500, so the input is left out.
@app.exception_handler(RequestValidationError)
def validation_error(request: Request, exc: RequestValidationError):
    errors = [
        {"type": e["type"], "loc": e["loc"], "msg": e["msg"]} for e in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


def mount_frontend(app: FastAPI, directory: Path):
    # Without a build (normal in development) there is nothing to serve.
    if directory.is_dir():
        app.mount("/", StaticFiles(directory=directory, html=True), name="frontend")


# Last, because "/" matches every path: routes added after it would be hidden.
mount_frontend(app, FRONTEND_DIR)
