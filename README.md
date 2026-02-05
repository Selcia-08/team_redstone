# AI Delivery Route Optimizer (Prototype)

Logic-first prototype that clusters delivery orders, optimizes routes, and assigns drivers. Includes a custom React UI with separate dashboards.

## Features
- CSV-backed order storage
- K-Means clustering by location
- Route optimization (nearest-neighbor + 2-opt)
- Driver assignment per cluster
- Live map visualization (Leaflet + OpenStreetMap)
- Separate Control, Driver, and Company dashboards

## Run
1. Install backend dependencies:
   - Windows (PowerShell): `python -m pip install -r backend\requirements.txt`
2. Start the backend:
   - `python backend\app.py`
3. Install frontend dependencies:
   - `cd frontend`
   - `npm install`
4. Start the frontend (Vite):
   - `npm run dev`
5. Open the UI:
   - Visit `http://localhost:5173`

## API
- `GET /health`
- `GET /orders`
- `POST /orders` (simulate or add)
- `POST /optimize`

## Notes
- Orders are stored in `backend/data/orders.csv`.
- Map tiles require internet access.
- Road-following routes use the free OSRM demo server (requires internet).
- If you build the frontend (`npm run build`), the backend can serve `frontend/dist`.
