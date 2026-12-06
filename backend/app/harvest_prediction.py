
from datetime import datetime, timedelta

from app.crop_data import CROP_MATURITY_DATA


def predict_harvest_date(crop, variety, sowing_date):

    if crop not in CROP_MATURITY_DATA:
        raise ValueError(f"Crop '{crop}' is not supported")

    varieties = CROP_MATURITY_DATA[crop]

    if variety not in varieties:
        raise ValueError(
            f"Variety '{variety}' is not available for {crop}"
        )

    maturity = varieties[variety]

    sowing_date = datetime.strptime(
        sowing_date, "%Y-%m-%d"
    ).date()

    min_date = sowing_date + timedelta(
        days=maturity["min_days"]
    )

    max_date = sowing_date + timedelta(
        days=maturity["max_days"]
    )

    return {
        "crop": crop,
        "variety": variety,
        "sowing_date": sowing_date.isoformat(),
        "earliest_harvest_date": min_date.isoformat(),
        "latest_harvest_date": max_date.isoformat(),
        "maturity_duration_days": maturity
    }
