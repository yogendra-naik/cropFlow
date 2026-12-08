
import os
from datetime import date, datetime
from pathlib import Path

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from app.crop_recommendation import recommend_crops
from app.harvest_prediction import predict_harvest_date

from app.database import supabase
from app.post_harvest_loss import estimate_post_harvest_loss

from app.mandi_service import import_mandi_prices
from app.market_recommendation import generate_market_recommendations
from app.route_service import generate_farmer_routes


# --------------------------------------------------
# KARNATAKA TALUK LOCATIONS
# --------------------------------------------------

KARNATAKA_TALUKS = {
    "Sagara": {
        "district": "Shivamogga",
        "latitude": 14.167393,
        "longitude": 75.031309
    },

    "Bengaluru North": {
        "district": "Bengaluru Urban",
        "latitude": 13.0827,
        "longitude": 77.5833
    }
}


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

app = FastAPI(
    title="CropFlow API",
    description="AI-Based Post-Harvest Loss Prediction and Market Route Optimization",
    version="1.0.0"
)


# --------------------------------------------------
# REQUEST MODELS
# --------------------------------------------------

class Farmer(BaseModel):
    name: str = Field(min_length=2)
    email: str
    phone: str


class Farm(BaseModel):
    farmer_id: str
    location: str = Field(min_length=2)
    area_acres: float = Field(gt=0)


class CropRecommendationRequest(BaseModel):
    district: str = Field(min_length=2)
    block: str = Field(min_length=2)
    village: str = Field(min_length=2)


class HarvestPredictionRequest(BaseModel):
    crop: str = Field(min_length=2)
    variety: str = Field(min_length=2)
    sowing_date: str = Field(
        pattern=r"^\d{4}-\d{2}-\d{2}$",
        description="Sowing date in YYYY-MM-DD format"
    )


class CropBatchCreate(BaseModel):
    farm_id: str = Field(min_length=1)
    crop_name: str = Field(min_length=2)
    variety: str = Field(min_length=2)
    quantity_kg: float = Field(gt=0)
    sowing_date: date
    storage_capacity_kg: float | None = Field(default=None, gt=0)
    storage_days: int | None = Field(default=None, ge=0)

class PostHarvestLossRequest(BaseModel):
    crop_batch_id: str = Field(min_length=1)
    harvested_quantity_kg: float = Field(gt=0)
    initial_damaged_quantity_kg: float = Field(ge=0)
    storage_method: str = Field(min_length=2)
    storage_duration_days: int = Field(gt=0)
    packaging_type: str = Field(min_length=2)


# --------------------------------------------------
# HOME
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Welcome to CropFlow API",
        "status": "running",
        "supported_state": "Karnataka",
        "supported_country": "India"
    }


# --------------------------------------------------
# FARMERS
# --------------------------------------------------

@app.get("/farmers")
def get_farmers():
    try:
        return supabase.table("farmers").select("*").execute().data

    except Exception as e:
        print("GET FARMERS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch farmers. Check the server terminal."
        )


@app.post("/farmers")
def create_farmer(farmer: Farmer):
    try:
        result = (
            supabase.table("farmers")
            .insert(farmer.model_dump())
            .execute()
        )

        return {
            "message": "Farmer created successfully",
            "data": result.data
        }

    except Exception as e:
        print("CREATE FARMER ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to create farmer. Check the server terminal."
        )


# --------------------------------------------------
# KARNATAKA LOCATION LOOKUP
# --------------------------------------------------

def find_farm_location(location: str, api_key: str) -> dict:

    parts = [
        part.strip().lower()
        for part in location.split(",")
        if part.strip()
    ]

    karnataka_aliases = {"karnataka"}
    district_aliases = {"shivamogga", "shimoga"}

    karnataka_requested = any(
        part in karnataka_aliases for part in parts
    )

    shivamogga_requested = any(
        part in district_aliases for part in parts
    )

    # Require Karnataka in the submitted location.
    if not karnataka_requested:
        raise HTTPException(
            status_code=400,
            detail=(
                "For this demonstration, include Karnataka in the location. "
                "Example: Sagara, Shivamogga, Karnataka, India."
            )
        )

    search_text = location.strip()

    if "india" not in search_text.lower():
        search_text += ", India"

    try:
        response = requests.get(
            "https://api.geoapify.com/v1/geocode/search",
            params={
                "text": search_text,
                "filter": "countrycode:in",
                "limit": 20,
                "format": "json",
                "apiKey": api_key,
            },
            timeout=20,
        )

        response.raise_for_status()
        results = response.json().get("results", [])

    except requests.RequestException as e:
        print("GEOAPIFY ERROR:", repr(e))
        raise HTTPException(
            status_code=502,
            detail="Geoapify location service failed. Please try again."
        )

    if not results:
        raise HTTPException(
            status_code=404,
            detail="Location not found. Check the spelling and try again."
        )

    candidates = []

    for result in results:

        country = str(
            result.get("country_code", "")
        ).strip().lower()

        state = str(
            result.get("state", "")
        ).strip().lower()

        formatted = str(
            result.get("formatted", "")
        ).strip()

        formatted_lower = formatted.lower()

        district_values = [
            result.get("county", ""),
            result.get("district", ""),
            result.get("state_district", ""),
        ]

        districts = [
            str(value).strip().lower()
            for value in district_values
            if value
        ]

        # Require India and Karnataka.
        if country != "in" or state != "karnataka":
            continue

        # Verify Shivamogga when requested.
        if shivamogga_requested:

            district_matches = any(
                "shivamogga" in district or "shimoga" in district
                for district in districts
            )

            address_matches = (
                "shivamogga" in formatted_lower
                or "shimoga" in formatted_lower
            )

            if not district_matches and not address_matches:
                continue

        try:
            latitude = float(result["lat"])
            longitude = float(result["lon"])

        except (KeyError, TypeError, ValueError):
            continue

        # Approximate Karnataka bounding box.
        if not (11.5 <= latitude <= 18.5):
            continue

        if not (74.0 <= longitude <= 78.6):
            continue

        candidates.append({
            "latitude": latitude,
            "longitude": longitude,
            "formatted": formatted,
            "state": state,
            "county": result.get("county"),
            "district": result.get("district"),
        })

    if not candidates:
        raise HTTPException(
            status_code=404,
            detail=(
                "No matching Karnataka location passed validation. "
                "Try: Sagara, Shivamogga, Karnataka, India."
            )
        )

    return candidates[0]


# --------------------------------------------------
# FARMS
# --------------------------------------------------

@app.get("/farms")
def get_farms():
    try:
        return supabase.table("farms").select("*").execute().data

    except Exception as e:
        print("GET FARMS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch farms. Check the server terminal."
        )


@app.post("/farms")
def create_farm(farm: Farm):

    # Find the taluk in our predefined dictionary.
    location_name = farm.location.strip()

    selected = next(
        (
            details
            for taluk, details in KARNATAKA_TALUKS.items()
            if taluk.lower() == location_name.lower()
        ),
        None
    )

    # Check whether the taluk is supported.
    if selected is None:
        raise HTTPException(
            status_code=400,
            detail="Taluk not supported. Please select a registered taluk."
        )

    # Prepare farm data with predefined coordinates.
    farm_data = {
        "farmer_id": farm.farmer_id,
        "location": location_name,
        "latitude": selected["latitude"],
        "longitude": selected["longitude"],
        "area_acres": farm.area_acres,
    }

    # Insert farm details into Supabase.
    try:
        result = (
            supabase.table("farms")
            .insert(farm_data)
            .execute()
        )

        return {
            "message": "Farm created successfully",
            "data": result.data,
            "coordinates": {
                "latitude": selected["latitude"],
                "longitude": selected["longitude"],
            },
            "district": selected["district"],
        }

    except Exception as e:
        print("SUPABASE INSERT ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail=f"Database insert failed: {str(e)}",
        )


# --------------------------------------------------
# CROP BATCHES
# --------------------------------------------------

@app.get("/crop-batches")
def get_crop_batches():
    try:
        return supabase.table("crop_batches").select("*").execute().data

    except Exception as e:
        print("CROP BATCHES ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch crop batches.",
        )


@app.post("/crop-batches", status_code=201)
def create_crop_batch(batch: CropBatchCreate):
    """Create a crop batch and save its estimated harvest date."""
    try:
        # Reuse the existing maturity-duration prediction module.
        harvest_window = predict_harvest_date(
            crop=batch.crop_name.strip(),
            variety=batch.variety.strip(),
            sowing_date=batch.sowing_date.isoformat(),
        )

        earliest = date.fromisoformat(
            harvest_window["earliest_harvest_date"]
        )
        latest = date.fromisoformat(
            harvest_window["latest_harvest_date"]
        )

        # crop_batches.expected_harvest_date is a single DATE column.
        # Save the midpoint of the predicted window and return the full window.
        expected_harvest_date = earliest + (latest - earliest) // 2

        crop_batch_data = {
            "farm_id": batch.farm_id,
            "crop_name": batch.crop_name.strip(),
            "variety": batch.variety.strip(),
            "quantity_kg": batch.quantity_kg,
            "sowing_date": batch.sowing_date.isoformat(),
            "expected_harvest_date": expected_harvest_date.isoformat(),
        }

        # Include optional storage values only when the client supplies them.
        if batch.storage_capacity_kg is not None:
            crop_batch_data["storage_capacity_kg"] = batch.storage_capacity_kg
        if batch.storage_days is not None:
            crop_batch_data["storage_days"] = batch.storage_days

        result = (
            supabase.table("crop_batches")
            .insert(crop_batch_data)
            .execute()
        )

        return {
            "message": "Crop batch created successfully",
            "prediction_type": "rule_based_maturity_estimate",
            "expected_harvest_date_saved": expected_harvest_date.isoformat(),
            "harvest_window": {
                "earliest_harvest_date": earliest.isoformat(),
                "latest_harvest_date": latest.isoformat(),
            },
            "data": result.data,
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        print("CREATE CROP BATCH ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to create crop batch. Check the server terminal.",
        )


# --------------------------------------------------
# WEATHER DATA
# --------------------------------------------------

@app.get("/weather")
def get_weather():
    try:
        return supabase.table("weather_data").select("*").execute().data

    except Exception as e:
        print("WEATHER ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch weather data.",
        )


@app.post("/weather/{location}")
def fetch_weather_by_location(location: str):

    try:
        # 1. Find the selected taluk.
        location_name = location.strip()

        selected = next(
            (
                details
                for taluk, details in KARNATAKA_TALUKS.items()
                if taluk.lower() == location_name.lower()
            ),
            None
        )

        if selected is None:
            raise HTTPException(
                status_code=404,
                detail="Taluk not supported. Please select a registered taluk."
            )

        # 2. Retrieve predefined coordinates.
        latitude = selected["latitude"]
        longitude = selected["longitude"]

        # 3. Call Open-Meteo Weather API.
        weather_url = "https://api.open-meteo.com/v1/forecast"

        params = {
            "latitude": latitude,
            "longitude": longitude,
            "current": "temperature_2m,relative_humidity_2m",
            "daily": "precipitation_sum,temperature_2m_max,temperature_2m_min",
            "timezone": "Asia/Kolkata"
        }

        response = requests.get(
            weather_url,
            params=params,
            timeout=20
        )

        response.raise_for_status()
        weather = response.json()

        # 4. Prepare weather information.
        weather_data = {
            "latitude": latitude,
            "longitude": longitude,
            "temperature": weather["current"]["temperature_2m"],
            "humidity": weather["current"]["relative_humidity_2m"],
            "rainfall_mm": weather["daily"]["precipitation_sum"][0],
            "forecast_date": weather["daily"]["time"][0]
        }

        # 5. Save weather information in Supabase.
        result = (
            supabase.table("weather_data")
            .insert(weather_data)
            .execute()
        )

        # 6. Return the result.
        return {
            "message": "Weather fetched and saved successfully",
            "location": location_name,
            "district": selected["district"],
            "weather": weather_data,
            "database_result": result.data
        }

    except HTTPException:
        raise

    except requests.RequestException as e:
        print("WEATHER API ERROR:", repr(e))
        raise HTTPException(
            status_code=502,
            detail="Weather API request failed."
        )

    except Exception as e:
        print("WEATHER FETCH ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail=f"Unable to fetch weather: {str(e)}"
        )


# --------------------------------------------------
# MARKETS
# --------------------------------------------------

@app.get("/markets")
def get_markets():
    try:
        return supabase.table("markets").select("*").execute().data

    except Exception as e:
        print("MARKETS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch markets.",
        )


# --------------------------------------------------
# MARKET PRICES
# --------------------------------------------------

@app.get("/market-prices")
def get_market_prices():
    try:
        return supabase.table("market_prices").select("*").execute().data

    except Exception as e:
        print("MARKET PRICES ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch market prices.",
        )


# --------------------------------------------------
# LOSS PREDICTIONS
# --------------------------------------------------

@app.get("/loss-predictions")
def get_loss_predictions():
    try:
        return (
            supabase.table("loss_predictions")
            .select("*")
            .execute()
            .data
        )

    except Exception as e:
        print("LOSS PREDICTIONS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch loss predictions.",
        )


# --------------------------------------------------
# POST-HARVEST LOSS PREDICTION
# --------------------------------------------------

@app.post("/predict-post-harvest-loss", status_code=201)
def predict_post_harvest_loss(request: PostHarvestLossRequest):
    """Estimate post-harvest loss for an existing crop batch and save it."""
    try:
        # Retrieve crop details from the existing crop batch.
        batch_result = (
            supabase.table("crop_batches")
            .select("id, crop_name, quantity_kg, storage_days")
            .eq("id", request.crop_batch_id)
            .limit(1)
            .execute()
        )

        if not batch_result.data:
            raise HTTPException(
                status_code=404,
                detail="Crop batch not found. Check crop_batch_id."
            )

        batch = batch_result.data[0]
        crop_name = batch.get("crop_name")
        registered_quantity = float(batch.get("quantity_kg") or 0)

        if not crop_name:
            raise HTTPException(
                status_code=422,
                detail="Crop name is missing from the registered crop batch."
            )

        if request.harvested_quantity_kg > registered_quantity:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Harvested quantity cannot exceed the registered "
                    "crop batch quantity."
                )
            )

        if request.initial_damaged_quantity_kg > request.harvested_quantity_kg:
            raise HTTPException(
                status_code=422,
                detail="Initial damaged quantity cannot exceed harvested quantity."
            )

        # Run the existing Version 2.0 calculation engine.
        prediction = estimate_post_harvest_loss(
            crop=crop_name,
            harvested_quantity=request.harvested_quantity_kg,
            initial_damaged_quantity=request.initial_damaged_quantity_kg,
            storage_method=request.storage_method,
            storage_duration_days=request.storage_duration_days,
            packaging_type=request.packaging_type,
        )

        # Preserve compatibility with the existing database columns.
        # spoilage_risk is intentionally omitted until a validated risk
        # classification method is defined.
        prediction_data = {
            "crop_batch_id": request.crop_batch_id,
            "predicted_loss_percent": prediction["total_loss_percent"],
            "harvested_quantity_kg": prediction["harvested_quantity_kg"],
            "initial_damaged_quantity_kg": prediction["initial_damaged_quantity_kg"],
            "storage_method": prediction["storage_method"],
            "storage_duration_days": prediction["storage_duration_days"],
            "packaging_type": prediction["packaging_type"],
            "estimated_storage_loss_kg": prediction["estimated_storage_loss_kg"],
            "remaining_usable_quantity_kg": prediction["remaining_usable_quantity_kg"],
            "total_loss_kg": prediction["total_loss_kg"],
            "total_loss_percent": prediction["total_loss_percent"],
            "estimation_method": prediction["estimation_method"],
            "model_version": prediction["model_version"],
            "prediction_date": datetime.now().astimezone().isoformat(),
        }

        saved_result = (
            supabase.table("loss_predictions")
            .insert(prediction_data)
            .execute()
        )

        return {
            "status": "success",
            "message": "Post-harvest loss prediction saved successfully.",
            "crop_batch_id": request.crop_batch_id,
            "crop_name": crop_name,
            "prediction": prediction,
            "saved_record": saved_result.data,
        }

    except HTTPException:
        raise

    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    except Exception as e:
        print("POST-HARVEST LOSS PREDICTION ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to save post-harvest loss prediction. Check server terminal."
        )


# --------------------------------------------------
# ROUTES
# --------------------------------------------------

@app.get("/routes")
def get_routes():
    try:
        return supabase.table("routes").select("*").execute().data

    except Exception as e:
        print("ROUTES ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch routes.",
        )


# --------------------------------------------------
# RECOMMENDATIONS
# --------------------------------------------------

@app.get("/recommendations")
def get_recommendations():
    try:
        return (
            supabase.table("recommendations")
            .select("*")
            .execute()
            .data
        )

    except Exception as e:
        print("RECOMMENDATIONS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to fetch recommendations.",
        )


# --------------------------------------------------
# SOIL HEALTH DATA
# --------------------------------------------------

@app.get("/soil-health/{district}/{block}/{village}")
def get_soil_health(
    district: str,
    block: str,
    village: str
):
    try:
        # 1. Fetch soil-health records from Supabase
        response = (
            supabase.table("soil_health_summary")
            .select("*")
            .ilike("district_name", district.strip())
            .ilike("block_name", block.strip())
            .ilike("village_name", village.strip())
            .execute()
        )

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Soil health data not found for this village"
            )

        # 2. Calculate percentages for each soil parameter
        def build_distribution(row, categories):

            total = sum(
                row.get(category + "_count", 0) or 0
                for category in categories
            )

            result = {}

            for category in categories:
                count = row.get(category + "_count", 0) or 0

                percentage = (
                    round((count / total) * 100, 2)
                    if total > 0 else 0
                )

                result[category.replace("_", " ")] = {
                    "count": count,
                    "percentage": percentage
                }

            return {
                "total_observations": total,
                "categories": result
            }

        # 3. Prepare records with calculated percentages
        records = []

        for row in response.data:

            soil_health_percentages = {

                "boron": build_distribution(
                    row,
                    ["boron_deficient", "boron_sufficient"]
                ),

                "copper": build_distribution(
                    row,
                    ["copper_deficient", "copper_sufficient"]
                ),

                "electrical_conductivity": build_distribution(
                    row,
                    ["ec_non_saline", "ec_saline"]
                ),

                "iron": build_distribution(
                    row,
                    ["iron_deficient", "iron_sufficient"]
                ),

                "manganese": build_distribution(
                    row,
                    ["manganese_deficient", "manganese_sufficient"]
                ),

                "nitrogen": build_distribution(
                    row,
                    ["nitrogen_low", "nitrogen_medium", "nitrogen_high"]
                ),

                "organic_carbon": build_distribution(
                    row,
                    [
                        "organic_carbon_low",
                        "organic_carbon_medium",
                        "organic_carbon_high"
                    ]
                ),

                "phosphorus": build_distribution(
                    row,
                    ["phosphorus_low", "phosphorus_medium", "phosphorus_high"]
                ),

                "potassium": build_distribution(
                    row,
                    ["potassium_low", "potassium_medium", "potassium_high"]
                ),

                "soil_ph": build_distribution(
                    row,
                    [
                        "soil_ph_acidic",
                        "soil_ph_neutral",
                        "soil_ph_alkaline"
                    ]
                ),

                "sulphur": build_distribution(
                    row,
                    ["sulphur_deficient", "sulphur_sufficient"]
                ),

                "zinc": build_distribution(
                    row,
                    ["zinc_deficient", "zinc_sufficient"]
                )
            }

            records.append({
                **row,
                "soil_health_percentages": soil_health_percentages
            })

        # 4. Return final response
        return {
            "district": district,
            "block": block,
            "village": village,
            "records": records
        }

    except HTTPException:
        raise

    except Exception as e:
        print("SOIL HEALTH ERROR:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to fetch soil health data. Check the server terminal."
        )


# --------------------------------------------------
# CROP RECOMMENDATION API
# --------------------------------------------------

def build_recommendation_soil_data(row: dict) -> dict:
    """
    Build the percentage distributions required by recommend_crops().
    The source data contains village-level category counts, not farm-level
    laboratory measurements.
    """

    parameter_categories = {
        "boron": ["boron_deficient", "boron_sufficient"],
        "copper": ["copper_deficient", "copper_sufficient"],
        "electrical_conductivity": ["ec_non_saline", "ec_saline"],
        "iron": ["iron_deficient", "iron_sufficient"],
        "manganese": ["manganese_deficient", "manganese_sufficient"],
        "nitrogen": ["nitrogen_low", "nitrogen_medium", "nitrogen_high"],
        "organic_carbon": [
            "organic_carbon_low",
            "organic_carbon_medium",
            "organic_carbon_high"
        ],
        "phosphorus": [
            "phosphorus_low",
            "phosphorus_medium",
            "phosphorus_high"
        ],
        "potassium": [
            "potassium_low",
            "potassium_medium",
            "potassium_high"
        ],
        "soil_ph": [
            "soil_ph_acidic",
            "soil_ph_neutral",
            "soil_ph_alkaline"
        ],
        "sulphur": ["sulphur_deficient", "sulphur_sufficient"],
        "zinc": ["zinc_deficient", "zinc_sufficient"]
    }

    # Prefixes are chosen to match the category-name parsing in
    # crop_recommendation.py:
    # category.split(" ", 1)[-1]
    category_prefixes = {
        "boron": "boron",
        "copper": "copper",
        "electrical_conductivity": "ec",
        "iron": "iron",
        "manganese": "manganese",
        "nitrogen": "nitrogen",
        "organic_carbon": "carbon",
        "phosphorus": "phosphorus",
        "potassium": "potassium",
        "soil_ph": "pH",
        "sulphur": "sulphur",
        "zinc": "zinc"
    }

    source_prefixes = {
        "boron": "boron_",
        "copper": "copper_",
        "electrical_conductivity": "ec_",
        "iron": "iron_",
        "manganese": "manganese_",
        "nitrogen": "nitrogen_",
        "organic_carbon": "organic_carbon_",
        "phosphorus": "phosphorus_",
        "potassium": "potassium_",
        "soil_ph": "soil_ph_",
        "sulphur": "sulphur_",
        "zinc": "zinc_"
    }

    soil_health_percentages = {}

    for parameter, source_categories in parameter_categories.items():
        total = sum(
            row.get(f"{category}_count", 0) or 0
            for category in source_categories
        )

        categories = {}
        prefix = category_prefixes[parameter]
        source_prefix = source_prefixes[parameter]

        for source_category in source_categories:
            count = row.get(f"{source_category}_count", 0) or 0
            suffix = source_category.removeprefix(source_prefix)
            label = f"{prefix} {suffix.replace('_', ' ')}"

            percentage = round((count / total) * 100, 2) if total else 0

            categories[label] = {
                "count": count,
                "percentage": percentage
            }

        soil_health_percentages[parameter] = {
            "total_observations": total,
            "categories": categories
        }

    return soil_health_percentages


@app.post("/crop-recommendations")
def get_crop_recommendations(request: CropRecommendationRequest):
    try:
        # Fetch the most recent available village-level soil-health record.
        response = (
            supabase.table("soil_health_summary")
            .select("*")
            .ilike("district_name", request.district.strip())
            .ilike("block_name", request.block.strip())
            .ilike("village_name", request.village.strip())
            .order("year", desc=True)
            .limit(1)
            .execute()
        )

        if not response.data:
            raise HTTPException(
                status_code=404,
                detail="Soil-health data not found for this village"
            )

        soil_record = response.data[0]

        # Convert the raw village counts into distributions for the engine.
        soil_record_for_engine = {
            **soil_record,
            "soil_health_percentages": build_recommendation_soil_data(soil_record)
        }

        recommendations = recommend_crops(soil_record_for_engine)

        if not recommendations:
            raise HTTPException(
                status_code=422,
                detail="Insufficient soil-health data to generate recommendations"
            )

        return {
            "district": request.district.strip(),
            "block": request.block.strip(),
            "village": request.village.strip(),
            "data_year": soil_record.get("year"),
            "data_scope": "Village-level historical soil-health summary",
            "recommended_crops": recommendations
        }

    except HTTPException:
        raise

    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    except Exception as e:
        print("CROP RECOMMENDATION ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to generate crop recommendations. Check the server terminal."
        )


# --------------------------------------------------
# CROP HARVESTING-DATE PREDICTION API
# --------------------------------------------------

@app.post("/predict-harvest-date")
def get_harvest_prediction(request: HarvestPredictionRequest):
    """
    Estimate the harvest window from crop maturity duration
    and the farmer-provided sowing date.
    """
    try:
        result = predict_harvest_date(
            crop=request.crop.strip(),
            variety=request.variety.strip(),
            sowing_date=request.sowing_date
        )

        return {
            "status": "success",
            "prediction_type": "rule_based_maturity_estimate",
            "harvest_prediction": result
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        print("HARVEST DATE PREDICTION ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to calculate the harvest window. Check the server terminal."
        )



class MarketRecommendationRequest(BaseModel):
    farmer_id: str = Field(min_length=1)


@app.post("/generate-recommendations")
def generate_recommendations_endpoint(request: MarketRecommendationRequest):
    try:
        return generate_market_recommendations(request.farmer_id)
    except Exception as e:
        print("GENERATE RECOMMENDATIONS ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate recommendations: {str(e)}",
        )


class RouteGenerationRequest(BaseModel):
    farmer_id: str = Field(min_length=1)


@app.post("/generate-routes")
def generate_routes_endpoint(request: RouteGenerationRequest):
    try:
        return generate_farmer_routes(request.farmer_id)
    except Exception as e:
        print("GENERATE ROUTES ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate routes: {str(e)}",
        )


@app.post("/import-mandi-prices")
def import_mandi_prices_endpoint():
    try:
        result = import_mandi_prices()
        return {
            "message": "AGMARKNET mandi price import completed",
            "data": result
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Mandi price import failed: {str(e)}"
        )