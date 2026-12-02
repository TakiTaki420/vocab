# Taka (prototype)

A money tracker that stays simple, made for people with irregular income as well as salaried people.

- **One box for everything.** Type `lunch 250`, `uber 180 yesterday`, `groceries 1.2k` or `+25000 client payment`.
  The amount, note, date and category are picked up automatically. Tap a chip to change the category; the app
  remembers your choice for next time.
- **Income whenever it comes.** Add payments the day they land. Income tab shows this month, a 6-month average and best month.
- **Budget that fits how you get paid.**
  - *Same amount every month* (salary).
  - *Grows with what I earn* (freelance / business): a % of every payment becomes budget, optionally spread over
    2, 3 or 6 months, with an optional minimum and maximum. Each payment keeps the rule it was added with.
- **Savings** is one separate pot. Move money in or out; optional goal with progress.
- **Accounts (optional).** Track what's in Bank, bKash, Cash, etc. Expenses/income can be tagged to an account or left as "all money".
- Dashboard: budget left + per-day amount, spending money, savings, spending by category, 6-month income vs spending vs budget.
- Data lives in the browser (localStorage). Settings has backup / restore, sample data and reset.

## Run

    npm install
    npm run dev          # local dev server
    npm run build        # static site in dist/ (GitHub Pages, Netlify, Vercel…)
    npm run build:single # one self-contained file: dist-single/index.html

## Code map

- `src/lib.js`: all money logic: quick-add parser, categories + keywords, budget math, totals, sample data.
- `src/App.jsx`: the screens (Home, Spending, Income, Budget, Savings, Accounts, Settings, onboarding).
- `src/styles.css`: design tokens (light + dark) and layout.

App name lives in `APP_NAME` at the top of `src/App.jsx`.

## Look and motion

Built around the ৳ sign, styled like a banknote:
- `src/visuals.jsx`: the ৳ budget tank (liquid level = budget left), odometer numbers, guilloche rosette,
  savings coin stack, microprint line, the ৳ that draws itself on the welcome screen.
- `src/fx.js`: flying coins, coin rain for income, PAID / RECEIVED rubber stamps, coin burst when a savings goal is hit.
- Settings has a 123 / ১২৩ switch to show all numbers in Bangla digits.
- Everything respects the system "reduce motion" setting.
