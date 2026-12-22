"""The /docs page: FastAPI's Swagger UI with two small additions."""

import logging
from uuid import uuid4

from fastapi import APIRouter
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse

router = APIRouter(include_in_schema=False)

# New on every start, so the page can tell that the server restarted.
BOOT_ID = str(uuid4())


# The page asks for /boot-id every second, which would bury the real requests.
def hide_boot_id(record):
    return "/boot-id" not in record.getMessage()


logging.getLogger("uvicorn.access").addFilter(hide_boot_id)

# Swagger UI leaves the browser's grey button background on the schema titles.
STYLE = """<style>
.json-schema-2020-12-accordion,
.json-schema-2020-12-expand-deep-button { background: transparent; }
</style>"""

# Local development only: reload the page after `uvicorn --reload` restarts.
# A request made while the server is restarting fails and is simply retried.
SCRIPT = """<script>
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  let first;
  setInterval(async () => {
    try {
      const id = await (await fetch("/boot-id", { cache: "no-store" })).text();
      if (first && id !== first) location.reload();
      first = id;
    } catch {}
  }, 1000);
}
</script>"""


@router.get("/boot-id")
def boot_id():
    return HTMLResponse(BOOT_ID)


@router.get("/docs")
def docs():
    page = get_swagger_ui_html(openapi_url="/openapi.json", title="Satellite Telemetry API - Swagger UI")
    html = page.body.decode()
    html = html.replace("</head>", STYLE + "</head>")
    return HTMLResponse(html.replace("</body>", SCRIPT + "</body>"))
