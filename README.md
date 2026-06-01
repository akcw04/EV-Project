# Electric Vehicle Dashboard

> A dual-paradigm web dashboard that explores Washington State's Electric Vehicle Population dataset through **functional JavaScript** and **declarative Prolog** — side by side.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![SWI--Prolog](https://img.shields.io/badge/SWI--Prolog-9.x-FF6B6B?logo=prolog&logoColor=white)
![License](https://img.shields.io/badge/License-Educational-blue)

---

## Overview

The EV Dashboard ingests a real-world dataset of registered electric vehicles in Washington State and exposes it through a web UI backed by **two parallel query engines**:

- **Functional JavaScript engine** — pure functions, currying, higher-order functions, and `reduce`-driven pipelines running in Node.js.
- **Declarative Prolog engine** — facts and rules consulted by a persistent SWI-Prolog session, queried over stdin/stdout.

Both engines answer the same questions against the same data, letting you compare paradigms head-to-head. Most operations in the UI offer a regular button (JavaScript) and a `λ Prolog` button (Prolog) that return identically-shaped results.

This project was developed for **CT006-3-3-APLC – Advanced Programming Language Concepts**, demonstrating functional and logic programming concepts in a single integrated application.

---

## Features

### Data operations
- **Display** all vehicles or all Battery Electric Vehicles (BEVs) — JS or Prolog.
- **Filter** by model year, make, city, or minimum electric range — composable filters via curried higher-order functions.
- **Combined filters** — any combination of year + make + city + range threshold in a single query.
- **Search by make / city / range** through the Prolog engine for a side-by-side paradigm comparison.

### Analytics
- Average electric range across the fleet.
- Vehicle with the highest electric range.
- BEV vs PHEV counts.

### Sorting
- Sort by electric range (high → low).
- Sort by model year (chronological).

### UI
- Responsive dark-themed dashboard.
- Paginated results (10 per page) with a "View All" toggle.
- Auto-populated dropdowns for every filterable field, with record counts.

---

## Tech Stack

| Layer       | Technology                                                      |
|-------------|-----------------------------------------------------------------|
| Backend     | Node.js, Express 4                                              |
| FP engine   | Pure JavaScript (currying, HOFs, partial application, `reduce`) |
| Logic engine| SWI-Prolog (persistent session via `child_process.spawn`)       |
| Frontend    | Vanilla HTML, CSS, JavaScript (no framework)                    |
| Data format | JSON (raw + processed), Prolog facts/rules                      |

**Only one runtime dependency:** `express`. Everything else is standard library or a Prolog process.

---

## Architecture

```
                 ┌─────────────────────────┐
                 │  data/source/*.json     │  Raw Washington EV dataset
                 └────────────┬────────────┘
                              │ scripts/extract-data.js
                              ▼
                 ┌─────────────────────────┐
                 │ data/processed/*.json   │  Curated 78-record sample (or full)
                 └────────┬──────────┬─────┘
                          │          │ scripts/generate-prolog.js
                          │          ▼
                          │  ┌─────────────────────────┐
                          │  │ data/prolog/*.pl        │  Auto-generated facts + rules
                          │  └────────┬────────────────┘
                          │           │
                          ▼           ▼
        ┌────────────────────┐  ┌──────────────────────┐
        │ vehicleService.js  │  │  prologService.js    │
        │ (functional JS)    │  │  (spawns swipl,      │
        │                    │  │   persistent stdin)  │
        └─────────┬──────────┘  └──────────┬───────────┘
                  │                        │
                  └────────────┬───────────┘
                               ▼
                 ┌──────────────────────────┐
                 │     Express routes       │
                 │  /api/vehicles  /api/prolog
                 └────────────┬─────────────┘
                              ▼
                 ┌──────────────────────────┐
                 │       public/ UI         │
                 └──────────────────────────┘
```

### Why a persistent Prolog session?
Spawning `swipl` per request and re-consulting the knowledge base would be prohibitively slow on the full ~240k-record dataset. `src/core/prologService.js` keeps a single `swipl` process alive, consults the KB once at startup, and routes individual queries through stdin using a sentinel-delimited read-eval-print loop (`data/prolog/query_server.pl`). Concurrent requests are serialised so stdout never interleaves.

---

## Project Structure

```text
ev_project/
├── data/
│   ├── source/
│   │   └── Electric_Vehicle_Population_Data.json   # Raw dataset
│   ├── processed/
│   │   └── ev_data.json                            # Cleaned JSON
│   └── prolog/
│       ├── ev_knowledge.pl                         # Generated facts + rules
│       └── query_server.pl                         # Persistent REPL loop
├── public/                                         # Static frontend
│   ├── index.html
│   ├── client.js
│   └── style.css
├── scripts/
│   ├── extract-data.js                             # Raw JSON → processed JSON
│   └── generate-prolog.js                          # Processed JSON → Prolog KB
├── src/
│   ├── config/paths.js                             # Path resolution
│   ├── core/
│   │   ├── vehicleService.js                       # Functional JS engine
│   │   └── prologService.js                        # Prolog session manager
│   ├── data/vehiclesRepository.js                  # Loads processed JSON
│   └── server/
│       ├── createApp.js                            # Express app factory
│       ├── index.js                                # Server entry point
│       └── routes/
│           ├── vehicles.js                         # JS-backed endpoints
│           └── prolog.js                           # Prolog-backed endpoints
├── package.json
└── README.md
```

---

## Prerequisites

| Tool          | Version | Required for                             |
|---------------|---------|------------------------------------------|
| Node.js       | ≥ 18    | Running the server and build scripts     |
| npm           | ≥ 9     | Installing dependencies                  |
| SWI-Prolog    | ≥ 9.x   | The `/api/prolog/*` endpoints (optional) |

If `swipl` is not installed, the JavaScript engine still works — only the Prolog buttons will return an error message.

Get SWI-Prolog: <https://www.swi-prolog.org/Download.html>

If `swipl` is not on your `PATH`, point to it with the `SWIPL_BIN` environment variable:

```powershell
$env:SWIPL_BIN = "C:\Program Files\swipl\bin\swipl.exe"
```

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open the dashboard
#    http://localhost:3000
```

The processed dataset and Prolog knowledge base are already checked in, so no regeneration step is needed for first run.

### Change the port
```powershell
$env:PORT = 3001
npm start
```

---

## Regenerating Project Data

If you want to rebuild the processed JSON and the Prolog knowledge base from the raw source:

```bash
npm run extract      # source → processed JSON (curated 78-record sample)
npm run prolog       # processed JSON → Prolog facts + rules
# or both at once:
npm run setup
```

### Use the full dataset (~240k records)
```bash
npm run extract:all
npm run prolog -- --all
```

This produces a ~50 MB Prolog knowledgebase. The persistent session handles it fine, but startup takes a few seconds longer.

---

## API Reference

### Functional (JavaScript) endpoints

| Method | Route                                                                   | Description                                  |
|--------|-------------------------------------------------------------------------|----------------------------------------------|
| GET    | `/api/vehicles`                                                         | All vehicles (paginated)                     |
| GET    | `/api/vehicles/filter-options`                                          | Available years, makes, cities + counts      |
| GET    | `/api/vehicles/filter?city=&year=&make=&threshold=`                     | Combined filters                             |
| GET    | `/api/vehicles/bev`                                                     | Battery Electric Vehicles only               |
| GET    | `/api/vehicles/average-range`                                           | Average electric range                       |
| GET    | `/api/vehicles/max-range`                                               | Vehicle with the highest range               |
| GET    | `/api/vehicles/count-bev`                                               | Count of BEVs                                |
| GET    | `/api/vehicles/count-phev`                                              | Count of PHEVs                               |
| GET    | `/api/vehicles/sort/range`                                              | Sorted by range (desc)                       |
| GET    | `/api/vehicles/sort/year`                                               | Sorted by model year (asc)                   |

All list endpoints support `?page=N` and `?all=true`.

### Declarative (Prolog) endpoints

These shell out to `swipl`, consult `data/prolog/ev_knowledge.pl`, and run the named rule. Same shape as the JS routes above.

| Method | Route                                          | Underlying rule           |
|--------|------------------------------------------------|---------------------------|
| GET    | `/api/prolog/range-above?threshold=200`        | `ev_range_above/5`        |
| GET    | `/api/prolog/by-make?make=tesla`               | `vehicles_by_make/5`      |
| GET    | `/api/prolog/all-bev`                          | `all_bev/4`               |
| GET    | `/api/prolog/in-city?city=seattle`             | `evs_in_city/4`           |

---

## Querying Prolog Directly

You can interact with the knowledge base outside the web app:

```bash
swipl data/prolog/ev_knowledge.pl
```

```prolog
?- ev_range_above(200, VIN, Make, Model, Range).
?- vehicles_by_make('tesla', VIN, Model, City, Year).
?- all_bev(VIN, Make, Model, Range).
?- evs_in_city('seattle', VIN, Make, Model).
```

Fact structure:
```prolog
vehicle(VIN, Make, Model, City, State, Year, EVType, ElectricRange).
% EVType ∈ { bev, phev }
```

---

## Functional Programming Concepts Demonstrated

The JavaScript engine in `src/core/vehicleService.js` showcases:

- **Pure functions** — no shared state, no I/O outside the repository layer.
- **Higher-order functions** — `filterByField`, `sortByField`, `countByEvType`, `paginate`.
- **Currying & partial application** — `filterByField('model_year')` produces `filterByModelYear`; `paginate(10)` produces `pageOf10`.
- **Function composition** — `applyVehicleFilters` reduces a list of filter functions over the dataset.
- **Immutability** — sorts copy the array (`[...vehicles]`), filters return new arrays.

The Prolog engine in `src/core/prologService.js` mirrors the same approach in JS-land:

- A **curried query builder** `queryProlog(goalBuilder)(rowMapper)(sanitiser)` produces all four exported query functions via partial application.
- Goal builders, row mappers, and input sanitisers are all **pure functions** — the only impure piece is `runSwipl`.

---

## Configuration

| Env var       | Default                   | Purpose                                  |
|---------------|---------------------------|------------------------------------------|
| `PORT`        | `3000`                    | Web server port                          |
| `SWIPL_BIN`   | `swipl` (from `PATH`)     | Path to the SWI-Prolog binary            |

---

## Troubleshooting

**`Port 3000 is already in use`** — set `$env:PORT` to another value and re-run `npm start`.

**`SWI-Prolog (swipl) is not installed or not on PATH`** — either install SWI-Prolog and add it to `PATH`, or set `SWIPL_BIN`. JS endpoints will keep working without it.

**`Processed dataset not found`** — run `npm run setup` to regenerate `data/processed/ev_data.json` and the Prolog KB from the source file.

**Prolog query times out** — by default the per-query timeout is 30 s and startup is 120 s. For the full dataset on a slow disk, you may need to wait a few extra seconds for the first query while the KB consults.

---

## AI Assistance

Claude Code (Anthropic) was used during development for assistance with refactoring, code review, debugging, and documentation. All architectural decisions, core logic, and the final implementation were authored and reviewed by the project owner.

---

## License / Use

This project was produced as coursework for **CT006-3-3-APLC – Advanced Programming Language Concepts**. It is shared publicly for educational and reference purposes only. Please do not submit any part of it as your own academic work.
