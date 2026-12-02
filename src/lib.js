// Core data + money logic. No React in here, so it is easy to test or reuse.

export const STORAGE_KEY = "simple-money.v1";

export const CURRENCIES = [
  { code: "BDT", symbol: "৳", locale: "en-IN" },
  { code: "INR", symbol: "₹", locale: "en-IN" },
  { code: "USD", symbol: "$", locale: "en-US" },
  { code: "EUR", symbol: "€", locale: "en-IE" },
  { code: "GBP", symbol: "£", locale: "en-GB" },
  { code: "PKR", symbol: "Rs", locale: "en-IN" },
];

// Keyword lists drive the "type anything" quick add. First match wins.
export const CATEGORIES = [
  { id: "food", name: "Food & Dining", words: "lunch dinner breakfast food restaurant coffee tea cafe snack snacks pizza burger biryani kacchi foodpanda eat eating meal chicken fuchka juice dessert cake" },
  { id: "groceries", name: "Groceries", words: "grocery groceries bazar bazaar vegetables veg rice fish meat milk egg eggs fruit fruits supermarket shwapno chaldal oil onion sugar" },
  { id: "transport", name: "Transport", words: "uber pathao rickshaw cng bus taxi fuel petrol octane diesel train metro fare ride bike parking toll obhai flight car" },
  { id: "bills", name: "Bills", words: "electricity electric bill bills internet wifi phone mobile recharge gas water flexiload utility utilities netbill" },
  { id: "home", name: "Rent & Home", words: "rent maid house home furniture repair cleaning landlord" },
  { id: "shopping", name: "Shopping", words: "clothes shirt tshirt pants shoes dress daraz amazon shopping bag watch gadget headphones panjabi saree" },
  { id: "health", name: "Health", words: "medicine medicines doctor pharmacy hospital clinic gym checkup dentist medical test" },
  { id: "fun", name: "Fun & Travel", words: "movie cinema netflix spotify game games concert subscription youtube party outing trip travel hotel tour" },
  { id: "education", name: "Education", words: "book books course tuition school college university class exam fee fees udemy stationery" },
  { id: "family", name: "Family & Gifts", words: "gift gifts family mom dad mother father donation charity zakat wedding eid sadaqah" },
  { id: "other", name: "Other", words: "" },
];
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

const INCOME_WORDS = /\b(salary|income|received|got paid|payment from|paid me|client paid|freelance|invoice)\b/i;

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const monthKey = (iso) => iso.slice(0, 7);
export const currentMonth = () => monthKey(today());
export const monthIndex = (key) => {
  const [y, m] = key.split("-").map(Number);
  return y * 12 + (m - 1);
};
export const keyFromIndex = (i) => `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
export const addMonths = (key, n) => keyFromIndex(monthIndex(key) + n);
export const monthLabel = (key, short = false) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", short ? { month: "short" } : { month: "long", year: "numeric" });
};
export const daysInMonth = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};
export const dayLabel = (iso) => {
  const t = today();
  if (iso === t) return "Today";
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (iso === toISO(y)) return "Yesterday";
  const [yy, mm, dd] = iso.split("-").map(Number);
  return new Date(yy, mm - 1, dd).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
};

// ---------- money ----------
export const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export function makeFormatter(code, digits = "latin") {
  const cur = CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
  const locale = digits === "bangla" ? "bn-BD" : cur.locale;
  const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const fmt = (n, { sign = false } = {}) => {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    const s = `${cur.symbol}${nf.format(Math.abs(v))}`;
    if (v < 0) return `−${s}`;
    return sign && v > 0 ? `+${s}` : s;
  };
  fmt.symbol = cur.symbol;
  fmt.bangla = digits === "bangla";
  fmt.digit = (n) => (digits === "bangla" ? String(n).replace(/\d/g, (d) => BN_DIGITS[d]) : String(n));
  return fmt;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const num = (v) => {
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const sum = (arr, f = (x) => x.amount) => arr.reduce((a, x) => a + f(x), 0);

// ---------- state ----------
export const defaultState = () => ({
  version: 1,
  onboarded: false,
  isSample: false,
  settings: {
    currency: "BDT",
    startingBalance: 0,
    budget: {
      mode: "percent", // "fixed" | "percent"
      fixedAmount: 30000,
      percent: 50,
      spreadMonths: 1,
      min: "",
      max: "",
    },
    savingsGoal: "",
    digits: "latin",
  },
  expenses: [],
  income: [],
  savings: [],
  accounts: [],
  learned: {},
});

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings, budget: { ...base.settings.budget, ...(parsed.settings?.budget || {}) } },
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable (private window etc). App still works for this visit. */
  }
}

// ---------- quick add parsing ----------
const STOP = new Set(["got", "tk", "taka", "bdt", "rs", "inr", "usd", "on", "for", "at", "the", "a", "an", "today", "yesterday", "spent", "paid", "bought", "from", "to"]);

export function guessCategory(text, learned = {}) {
  const words = text.toLowerCase().match(/[a-z]+/g) || [];
  for (const w of words) if (learned[w] && CATEGORY_BY_ID[learned[w]]) return learned[w];
  for (const c of CATEGORIES) {
    if (!c.words) continue;
    const list = c.words.split(" ");
    if (words.some((w) => list.includes(w) || (w.length > 3 && list.includes(w.replace(/s$/, ""))))) return c.id;
  }
  return "other";
}

/** "lunch 250", "+15000 client Rahim", "uber 320 yesterday", "1.5k groceries" */
export function parseQuick(text, learned = {}) {
  const raw = text.trim();
  let isIncome = raw.startsWith("+") || INCOME_WORDS.test(raw);
  let amount = 0;
  const m = raw.match(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/i);
  if (m) {
    amount = num(m[1]) * (m[2] ? 1000 : 1);
  }
  let date = today();
  if (/\byesterday\b/i.test(raw)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    date = toISO(d);
  }
  let note = raw
    .replace(/^\+/, "")
    .replace(m ? m[0] : "", " ")
    .replace(/[৳$€£₹]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w.toLowerCase()))
    .join(" ")
    .trim();
  note = note.charAt(0).toUpperCase() + note.slice(1);
  return { isIncome, amount, note, date, category: guessCategory(raw, learned) };
}

export function learnFrom(learned, note, category) {
  const next = { ...learned };
  const words = (note.toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length > 2 && !STOP.has(w));
  for (const w of words) next[w] = category;
  return next;
}

// ---------- totals ----------
export const inMonth = (list, key) => list.filter((x) => monthKey(x.date) === key);

export function totals(state) {
  const income = sum(state.income);
  const spent = sum(state.expenses);
  const saved = sum(state.savings);
  const available = num(state.settings.startingBalance) + income - spent - saved;
  return { income, spent, saved, available };
}

export function accountBalance(state, acc) {
  const inc = sum(state.income.filter((i) => i.accountId === acc.id));
  const exp = sum(state.expenses.filter((e) => e.accountId === acc.id));
  return num(acc.opening) + inc - exp;
}

export function byCategory(expenses) {
  const map = {};
  for (const e of expenses) map[e.category] = (map[e.category] || 0) + e.amount;
  return Object.entries(map)
    .map(([id, amount]) => ({ id, amount, cat: CATEGORY_BY_ID[id] || CATEGORY_BY_ID.other }))
    .sort((a, b) => b.amount - a.amount);
}

// ---------- budget ----------
/**
 * Budget for one month.
 * fixed:   the same amount every month.
 * percent: every income adds (amount × its %) to the budget, optionally spread
 *          over N months, then clamped to the optional floor / cap.
 * Each income keeps the % and spread that were in force when it was added
 * (budgetPct / spread on the record), so changing the setting later does not
 * silently rewrite past months.
 */
export function budgetFor(state, key) {
  const b = state.settings.budget;
  const spent = sum(inMonth(state.expenses, key));
  if (b.mode === "fixed") {
    const total = num(b.fixedAmount);
    return { mode: "fixed", total, raw: total, parts: [], spent, left: total - spent, capped: false, floored: false };
  }
  const mi = monthIndex(key);
  const parts = [];
  for (const inc of state.income) {
    const pct = inc.budgetPct ?? num(b.percent);
    const spread = Math.max(1, inc.spread ?? num(b.spreadMonths) ?? 1);
    if (!pct) continue;
    const offset = mi - monthIndex(monthKey(inc.date));
    if (offset < 0 || offset >= spread) continue;
    parts.push({ income: inc, share: (inc.amount * pct) / 100 / spread, pct, spread, offset });
  }
  const raw = sum(parts, (p) => p.share);
  let total = raw;
  const min = b.min === "" ? null : num(b.min);
  const max = b.max === "" ? null : num(b.max);
  let floored = false;
  let capped = false;
  if (min !== null && total < min) {
    total = min;
    floored = true;
  }
  if (max !== null && max > 0 && total > max) {
    total = max;
    capped = true;
  }
  return { mode: "percent", total, raw, parts, spent, left: total - spent, capped, floored, min, max };
}

export function budgetStatus(bud) {
  if (bud.total <= 0) return bud.spent > 0 ? "over" : "empty";
  const r = bud.spent / bud.total;
  if (r > 1) return "over";
  if (r >= 0.85) return "close";
  return "ok";
}

// ---------- sample data ----------
export function sampleState() {
  const s = defaultState();
  s.onboarded = true;
  s.isSample = true;
  s.settings.startingBalance = 20000;
  s.settings.budget = { mode: "percent", fixedAmount: 30000, percent: 50, spreadMonths: 2, min: "15000", max: "45000" };
  s.settings.savingsGoal = "150000";
  const accs = [
    { id: uid(), name: "Bank", opening: 18000 },
    { id: uid(), name: "bKash", opening: 4500 },
    { id: uid(), name: "Cash", opening: 2500 },
  ];
  s.accounts = accs;
  const cm = currentMonth();
  const dayIn = (key, d) => `${key}-${pad(Math.min(d, daysInMonth(key)))}`;
  const nowDay = new Date().getDate();
  // Sporadic freelance income: months ago, day, amount, source
  const inc = [
    [5, 4, 85000, "Logo project · Dhaka Bites"],
    [4, 21, 30000, "Website fixes"],
    [3, 2, 120000, "App design · Northwind"],
    [2, 27, 25000, "Social media posts"],
    [1, 9, 70000, "Brand identity · Kolpo"],
    [0, Math.max(1, nowDay - 6), 60000, "Landing page · Shohoz Trips"],
  ];
  for (const [ago, d, amount, source] of inc) {
    const key = addMonths(cm, -ago);
    s.income.push({ id: uid(), amount, source, date: dayIn(key, d), accountId: accs[ago % 2].id, budgetPct: 50, spread: 2 });
  }
  const exp = [
    ["Rent", "home", 9000, 1, 0],
    ["Groceries bazar", "groceries", 3200, 3, 2],
    ["Lunch with team", "food", 650, 5, 1],
    ["Pathao rides", "transport", 480, 6, 1],
    ["Internet bill", "bills", 1200, 7, 0],
    ["Mobile recharge", "bills", 300, 8, 1],
    ["Coffee", "food", 220, 9, 2],
    ["Medicine", "health", 860, 11, 2],
    ["Netflix", "fun", 650, 12, 0],
    ["Fish & vegetables", "groceries", 1850, 14, 2],
    ["Uber", "transport", 390, 15, 1],
    ["New shirt", "shopping", 1900, 16, 0],
    ["Dinner out", "food", 1450, 18, 1],
    ["Course on Udemy", "education", 1100, 20, 0],
    ["Gift for mom", "family", 2500, 22, 1],
    ["Electricity", "bills", 1650, 24, 0],
  ];
  for (let ago = 5; ago >= 0; ago--) {
    const key = addMonths(cm, -ago);
    const jitter = 0.75 + ((ago * 37) % 50) / 100;
    for (const [note, category, amount, d, acc] of exp) {
      if (ago === 0 && d > nowDay) continue;
      if ((d + ago) % 5 === 0 && category !== "home") continue; // vary month to month
      s.expenses.push({ id: uid(), amount: Math.round((amount * jitter) / 10) * 10, category, note, date: dayIn(key, d), accountId: accs[acc].id });
    }
  }
  const sv = [
    [5, 6, 8000, "From logo project"],
    [3, 4, 20000, "Big month, put some away"],
    [1, 10, 12000, ""],
    [1, 25, -3000, "Laptop repair"],
  ];
  for (const [ago, d, amount, note] of sv) s.savings.push({ id: uid(), amount, note, date: dayIn(addMonths(cm, -ago), d) });
  return s;
}
