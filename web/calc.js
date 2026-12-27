// Same calculations as fleet_report.py, written for the browser.
const MAX_EMPTY_PCT = 30;
const TRANSACTION_COLUMNS = ["date", "vehicle", "type", "category", "amount"];
const DISTANCE_COLUMNS = ["month", "vehicle", "total_km", "empty_km"];

function parseCsv(text, columns, name) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  const header = (lines.shift() || "").split(",").map(cell => cell.trim());
  const missing = columns.filter(column => !header.includes(column));
  if (missing.length) throw new Error(`${name} file is missing columns: ${missing.join(", ")}`);
  return lines.map((line, index) => {
    const cells = line.split(",").map(cell => cell.trim());
    if (cells.length !== header.length) {
      throw new Error(`${name} file, line ${index + 2}: expected ${header.length} values, found ${cells.length}`);
    }
    return Object.fromEntries(header.map((column, i) => [column, cells[i]]));
  });
}

function toNumber(value, place) {
  const number = Number(value);
  if (value === "" || !Number.isFinite(number) || number < 0) {
    throw new Error(`${place}: "${value}" must be a number that is zero or more`);
  }
  return number;
}

function readTransactions(text) {
  return parseCsv(text, TRANSACTION_COLUMNS, "Transactions").map((row, index) => {
    const place = `Transactions file, line ${index + 2}`;
    if (!["income", "expense"].includes(row.type)) {
      throw new Error(`${place}: type must be income or expense, found "${row.type}"`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) {
      throw new Error(`${place}: date must look like 2026-09-07, found "${row.date}"`);
    }
    return { ...row, month: row.date.slice(0, 7), amount: toNumber(row.amount, place) };
  });
}

function readDistance(text) {
  return parseCsv(text, DISTANCE_COLUMNS, "Distance").map((row, index) => {
    const place = `Distance file, line ${index + 2}`;
    if (!/^\d{4}-\d{2}$/.test(row.month)) {
      throw new Error(`${place}: month must look like 2026-09, found "${row.month}"`);
    }
    return { ...row, total_km: toNumber(row.total_km, place), empty_km: toNumber(row.empty_km, place) };
  });
}

// A missing or zero divisor gives null, shown as "-" on the page.
const divide = (a, b) => (b > 0 ? a / b : null);

function vehicleSummary(transactions, distance) {
  const vehicles = {};
  for (const row of transactions) {
    vehicles[row.vehicle] ??= { vehicle: row.vehicle, income: 0, expense: 0, total_km: 0, empty_km: 0 };
    vehicles[row.vehicle][row.type] += row.amount;
  }
  for (const row of distance) {
    const item = vehicles[row.vehicle];
    if (!item) continue;
    item.total_km += row.total_km;
    item.empty_km += row.empty_km;
  }
  return Object.values(vehicles).map(item => {
    const profit = item.income - item.expense;
    return {
      ...item,
      profit,
      margin_pct: divide(profit * 100, item.income),
      cost_per_km: divide(item.expense, item.total_km),
      empty_km_pct: divide(item.empty_km * 100, item.total_km),
    };
  }).sort((a, b) => b.profit - a.profit);
}

function expenseByCategory(transactions) {
  const totals = {};
  for (const row of transactions) {
    if (row.type === "expense") totals[row.category] = (totals[row.category] || 0) + row.amount;
  }
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

function findAlerts(summary) {
  const alerts = [];
  for (const row of summary) {
    if (row.profit < 0) alerts.push(`${row.vehicle}: loss of ${Math.round(-row.profit).toLocaleString("en")} EGP`);
    if (row.empty_km_pct > MAX_EMPTY_PCT) {
      alerts.push(`${row.vehicle}: ${Math.round(row.empty_km_pct)}% of its distance was empty`);
    }
  }
  return alerts;
}
