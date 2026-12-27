# Fleet Cost Tracker

A small Python tool that shows which vehicles in a fleet make money and which lose it.

Live demo with sample data: https://marco00maged.github.io/fleet-cost-tracker/

I manage daily operations for a transport fleet, and the question that matters every month is the same: what did each vehicle earn after fuel, maintenance, driver salary and tolls? This tool answers it from two CSV files.

**All data in this repository is made up.** It does not describe any real company.

There are two versions with the same calculations. The Python script reports on the whole file. The web page, index.html, needs nothing installed: open it in a browser, choose your two CSV files, and view all months or a single month. The files are read inside the browser and are not uploaded anywhere.

Result on the sample data (three months):

| Vehicle | Profit (EGP) | Margin | Cost per km | Empty km |
|---|---:|---:|---:|---:|
| Bus-01 | 65,240 | 40.8% | 9.45 | 14.6% |
| Bus-02 | 41,380 | 29.4% | 10.66 | 14.8% |
| Van-03 | 34,150 | 42.5% | 4.49 | 15.0% |
| Van-01 | 31,430 | 33.8% | 6.50 | 14.6% |
| Van-02 | 4,400 | 5.4% | 7.48 | 32.2% |
| Van-04 | -12,420 | -17.8% | 8.69 | 17.3% |

## What it reports

- Income, expense, profit and margin per vehicle
- Cost per kilometre
- Share of empty kilometres (distance driven without a paying trip)
- Total expense by category
- Alerts for vehicles that lost money or drove more than 30% of their distance empty

In the sample data, `Van-04` lost 12,420 EGP over three months, and 32% of the distance `Van-02` drove was empty.

## Run it

```bash
pip install -r requirements.txt
python fleet_report.py
```

The results are saved in `output/`. To use your own files:

```bash
python fleet_report.py --transactions my_transactions.csv --distance my_distance.csv --output my_report
```

## Input format

**Transactions**

| date | vehicle | type | category | amount |
|---|---|---|---|---|
| 2026-09-07 | Bus-01 | income | trips | 12880 |
| 2026-09-28 | Bus-01 | expense | fuel | 12920 |

`type` must be `income` or `expense`, and `amount` must be zero or more.

**Distance**

| month | vehicle | total_km | empty_km |
|---|---|---|---|
| 2026-09 | Bus-01 | 2890 | 315 |

## Tests

```bash
pytest
```

## Limits

- It adds up the whole file and does not split results by month yet.
- It does not include depreciation or financing cost, so the profit shown is operating profit.

## How it was built

I defined the problem, metrics and alert rules from my work in fleet operations. The code was written with the help of an AI assistant (Claude).
