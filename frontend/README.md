# CropFlow Frontend

React + Vite frontend for **CropFlow — AI-Powered Agricultural Intelligence Platform**, integrated with the existing FastAPI backend and Supabase PostgreSQL database.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env`:
   ```env
   VITE_API_BASE_URL=http://127.0.0.1:8000
   ```

## Commands

- **Development server**:
  ```bash
  npm run dev
  ```
- **Production build**:
  ```bash
  npm run build
  ```

## API Integration

All endpoints are documented in [API_INTEGRATION.md](./API_INTEGRATION.md).

### Known Backend Limitations
- **Farm Registration**: Supports only `Sagara` (Shivamogga) and `Bengaluru North` (Bengaluru Urban).
- **Harvest Prediction**: Rule-based crop maturity estimate (not an ML model).
- **Soil Health**: Village-level historical summaries, not farm-specific lab reports.
- **Routes & Recommendations**: Read-only (`GET /routes`, `GET /recommendations`).
- **Mandi Import**: Requires explicit user confirmation before calling `POST /import-mandi-prices`.
