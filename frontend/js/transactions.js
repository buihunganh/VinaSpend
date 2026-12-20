import { api } from "./api.js";
import { requireSession } from "./auth.js";

const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const kindLabels = { income: "Thu", expense: "Chi", transfer: "Chuyển ví" };
const form = document.querySelector("#transaction-form");
const walletFilter = document.querySelector("#filter-wallet");
const kindFilter = document.querySelector("#filter-kind");
const table = document.querySelector("#transaction-list");
const status = document.querySelector("#transaction-status");
const errorBox = document.querySelector("#transaction-error");
const walletNames = new Map();
let pendingList;

function setToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  form.elements.occurred_on.value = `${now.getFullYear()}-${month}-${day}`;
}

function syncFields() {
  const transfer = form.elements.kind.value === "transfer";
  const category = form.elements.category;
  const destination = form.elements.destination_wallet_id;
  document.querySelector("#category-field").hidden = transfer;
  document.querySelector("#destination-field").hidden = !transfer;
  category.required = !transfer;
  category.disabled = transfer;
  destination.required = transfer;
  destination.disabled = !transfer;

  const current = destination.value;
  const source = Number(form.elements.wallet_id.value);
  const choices = [...walletNames]
    .filter(([id]) => id !== source)
    .map(([id, name]) => new Option(name, id));
  destination.replaceChildren(...choices);
  if (choices.some((option) => option.value === current)) destination.value = current;
}

function showError(error) {
  errorBox.textContent = error.message;
  errorBox.hidden = false;
}

function transactionRow(transaction) {
  const row = document.createElement("tr");
  const transfer = transaction.kind === "transfer";
  const wallet = walletNames.get(transaction.wallet_id);
  const walletLabel = transfer ? `${wallet} → ${walletNames.get(transaction.destination_wallet_id)}` : wallet;
  const [year, month, day] = transaction.occurred_on.split("-");
  const amount = transaction.kind === "expense" ? -transaction.amount : transaction.amount;
  row.insertCell().textContent = `${day}/${month}/${year}`;
  row.insertCell().textContent = kindLabels[transaction.kind];
  row.insertCell().textContent = walletLabel;
  row.insertCell().textContent = transaction.category ?? "—";
  const amountCell = row.insertCell();
  amountCell.className = "text-end text-nowrap";
  amountCell.textContent = money.format(amount);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn-sm btn-outline-danger";
  remove.textContent = "Xóa";
  remove.setAttribute("aria-label", `Xóa giao dịch ${kindLabels[transaction.kind]} ngày ${day}/${month}/${year}`);
  remove.addEventListener("click", async () => {
    if (!window.confirm("Xóa giao dịch này?")) return;
    remove.disabled = true;
    errorBox.hidden = true;
    try {
      await api(`/transactions/${transaction.id}`, { method: "DELETE" });
      await loadTransactions();
    } catch (error) {
      showError(error);
    } finally {
      remove.disabled = false;
    }
  });
  row.insertCell().append(remove);
  return row;
}

async function loadTransactions() {
  pendingList?.abort();
  const request = new AbortController();
  pendingList = request;
  const params = new URLSearchParams();
  if (walletFilter.value) params.set("wallet_id", walletFilter.value);
  if (kindFilter.value) params.set("kind", kindFilter.value);
  status.textContent = "Đang tải giao dịch…";
  try {
    const transactions = await api(`/transactions?${params}`, { signal: request.signal });
    if (request.signal.aborted) return;
    table.replaceChildren(...transactions.map(transactionRow));
    status.textContent = transactions.length ? "" : "Không có giao dịch.";
  } catch (error) {
    if (request.signal.aborted) return;
    table.replaceChildren();
    status.textContent = "";
    showError(error);
  }
}

async function initialize() {
  const wallets = await api("/wallets");
  for (const wallet of wallets) {
    walletNames.set(wallet.id, wallet.name);
    form.elements.wallet_id.add(new Option(wallet.name, wallet.id));
    walletFilter.add(new Option(wallet.name, wallet.id));
  }
  form.hidden = wallets.length === 0;
  document.querySelector("#wallet-prompt").hidden = wallets.length !== 0;
  form.elements.kind.querySelector('[value="transfer"]').disabled = wallets.length < 2;
  walletFilter.disabled = false;
  kindFilter.disabled = false;
  setToday();
  syncFields();
  await loadTransactions();
}

if (requireSession()) {
  initialize().catch(showError);
  form.elements.kind.addEventListener("change", syncFields);
  form.elements.wallet_id.addEventListener("change", syncFields);
  for (const filter of [walletFilter, kindFilter]) {
    filter.addEventListener("change", () => {
      errorBox.hidden = true;
      void loadTransactions();
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    const submit = form.querySelector("button[type=submit]");
    submit.disabled = true;
    const body = Object.fromEntries(new FormData(form));
    body.amount = Number(body.amount);
    body.wallet_id = Number(body.wallet_id);
    const transfer = body.kind === "transfer";
    if (transfer) {
      body.destination_wallet_id = Number(body.destination_wallet_id);
      delete body.kind;
    }
    try {
      await api(transfer ? "/transactions/transfer" : "/transactions", { method: "POST", body });
      form.reset();
      setToday();
      syncFields();
      await loadTransactions();
    } catch (error) {
      showError(error);
    } finally {
      submit.disabled = false;
    }
  });
}
