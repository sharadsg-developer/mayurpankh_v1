# MayurPankh FastAPI / Python Backend

Run the FastAPI service alongside the MayurPankh web app:

```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive OpenAPI docs are available at `http://127.0.0.1:8000/docs`.

Key endpoints:
- `GET /` — Service overview
- `GET /health` — Health check
- `GET /mumbai-jaipur` — Live Mumbai–Jaipur flights via AviationStack (`AVIATIONSTACK_API_KEY`)
- `GET /api/flights/{category}` — Live flights by city category (`jaipur`, `delhi`, `mumbai`, `bengaluru`, `hyderabad`, `all`)
- `GET /api/hotels/jaipur` — Jaipur hotels endpoint matching `backend/client.py`

Test with the included Python client:

```bash
python3 backend/client.py
```
