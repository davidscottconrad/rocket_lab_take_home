from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.docs import router as docs_router
from app.routes import router

# The built-in docs page is replaced by the one in docs.py.
app = FastAPI(title="Satellite Telemetry API", docs_url=None)
app.include_router(router)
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
