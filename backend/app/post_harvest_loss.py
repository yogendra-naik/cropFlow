
"""
CropFlow - Post-Harvest Loss Estimation Engine
Version 2.0

Calculates baseline storage loss and records storage conditions.
Storage-condition adjustments are not applied until validated
crop-specific coefficients are available.
"""

STORAGE_LOSS_BASELINES = {
    "rice": 0.86,
    "paddy": 0.86,
    "maize": 0.75,
    "groundnut": 0.95,
    "tomato": 3.03,
    "onion": 2.16,
    "sugarcane": 0.60,
    "tur dal": 1.67
}

VALID_STORAGE_METHODS = {
    "traditional",
    "warehouse",
    "cold storage",
    "refrigerated storage"
}

VALID_PACKAGING_TYPES = {
    "gunny bags",
    "plastic crates",
    "mesh bags",
    "cardboard boxes",
    "loose storage",
    "other"
}


def estimate_post_harvest_loss(
    crop: str,
    harvested_quantity: float,
    initial_damaged_quantity: float,
    storage_method: str,
    storage_duration_days: int,
    packaging_type: str
):
    # Validate crop
    if not crop or not crop.strip():
        raise ValueError("Crop name is required")

    crop_key = crop.strip().lower()

    if crop_key not in STORAGE_LOSS_BASELINES:
        raise ValueError(
            f"No verified baseline configured for {crop}"
        )

    baseline_percent = STORAGE_LOSS_BASELINES[crop_key]

    # Validate quantities
    if harvested_quantity <= 0:
        raise ValueError("Harvested quantity must be greater than zero")

    if initial_damaged_quantity < 0:
        raise ValueError("Initial damage cannot be negative")

    if initial_damaged_quantity > harvested_quantity:
        raise ValueError("Initial damage cannot exceed harvested quantity")

    # Validate storage duration
    if storage_duration_days <= 0:
        raise ValueError("Storage duration must be greater than zero")

    # Normalize storage details
    storage_method = storage_method.strip().lower()
    packaging_type = packaging_type.strip().lower()

    if storage_method not in VALID_STORAGE_METHODS:
        raise ValueError("Unsupported storage method")

    if packaging_type not in VALID_PACKAGING_TYPES:
        raise ValueError("Unsupported packaging type")

    # Quantity entering storage
    quantity_entering_storage = (
        harvested_quantity - initial_damaged_quantity
    )

    # Baseline storage loss
    estimated_storage_loss = (
        quantity_entering_storage * baseline_percent / 100
    )

    # Remaining usable quantity
    remaining_quantity = (
        quantity_entering_storage - estimated_storage_loss
    )

    # Total loss
    total_loss = (
        initial_damaged_quantity + estimated_storage_loss
    )

    total_loss_percent = (
        total_loss / harvested_quantity
    ) * 100

    return {
        "crop": crop,
        "harvested_quantity_kg": round(harvested_quantity, 2),
        "initial_damaged_quantity_kg": round(
            initial_damaged_quantity, 2
        ),
        "quantity_entering_storage_kg": round(
            quantity_entering_storage, 2
        ),
        "storage_method": storage_method,
        "storage_duration_days": storage_duration_days,
        "packaging_type": packaging_type,
        "baseline_storage_loss_percent": baseline_percent,
        "estimated_storage_loss_kg": round(
            estimated_storage_loss, 2
        ),
        "remaining_usable_quantity_kg": round(
            remaining_quantity, 2
        ),
        "total_loss_kg": round(total_loss, 2),
        "total_loss_percent": round(total_loss_percent, 2),
        "estimation_method": "Crop-wise baseline calculation",
        "model_version": "2.0",
        "storage_condition_adjustment": False,
        "note": (
            "Storage details are recorded but do not yet modify "
            "the baseline loss estimate."
        )
    }
