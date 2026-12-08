
import os
import json
import re
import subprocess
import time
import requests

from datetime import datetime, timezone
from app.database import supabase


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

API_URL = (
    "https://api.data.gov.in/resource/"
    "9ef84268-d588-465a-a308-a864a43d0070"
)

PAGE_SIZE = 100

GEOAPIFY_URL = (
    "https://api.geoapify.com/v1/geocode/search"
)

KARNATAKA_BOUNDS = {
    "min_lat": 11.5,
    "max_lat": 18.5,
    "min_lon": 74.0,
    "max_lon": 78.6
}


# --------------------------------------------------
# COMMON LOCATION HELPERS
# --------------------------------------------------

def normalize_location(value):
    """Normalize text for location comparison."""
    value = str(value or "").casefold()
    return re.sub(r"[^a-z0-9]+", " ", value).strip()


def get_market_locality(market_name):
    """Extract locality from an APMC market name."""
    name = re.sub(
        r"\bapmc\b",
        "",
        str(market_name or ""),
        flags=re.IGNORECASE
    )

    return normalize_location(name)


def get_district_name(location):
    """
    Extract district/locality information from the stored location.
    Example: 'Chitradurga, Karnataka' -> 'Chitradurga'
    """
    parts = [
        part.strip()
        for part in str(location or "").split(",")
        if part.strip()
    ]

    parts = [
        part for part in parts
        if normalize_location(part) not in {
            "karnataka",
            "india"
        }
    ]

    return normalize_location(parts[0]) if parts else ""


def district_matches(expected_district, result):
    """
    Check whether Geoapify's administrative fields match
    the expected district.

    This is deliberately strict to avoid assigning coordinates
    from a different district.
    """
    if not expected_district:
        return True

    admin_values = [
        result.get("county", ""),
        result.get("district", ""),
        result.get("state_district", ""),
        result.get("city", ""),
        result.get("formatted", "")
    ]

    admin_text = normalize_location(" ".join(
        str(value or "") for value in admin_values
    ))

    return expected_district in admin_text


# --------------------------------------------------
# FETCH ALL KARNATAKA MANDI PRICE RECORDS
# --------------------------------------------------

def fetch_karnataka_mandi_prices():

    api_key = os.getenv("DATA_GOV_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError(
            "DATA_GOV_API_KEY is missing from backend/.env"
        )

    records = []
    offset = 0

    while True:

        curl_config = f'''
url = "{API_URL}"
get
silent
show-error
data-urlencode = "api-key={api_key}"
data-urlencode = "format=json"
data-urlencode = "offset={offset}"
data-urlencode = "limit={PAGE_SIZE}"
data-urlencode = "filters[state.keyword]=Karnataka"
max-time = 45
write-out = "\\n__HTTP_STATUS__:%{{http_code}}"
'''

        try:
            result = subprocess.run(
                ["curl", "--config", "-"],
                input=curl_config,
                capture_output=True,
                text=True,
                timeout=50
            )

        except subprocess.TimeoutExpired:
            raise RuntimeError(
                "AGMARKNET API timed out while fetching Karnataka prices."
            )

        if result.returncode != 0:
            raise RuntimeError(
                f"AGMARKNET curl request failed: "
                f"{result.stderr.strip()}"
            )

        body, separator, status = result.stdout.rpartition(
            "\n__HTTP_STATUS__:"
        )

        if not separator:
            raise RuntimeError(
                "Unable to identify AGMARKNET HTTP response status."
            )

        if status.strip() != "200":
            raise RuntimeError(
                f"AGMARKNET returned HTTP {status.strip()}: "
                f"{body[:500]}"
            )

        try:
            data = json.loads(body)

        except json.JSONDecodeError:
            raise RuntimeError(
                "AGMARKNET returned invalid JSON."
            )

        if data.get("status") != "ok":
            raise RuntimeError(
                f"AGMARKNET API error: "
                f"{data.get('message', 'Unknown error')}"
            )

        page_records = data.get("records", [])

        for record in page_records:

            state = (
                record.get("state") or ""
            ).strip().casefold()

            if state == "karnataka":
                records.append(record)

        print(
            f"Fetched {len(records)} Karnataka records "
            f"(offset: {offset})"
        )

        if len(page_records) < PAGE_SIZE:
            break

        offset += PAGE_SIZE

    return records


# --------------------------------------------------
# PARSE ARRIVAL DATE
# --------------------------------------------------

def parse_arrival_date(value):

    if not value:
        raise ValueError("Arrival date is missing")

    return datetime.strptime(
        value.strip(),
        "%d/%m/%Y"
    ).date().isoformat()


# --------------------------------------------------
# SYNCHRONIZE MARKETS WITH SUPABASE
# --------------------------------------------------

def synchronize_markets(records):

    existing_response = (
        supabase.table("markets")
        .select("id, markets_name, location")
        .execute()
    )

    markets = {}

    for market in existing_response.data or []:

        name = market.get("markets_name")

        if name:
            markets[name.strip().casefold()] = market["id"]

    unique_markets = {}

    for record in records:

        market_name = (
            record.get("market") or ""
        ).strip()

        district = (
            record.get("district") or ""
        ).strip()

        state = (
            record.get("state") or ""
        ).strip()

        if not market_name:
            continue

        if state.casefold() != "karnataka":
            continue

        unique_markets[market_name.casefold()] = {
            "markets_name": market_name,
            "location": (
                f"{district}, Karnataka"
                if district else "Karnataka"
            ),
            "latitude": None,
            "longitude": None
        }

    inserted = 0
    existing = 0
    failed = []

    for market_key, market_data in unique_markets.items():

        if market_key in markets:
            existing += 1
            continue

        try:

            result = (
                supabase.table("markets")
                .insert(market_data)
                .execute()
            )

            if result.data:
                markets[market_key] = result.data[0]["id"]
                inserted += 1
            else:
                failed.append({
                    "market": market_data["markets_name"],
                    "reason": "No inserted record returned"
                })

        except Exception as error:

            failed.append({
                "market": market_data["markets_name"],
                "reason": str(error)
            })

    return {
        "new_markets": inserted,
        "existing_markets": existing,
        "total_markets": len(markets),
        "failed_count": len(failed),
        "failed": failed,
        "market_lookup": markets
    }


# --------------------------------------------------
# GEOCODE KARNATAKA APMC MARKETS
# --------------------------------------------------

def geocode_markets(
    apply=False,
    allow_town_centres=False
):
    """
    Find coordinates for Karnataka APMC markets.

    Default:
        apply=False
        Only displays candidate coordinates.
        Does not update Supabase.

    To save verified APMC coordinates:
        geocode_markets(apply=True)

    To also save approximate town-centre coordinates:
        geocode_markets(
            apply=True,
            allow_town_centres=True
        )
    """

    api_key = os.getenv("GEOAPIFY_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError(
            "GEOAPIFY_API_KEY is missing from backend/.env"
        )

    response = (
        supabase.table("markets")
        .select(
            "id, markets_name, location, latitude, longitude"
        )
        .execute()
    )

    markets = response.data or []

    updated = 0
    skipped_existing = 0
    candidates = []
    failed = []

    for market in markets:

        market_id = market["id"]
        market_name = market["markets_name"]
        location = market.get("location") or ""

        # Preserve existing coordinates.
        # Existing coordinates must be audited separately.
        if (
            market.get("latitude") is not None
            and market.get("longitude") is not None
        ):
            skipped_existing += 1
            continue

        locality = get_market_locality(market_name)
        expected_district = get_district_name(location)

        search_text = (
            f"{market_name}, {location}, Karnataka, India"
        )

        try:

            geo_response = requests.get(
                GEOAPIFY_URL,
                params={
                    "text": search_text,
                    "filter": "countrycode:in",
                    "limit": 20,
                    "format": "json",
                    "apiKey": api_key
                },
                timeout=25
            )

            geo_response.raise_for_status()

            results = geo_response.json().get("results", [])

            matching_candidates = []

            for result in results:

                country = normalize_location(
                    result.get("country_code")
                )

                state = normalize_location(
                    result.get("state")
                )

                # Verify country and state.
                if country != "in" or state != "karnataka":
                    continue

                try:
                    latitude = float(result["lat"])
                    longitude = float(result["lon"])

                except (KeyError, TypeError, ValueError):
                    continue

                # Verify Karnataka geographical bounds.
                if not (
                    KARNATAKA_BOUNDS["min_lat"]
                    <= latitude
                    <= KARNATAKA_BOUNDS["max_lat"]
                    and
                    KARNATAKA_BOUNDS["min_lon"]
                    <= longitude
                    <= KARNATAKA_BOUNDS["max_lon"]
                ):
                    continue

                # Match the requested market locality.
                candidate_text = normalize_location(" ".join([
                    result.get("name") or "",
                    result.get("formatted") or "",
                    result.get("city") or ""
                ]))

                if not locality or locality not in candidate_text:
                    continue

                # Match the expected district.
                if not district_matches(
                    expected_district,
                    result
                ):
                    continue

                result_name = normalize_location(
                    result.get("name")
                )

                formatted = normalize_location(
                    result.get("formatted")
                )

                # Prefer actual APMC/market-yard locations.
                is_apmc = (
                    "apmc" in result_name
                    or "market yard" in result_name
                    or "apmc" in formatted
                    or "market yard" in formatted
                )

                matching_candidates.append({
                    "latitude": latitude,
                    "longitude": longitude,
                    "formatted": result.get("formatted", ""),
                    "status": (
                        "verified_apmc"
                        if is_apmc
                        else "approximate_town"
                    )
                })

            if not matching_candidates:

                failed.append({
                    "market": market_name,
                    "reason": (
                        "No candidate matched locality, "
                        "district, state and country"
                    )
                })

                print(f"Not found: {market_name}")
                continue

            # Prefer an exact APMC result.
            exact_candidates = [
                candidate
                for candidate in matching_candidates
                if candidate["status"] == "verified_apmc"
            ]

            if exact_candidates:
                selected = exact_candidates[0]
            else:
                selected = matching_candidates[0]

            candidate_info = {
                "market": market_name,
                "location": location,
                **selected
            }

            candidates.append(candidate_info)

            print(
                f"Candidate: {market_name} -> "
                f"{selected['latitude']}, "
                f"{selected['longitude']} "
                f"({selected['status']})"
            )

            # Preview mode: never update the database.
            if not apply:
                continue

            # Approximate town-centre locations require approval.
            if (
                selected["status"] == "approximate_town"
                and not allow_town_centres
            ):
                print(
                    f"Not saved (approximate town centre): "
                    f"{market_name}"
                )
                continue

            update_data = {
                "latitude": selected["latitude"],
                "longitude": selected["longitude"],
                "coordinate_status": selected["status"],
                "coordinate_source": "Geoapify",
                "coordinates_updated_at": (
                    datetime.now(timezone.utc).isoformat()
                )
            }

            (
                supabase.table("markets")
                .update(update_data)
                .eq("id", market_id)
                .execute()
            )

            updated += 1

            print(f"Saved coordinates: {market_name}")

        except requests.RequestException as error:

            failed.append({
                "market": market_name,
                "reason": str(error)
            })

            print(f"Geoapify error: {market_name}: {error}")

        except Exception as error:

            failed.append({
                "market": market_name,
                "reason": str(error)
            })

            print(f"Geocoding error: {market_name}: {error}")

        # Avoid sending requests too quickly.
        time.sleep(0.5)

    return {
        "total_markets": len(markets),
        "updated": updated,
        "skipped_existing": skipped_existing,
        "candidate_count": len(candidates),
        "failed_count": len(failed),
        "candidates": candidates,
        "failed": failed
    }


# --------------------------------------------------
# IMPORT MANDI PRICES INTO SUPABASE
# --------------------------------------------------

def import_mandi_prices():
    start_total = time.perf_counter()

    t0 = time.perf_counter()
    records = fetch_karnataka_mandi_prices()
    print(f"[Mandi Import] Fetched {len(records)} records in {time.perf_counter() - t0:.2f}s")

    if not records:
        return {
            "message": "No Karnataka mandi records received",
            "fetched": 0,
            "new_markets": 0,
            "imported": 0,
            "duplicates": 0,
            "skipped_count": 0,
            "skipped": []
        }

    t1 = time.perf_counter()
    market_result = synchronize_markets(records)
    print(f"[Mandi Import] Synchronized markets in {time.perf_counter() - t1:.2f}s")

    markets = market_result["market_lookup"]

    t2 = time.perf_counter()
    existing_rows = (
        supabase.table("market_prices")
        .select("market_id, crop_name, arrival_date, source, variety, grade")
        .eq("source", "AGMARKNET")
        .execute()
        .data
    ) or []
    existing_keys = {
        (
            str(r.get("market_id") or ""),
            str(r.get("crop_name") or ""),
            str(r.get("arrival_date") or ""),
            str(r.get("source") or ""),
            r.get("variety"),
            r.get("grade"),
        )
        for r in existing_rows
    }
    print(f"[Mandi Import] Loaded {len(existing_keys)} existing keys in {time.perf_counter() - t2:.2f}s")

    imported = 0
    duplicates = 0
    skipped = []
    to_insert = []

    for record in records:

        market_name = (
            record.get("market") or ""
        ).strip()

        market_id = markets.get(
            market_name.casefold()
        )

        if not market_id:

            skipped.append({
                "market": market_name,
                "reason": "Market synchronization failed"
            })

            continue

        try:

            commodity = (
                record.get("commodity") or ""
            ).strip()

            variety = (
                record.get("variety") or None
            )

            grade = (
                record.get("grade") or None
            )

            if not commodity:
                raise ValueError("Commodity is missing")

            min_price = float(record["min_price"])
            max_price = float(record["max_price"])
            modal_price = float(record["modal_price"])

            if (
                min_price < 0
                or max_price < 0
                or modal_price < 0
            ):
                raise ValueError("Invalid negative price")

            arrival_date = parse_arrival_date(
                record.get("arrival_date")
            )

            # Provisional assumption:
            # AGMARKNET prices are reported per quintal.
            # Verify the official unit before using this conversion.
            price_per_kg = modal_price / 100

            key = (
                str(market_id),
                commodity,
                str(arrival_date),
                "AGMARKNET",
                variety,
                grade,
            )

            if key in existing_keys:
                duplicates += 1
                continue

            existing_keys.add(key)

            to_insert.append({
                "market_id": market_id,
                "crop_name": commodity,
                "price_per_kg": price_per_kg,
                "min_price_per_quintal": min_price,
                "max_price_per_quintal": max_price,
                "modal_price_per_quintal": modal_price,
                "variety": variety,
                "grade": grade,
                "arrival_date": arrival_date,
                "recorded_at": (
                    datetime.now(timezone.utc).isoformat()
                ),
                "source": "AGMARKNET"
            })

        except Exception as error:

            skipped.append({
                "market": market_name,
                "commodity": record.get("commodity"),
                "reason": str(error)
            })

    t3 = time.perf_counter()
    batch_size = 100
    for i in range(0, len(to_insert), batch_size):
        chunk = to_insert[i : i + batch_size]
        supabase.table("market_prices").insert(chunk).execute()
        imported += len(chunk)
    print(f"[Mandi Import] Batch-inserted {imported} records in {time.perf_counter() - t3:.2f}s (Total: {time.perf_counter() - start_total:.2f}s)")

    return {
        "fetched": len(records),
        "new_markets": market_result["new_markets"],
        "existing_markets": market_result["existing_markets"],
        "imported": imported,
        "duplicates": duplicates,
        "skipped_count": len(skipped),
        "skipped": skipped
    }
