
# --------------------------------------------------
# CROPFLOW - CROP RECOMMENDATION ENGINE
# --------------------------------------------------

# Crop suitability profiles.
# Scores are initial heuristic assumptions (0-100),
# not experimentally validated agronomic measurements.

CROP_PROFILES = {
    "Rice": {
        "soil_ph": {"acidic": 90, "neutral": 90, "alkaline": 50},
        "nitrogen": {"low": 60, "medium": 90, "high": 90},
        "phosphorus": {"low": 60, "medium": 90, "high": 90},
        "potassium": {"low": 60, "medium": 90, "high": 90},
        "organic_carbon": {"low": 60, "medium": 85, "high": 90},
        "electrical_conductivity": {"non saline": 90, "saline": 40}
    },

    "Maize": {
        "soil_ph": {"acidic": 60, "neutral": 95, "alkaline": 60},
        "nitrogen": {"low": 50, "medium": 90, "high": 95},
        "phosphorus": {"low": 50, "medium": 90, "high": 95},
        "potassium": {"low": 50, "medium": 90, "high": 95},
        "organic_carbon": {"low": 50, "medium": 85, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 40}
    },

    "Ragi": {
        "soil_ph": {"acidic": 90, "neutral": 95, "alkaline": 65},
        "nitrogen": {"low": 85, "medium": 90, "high": 75},
        "phosphorus": {"low": 70, "medium": 90, "high": 85},
        "potassium": {"low": 80, "medium": 90, "high": 85},
        "organic_carbon": {"low": 65, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 50}
    },

    "Groundnut": {
        "soil_ph": {"acidic": 75, "neutral": 95, "alkaline": 60},
        "nitrogen": {"low": 90, "medium": 90, "high": 70},
        "phosphorus": {"low": 50, "medium": 90, "high": 90},
        "potassium": {"low": 60, "medium": 90, "high": 90},
        "organic_carbon": {"low": 60, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 40}
    },

    "Sugarcane": {
        "soil_ph": {"acidic": 60, "neutral": 95, "alkaline": 65},
        "nitrogen": {"low": 50, "medium": 90, "high": 95},
        "phosphorus": {"low": 50, "medium": 90, "high": 95},
        "potassium": {"low": 50, "medium": 90, "high": 95},
        "organic_carbon": {"low": 50, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 40}
    },

    "Tomato": {
        "soil_ph": {"acidic": 65, "neutral": 95, "alkaline": 60},
        "nitrogen": {"low": 50, "medium": 90, "high": 80},
        "phosphorus": {"low": 50, "medium": 90, "high": 90},
        "potassium": {"low": 50, "medium": 90, "high": 95},
        "organic_carbon": {"low": 50, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 30}
    },

    "Onion": {
        "soil_ph": {"acidic": 60, "neutral": 95, "alkaline": 60},
        "nitrogen": {"low": 50, "medium": 90, "high": 80},
        "phosphorus": {"low": 50, "medium": 90, "high": 90},
        "potassium": {"low": 50, "medium": 90, "high": 95},
        "organic_carbon": {"low": 50, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 30}
    },

    "Tur dal": {
        "soil_ph": {"acidic": 65, "neutral": 95, "alkaline": 70},
        "nitrogen": {"low": 90, "medium": 90, "high": 70},
        "phosphorus": {"low": 50, "medium": 90, "high": 90},
        "potassium": {"low": 60, "medium": 90, "high": 90},
        "organic_carbon": {"low": 60, "medium": 90, "high": 95},
        "electrical_conductivity": {"non saline": 95, "saline": 40}
    }
}


# Importance of each soil parameter in the score.
PARAMETER_WEIGHTS = {
    "soil_ph": 3,
    "nitrogen": 2,
    "phosphorus": 2,
    "potassium": 2,
    "organic_carbon": 1,
    "electrical_conductivity": 1
}


def calculate_crop_score(soil_data, crop_profile):

    total_score = 0
    total_weight = 0

    for parameter, weight in PARAMETER_WEIGHTS.items():

        distribution = soil_data.get(parameter)

        if not distribution:
            continue

        categories = distribution.get("categories", {})
        observations = distribution.get("total_observations", 0)

        if observations <= 0:
            continue

        category_scores = crop_profile.get(parameter, {})

        for category, values in categories.items():

            category_name = category.split(" ", 1)[-1]
            percentage = values.get("percentage", 0)

            suitability = category_scores.get(category_name)

            if suitability is None:
                continue

            total_score += suitability * percentage * weight
            total_weight += percentage * weight

    if total_weight == 0:
        return None

    return round(total_score / total_weight, 2)


def recommend_crops(soil_record, limit=5):

    soil_data = soil_record.get("soil_health_percentages", {})

    if not soil_data:
        raise ValueError("Soil-health percentages are missing")

    recommendations = []

    for crop, profile in CROP_PROFILES.items():

        score = calculate_crop_score(soil_data, profile)

        if score is None:
            continue

        recommendations.append({
            "crop": crop,
            "suitability_score": score,
            "reason": (
                f"Estimated soil suitability score is {score}%. "
                "Based on available village-level soil indicators."
            )
        })

    recommendations.sort(
        key=lambda item: item["suitability_score"],
        reverse=True
    )

    return recommendations[:limit]
