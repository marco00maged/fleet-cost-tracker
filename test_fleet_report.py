import pandas as pd
import pytest

from fleet_report import check_transactions, find_alerts, vehicle_summary


def sample():
    transactions = pd.DataFrame(
        [("2026-01-01", "V1", "income", "trips", 1000),
         ("2026-01-02", "V1", "expense", "fuel", 400),
         ("2026-01-02", "V2", "expense", "maintenance", 300)],
        columns=["date", "vehicle", "type", "category", "amount"])
    distance = pd.DataFrame(
        [("2026-01", "V1", 200, 20), ("2026-01", "V2", 0, 0)],
        columns=["month", "vehicle", "total_km", "empty_km"])
    return transactions, distance


def test_profit_and_cost_per_km():
    row = vehicle_summary(*sample()).loc["V1"]
    assert row["profit"] == 600
    assert row["margin_pct"] == 60
    assert row["cost_per_km"] == 2
    assert row["empty_km_pct"] == 10


def test_vehicle_without_income_or_distance():
    row = vehicle_summary(*sample()).loc["V2"]
    assert row["profit"] == -300
    assert pd.isna(row["margin_pct"])
    assert pd.isna(row["cost_per_km"])


def test_loss_creates_alert():
    assert find_alerts(vehicle_summary(*sample())) == ["V2: loss of 300"]


def test_unknown_type_is_rejected():
    transactions, _ = sample()
    transactions.loc[0, "type"] = "refund"
    with pytest.raises(ValueError):
        check_transactions(transactions)
