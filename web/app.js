// Page behaviour: read the files, apply the month filter, draw the report.
const $ = id => document.getElementById(id);
const data = { transactions: [], distance: [] };

const whole = value => Math.round(value).toLocaleString("en");
const decimal = (value, suffix = "") => (value === null ? "-" : value.toFixed(1) + suffix);

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function fillTable(table, headers, rows) {
  const head = element("tr");
  headers.forEach(header => head.append(element("th", header)));
  const body = rows.map(cells => {
    const row = element("tr");
    cells.forEach(cell => row.append(element("td", cell)));
    return row;
  });
  table.replaceChildren(head, ...body);
}

function drawChart(summary) {
  const highest = Math.max(0, ...summary.map(row => row.profit));
  const lowest = Math.min(0, ...summary.map(row => row.profit));
  const range = highest - lowest || 1;
  $("chart").replaceChildren(...summary.map(row => {
    const line = element("div", undefined, "bar-row");
    const track = element("div", undefined, "track");
    const bar = element("div", undefined, row.profit < 0 ? "bar loss" : "bar");
    bar.style.left = `${(Math.min(0, row.profit) - lowest) / range * 100}%`;
    bar.style.width = `${Math.abs(row.profit) / range * 100}%`;
    track.append(bar);
    line.title = `${row.vehicle}: income ${whole(row.income)}, expense ${whole(row.expense)}`;
    line.append(element("span", row.vehicle), track, element("span", whole(row.profit), "value"));
    return line;
  }));
}

function render() {
  const month = $("month").value;
  const inMonth = row => !month || row.month === month;
  const transactions = data.transactions.filter(inMonth);
  const summary = vehicleSummary(transactions, data.distance.filter(inMonth));
  const sum = key => summary.reduce((total, row) => total + row[key], 0);

  $("totals").replaceChildren(...["income", "expense", "profit"].map(key => {
    const box = element("div");
    box.append(element("dt", `Total ${key} (EGP)`), element("dd", whole(sum(key))));
    return box;
  }));

  const alerts = findAlerts(summary);
  $("alerts").replaceChildren(...(alerts.length ? alerts : ["No alerts"]).map(text => element("li", text)));
  drawChart(summary);
  fillTable($("vehicles"),
    ["Vehicle", "Income", "Expense", "Profit", "Margin", "Cost per km", "Empty km"],
    summary.map(row => [row.vehicle, whole(row.income), whole(row.expense), whole(row.profit),
      decimal(row.margin_pct, "%"), row.cost_per_km === null ? "-" : row.cost_per_km.toFixed(2),
      decimal(row.empty_km_pct, "%")]));
  fillTable($("categories"), ["Category", "Amount"],
    expenseByCategory(transactions).map(([name, amount]) => [name.replaceAll("_", " "), whole(amount)]));
  $("report").hidden = false;
}

function load(transactionsText, distanceText, source) {
  data.transactions = readTransactions(transactionsText);
  data.distance = readDistance(distanceText);
  const months = [...new Set(data.transactions.map(row => row.month))].sort();
  $("month").replaceChildren(new Option("All months", ""), ...months.map(month => new Option(month, month)));
  $("source").textContent = source;
  render();
}

// Show the reason instead of leaving an old report next to a bad file.
function fail(message) {
  $("report").hidden = true;
  $("month").replaceChildren();
  $("source").textContent = "";
  $("error").textContent = message;
}

async function filesChanged() {
  $("error").textContent = "";
  const [transactions, distance] = [$("transactions").files[0], $("distance").files[0]];
  if (!transactions || !distance) return fail("Choose both files to see your report.");
  try {
    load(await transactions.text(), await distance.text(), "Showing your files.");
  } catch (error) {
    fail(error.message);
  }
}

async function loadSample() {
  const read = async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path);
    return response.text();
  };
  try {
    load(await read("data/sample_transactions.csv"), await read("data/sample_distance.csv"),
      "Showing made-up sample data. Choose your own files to replace it.");
  } catch {
    // Browsers block reading nearby files when the page is opened by double-click.
    fail("Choose both CSV files to start. There are samples in the data folder.");
  }
}

$("transactions").addEventListener("change", filesChanged);
$("distance").addEventListener("change", filesChanged);
$("month").addEventListener("change", render);
loadSample();
