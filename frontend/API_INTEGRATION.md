# CropFlow — Backend & Database Audit (`API_INTEGRATION.md`)

This document records the Phase 1 audit of the existing CropFlow FastAPI backend (`backend/app/`) and Supabase PostgreSQL database. All findings are derived strictly from reading the backend source code; no backend files or database records were modified.

---

## Section A: Database Audit

The Supabase PostgreSQL database contains 10 tables. Direct SQL schema inspection (DDL, constraints, exact column types for uninserted columns) is **NOT VERIFIED** because direct database DDL access was not run; column names and behaviors below are verified from `backend/app/main.py` and `backend/app/mandi_service.py`.

### 1. `farmers`
- **Verified columns**: `name` (str), `email` (str), `phone` (str). Likely `id` (UUID/PK, auto-generated, referenced by `farms.farmer_id`).
- **Primary key**: `id` (inferred from `farms.farmer_id` reference; exact type NOT VERIFIED).
- **Foreign keys / Relationships**: One-to-many with `farms` (`farms.farmer_id` → `farmers.id`).
- **Nullable fields**: NOT VERIFIED (request model requires `name`, `email`, `phone`).
- **Population mechanism**: `POST /farmers`.
- **Verification status**: Partially verified (insert/select columns verified; DDL constraints NOT VERIFIED).

### 2. `farms`
- **Verified columns**: `farmer_id` (str), `location` (str), `latitude` (float), `longitude` (float), `area_acres` (float). Likely `id` (PK, referenced by `crop_batches.farm_id`).
- **Primary key**: `id` (inferred; exact type NOT VERIFIED).
- **Foreign keys / Relationships**: `farmer_id` → `farmers.id`; one-to-many with `crop_batches` (`crop_batches.farm_id` → `farms.id`).
- **Nullable fields**: NOT VERIFIED (all 5 inserted fields are required in `POST /farms`).
- **Population mechanism**: `POST /farms` (supports only predefined taluks: `Sagara` and `Bengaluru North`).
- **Verification status**: Partially verified.

### 3. `crop_batches`
- **Verified columns**: `id` (str/UUID, queried in `POST /predict-post-harvest-loss`), `farm_id` (str), `crop_name` (str), `variety` (str), `quantity_kg` (float), `sowing_date` (date/ISO str), `expected_harvest_date` (date/ISO str), `storage_capacity_kg` (float, optional), `storage_days` (int, optional).
- **Primary key**: `id` (verified via `.select("id, ...")` and `.eq("id", ...)`).
- **Foreign keys / Relationships**: `farm_id` → `farms.id`; one-to-many with `loss_predictions`, `routes`, and `recommendations` (inferred).
- **Nullable fields**: `storage_capacity_kg`, `storage_days` (conditionally inserted only when supplied).
- **Population mechanism**: `POST /crop-batches`.
- **Verification status**: Partially verified.

### 4. `weather_data`
- **Verified columns**: `latitude` (float), `longitude` (float), `temperature` (float), `humidity` (float/int), `rainfall_mm` (float), `forecast_date` (date/ISO str).
- **Primary key**: NOT VERIFIED.
- **Foreign keys / Relationships**: None verified (linked logically by `latitude`/`longitude` to `KARNATAKA_TALUKS`).
- **Nullable fields**: NOT VERIFIED.
- **Population mechanism**: `POST /weather/{location}` (fetches from Open-Meteo and inserts).
- **Verification status**: Partially verified.

### 5. `markets`
- **Verified columns**: Queried via `SELECT *` in `GET /markets` and used by `mandi_service.py` (exact DDL NOT VERIFIED).
- **Primary key**: `id` (inferred).
- **Foreign keys / Relationships**: One-to-many with `market_prices`, `routes`, `recommendations` (inferred).
- **Nullable fields**: NOT VERIFIED.
- **Population mechanism**: Populated/updated via `mandi_service.py` (`POST /import-mandi-prices`) or pre-seeded.
- **Verification status**: Partially verified (table accessed; full column list NOT VERIFIED).

### 6. `market_prices`
- **Verified columns**: Queried via `SELECT *` in `GET /market-prices` and populated by `mandi_service.py` (e.g., `price_per_kg`, `min_price_per_quintal`, `max_price_per_quintal`, `modal_price_per_quintal`, `variety`, `grade`, `arrival_date`, `source`, etc.).
- **Primary key**: NOT VERIFIED.
- **Foreign keys / Relationships**: `market_id` → `markets.id` (inferred).
- **Nullable fields**: NOT VERIFIED.
- **Population mechanism**: `POST /import-mandi-prices` (AGMARKNET / data.gov.in import).
- **Verification status**: Partially verified.

### 7. `loss_predictions`
- **Verified columns**: `crop_batch_id` (str), `predicted_loss_percent` (float), `harvested_quantity_kg` (float), `initial_damaged_quantity_kg` (float), `storage_method` (str), `storage_duration_days` (int), `packaging_type` (str), `estimated_storage_loss_kg` (float), `remaining_usable_quantity_kg` (float), `total_loss_kg` (float), `total_loss_percent` (float), `estimation_method` (str), `model_version` (str), `prediction_date` (ISO timestamp str). Note: `spoilage_risk` is intentionally omitted by backend.
- **Primary key**: NOT VERIFIED.
- **Foreign keys / Relationships**: `crop_batch_id` → `crop_batches.id`.
- **Nullable fields**: NOT VERIFIED.
- **Population mechanism**: `POST /predict-post-harvest-loss`.
- **Verification status**: Partially verified.

### 8. `routes`
- **Verified columns**: Queried via `SELECT *` in `GET /routes`. No `POST /routes` endpoint exists in `main.py`.
- **Primary key / Foreign keys / Nullable fields**: NOT VERIFIED.
- **Population mechanism**: Pre-existing / external to `main.py` (read-only in API).
- **Verification status**: NOT VERIFIED (read-only `SELECT *` in `GET /routes`).

### 9. `recommendations`
- **Verified columns**: Queried via `SELECT *` in `GET /recommendations`. No `POST /recommendations` endpoint exists in `main.py`.
- **Primary key / Foreign keys / Nullable fields**: NOT VERIFIED.
- **Population mechanism**: Pre-existing / external to `main.py` (read-only in API).
- **Verification status**: NOT VERIFIED (read-only `SELECT *` in `GET /recommendations`).

### 10. `soil_health_summary`
- **Verified columns**: `district_name` (str), `block_name` (str), `village_name` (str), `year` (int/str), and count columns: `boron_deficient_count`, `boron_sufficient_count`, `copper_deficient_count`, `copper_sufficient_count`, `ec_non_saline_count`, `ec_saline_count`, `iron_deficient_count`, `iron_sufficient_count`, `manganese_deficient_count`, `manganese_sufficient_count`, `nitrogen_low_count`, `nitrogen_medium_count`, `nitrogen_high_count`, `organic_carbon_low_count`, `organic_carbon_medium_count`, `organic_carbon_high_count`, `phosphorus_low_count`, `phosphorus_medium_count`, `phosphorus_high_count`, `potassium_low_count`, `potassium_medium_count`, `potassium_high_count`, `soil_ph_acidic_count`, `soil_ph_neutral_count`, `soil_ph_alkaline_count`, `sulphur_deficient_count`, `sulphur_sufficient_count`, `zinc_deficient_count`, `zinc_sufficient_count`.
- **Primary key / Foreign keys / Nullable fields**: NOT VERIFIED.
- **Population mechanism**: Pre-seeded historical village-level data (read-only in API).
- **Verification status**: Partially verified (columns verified from `GET /soil-health/...` and `POST /crop-recommendations`).

---

## Section B: API Audit

All endpoints are defined in `backend/app/main.py`.

| Method | Endpoint | Purpose | Request Body | Response JSON | Tables Accessed | Error Responses | Status |
|---|---|---|---|---|---|---|---|
| `GET` | `/` | API status | None | `{"message", "status", "supported_state", "supported_country"}` | None | None | Verified |
| `GET` | `/farmers` | Retrieve farmers | None | Array of farmer rows (`SELECT *`) | `farmers` | `500` | Verified |
| `POST` | `/farmers` | Register farmer | `{"name" (min 2), "email", "phone"}` | `{"message", "data": [...]}` | `farmers` | `422`, `500` | Verified |
| `GET` | `/farms` | Retrieve farms | None | Array of farm rows (`SELECT *`) | `farms` | `500` | Verified |
| `POST` | `/farms` | Register farm | `{"farmer_id", "location" (min 2; only "Sagara" or "Bengaluru North"), "area_acres" (>0)}` | `{"message", "data": [...], "coordinates": {"latitude", "longitude"}, "district"}` | `farms` | `400` (unsupported taluk), `422`, `500` | Verified |
| `GET` | `/crop-batches` | Retrieve crop batches | None | Array of crop batch rows (`SELECT *`) | `crop_batches` | `500` | Verified |
| `POST` | `/crop-batches` | Register crop batch & compute harvest date | `{"farm_id", "crop_name", "variety", "quantity_kg" (>0), "sowing_date" (YYYY-MM-DD), "storage_capacity_kg" (opt >0), "storage_days" (opt >=0)}` | `{"message", "prediction_type": "rule_based_maturity_estimate", "expected_harvest_date_saved", "harvest_window": {"earliest_harvest_date", "latest_harvest_date"}, "data": [...]}` | `crop_batches` | `400` (unsupported crop/variety), `422`, `500` | Verified |
| `GET` | `/weather` | Retrieve saved weather records | None | Array of weather rows (`SELECT *`) | `weather_data` | `500` | Verified |
| `POST` | `/weather/{location}` | Fetch Open-Meteo weather & save | Path: `location` (`Sagara` or `Bengaluru North`) | `{"message", "location", "district", "weather": {...}, "database_result": [...]}` | `weather_data` | `404` (unsupported taluk), `502` (Open-Meteo failure), `500` | Verified |
| `GET` | `/markets` | Retrieve markets | None | Array of market rows (`SELECT *`) | `markets` | `500` | Verified |
| `GET` | `/market-prices` | Retrieve mandi prices | None | Array of market price rows (`SELECT *`) | `market_prices` | `500` | Verified |
| `GET` | `/loss-predictions` | Retrieve loss predictions | None | Array of loss prediction rows (`SELECT *`) | `loss_predictions` | `500` | Verified |
| `POST` | `/predict-post-harvest-loss` | Estimate & save post-harvest loss | `{"crop_batch_id", "harvested_quantity_kg" (>0), "initial_damaged_quantity_kg" (>=0), "storage_method", "storage_duration_days" (>0), "packaging_type"}` | `{"status": "success", "message", "crop_batch_id", "crop_name", "prediction": {...}, "saved_record": [...]}` | `crop_batches` (read), `loss_predictions` (insert) | `404` (batch not found), `422` (validation), `500` | Verified |
| `GET` | `/routes` | Retrieve saved routes | None | Array of route rows (`SELECT *`) | `routes` | `500` | Verified |
| `GET` | `/recommendations` | Retrieve saved recommendations | None | Array of recommendation rows (`SELECT *`) | `recommendations` | `500` | Verified |
| `GET` | `/soil-health/{district}/{block}/{village}` | Retrieve village-level soil health | Path: `district`, `block`, `village` | `{"district", "block", "village", "records": [{..., "soil_health_percentages": {...}}]}` | `soil_health_summary` | `404` (not found), `500` | Verified |
| `POST` | `/crop-recommendations` | Generate heuristic crop recommendations | `{"district", "block", "village"}` | `{"district", "block", "village", "data_year", "data_scope", "recommended_crops": [{"crop", "suitability_score", "reason"}]}` | `soil_health_summary` (read) | `404`, `422`, `500` | Verified |
| `POST` | `/predict-harvest-date` | Rule-based harvest window estimate | `{"crop", "variety", "sowing_date" (YYYY-MM-DD)}` | `{"status": "success", "prediction_type": "rule_based_maturity_estimate", "harvest_prediction": {"crop", "variety", "sowing_date", "earliest_harvest_date", "latest_harvest_date", "maturity_duration_days"}}` | None | `400` (unsupported crop/variety), `422`, `500` | Verified |
| `POST` | `/import-mandi-prices` | Import AGMARKNET mandi prices | None | `{"message", "data": ...}` | `markets`, `market_prices` | `500` | Verified |

---

## Section C: Feature Support Matrix

| Feature | Backend Support | Frontend Implementation | Support Status |
|---|---|---|---|
| Farmer management | `GET /farmers`, `POST /farmers` | List farmers, register new farmer (no update/delete endpoints exist) | **Partially supported** |
| Farm management | `GET /farms`, `POST /farms` (only `Sagara` & `Bengaluru North`) | List farms, register farm with supported taluk dropdown | **Partially supported** |
| Crop registration | `GET /crop-batches`, `POST /crop-batches` (with rule-based harvest date) | List crop batches, register crop batch for supported crops/varieties | **Fully supported** |
| Harvest prediction | `POST /predict-harvest-date` (rule-based maturity days) | Form for crop, variety, sowing date; clearly labeled rule-based estimate | **Fully supported** |
| Weather | `GET /weather`, `POST /weather/{location}` (`Sagara` & `Bengaluru North`) | Display saved weather; manual refresh button per supported taluk | **Partially supported** |
| Soil health | `GET /soil-health/{district}/{block}/{village}`, `POST /crop-recommendations` | Query by district/block/village; display village-level historical distributions & crop suitability | **Fully supported** |
| Loss estimation | `GET /loss-predictions`, `POST /predict-post-harvest-loss` | List predictions; form for batch, quantities, storage method, duration, packaging | **Fully supported** |
| Mandi prices | `GET /markets`, `GET /market-prices`, `POST /import-mandi-prices` | Display markets & prices with search/filter; explicit confirmation before import | **Fully supported** |
| Routes | `GET /routes` (read-only) | Display saved routes & Leaflet map when coordinates exist; no route generation | **Partially supported** |
| Recommendations | `GET /recommendations` (read-only) | Display saved market recommendations; no new recommendation generation | **Partially supported** |
