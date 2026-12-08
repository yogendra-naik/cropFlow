import math
from app.database import supabase


def _haversine_km(lat1, lon1, lat2, lon2):
    """Calculate great-circle distance in km between two lat/lon points."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def generate_market_recommendations(farmer_id: str, top_n: int = 3):
    """
    Generate market recommendations for a farmer's crop batches using
    real Supabase farms, crop_batches, markets, market_prices, routes,
    and loss_predictions.
    """
    farms = (
        supabase.table("farms")
        .select("*")
        .eq("farmer_id", farmer_id)
        .execute()
        .data
    ) or []

    if not farms:
        return {
            "status": "empty",
            "message": "No registered farms found for this farmer.",
            "generated_count": 0,
            "recommendations": [],
        }

    farm_map = {str(f["id"]): f for f in farms}
    farm_ids = list(farm_map.keys())

    batches = (
        supabase.table("crop_batches")
        .select("*")
        .in_("farm_id", farm_ids)
        .execute()
        .data
    ) or []

    if not batches:
        return {
            "status": "empty",
            "message": "No crop batches found for this farmer's farms.",
            "generated_count": 0,
            "recommendations": [],
        }

    markets = (supabase.table("markets").select("*").execute().data) or []
    market_map = {str(m["id"]): m for m in markets}

    prices = (supabase.table("market_prices").select("*").execute().data) or []
    if not prices:
        return {
            "status": "empty",
            "message": "No mandi price records available in the database.",
            "generated_count": 0,
            "recommendations": [],
        }

    batch_ids = [str(b["id"]) for b in batches]
    losses = (
        supabase.table("loss_predictions")
        .select("*")
        .in_("crop_batch_id", batch_ids)
        .execute()
        .data
    ) or []
    loss_by_batch = {}
    for l in losses:
        loss_by_batch[str(l["crop_batch_id"])] = l

    routes = (
        supabase.table("routes")
        .select("*")
        .in_("crop_batch_id", batch_ids)
        .execute()
        .data
    ) or []
    route_lookup = {
        (str(r.get("crop_batch_id")), str(r.get("market_id"))): r
        for r in routes
    }

    to_insert = []

    for batch in batches:
        batch_id = str(batch["id"])
        crop_name = (batch.get("crop_name") or "").strip()
        if not crop_name:
            continue

        crop_lower = crop_name.casefold()
        matching_prices = [
            p for p in prices
            if (p.get("crop_name") or "").strip().casefold() == crop_lower
        ]

        if not matching_prices:
            continue

        farm = farm_map.get(str(batch.get("farm_id")), {})
        loss_rec = loss_by_batch.get(batch_id)

        if loss_rec:
            usable_qty = float(loss_rec.get("remaining_usable_quantity_kg") or batch.get("quantity_kg") or 0)
            loss_qty = float(loss_rec.get("total_loss_kg") or 0)
        else:
            usable_qty = float(batch.get("quantity_kg") or 0)
            loss_qty = 0.0

        candidates = []
        for p in matching_prices:
            market_id = str(p.get("market_id") or "")
            market = market_map.get(market_id, {})
            market_name = market.get("markets_name") or market.get("name") or market.get("location") or "APMC Market"

            price_per_kg = float(
                p.get("price_per_kg")
                or (float(p.get("modal_price_per_quintal") or 0) / 100.0)
            )
            if price_per_kg <= 0:
                continue

            expected_revenue = round(usable_qty * price_per_kg, 2)
            expected_loss = round(loss_qty * price_per_kg, 2)

            route = route_lookup.get((batch_id, market_id))
            if route and route.get("transport_cost") is not None:
                transport_cost = round(float(route["transport_cost"]), 2)
            elif (
                farm.get("latitude") is not None
                and farm.get("longitude") is not None
                and market.get("latitude") is not None
                and market.get("longitude") is not None
            ):
                dist_km = _haversine_km(
                    float(farm["latitude"]),
                    float(farm["longitude"]),
                    float(market["latitude"]),
                    float(market["longitude"]),
                )
                transport_cost = round(dist_km * 15.0, 2)
            else:
                transport_cost = 0.0

            net_return = round(expected_revenue - transport_cost - expected_loss, 2)

            candidates.append({
                "crop_batch_id": batch_id,
                "market_id": market_id,
                "route_id": str(route["id"]) if route and route.get("id") else None,
                "expected_revenue": expected_revenue,
                "expected_loss": expected_loss,
                "transport_cost": transport_cost,
                "net_return": net_return,
                "recommendation_reason": (
                    f"{crop_name} at {market_name}: ₹{price_per_kg:.2f}/kg "
                    f"(Est. Net Return: ₹{net_return:,.2f})"
                ),
            })

        candidates.sort(key=lambda x: x["net_return"], reverse=True)
        to_insert.extend(candidates[:top_n])

    if not to_insert:
        return {
            "status": "empty",
            "message": "No matching mandi prices found for this farmer's registered crops.",
            "generated_count": 0,
            "recommendations": [],
        }

    saved = (
        supabase.table("recommendations")
        .insert(to_insert)
        .execute()
        .data
    ) or []

    return {
        "status": "success",
        "message": f"Generated {len(saved)} market recommendations.",
        "generated_count": len(saved),
        "recommendations": saved,
    }
