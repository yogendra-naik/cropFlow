
from app.post_harvest_loss import estimate_post_harvest_loss

result = estimate_post_harvest_loss(
    crop="Tomato",
    harvested_quantity=500,
    initial_damaged_quantity=20,
    storage_method="warehouse",
    storage_duration_days=15,
    packaging_type="plastic crates"
)

print("\nCROPFlow POST-HARVEST LOSS")
print("--------------------------")

for key, value in result.items():
    print(f"{key}: {value}")
