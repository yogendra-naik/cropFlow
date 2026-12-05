
import os
from pathlib import Path

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from app.database import supabase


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
    version="1.0.0",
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


# --------------------------------------------------
# HOME
# --------------------------------------------------

@app.get("/")
def home():
    return {
        "message": "Welcome to CropFlow API",
        "status": "running",
        "supported_state": "Karnataka",
        "supported_country": "India",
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
            detail="Unable to fetch farmers. Check the server terminal.",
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
            "data": result.data,
        }
    except Exception as e:
        print("CREATE FARMER ERROR:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to create farmer. Check the server terminal.",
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
            ),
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
            detail="Geoapify location service failed. Please try again.",
        )

    if not results:
        raise HTTPException(
            status_code=404,
            detail="Location not found. Check the spelling and try again.",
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

        # When Shivamogga is requested, verify district/address
        # information where the geocoder supplies it.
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
        # This is a sanity check, not an exact state boundary.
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
            ),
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
            detail="Unable to fetch farms. Check the server terminal.",
        )


@app.post("/farms")
def create_farm(farm: Farm):

    # Find the taluk in our predefined dictionary
    location_name = farm.location.strip()

    selected = next(
        (
            details
            for taluk, details in KARNATAKA_TALUKS.items()
            if taluk.lower() == location_name.lower()
        ),
        None
    )

    # Check whether the taluk is supported
    if selected is None:
        raise HTTPException(
            status_code=400,
            detail="Taluk not supported. Please select a registered taluk."
        )

    # Prepare farm data with predefined coordinates
    farm_data = {
        "farmer_id": farm.farmer_id,
        "location": location_name,
        "latitude": selected["latitude"],
        "longitude": selected["longitude"],
        "area_acres": farm.area_acres,
    }

    # Insert farm details into Supabase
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
        # 1. Find the selected taluk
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

        # 2. Retrieve predefined coordinates
        latitude = selected["latitude"]
        longitude = selected["longitude"]

        # 3. Call Open-Meteo Weather API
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

        # 4. Prepare weather information
        weather_data = {
            "latitude": latitude,
            "longitude": longitude,
            "temperature": weather["current"]["temperature_2m"],
            "humidity": weather["current"]["relative_humidity_2m"],
            "rainfall_mm": weather["daily"]["precipitation_sum"][0],
            "forecast_date": weather["daily"]["time"][0]
        }

        # 5. Save weather information in Supabase
        result = (
            supabase.table("weather_data")
            .insert(weather_data)
            .execute()
        )

        # 6. Return the result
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
