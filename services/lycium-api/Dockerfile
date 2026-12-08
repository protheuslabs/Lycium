FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY services/lycium-api/pyproject.toml ./
COPY services/lycium-api/app ./app
RUN pip install --no-cache-dir .
EXPOSE 10000
CMD ["sh", "-c", "exec uvicorn app.narration_host:app --host 0.0.0.0 --port ${PORT:-10000}"]
