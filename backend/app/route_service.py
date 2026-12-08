import requests
from app.database import supabase

OSRM_BASE_URL = "https://router.project-osrm.org/route/v1/driving"
COST_PER_KM_INR = 15.0  # Documented transport cost assumption: ₹15 per km


def generate_farmer_routes(farmer_id: str, max_markets: int = 5):
    """
    Generate road routes from a farmer's farms to APMC markets with valid
    coordinates using OSRM, and save results in the `routes` table.
    """
    farms = (
        supabase.table("farms")
        .select("*")
        .eq("farmer_id", farmer_id)
        .execute()
        .data
    ) or []

    valid_farms = {
        str(f["id"]): f
        for f in farms
        if f.get("latitude") is not None and f.get("longitude") is not None
    }

    if not valid_farms:
        return {
            "status": "empty",
            "message": "No farms with valid coordinates found for this farmer.",
            "generated_count": 0,
            "routes": [],
        }

    batches = (
        supabase.table("crop_batches")
        .select("*")
        .in_("farm_id", list(valid_farms.keys()))
        .execute()
        .data
    ) or []

    if not batches:
        return {
            "status": "empty",
            "message": "No crop batches found for this farmer's farms.",
            "generated_count": 0,
            "routes": [],
        }

    markets = (supabase.table("markets").select("*").execute().data) or []
    valid_markets = [
        m for m in markets
        if m.get("latitude") is not None and m.get("longitude") is not None
    ]

    if not valid_markets:
        return {
            "status": "empty",
            "message": "No APMC markets with valid coordinates found.",
            "generated_count": 0,
            "routes": [],
        }

    target_markets = valid_markets[:max_markets]
    to_insert = []
    geometries = {}

    for batch in batches:
        batch_id = str(batch["id"])
        farm = valid_farms.get(str(batch.get("farm_id")))
        if not farm:
            continue

        farm_lat = float(farm["latitude"])
        farm_lon = float(farm["longitude"])

        for market in target_markets:
            market_id = str(market["id"])
            m_lat = float(market["latitude"])
            m_lon = float(market["longitude"])

            url = f"{OSRM_BASE_URL}/{farm_lon},{farm_lat};{m_lon},{m_lat}"
            try:
                resp = requests.get(
                    url,
                    params={"overview": "simplified", "geometries": "geojson"},
                    timeout=10,
                )
                resp.raise_for_status()
                data = resp.json()
                if data.get("code") != "Ok" or not data.get("routes"):
                    continue

                osrm_route = data["routes"][0]
                distance_km = round(float(osrm_route["distance"]) / 1000.0, 2)
                travel_time_minutes = round(float(osrm_route["duration"]) / 60.0, 1)
                transport_cost = round(distance_km * COST_PER_KM_INR, 2)

                coords = osrm_route.get("geometry", {}).get("coordinates", [])
                latlngs = [[c[1], c[0]] for c in coords]
                geometries[f"{batch_id}:{market_id}"] = latlngs

                to_insert.append({
                    "crop_batch_id": batch_id,
                    "market_id": market_id,
                    "distance_km": distance_km,
                    "transport_cost": transport_cost,
                })
            except requests.RequestException:
                continue

    if not to_insert:
        return {
            "status": "empty",
            "message": "OSRM routing could not calculate any routes.",
            "generated_count": 0,
            "routes": [],
        }

    saved = (
        supabase.table("routes")
        .insert(to_insert)
        .execute()
        .data
    ) or []

    return {
        "status": "success",
        "message": f"Generated {len(saved)} road routes (₹{COST_PER_KM_INR}/km).",
        "generated_count": len(saved),
        "routes": saved,
        "geometries": geometries,
    }
