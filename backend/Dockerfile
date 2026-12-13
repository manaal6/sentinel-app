# Sentinel backend
# dlib (behind face_recognition) needs build tools; this image builds it.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential cmake \
        libopenblas-dev liblapack-dev \
        libx11-dev libgtk-3-dev \
        python3-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-face.txt ./
RUN pip install -r requirements.txt \
    && pip install -r requirements-face.txt

COPY . .

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
