# The built files are the same for every CPU type, so this stage runs on the
# build machine's own, without emulation.
FROM --platform=$BUILDPLATFORM node:24.24.0-slim AS frontend
WORKDIR /src/frontend
# Dependency files first, so a source change does not reinstall the packages.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11.18-slim-trixie
# Logs appear at once instead of waiting in a buffer.
ENV PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
# Same layout as the repo, because main.py finds the frontend by relative path.
COPY backend/app backend/app
COPY --from=frontend /src/frontend/dist frontend/dist
RUN useradd --system appuser
USER appuser
WORKDIR /app/backend
EXPOSE 8000
# One process only: the data lives in memory, so each worker would have its own.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
