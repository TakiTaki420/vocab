import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Utensils, ShoppingBasket, Bus, Receipt, Home as HomeIcon, ShoppingBag, HeartPulse, Popcorn, GraduationCap, Gift, CircleDot,
  LayoutDashboard, ListOrdered, Wallet, Gauge, PiggyBank, Landmark, Settings, Plus, ChevronLeft, ChevronRight, Trash2, X,
  ArrowDownLeft, ArrowUpRight, CornerDownLeft, Info,
} from "lucide-react";
import {
  CATEGORIES, CATEGORY_BY_ID, CURRENCIES, defaultState, loadState, saveState, sampleState, makeFormatter, parseQuick, learnFrom,
  today, currentMonth, monthKey, addMonths, monthLabel, daysInMonth, dayLabel, inMonth, totals, accountBalance, byCategory,
  budgetFor, budgetStatus, uid, num,
} from "./lib.js";
import { Money, TakaTank, Guilloche, CoinStack, Microprint, TakaMark, TakaDraw } from "./visuals.jsx";
import { flyCoins, rainInto, stamp, burst, visible } from "./fx.js";

const APP_NAME = "Taka";

const CAT_ICONS = {
  food: Utensils, groceries: ShoppingBasket, transport: Bus, bills: Receipt, home: HomeIcon, shopping: ShoppingBag,
  health: HeartPulse, fun: Popcorn, education: GraduationCap, family: Gift, other: CircleDot,
};

const TABS = [
  { id: "home", label: "Home", icon: LayoutDashboard },
  { id: "spending", label: "Spending", icon: ListOrdered },
  { id: "income", label: "Income", icon: Wallet },
  { id: "budget", label: "Budget", icon: Gauge },
  { id: "savings", label: "Savings", icon: PiggyBank },
  { id: "accounts", label: "Accounts", icon: Landmark },
];

const readHash = () => {
  const h = (typeof location !== "undefined" ? location.hash : "").replace("#", "");
  return TABS.some((t) => t.id === h) ? h : "home";
};

export default function App() {
  const [state, setState] = useState(loadState);
  const [tab, setTab] = useState(readHash);
  const [toast, setToast] = useState(null);
  const [editing, setEditing] = useState(null); // { kind, item }
  const [showSettings, setShowSettings] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [spendFilter, setSpendFilter] = useState(null);
  const undoRef = useRef(null);
  const toastTimer = useRef(null);

  useEffect(() => saveState(state), [state]);
  useEffect(() => {
    const on = () => setTab(readHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const fmt = useMemo(() => makeFormatter(state.settings.currency, state.settings.digits), [state.settings.currency, state.settings.digits]);

  const go = (id, filter = null) => {
    setTab(id);
    if (id === "spending") setSpendFilter(filter);
    try {
      history.replaceState(null, "", `#${id}`);
    } catch {
      /* ignore */
    }
    window.scrollTo({ top: 0 });
  };

  const notify = (msg, action) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, action, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 6000 : 2800);
  };

  // ---------- actions ----------
  const update = (fn) => setState((s) => fn(s));

  const addExpense = (e) => {
    update((s) => ({
      ...s,
      expenses: [{ id: uid(), ...e }, ...s.expenses],
      learned: e.note ? learnFrom(s.learned, e.note, e.category) : s.learned,
    }));
    notify(`Added ${fmt(e.amount)} to ${CATEGORY_BY_ID[e.category].name}`);
  };

  const addIncome = (inc, countsToBudget = true) => {
    const b = state.settings.budget;
    const record = { id: uid(), ...inc, budgetPct: countsToBudget ? num(b.percent) : 0, spread: Math.max(1, num(b.spreadMonths) || 1) };
    update((s) => ({ ...s, income: [record, ...s.income] }));
    const suggest = Math.round(inc.amount * 0.2);
    notify(`Income of ${fmt(inc.amount)} added`, {
      label: `Save 20% (${fmt(suggest)})`,
      run: () => {
        update((s) => ({ ...s, savings: [{ id: uid(), amount: suggest, note: inc.source ? `From ${inc.source}` : "From income", date: today() }, ...s.savings] }));
        notify(`${fmt(suggest)} moved to savings`);
        flyCoins(visible("[data-fx=tank]") || visible("[data-fx-tab=income]"), visible("[data-fx=savings]") || visible("[data-fx-tab=savings]"), { count: 8 });
      },
    });
  };

  const saveEdit = (kind, item) => {
    update((s) => ({ ...s, [kind]: s[kind].map((x) => (x.id === item.id ? item : x)) }));
    setEditing(null);
    notify("Saved");
  };

  const remove = (kind, id) => {
    undoRef.current = state;
    update((s) => ({ ...s, [kind]: s[kind].filter((x) => x.id !== id) }));
    setEditing(null);
    notify("Deleted", { label: "Undo", run: () => setState(undoRef.current) });
  };

  const actions = { addExpense, addIncome, update, notify, remove, setEditing, go };

  if (!state.onboarded) {
    return (
      <Onboarding
        onDone={(s) => {
          setState(s);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  const view = {
    home: <HomeView state={state} fmt={fmt} actions={actions} />,
    spending: <SpendingView state={state} fmt={fmt} actions={actions} filter={spendFilter} setFilter={setSpendFilter} />,
    income: <IncomeView state={state} fmt={fmt} actions={actions} />,
    budget: <BudgetView state={state} fmt={fmt} actions={actions} />,
    savings: <SavingsView state={state} fmt={fmt} actions={actions} />,
    accounts: <AccountsView state={state} fmt={fmt} actions={actions} />,
  }[tab];

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <nav className="side-nav" aria-label="Main" style={{ "--idx": TABS.findIndex((t) => t.id === tab) }}>
          <span className="side-indicator" aria-hidden="true" />
          {TABS.map((t) => (
            <button key={t.id} data-fx-tab={t.id} className={`side-link ${tab === t.id ? "is-active" : ""}`} onClick={() => go(t.id)}>
              <t.icon size={18} aria-hidden /> {t.label}
            </button>
          ))}
        </nav>
        <button className="side-link" onClick={() => setShowSettings(true)}>
          <Settings size={18} aria-hidden /> Settings
        </button>
      </aside>

      <div className="main">
        <header className="topbar">
          <Brand />
          <button className="icon-btn" aria-label="Settings" onClick={() => setShowSettings(true)}>
            <Settings size={20} />
          </button>
        </header>
        <Microprint text="TAKA ৳ ০১২৩৪৫৬৭৮৯ ৳ SPEND · EARN · SAVE ৳ ১০০ ৳ ৫০০ ৳ ১০০০" />

        {state.isSample && (
          <div className="sample-banner">
            <Info size={16} aria-hidden />
            <span>You're looking at sample data.</span>
            <button className="link-btn" onClick={() => setState({ ...defaultState(), onboarded: false })}>
              Start fresh
            </button>
          </div>
        )}

        <main className="content" key={tab}>
          {view}
        </main>
      </div>

      {tab !== "home" && (
        <button className="fab" aria-label="Add expense or income" onClick={() => setShowAdd(true)}>
          <Plus size={26} />
        </button>
      )}

      <nav className="bottom-nav" aria-label="Main" style={{ "--idx": TABS.findIndex((t) => t.id === tab) }}>
        <span className="bn-indicator" aria-hidden="true">
          <span>৳</span>
        </span>
        {TABS.map((t) => (
          <button key={t.id} data-fx-tab={t.id} className={`bn-item ${tab === t.id ? "is-active" : ""}`} onClick={() => go(t.id)} aria-current={tab === t.id ? "page" : undefined}>
            <t.icon size={20} aria-hidden />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {showAdd && (
        <Modal title="Add" onClose={() => setShowAdd(false)}>
          <QuickAdd state={state} fmt={fmt} actions={actions} autoFocus onAdded={() => setShowAdd(false)} />
        </Modal>
      )}
      {editing && <EditModal state={state} fmt={fmt} editing={editing} onSave={saveEdit} onDelete={remove} onClose={() => setEditing(null)} />}
      {showSettings && <SettingsModal state={state} setState={setState} onClose={() => setShowSettings(false)} notify={notify} />}

      {toast && (
        <div className="toast" role="status" key={toast.key}>
          <span>{toast.msg}</span>
          {toast.action && (
            <button
              className="toast-action"
              onClick={() => {
                setToast(null);
                toast.action.run();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <TakaMark />
      <span className="wordmark">{APP_NAME.toLowerCase()}</span>
    </div>
  );
}

// ======================================================================
// Quick add: one input for everything
// ======================================================================
const EXAMPLES = ["lunch 250", "uber 180 yesterday", "groceries 1.2k", "+25000 client payment", "netflix 650"];

function QuickAdd({ state, fmt, actions, autoFocus, onAdded }) {
  const [text, setText] = useState("");
  const [modeOverride, setModeOverride] = useState(null);
  const [catOverride, setCatOverride] = useState(null);
  const [accountId, setAccountId] = useState("");
  const [error, setError] = useState("");
  const [ex, setEx] = useState(0);
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const goRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setEx((i) => (i + 1) % EXAMPLES.length), 3000);
    return () => clearInterval(t);
  }, []);

  const parsed = useMemo(() => parseQuick(text, state.learned), [text, state.learned]);
  const mode = modeOverride ?? (parsed.isIncome ? "income" : "expense");
  const category = catOverride ?? parsed.category;
  const has = text.trim().length > 0;

  const submit = (e) => {
    e.preventDefault();
    if (!parsed.amount) {
      setError("Add an amount, for example “lunch 250”.");
      return;
    }
    const acc = accountId || null;
    const stampOn = formRef.current?.closest(".hero-card, .modal") || formRef.current;
    if (mode === "income") {
      actions.addIncome({ amount: parsed.amount, source: parsed.note || "Income", date: parsed.date, accountId: acc });
      stamp(stampOn, `RECEIVED ${fmt(parsed.amount)}`, "in");
      rainInto(visible("[data-fx=tank]") || visible("[data-fx-tab=income]"));
    } else {
      actions.addExpense({ amount: parsed.amount, category, note: parsed.note || CATEGORY_BY_ID[category].name, date: parsed.date, accountId: acc });
      stamp(stampOn, `PAID ${fmt(parsed.amount)}`, "paid");
      flyCoins(goRef.current, visible("[data-fx=tank]") || visible("[data-fx-tab=spending]"), { count: Math.min(10, 3 + Math.round(Math.log10(parsed.amount + 1) * 1.5)), kind: "pink" });
    }
    setText("");
    setModeOverride(null);
    setCatOverride(null);
    setError("");
    onAdded?.();
    inputRef.current?.focus();
  };

  return (
    <form className="quick" onSubmit={submit} ref={formRef}>
      <div className="seg" role="radiogroup" aria-label="Type">
        <button type="button" role="radio" aria-checked={mode === "expense"} className={mode === "expense" ? "on" : ""} onClick={() => setModeOverride("expense")}>
          <ArrowUpRight size={15} aria-hidden /> Spent
        </button>
        <button type="button" role="radio" aria-checked={mode === "income"} className={mode === "income" ? "on" : ""} onClick={() => setModeOverride("income")}>
          <ArrowDownLeft size={15} aria-hidden /> Got paid
        </button>
      </div>

      <div className={`quick-field ${error ? "has-error" : ""}`}>
        <input
          id="quick-input"
          ref={inputRef}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
            if (!e.target.value) {
              setCatOverride(null);
              setModeOverride(null);
            }
          }}
          placeholder={`Try “${EXAMPLES[ex]}”`}
          aria-label="What did you spend or earn? Type a note and an amount"
          autoComplete="off"
          enterKeyHint="done"
        />
        <button className="quick-go" type="submit" aria-label="Add" disabled={!has} ref={goRef}>
          <CornerDownLeft size={18} />
        </button>
      </div>
      {error && <p className="field-error">{error}</p>}

      {has && (
        <div className="quick-preview">
          <div className="qp-line">
            <span className={`pill ${mode === "income" ? "pill-in" : ""}`}>{mode === "income" ? "Income" : "Expense"}</span>
            {parsed.amount ? <Money value={parsed.amount} fmt={fmt} className="qp-amt" /> : <strong className="qp-amt">{fmt.symbol}?</strong>}
            <span className="muted">{parsed.note || (mode === "income" ? "Income" : CATEGORY_BY_ID[category].name)}</span>
            <span className="muted">· {dayLabel(parsed.date)}</span>
          </div>
          {mode === "expense" && (
            <div className="chips" role="radiogroup" aria-label="Category">
              {CATEGORIES.map((c) => {
                const Icon = CAT_ICONS[c.id];
                return (
                  <button type="button" key={c.id} role="radio" aria-checked={category === c.id} className={`chip ${category === c.id ? "on" : ""}`} onClick={() => setCatOverride(c.id)}>
                    <Icon size={14} aria-hidden /> {c.name}
                  </button>
                );
              })}
            </div>
          )}
          {state.accounts.length > 0 && (
            <label className="inline-select">
              {mode === "income" ? "Into" : "Paid from"}
              <select id="quick-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">All money (no account)</option>
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </form>
  );
}

// ======================================================================
// Home / dashboard
// ======================================================================
function HomeView({ state, fmt, actions }) {
  const key = currentMonth();
  const bud = budgetFor(state, key);
  const t = totals(state);
  const monthIncome = inMonth(state.income, key).reduce((a, x) => a + x.amount, 0);
  const cats = byCategory(inMonth(state.expenses, key));
  const recent = [...state.expenses.map((e) => ({ ...e, kind: "expenses" })), ...state.income.map((i) => ({ ...i, kind: "income" }))]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, 6);

  return (
    <div className="stack">
      <section className="hero-card">
        <p className="eyebrow">{monthLabel(key)}</p>
        <h1 className="h1 hero-q">
          What did you <em>spend</em>?
        </h1>
        <QuickAdd state={state} fmt={fmt} actions={actions} />
      </section>

      <BudgetCard bud={bud} fmt={fmt} monthKeyStr={key} onOpen={() => actions.go("budget")} serial={state.expenses.length + state.income.length} />

      <div className="tiles">
        <Tile label="Spending money" value={<Money value={t.available} fmt={fmt} />} hint="Income minus spending and savings" onClick={() => actions.go("income")} negative={t.available < 0} />
        <Tile label="Savings" value={<Money value={t.saved} fmt={fmt} />} hint="Kept apart from spending" onClick={() => actions.go("savings")} kind="save" />
        <Tile label="Income this month" value={<Money value={monthIncome} fmt={fmt} />} hint={`${inMonth(state.income, key).length} payment(s)`} onClick={() => actions.go("income")} kind="in" />
      </div>

      <section className="card">
        <div className="card-head">
          <h2 className="h2">Where it went</h2>
          <button className="link-btn" onClick={() => actions.go("spending")}>
            All spending
          </button>
        </div>
        {cats.length ? (
          <CategoryBars cats={cats} fmt={fmt} onPick={(id) => actions.go("spending", id)} />
        ) : (
          <Empty text="Nothing spent this month yet. Type something like “lunch 250” above." />
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="h2">Last 6 months</h2>
        </div>
        <TrendChart state={state} fmt={fmt} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="h2">Recent</h2>
        </div>
        {recent.length ? (
          <ul className="txn-list">
            {recent.map((r) => (
              <TxnRow key={r.id} item={r} kind={r.kind} state={state} fmt={fmt} onClick={() => actions.setEditing({ kind: r.kind, item: r })} showDate />
            ))}
          </ul>
        ) : (
          <Empty text="Your expenses and income will show up here." />
        )}
      </section>
    </div>
  );
}

function BudgetCard({ bud, fmt, monthKeyStr, onOpen, compact, serial = 0 }) {
  const status = budgetStatus(bud);
  const ratioLeft = bud.total > 0 ? Math.max(0, bud.left) / bud.total : 0;
  const isCurrent = monthKeyStr === currentMonth();
  const daysLeft = isCurrent ? daysInMonth(monthKeyStr) - new Date().getDate() + 1 : 0;
  const perDay = isCurrent && bud.left > 0 ? bud.left / daysLeft : 0;
  const statusText = { ok: "On track", close: "Close to limit", over: "Over budget", empty: "No budget yet" }[status];
  const [y, m] = monthKeyStr.split("-");
  const serialNo = `${fmt.digit(y.slice(2))}·${fmt.digit(m)}·${fmt.digit(String(serial).padStart(4, "0"))}`;

  return (
    <section className={`note-card status-${status}`}>
      <Guilloche className="note-rosette spin-slow" />
      <div className="note-top">
        <span className="note-kicker">{compact ? "Budget note" : "This month's budget"}</span>
        <span className="note-serial num">No. {serialNo}</span>
      </div>
      <div className="note-body">
        <TakaTank ratio={ratioLeft} status={status} label={`${Math.round(ratioLeft * 100)}% of the budget left`} />
        <div className="note-info">
          <span className={`status-pill s-${status}`}>{statusText}</span>
          <p className="label">{bud.left >= 0 ? "Left to spend" : "Overspent by"}</p>
          <p className="big">
            <Money value={Math.abs(bud.left)} fmt={fmt} />
          </p>
          <p className="note-pct num">
            {fmt.digit(Math.round(ratioLeft * 100))}% <span>left</span>
          </p>
          {perDay > 0 && (
            <p className="per-day">
              <Money value={Math.floor(perDay)} fmt={fmt} className="mid" />
              <span className="tiny muted">
                {" "}
                a day for {fmt.digit(daysLeft)} day{daysLeft === 1 ? "" : "s"}
              </span>
            </p>
          )}
        </div>
      </div>
      <p className="meter-caption">
        <span className="num">{fmt(bud.spent)}</span> spent of <span className="num">{fmt(bud.total)}</span>
        {bud.mode === "percent" && (
          <span className="muted">
            {" "}
            · from {bud.parts.length} payment{bud.parts.length === 1 ? "" : "s"}
            {bud.capped ? " (capped)" : bud.floored ? " (minimum)" : ""}
          </span>
        )}
      </p>
      {bud.mode === "percent" && bud.total === 0 && <p className="note">Your budget grows when you add income. Add a payment and part of it pours into the ৳.</p>}
      {onOpen && (
        <button className="link-btn" onClick={onOpen}>
          Change how the budget works →
        </button>
      )}
    </section>
  );
}

function Tile({ label, value, hint, onClick, negative, kind = "" }) {
  return (
    <button className={`tile tile-${kind}`} onClick={onClick}>
      <span className="label">{label}</span>
      <span className={`tile-value num ${negative ? "neg" : ""}`}>{value}</span>
      <span className="tiny muted">{hint}</span>
    </button>
  );
}

function CategoryBars({ cats, fmt, onPick }) {
  const total = cats.reduce((a, c) => a + c.amount, 0);
  const max = cats[0]?.amount || 1;
  return (
    <ul className="cat-bars">
      {cats.map((c, i) => {
        const Icon = CAT_ICONS[c.id] || CircleDot;
        return (
          <li key={c.id} style={{ "--i": i }}>
            <button className="cat-row" onClick={() => onPick?.(c.id)}>
              <span className="cat-icon" aria-hidden>
                <Icon size={16} />
              </span>
              <span className="cat-name">{c.cat.name}</span>
              <span className="cat-amt num">{fmt(c.amount)}</span>
              <span className="cat-pct num muted">{Math.round((c.amount / total) * 100)}%</span>
              <span className="cat-track" aria-hidden>
                <span style={{ width: `${(c.amount / max) * 100}%` }} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function barPath(x, y, w, h, r) {
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  const b = y + h;
  return `M${x},${b} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${b} Z`;
}

function TrendChart({ state, fmt }) {
  const cm = currentMonth();
  const months = Array.from({ length: 6 }, (_, i) => addMonths(cm, i - 5));
  const data = months.map((k) => ({
    key: k,
    income: inMonth(state.income, k).reduce((a, x) => a + x.amount, 0),
    spent: inMonth(state.expenses, k).reduce((a, x) => a + x.amount, 0),
    budget: budgetFor(state, k).total,
  }));
  const [sel, setSel] = useState(5);
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.spent]));
  const nice = niceMax(max);
  const W = 560, H = 190, padL = 8, padR = 8, padT = 10, padB = 26;
  const plotH = H - padT - padB;
  const groupW = (W - padL - padR) / data.length;
  const barW = Math.min(22, groupW * 0.28);
  const y = (v) => padT + plotH - (v / nice) * plotH;
  const s = data[sel];

  return (
    <div className="trend">
      <div className="legend">
        <span>
          <i className="sw sw-in" /> Income
        </span>
        <span>
          <i className="sw sw-out" /> Spent
        </span>
        <span>
          <i className="sw sw-bud" /> Budget
        </span>
      </div>
      <p className="trend-readout">
        <strong>{monthLabel(s.key)}</strong>
        <span>
          Income <b className="num">{fmt(s.income)}</b>
        </span>
        <span>
          Spent <b className="num">{fmt(s.spent)}</b>
        </span>
        <span>
          Budget <b className="num">{fmt(s.budget)}</b>
        </span>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend-svg" role="img" aria-label="Income, spending and budget for the last six months">
        {[0.5, 1].map((f) => (
          <line key={f} x1={padL} x2={W - padR} y1={y(nice * f)} y2={y(nice * f)} className="grid" />
        ))}
        <line x1={padL} x2={W - padR} y1={y(0)} y2={y(0)} className="axis" />
        {data.map((d, i) => {
          const cx = padL + groupW * i + groupW / 2;
          return (
            <g key={d.key} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} className={`tg ${i === sel ? "is-sel" : ""}`}>
              <rect x={cx - groupW / 2} y={padT} width={groupW} height={plotH + padB} className="hit" />
              <path d={barPath(cx - barW - 1, y(d.income), barW, y(0) - y(d.income), 4)} className="bar-in" />
              <path d={barPath(cx + 1, y(d.spent), barW, y(0) - y(d.spent), 4)} className="bar-out" />
              {d.budget > 0 && <line x1={cx - barW - 6} x2={cx + barW + 6} y1={y(Math.min(d.budget, nice))} y2={y(Math.min(d.budget, nice))} className="bud-line" />}
              <text x={cx} y={H - 8} textAnchor="middle" className="tick">
                {monthLabel(d.key, true)}
              </text>
            </g>
          );
        })}
        <text x={W - padR} y={y(nice) - 3} textAnchor="end" className="tick">
          {fmt(nice)}
        </text>
      </svg>
    </div>
  );
}

function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  const n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return n * p;
}

// ======================================================================
// Spending
// ======================================================================
function MonthNav({ value, onChange }) {
  const isCurrent = value === currentMonth();
  return (
    <div className="month-nav">
      <button className="icon-btn" aria-label="Previous month" onClick={() => onChange(addMonths(value, -1))}>
        <ChevronLeft size={20} />
      </button>
      <span className="month-label">{monthLabel(value)}</span>
      <button className="icon-btn" aria-label="Next month" onClick={() => onChange(addMonths(value, 1))} disabled={isCurrent}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

function groupByDay(list) {
  const groups = {};
  for (const x of list) (groups[x.date] ||= []).push(x);
  return Object.entries(groups).sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

function SpendingView({ state, fmt, actions, filter, setFilter }) {
  const [key, setKey] = useState(currentMonth());
  const monthExp = inMonth(state.expenses, key);
  const cats = byCategory(monthExp);
  const shown = filter ? monthExp.filter((e) => e.category === filter) : monthExp;
  const total = shown.reduce((a, x) => a + x.amount, 0);
  const bud = budgetFor(state, key);

  return (
    <div className="stack">
      <div className="page-head">
        <h1 className="h1">Spending</h1>
        <MonthNav value={key} onChange={setKey} />
      </div>

      <section className="card">
        <div className="sum-row">
          <div>
            <p className="label">{filter ? CATEGORY_BY_ID[filter].name : "Total spent"}</p>
            <p className="big">
              <Money value={total} fmt={fmt} />
            </p>
          </div>
          {!filter && bud.total > 0 && (
            <p className="muted right">
              of <span className="num">{fmt(bud.total)}</span> budget
            </p>
          )}
        </div>
        {cats.length > 0 && (
          <div className="chips wrap" role="radiogroup" aria-label="Filter by category">
            <button className={`chip ${!filter ? "on" : ""}`} role="radio" aria-checked={!filter} onClick={() => setFilter(null)}>
              All
            </button>
            {cats.map((c) => {
              const Icon = CAT_ICONS[c.id];
              return (
                <button key={c.id} role="radio" aria-checked={filter === c.id} className={`chip ${filter === c.id ? "on" : ""}`} onClick={() => setFilter(filter === c.id ? null : c.id)}>
                  <Icon size={14} aria-hidden /> {c.cat.name} <span className="num muted">{fmt(c.amount)}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {!filter && cats.length > 0 && (
        <section className="card">
          <h2 className="h2">By category</h2>
          <CategoryBars cats={cats} fmt={fmt} onPick={setFilter} />
        </section>
      )}

      <section className="card">
        {shown.length ? (
          groupByDay(shown).map(([date, items]) => (
            <div key={date} className="day-group">
              <div className="day-head">
                <span>{dayLabel(date)}</span>
                <span className="num">{fmt(items.reduce((a, x) => a + x.amount, 0))}</span>
              </div>
              <ul className="txn-list">
                {items.map((e) => (
                  <TxnRow key={e.id} item={e} kind="expenses" state={state} fmt={fmt} onClick={() => actions.setEditing({ kind: "expenses", item: e })} />
                ))}
              </ul>
            </div>
          ))
        ) : (
          <Empty text={`No spending in ${monthLabel(key)}${filter ? " for this category" : ""}.`} />
        )}
      </section>
    </div>
  );
}

function TxnRow({ item, kind, state, fmt, onClick, showDate }) {
  const isIncome = kind === "income";
  const Icon = isIncome ? ArrowDownLeft : CAT_ICONS[item.category] || CircleDot;
  const acc = state.accounts.find((a) => a.id === item.accountId);
  const sub = [isIncome ? "Income" : CATEGORY_BY_ID[item.category]?.name, acc?.name, showDate ? dayLabel(item.date) : null].filter(Boolean).join(" · ");
  return (
    <li>
      <button className="txn" onClick={onClick}>
        <span className={`cat-icon ${isIncome ? "is-in" : ""}`} aria-hidden>
          <Icon size={16} />
        </span>
        <span className="txn-main">
          <span className="txn-title">{isIncome ? item.source : item.note}</span>
          <span className="tiny muted">{sub}</span>
        </span>
        <span className={`num txn-amt ${isIncome ? "pos" : ""}`}>{isIncome ? fmt(item.amount, { sign: true }) : fmt(-item.amount)}</span>
      </button>
    </li>
  );
}

// ======================================================================
// Income
// ======================================================================
function IncomeView({ state, fmt, actions }) {
  const b = state.settings.budget;
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [date, setDate] = useState(today());
  const [accountId, setAccountId] = useState("");
  const [counts, setCounts] = useState(true);
  const [err, setErr] = useState("");

  const amt = num(amount);
  const spread = Math.max(1, num(b.spreadMonths) || 1);
  const share = (amt * num(b.percent)) / 100;

  const cm = currentMonth();
  const thisMonth = inMonth(state.income, cm).reduce((a, x) => a + x.amount, 0);
  const last6 = Array.from({ length: 6 }, (_, i) => inMonth(state.income, addMonths(cm, -i)).reduce((a, x) => a + x.amount, 0));
  const avg = last6.reduce((a, x) => a + x, 0) / 6;
  const best = Math.max(...last6);

  const byMonth = {};
  for (const i of state.income) (byMonth[monthKey(i.date)] ||= []).push(i);
  const months = Object.keys(byMonth).sort().reverse();

  const submit = (e) => {
    e.preventDefault();
    if (amt <= 0) return setErr("Enter how much you got paid.");
    actions.addIncome({ amount: amt, source: source.trim() || "Income", date, accountId: accountId || null }, counts);
    stamp(e.currentTarget, `RECEIVED ${fmt(amt)}`, "in");
    rainInto(visible("[data-fx-tab=income]"), { count: 10 });
    setAmount("");
    setSource("");
    setErr("");
  };

  return (
    <div className="stack">
      <div className="page-head">
        <h1 className="h1">Income</h1>
      </div>

      <div className="tiles">
        <div className="tile static">
          <span className="label">This month</span>
          <span className="tile-value">
            <Money value={Math.round(thisMonth)} fmt={fmt} />
          </span>
        </div>
        <div className="tile static">
          <span className="label">Monthly average</span>
          <span className="tile-value">
            <Money value={Math.round(avg)} fmt={fmt} />
          </span>
          <span className="tiny muted">last 6 months</span>
        </div>
        <div className="tile static">
          <span className="label">Best month</span>
          <span className="tile-value">
            <Money value={Math.round(best)} fmt={fmt} />
          </span>
          <span className="tiny muted">last 6 months</span>
        </div>
      </div>

      <form className="card form" onSubmit={submit}>
        <h2 className="h2">Add a payment</h2>
        <p className="muted small">Salary, a client paying you, a gift, anything. Add it the day it lands.</p>
        <div className="grid-2">
          <Field label="Amount" id="inc-amount">
            <MoneyInput id="inc-amount" symbol={fmt.symbol} value={amount} onChange={setAmount} />
          </Field>
          <Field label="From" id="inc-source">
            <input id="inc-source" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Client, job, side project…" />
          </Field>
          <Field label="Date" id="inc-date">
            <input id="inc-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {state.accounts.length > 0 && (
            <Field label="Into account (optional)" id="inc-acc">
              <select id="inc-acc" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">No account</option>
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {b.mode === "percent" && (
          <label className="check">
            <input id="inc-counts" type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
            <span>
              Add <b>{b.percent}%</b> to my budget
              {amt > 0 && counts && (
                <>
                  {" "}
                  = <b className="num">{fmt(share)}</b>
                  {spread > 1 && (
                    <>
                      , <span className="num">{fmt(share / spread)}</span>/month for {spread} months
                    </>
                  )}
                </>
              )}
            </span>
          </label>
        )}
        {err && <p className="field-error">{err}</p>}
        <button className="btn primary" type="submit">
          Add income
        </button>
      </form>

      <section className="card">
        <h2 className="h2">All income</h2>
        {months.length ? (
          months.map((m) => (
            <div key={m} className="day-group">
              <div className="day-head">
                <span>{monthLabel(m)}</span>
                <span className="num">{fmt(byMonth[m].reduce((a, x) => a + x.amount, 0))}</span>
              </div>
              <ul className="txn-list">
                {byMonth[m]
                  .sort((a, c) => (a.date < c.date ? 1 : -1))
                  .map((i) => (
                    <li key={i.id}>
                      <button className="txn" onClick={() => actions.setEditing({ kind: "income", item: i })}>
                        <span className="cat-icon is-in" aria-hidden>
                          <ArrowDownLeft size={16} />
                        </span>
                        <span className="txn-main">
                          <span className="txn-title">{i.source}</span>
                          <span className="tiny muted">
                            {dayLabel(i.date)}
                            {b.mode === "percent" && (i.budgetPct ? ` · ${fmt((i.amount * i.budgetPct) / 100)} to budget (${i.budgetPct}%${i.spread > 1 ? ` over ${i.spread} mo` : ""})` : " · not in budget")}
                          </span>
                        </span>
                        <span className="num txn-amt pos">{fmt(i.amount, { sign: true })}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))
        ) : (
          <Empty text="No income yet. Add your first payment above." />
        )}
      </section>
    </div>
  );
}

// ======================================================================
// Budget
// ======================================================================
function BudgetView({ state, fmt, actions }) {
  const [key, setKey] = useState(currentMonth());
  const b = state.settings.budget;
  const bud = budgetFor(state, key);
  const setB = (patch) => actions.update((s) => ({ ...s, settings: { ...s.settings, budget: { ...s.settings.budget, ...patch } } }));
  const example = 10000;
  const spread = Math.max(1, num(b.spreadMonths) || 1);
  const exShare = (example * num(b.percent)) / 100;
  const outdated = state.income.some((i) => i.budgetPct && (i.budgetPct !== num(b.percent) || (i.spread || 1) !== spread));

  const applyAll = () => {
    actions.update((s) => ({ ...s, income: s.income.map((i) => (i.budgetPct ? { ...i, budgetPct: num(b.percent), spread } : i)) }));
    actions.notify("Updated all past income to the new rule");
  };

  const history = Array.from({ length: 6 }, (_, i) => addMonths(currentMonth(), -i)).map((k) => ({ key: k, ...budgetFor(state, k) }));

  return (
    <div className="stack">
      <div className="page-head">
        <h1 className="h1">Budget</h1>
        <MonthNav value={key} onChange={setKey} />
      </div>

      <BudgetCard bud={bud} fmt={fmt} monthKeyStr={key} compact />

      <section className="card form">
        <h2 className="h2">How your budget is set</h2>
        <div className="mode-pick" role="radiogroup" aria-label="Budget type">
          <button role="radio" aria-checked={b.mode === "fixed"} className={`mode ${b.mode === "fixed" ? "on" : ""}`} onClick={() => setB({ mode: "fixed" })}>
            <strong>Same amount every month</strong>
            <span>Best if you get a regular salary.</span>
          </button>
          <button role="radio" aria-checked={b.mode === "percent"} className={`mode ${b.mode === "percent" ? "on" : ""}`} onClick={() => setB({ mode: "percent" })}>
            <strong>Grows with what I earn</strong>
            <span>Best for freelance or irregular pay. A share of every payment becomes budget.</span>
          </button>
        </div>

        {b.mode === "fixed" ? (
          <Field label="Monthly budget" id="b-fixed">
            <MoneyInput id="b-fixed" symbol={fmt.symbol} value={b.fixedAmount} onChange={(v) => setB({ fixedAmount: v })} />
          </Field>
        ) : (
          <>
            <Field label={`Share of each payment that goes to budget: ${b.percent}%`} id="b-pct">
              <input id="b-pct" type="range" min="5" max="100" step="5" value={b.percent} onChange={(e) => setB({ percent: Number(e.target.value) })} />
            </Field>
            <Field label="Spread each payment over" id="b-spread">
              <div className="seg seg-wide" role="radiogroup" id="b-spread">
                {[1, 2, 3, 6].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={spread === n} className={spread === n ? "on" : ""} onClick={() => setB({ spreadMonths: n })}>
                    {n === 1 ? "Same month" : `${n} months`}
                  </button>
                ))}
              </div>
            </Field>
            <div className="grid-2">
              <Field label="Never less than (optional)" id="b-min">
                <MoneyInput id="b-min" symbol={fmt.symbol} value={b.min} onChange={(v) => setB({ min: v })} placeholder="No minimum" />
              </Field>
              <Field label="Never more than (optional)" id="b-max">
                <MoneyInput id="b-max" symbol={fmt.symbol} value={b.max} onChange={(v) => setB({ max: v })} placeholder="No limit" />
              </Field>
            </div>
            <div className="example">
              <p className="label">Example</p>
              <p>
                You get paid <b className="num">{fmt(example)}</b>. <b className="num">{fmt(exShare)}</b> goes to your budget
                {spread > 1 ? (
                  <>
                    , as <b className="num">{fmt(exShare / spread)}</b> a month for {spread} months
                  </>
                ) : (
                  " for that month"
                )}
                . The other <b className="num">{fmt(example - exShare)}</b> stays as spending money you can save or keep as a buffer.
              </p>
              {(b.min !== "" || b.max !== "") && (
                <p className="muted small">
                  {b.min !== "" && `If payments add up to less than ${fmt(num(b.min))} in a month, your budget is still ${fmt(num(b.min))}. `}
                  {b.max !== "" && `It never goes above ${fmt(num(b.max))}, even in a big month.`}
                </p>
              )}
            </div>
            {outdated && (
              <div className="note">
                Changes apply to new income. Past payments keep the rule they were added with.{" "}
                <button className="link-btn" onClick={applyAll}>
                  Apply new rule to all past income
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {bud.mode === "percent" && (
        <section className="card">
          <h2 className="h2">Where {monthLabel(key)}'s budget comes from</h2>
          {bud.parts.length ? (
            <ul className="txn-list">
              {bud.parts.map((p) => (
                <li key={p.income.id} className="src-row">
                  <span className="txn-main">
                    <span className="txn-title">{p.income.source}</span>
                    <span className="tiny muted">
                      {fmt(p.income.amount)} on {dayLabel(p.income.date)} · {p.pct}%{p.spread > 1 ? `, month ${p.offset + 1} of ${p.spread}` : ""}
                    </span>
                  </span>
                  <span className="num">{fmt(p.share, { sign: true })}</span>
                </li>
              ))}
              {(bud.capped || bud.floored) && (
                <li className="src-row">
                  <span className="txn-main">
                    <span className="txn-title">{bud.capped ? "Capped at your maximum" : "Raised to your minimum"}</span>
                  </span>
                  <span className="num">{fmt(bud.total - bud.raw, { sign: true })}</span>
                </li>
              )}
            </ul>
          ) : (
            <Empty text={bud.floored ? `No income counted this month, so your minimum of ${fmt(bud.total)} applies.` : "No income counted toward this month yet."} />
          )}
        </section>
      )}

      <section className="card">
        <h2 className="h2">Past months</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Month</th>
                <th className="r">Budget</th>
                <th className="r">Spent</th>
                <th className="r">Left</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.key}>
                  <td>{monthLabel(h.key)}</td>
                  <td className="r num">{fmt(h.total)}</td>
                  <td className="r num">{fmt(h.spent)}</td>
                  <td className={`r num ${h.left < 0 ? "neg" : ""}`}>{fmt(h.left)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ======================================================================
// Savings
// ======================================================================
function SavingsView({ state, fmt, actions }) {
  const t = totals(state);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [editGoal, setEditGoal] = useState(false);
  const goal = num(state.settings.savingsGoal);
  const pct = goal > 0 ? Math.min(100, (t.saved / goal) * 100) : 0;
  const thisMonth = inMonth(state.savings, currentMonth()).reduce((a, x) => a + x.amount, 0);
  const btnIn = useRef(null);
  const btnOut = useRef(null);
  const coins = goal > 0 ? Math.round((Math.min(t.saved, goal) / goal) * 14) : Math.min(14, Math.ceil(Math.log2(Math.max(1, t.saved / 1000) + 1) * 2));

  const move = (dir) => {
    const amt = num(amount);
    if (amt <= 0) return setErr("Enter an amount first.");
    if (dir < 0 && amt > t.saved) return setErr(`You only have ${fmt(t.saved)} in savings.`);
    actions.update((s) => ({ ...s, savings: [{ id: uid(), amount: amt * dir, note: note.trim(), date: today() }, ...s.savings] }));
    actions.notify(dir > 0 ? `${fmt(amt)} moved to savings` : `${fmt(amt)} taken out of savings`);
    const pot = visible("[data-fx=savings]");
    if (dir > 0) {
      flyCoins(btnIn.current, pot, { count: 9 });
      if (goal > 0 && t.saved < goal && t.saved + amt >= goal) setTimeout(() => burst(pot, { count: 36 }), 900);
    } else {
      flyCoins(pot, btnOut.current, { count: 5, kind: "pink" });
    }
    setAmount("");
    setNote("");
    setErr("");
  };

  return (
    <div className="stack">
      <div className="page-head">
        <h1 className="h1">Savings</h1>
      </div>

      <section className="card savings-hero">
        <CoinStack count={t.saved > 0 ? Math.max(1, coins) : 0} />
        <p className="label">Saved so far</p>
        <p className="huge">
          <Money value={t.saved} fmt={fmt} />
        </p>
        <p className="muted small">
          {thisMonth !== 0 ? (
            <>
              <span className="num">{fmt(thisMonth, { sign: true })}</span> this month ·{" "}
            </>
          ) : null}
          Spending money: <span className="num">{fmt(t.available)}</span>
        </p>
        {goal > 0 && !editGoal && (
          <div className="goal">
            <div className="meter savings">
              <span style={{ width: `${pct}%` }} />
            </div>
            <p className="meter-caption">
              <span className="num">{Math.round(pct)}%</span> of your <span className="num">{fmt(goal)}</span> goal ·{" "}
              <button className="link-btn" onClick={() => setEditGoal(true)}>
                Change goal
              </button>
            </p>
          </div>
        )}
        {(goal <= 0 || editGoal) && (
          <div className="goal-edit">
            <Field label="Savings goal (optional)" id="s-goal">
              <MoneyInput
                id="s-goal"
                symbol={fmt.symbol}
                value={state.settings.savingsGoal}
                onChange={(v) => actions.update((s) => ({ ...s, settings: { ...s.settings, savingsGoal: v } }))}
                placeholder="e.g. 100000"
              />
            </Field>
            {editGoal && (
              <button className="btn" onClick={() => setEditGoal(false)}>
                Done
              </button>
            )}
          </div>
        )}
      </section>

      <section className="card form">
        <h2 className="h2">Move money</h2>
        <p className="muted small">Savings is one pot, separate from the money you spend. It is not linked to any bank or bKash account.</p>
        <div className="grid-2">
          <Field label="Amount" id="s-amount">
            <MoneyInput id="s-amount" symbol={fmt.symbol} value={amount} onChange={setAmount} />
          </Field>
          <Field label="Note (optional)" id="s-note">
            <input id="s-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Emergency fund, new laptop…" />
          </Field>
        </div>
        {t.available > 0 && (
          <div className="chips">
            {[10, 20, 30, 50].map((p) => (
              <button key={p} type="button" className="chip" onClick={() => setAmount(String(Math.round((t.available * p) / 100)))}>
                {p}% of spending money
              </button>
            ))}
          </div>
        )}
        {err && <p className="field-error">{err}</p>}
        <div className="btn-row">
          <button className="btn primary" onClick={() => move(1)} ref={btnIn}>
            <ArrowDownLeft size={16} aria-hidden /> Put in savings
          </button>
          <button className="btn" onClick={() => move(-1)} ref={btnOut}>
            <ArrowUpRight size={16} aria-hidden /> Take out
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="h2">History</h2>
        {state.savings.length ? (
          <ul className="txn-list">
            {[...state.savings]
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .map((s) => (
                <li key={s.id} className="src-row">
                  <span className={`cat-icon ${s.amount > 0 ? "is-save" : ""}`} aria-hidden>
                    {s.amount > 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                  </span>
                  <span className="txn-main">
                    <span className="txn-title">{s.note || (s.amount > 0 ? "Added to savings" : "Taken out")}</span>
                    <span className="tiny muted">{dayLabel(s.date)}</span>
                  </span>
                  <span className="num">{fmt(s.amount, { sign: true })}</span>
                  <button className="icon-btn sm" aria-label="Delete" onClick={() => actions.remove("savings", s.id)}>
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
          </ul>
        ) : (
          <Empty text="Nothing saved yet. Move some money in when you get paid." />
        )}
      </section>
    </div>
  );
}

// ======================================================================
// Accounts (optional)
// ======================================================================
function AccountsView({ state, fmt, actions }) {
  const [name, setName] = useState("");
  const [bal, setBal] = useState("");
  const [editId, setEditId] = useState(null);
  const [editVal, setEditVal] = useState("");
  const [confirmDel, setConfirmDel] = useState(null);
  const rows = state.accounts.map((a) => ({ ...a, balance: accountBalance(state, a) }));
  const total = rows.reduce((x, r) => x + r.balance, 0);

  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    actions.update((s) => ({ ...s, accounts: [...s.accounts, { id: uid(), name: name.trim(), opening: num(bal) }] }));
    actions.notify(`${name.trim()} added`);
    setName("");
    setBal("");
  };

  const setBalance = (acc) => {
    const diff = num(editVal) - accountBalance(state, acc);
    actions.update((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === acc.id ? { ...a, opening: num(a.opening) + diff } : a)) }));
    setEditId(null);
    actions.notify(`${acc.name} updated`);
  };

  const del = (acc) => {
    actions.update((s) => ({
      ...s,
      accounts: s.accounts.filter((a) => a.id !== acc.id),
      expenses: s.expenses.map((e) => (e.accountId === acc.id ? { ...e, accountId: null } : e)),
      income: s.income.map((i) => (i.accountId === acc.id ? { ...i, accountId: null } : i)),
    }));
    setConfirmDel(null);
    actions.notify(`${acc.name} removed`);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <h1 className="h1">Accounts</h1>
      </div>
      <p className="muted lead">Optional. Keep track of how much is in your bank, bKash, cash and so on. When you add an expense you can pick which account it came from, or leave it as “all money”.</p>

      {rows.length > 0 && (
        <section className="card">
          <div className="sum-row">
            <div>
              <p className="label">In all accounts</p>
              <p className="big">
                <Money value={total} fmt={fmt} />
              </p>
            </div>
          </div>
          <ul className="acc-list">
            {rows.map((a) => (
              <li key={a.id} className="acc">
                <span className="cat-icon" aria-hidden>
                  <Landmark size={16} />
                </span>
                <span className="txn-main">
                  <span className="txn-title">{a.name}</span>
                  <span className="tiny muted">{total > 0 ? `${Math.round((a.balance / total) * 100)}% of your money` : ""}</span>
                </span>
                {editId === a.id ? (
                  <span className="acc-edit">
                    <MoneyInput id={`acc-${a.id}`} symbol={fmt.symbol} value={editVal} onChange={setEditVal} autoFocus />
                    <button className="btn primary sm" onClick={() => setBalance(a)}>
                      Save
                    </button>
                  </span>
                ) : (
                  <>
                    <span className="num txn-amt">{fmt(a.balance)}</span>
                    <button
                      className="link-btn"
                      onClick={() => {
                        setEditId(a.id);
                        setEditVal(String(Math.round(a.balance * 100) / 100));
                      }}
                    >
                      Update
                    </button>
                    {confirmDel === a.id ? (
                      <button className="btn danger sm" onClick={() => del(a)}>
                        Remove?
                      </button>
                    ) : (
                      <button className="icon-btn sm" aria-label={`Remove ${a.name}`} onClick={() => setConfirmDel(a.id)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="card form" onSubmit={add}>
        <h2 className="h2">Add an account</h2>
        <div className="grid-2">
          <Field label="Name" id="acc-name">
            <input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bank, bKash, Nagad, Cash…" />
          </Field>
          <Field label="How much is in it now" id="acc-bal">
            <MoneyInput id="acc-bal" symbol={fmt.symbol} value={bal} onChange={setBal} />
          </Field>
        </div>
        <button className="btn primary" type="submit" disabled={!name.trim()}>
          Add account
        </button>
      </form>
    </div>
  );
}

// ======================================================================
// Shared bits
// ======================================================================
function Field({ label, id, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function MoneyInput({ id, symbol, value, onChange, placeholder = "0", autoFocus }) {
  return (
    <div className="money-input">
      <span aria-hidden>{symbol}</span>
      <input id={id} inputMode="decimal" value={value} autoFocus={autoFocus} placeholder={placeholder} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} />
    </div>
  );
}

function Empty({ text }) {
  return <p className="empty">{text}</p>;
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2 className="h2">{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EditModal({ state, fmt, editing, onSave, onDelete, onClose }) {
  const { kind, item } = editing;
  const isIncome = kind === "income";
  const [f, setF] = useState({ ...item, amount: String(item.amount), accountId: item.accountId || "" });
  const [confirm, setConfirm] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = (e) => {
    e.preventDefault();
    const { kind: _k, ...rest } = f;
    onSave(kind, { ...rest, amount: num(f.amount), accountId: f.accountId || null });
  };
  return (
    <Modal title={isIncome ? "Edit income" : "Edit expense"} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Amount" id="e-amount">
          <MoneyInput id="e-amount" symbol={fmt.symbol} value={f.amount} onChange={set("amount")} />
        </Field>
        <Field label={isIncome ? "From" : "Note"} id="e-note">
          <input id="e-note" value={isIncome ? f.source : f.note} onChange={(e) => set(isIncome ? "source" : "note")(e.target.value)} />
        </Field>
        {!isIncome && (
          <Field label="Category" id="e-cat">
            <select id="e-cat" value={f.category} onChange={(e) => set("category")(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="grid-2">
          <Field label="Date" id="e-date">
            <input id="e-date" type="date" value={f.date} onChange={(e) => set("date")(e.target.value)} />
          </Field>
          {state.accounts.length > 0 && (
            <Field label="Account" id="e-acc">
              <select id="e-acc" value={f.accountId} onChange={(e) => set("accountId")(e.target.value)}>
                <option value="">All money (no account)</option>
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {isIncome && state.settings.budget.mode === "percent" && (
          <label className="check">
            <input id="e-counts" type="checkbox" checked={!!f.budgetPct} onChange={(e) => set("budgetPct")(e.target.checked ? num(state.settings.budget.percent) || 50 : 0)} />
            <span>Counts toward my budget{f.budgetPct ? ` (${f.budgetPct}%)` : ""}</span>
          </label>
        )}
        <div className="btn-row">
          <button className="btn primary" type="submit">
            Save
          </button>
          {confirm ? (
            <button type="button" className="btn danger" onClick={() => onDelete(kind, item.id)}>
              Yes, delete
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirm(true)}>
              <Trash2 size={15} aria-hidden /> Delete
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

function SettingsModal({ state, setState, onClose, notify }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importText, setImportText] = useState("");
  const [importErr, setImportErr] = useState("");
  const s = state.settings;
  const setS = (patch) => setState((st) => ({ ...st, settings: { ...st.settings, ...patch } }));
  const json = JSON.stringify(state);

  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `taka-${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      notify("Download isn't available here. Use Copy instead.");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      notify("Backup copied");
    } catch {
      setImportText(json);
      notify("Couldn't copy. The backup is in the box below, select and copy it.");
    }
  };
  const doImport = (text) => {
    try {
      const data = JSON.parse(text);
      if (!data || !Array.isArray(data.expenses)) throw new Error();
      setState({ ...defaultState(), ...data, onboarded: true });
      notify("Backup restored");
      onClose();
    } catch {
      setImportErr("That doesn't look like a Taka backup.");
    }
  };

  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="form">
        <div className="grid-2">
          <Field label="Currency" id="set-cur">
            <select id="set-cur" value={s.currency} onChange={(e) => setS({ currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Money you had when you started" id="set-start">
            <MoneyInput id="set-start" symbol={makeFormatter(s.currency).symbol} value={s.startingBalance} onChange={(v) => setS({ startingBalance: v })} />
          </Field>
        </div>
        <p className="muted small">Starting money counts toward “Spending money” on the home screen. Don't include savings.</p>
        <Field label="Numbers" id="set-digits">
          <div className="seg" role="radiogroup" id="set-digits">
            {[
              ["latin", "123"],
              ["bangla", "১২৩"],
            ].map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={(s.digits || "latin") === v} className={(s.digits || "latin") === v ? "on" : ""} onClick={() => setS({ digits: v })}>
                {l}
              </button>
            ))}
          </div>
        </Field>

        <hr />
        <h3 className="h3">Backup</h3>
        <p className="muted small">Your data is stored only in this browser. Save a backup to move it to another phone or computer.</p>
        <div className="btn-row">
          <button className="btn" onClick={download}>
            Download backup
          </button>
          <button className="btn" onClick={copy}>
            Copy backup
          </button>
          <label className="btn">
            Restore from file
            <input
              id="set-file"
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) file.text().then(doImport);
              }}
            />
          </label>
        </div>
        <Field label="Or paste a backup" id="set-paste">
          <textarea id="set-paste" rows={3} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder='{"version":1,…}' />
        </Field>
        {importErr && <p className="field-error">{importErr}</p>}
        {importText && (
          <button className="btn" onClick={() => doImport(importText)}>
            Restore pasted backup
          </button>
        )}

        <hr />
        <h3 className="h3">Start over</h3>
        <div className="btn-row">
          <button
            className="btn"
            onClick={() => {
              setState(sampleState());
              onClose();
            }}
          >
            Load sample data
          </button>
          {confirmReset ? (
            <button
              className="btn danger"
              onClick={() => {
                setState(defaultState());
                onClose();
              }}
            >
              Yes, erase everything
            </button>
          ) : (
            <button className="btn" onClick={() => setConfirmReset(true)}>
              Erase all data
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ======================================================================
// Onboarding
// ======================================================================
function Onboarding({ onDone }) {
  const [currency, setCurrency] = useState("BDT");
  const [pay, setPay] = useState("irregular");
  const [fixed, setFixed] = useState("");
  const [percent, setPercent] = useState(50);
  const [start, setStart] = useState("");
  const sym = makeFormatter(currency).symbol;

  const finish = () => {
    const s = defaultState();
    s.onboarded = true;
    s.settings.currency = currency;
    s.settings.startingBalance = start;
    s.settings.budget = { ...s.settings.budget, mode: pay === "monthly" ? "fixed" : "percent", fixedAmount: fixed || s.settings.budget.fixedAmount, percent };
    onDone(s);
  };

  return (
    <div className="onboard">
      <div className="onboard-card">
        <TakaDraw />
        <Brand />
        <h1 className="display">
          Every <span className="taka-inline">৳</span> has a story. Write it in one line.
        </h1>
        <p className="muted">Type what you spend in one box. Add income whenever it comes in. Your budget keeps up.</p>

        <div className="form">
          <Field label="Currency" id="ob-cur">
            <select id="ob-cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>
          </Field>

          <div className="field">
            <span className="field-label">How do you get paid?</span>
            <div className="mode-pick" role="radiogroup" aria-label="How do you get paid">
              <button role="radio" aria-checked={pay === "monthly"} className={`mode ${pay === "monthly" ? "on" : ""}`} onClick={() => setPay("monthly")}>
                <strong>A salary every month</strong>
                <span>I'll set one budget amount.</span>
              </button>
              <button role="radio" aria-checked={pay === "irregular"} className={`mode ${pay === "irregular" ? "on" : ""}`} onClick={() => setPay("irregular")}>
                <strong>At different times</strong>
                <span>Freelance, business, gigs. My budget grows with each payment.</span>
              </button>
            </div>
          </div>

          {pay === "monthly" ? (
            <Field label="Monthly budget" id="ob-fixed">
              <MoneyInput id="ob-fixed" symbol={sym} value={fixed} onChange={setFixed} placeholder="30000" />
            </Field>
          ) : (
            <Field label={`Share of each payment to use as budget: ${percent}%`} id="ob-pct">
              <input id="ob-pct" type="range" min="5" max="100" step="5" value={percent} onChange={(e) => setPercent(Number(e.target.value))} />
            </Field>
          )}

          <Field label="How much money do you have right now? (not savings)" id="ob-start">
            <MoneyInput id="ob-start" symbol={sym} value={start} onChange={setStart} />
          </Field>

          <button className="btn primary big-btn" onClick={finish}>
            Start tracking
          </button>
          <button className="link-btn center" onClick={() => onDone(sampleState())}>
            Or look around with sample data first
          </button>
        </div>
      </div>
    </div>
  );
}
