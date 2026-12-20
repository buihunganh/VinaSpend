import { api } from "./api.js";
import { requireSession } from "./auth.js";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const walletList = document.querySelector("#wallet-list");
const categoryList = document.querySelector("#category-list");
const walletForm = document.querySelector("#wallet-form");
const errorBox = document.querySelector("#dashboard-error");

function listRow(label, amount) {
  const row = document.createElement("li");
  row.className = "list-group-item px-0 d-flex justify-content-between gap-3";
  const name = document.createElement("span");
  const value = document.createElement("strong");
  name.textContent = label;
  value.textContent = money.format(amount);
  row.append(name, value);
  return row;
}

function emptyList(message) {
  const row = document.createElement("li");
  row.className = "list-group-item px-0 text-secondary";
  row.textContent = message;
  return row;
}

function showError(error) {
  errorBox.textContent = error.message;
  errorBox.hidden = false;
}

async function loadWallets() {
  const wallets = await api("/wallets");
  const rows = wallets.map((wallet) => listRow(wallet.name, wallet.balance));
  walletList.replaceChildren(...(rows.length ? rows : [emptyList("Chưa có ví.")]));
}

async function loadReports() {
  const [summary, categories] = await Promise.all([
    api("/reports/summary"), api("/reports/by-category"),
  ]);
  for (const key of ["income", "expense", "net"]) {
    document.querySelector(`#total-${key}`).textContent = money.format(summary[key]);
  }

  const expenses = categories.filter((entry) => entry.kind === "expense");
  const rows = expenses.map((entry) => listRow(entry.category, entry.amount));
  categoryList.replaceChildren(...(rows.length ? rows : [emptyList("Chưa có khoản chi.")]));
  if (expenses.length && window.Chart) {
    document.querySelector("#chart-panel").hidden = false;
    new window.Chart(document.querySelector("#expense-chart"), {
      type: "doughnut",
      data: {
        labels: expenses.map((entry) => entry.category),
        datasets: [{
          data: expenses.map((entry) => entry.amount),
          backgroundColor: ["#17634c", "#52a18a", "#ffba64", "#6678ac", "#be6472"],
        }],
      },
      options: {
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (item) => `${item.label}: ${money.format(item.raw)}` } },
        },
      },
    });
  }
}

if (requireSession()) {
  const submit = walletForm.querySelector("button[type=submit]");
  submit.disabled = true;
  loadWallets().catch(showError).finally(() => { submit.disabled = false; });
  loadReports().catch(showError);
  walletForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    submit.disabled = true;
    try {
      const body = Object.fromEntries(new FormData(walletForm));
      await api("/wallets", { method: "POST", body });
      walletForm.reset();
      await loadWallets();
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
    }
  });
}
