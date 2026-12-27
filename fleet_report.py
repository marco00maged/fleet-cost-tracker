"""Fleet cost tracker: turn a list of transactions into profit per vehicle.

Usage:
    python fleet_report.py
    python fleet_report.py --transactions my.csv --distance km.csv --output out
"""
import argparse
from pathlib import Path

import matplotlib
matplotlib.use("Agg")  # draw charts to files, without opening a window
import matplotlib.pyplot as plt
import pandas as pd

TRANSACTION_COLUMNS = {"date", "vehicle", "type", "category", "amount"}
DISTANCE_COLUMNS = {"month", "vehicle", "total_km", "empty_km"}


def load_csv(path, required_columns):
    """Read a CSV file and stop with a clear message if a column is missing."""
    data = pd.read_csv(path)
    missing = required_columns - set(data.columns)
    if missing:
        raise ValueError(f"{path} is missing columns: {', '.join(sorted(missing))}")
    return data


def check_transactions(data):
    """Reject rows that would silently give a wrong profit."""
    unknown = set(data["type"]) - {"income", "expense"}
    if unknown:
        raise ValueError(f"type must be 'income' or 'expense', found: {unknown}")
    amounts = pd.to_numeric(data["amount"], errors="coerce")
    if amounts.isna().any() or (amounts < 0).any():
        raise ValueError("every amount must be a number that is zero or more")


def vehicle_summary(transactions, distance):
    """Return income, expense, profit and distance figures for each vehicle."""
    totals = transactions.pivot_table(
        index="vehicle", columns="type", values="amount", aggfunc="sum", fill_value=0
    ).reindex(columns=["income", "expense"], fill_value=0)

    km = distance.groupby("vehicle")[["total_km", "empty_km"]].sum()
    summary = totals.join(km)

    summary["profit"] = summary["income"] - summary["expense"]
    # .where() leaves the cell empty instead of dividing by zero
    summary["margin_pct"] = (
        summary["profit"] / summary["income"].where(summary["income"] > 0) * 100
    )
    driven = summary["total_km"].where(summary["total_km"] > 0)
    summary["cost_per_km"] = summary["expense"] / driven
    summary["empty_km_pct"] = summary["empty_km"] / driven * 100
    return summary.sort_values("profit", ascending=False).round(2)


def expense_by_category(transactions):
    """Return total expense per category, largest first."""
    expenses = transactions[transactions["type"] == "expense"]
    return expenses.groupby("category")["amount"].sum().sort_values(ascending=False)


def find_alerts(summary, max_empty_pct=30):
    """List vehicles that lost money or drove too many empty kilometres."""
    alerts = []
    for vehicle, row in summary.iterrows():
        if row["profit"] < 0:
            alerts.append(f"{vehicle}: loss of {abs(row['profit']):,.0f}")
        if row["empty_km_pct"] > max_empty_pct:
            alerts.append(f"{vehicle}: {row['empty_km_pct']:.0f}% of its distance was empty")
    return alerts


def save_chart(summary, path):
    """Draw profit per vehicle, with losses in a different colour."""
    data = summary["profit"].sort_values()
    colours = ["#b3412e" if value < 0 else "#2a8c82" for value in data]
    figure, axis = plt.subplots(figsize=(8, 4.5))
    bars = axis.barh(data.index, data.values, color=colours)
    axis.bar_label(bars, fmt="{:,.0f}", padding=4)
    axis.axvline(0, color="#444444", linewidth=0.8)
    axis.margins(x=0.15)
    axis.set_title("Profit per vehicle (EGP, sample data)")
    axis.spines[["top", "right"]].set_visible(False)
    figure.tight_layout()
    figure.savefig(path, dpi=150)
    plt.close(figure)


def main():
    parser = argparse.ArgumentParser(description="Profit and cost per vehicle")
    parser.add_argument("--transactions", default="data/sample_transactions.csv")
    parser.add_argument("--distance", default="data/sample_distance.csv")
    parser.add_argument("--output", default="output")
    args = parser.parse_args()

    transactions = load_csv(args.transactions, TRANSACTION_COLUMNS)
    distance = load_csv(args.distance, DISTANCE_COLUMNS)
    check_transactions(transactions)

    summary = vehicle_summary(transactions, distance)
    categories = expense_by_category(transactions)

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    summary.to_csv(output / "vehicle_summary.csv")
    categories.to_csv(output / "expense_by_category.csv")
    save_chart(summary, output / "profit_per_vehicle.png")

    print(summary.to_string())
    print("\nExpenses by category")
    print(categories.to_string())
    print("\nAlerts")
    for alert in find_alerts(summary) or ["none"]:
        print("-", alert)


if __name__ == "__main__":
    main()
