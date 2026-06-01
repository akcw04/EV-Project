'use strict';

const { spawn } = require('child_process');
const path = require('path');

const { prologOutputPath } = require('../config/paths');

const SWIPL_BIN = process.env.SWIPL_BIN || 'swipl';
const SENTINEL = '__PROLOG_END__';
const QUERY_TIMEOUT_MS = 30_000;
const STARTUP_TIMEOUT_MS = 120_000;

// ── Pure utility functions ─────────────────────────────────────────

const toPosix = (filePath) => filePath.replace(/\\/g, '/');

const escapeAtom = (value) => value.replace(/'/g, "\\'");

const sanitizeAtomInput = (value) => {
  const cleaned = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9 \-\.]/g, '')
    .trim();

  if (cleaned === '') {
    throw new Error('Invalid input value.');
  }

  return cleaned;
};

const sanitizeNonNegativeInt = (value) => {
  const parsed = Number.parseInt(value, 10);

  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error('Threshold must be a non-negative integer.');
  }

  return parsed;
};

// ── Persistent Prolog session ──────────────────────────────────────
// Starts swipl ONCE, consults the knowledge base, then keeps the
// process alive. Subsequent queries are sent over stdin to the
// query_server.pl read-eval-print loop. This makes the full 271k-fact
// dataset viable (consult happens once at startup, not per request).
//
// createSession : () → { query : String → Promise<String> }

const createSession = () => {
  let proc = null;
  let startupPromise = null;
  let queryChain = Promise.resolve();

  // collectUntilSentinel : Number → Promise<String>
  // Reads from the swipl stdout stream until the sentinel line appears.
  const collectUntilSentinel = (timeoutMs) => new Promise((resolve, reject) => {
    let buf = '';

    const timer = setTimeout(() => {
      if (proc) proc.stdout.removeListener('data', onData);
      reject(new Error(`Prolog operation timed out after ${timeoutMs} ms.`));
    }, timeoutMs);

    const onData = (chunk) => {
      buf += chunk.toString();
      const idx = buf.indexOf(SENTINEL);

      if (idx !== -1) {
        clearTimeout(timer);
        proc.stdout.removeListener('data', onData);
        resolve(buf.substring(0, idx));
      }
    };

    proc.stdout.on('data', onData); // Listens to Prolog's output
  });

  // launchProcess : () → Promise<void>
  // Spawns swipl, loads the KB and query_server.pl, then sends a
  // ping query to confirm the read-eval-print loop is running.
  const launchProcess = () => {
    if (startupPromise) return startupPromise;

    startupPromise = new Promise((resolve, reject) => {
      const kbPath = toPosix(prologOutputPath);
      const serverPath = toPosix(
        path.join(path.dirname(prologOutputPath), 'query_server.pl')
      );

      proc = spawn(SWIPL_BIN, ['-q', '-l', kbPath, '-l', serverPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      });

      proc.stderr.on('data', (chunk) => {
        const msg = chunk.toString().trim();
        if (msg) console.error('[swipl stderr]', msg);
      });

      proc.on('error', (err) => {
        proc = null;
        startupPromise = null;
        reject(
          err.code === 'ENOENT'
            ? new Error(
                'SWI-Prolog (swipl) is not installed or not on PATH. ' +
                'Install from https://www.swi-prolog.org or set SWIPL_BIN.'
              )
            : new Error(`Failed to start swipl: ${err.message}`)
        );
      });

      proc.on('exit', (code) => {
        proc = null;
        startupPromise = null;
        console.log(`[swipl] Process exited (code ${code}).`);
      });

      // Ping: send a trivial goal; query_server.pl will execute it
      // and print the sentinel, confirming the KB is loaded.
      proc.stdin.write('true.\n');

      collectUntilSentinel(STARTUP_TIMEOUT_MS)
        .then(() => {
          console.log('[swipl] Prolog session ready.');
          resolve();
        })
        .catch((err) => {
          if (proc) { proc.kill(); proc = null; }
          startupPromise = null;
          reject(err);
        });
    });

    return startupPromise;
  };

  // executeQuery : String → Promise<String>
  // Sends a single Prolog goal to the running session and collects
  // the stdout output until the sentinel line.
  const executeQuery = async (goalText) => {
    await launchProcess();

    if (!proc) {
      startupPromise = null;
      return executeQuery(goalText);
    }

    proc.stdin.write(goalText + '.\n');
    return collectUntilSentinel(QUERY_TIMEOUT_MS);
  };

  // query : String → Promise<String>
  // Public interface — serializes concurrent requests so stdout
  // from different goals never interleaves.
  const query = (goalText) => {
    const task = queryChain.then(() => executeQuery(goalText));
    queryChain = task.catch(() => {});

    return task;
  };

  return { query };
};

const session = createSession();

// runSwipl : String → Promise<String>
// Thin wrapper over the persistent session. The only impure function
// in this module — everything else is pure transformation.
const runSwipl = (goal) => session.query(goal);

// ── Pure transformation pipeline ────────────────────────────────────

// parsePipeRows : String → [[String]]
const parsePipeRows = (stdout) =>
  stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => line.split('|'));

// toTitleCase : String → String
const toTitleCase = (value) =>
  String(value)
    .split(' ')
    .map((word) => word.length === 0 ? word : word[0].toUpperCase() + word.slice(1))
    .join(' ');

// evTypeLabel : String → String
const evTypeLabel = (atom) =>
  atom === 'bev'
    ? 'Battery Electric Vehicle (BEV)'
    : 'Plug-in Hybrid Electric Vehicle (PHEV)';

// buildVehicleDisplay : {…} → DisplayObject   (pure)
const buildVehicleDisplay = ({ make, model, city, state, year, evType, range }) => ({
  makeModel: `${String(make).toUpperCase()} ${String(model).toUpperCase()}`,
  cityState: `${toTitleCase(city)}, ${String(state).toUpperCase()}`,
  modelYear: Number.parseInt(year, 10),
  evType: evTypeLabel(evType),
  electricRange: Number.parseInt(range, 10)
});

// ── Curried query builder (HOF + partial application) ──────────────
// queryProlog : (goalBuilder → rowMapper → sanitiser) → async (input → [DisplayObject])
//
// Partial application produces the 4 exported query functions.

const queryProlog = (goalBuilder) => (rowMapper) => (sanitiser) =>
  async (input) => {
    const clean = sanitiser(input);
    const rows = parsePipeRows(await runSwipl(goalBuilder(clean)));

    return rows.map(rowMapper);
  };

// ── Goal builders (pure) ───────────────────────────────────────────

const rangeAboveGoal = (threshold) =>
  `forall(` +
    `ev_range_above(${threshold}, VIN, Make, Model, Range),` +
    `(vehicle(VIN, _, _, City, State, Year, EVType, _),` +
    ` format("~w|~w|~w|~w|~w|~w|~w~n",` +
    `        [Make, Model, City, State, Year, EVType, Range])))`;

const byMakeGoal = (make) =>
  `forall(` +
    `vehicles_by_make('${make}', VIN, Model, City, Year),` +
    `(vehicle(VIN, _, _, _, State, _, EVType, Range),` +
    ` format("~w|~w|~w|~w|~w|~w|~w~n",` +
    `        ['${make}', Model, City, State, Year, EVType, Range])))`;

const allBevGoal = () =>
  `forall(` +
    `all_bev(VIN, Make, Model, Range),` +
    `(vehicle(VIN, _, _, City, State, Year, _, _),` +
    ` format("~w|~w|~w|~w|~w|~w~n",` +
    `        [Make, Model, City, State, Year, Range])))`;

const inCityGoal = (city) =>
  `forall(` +
    `evs_in_city('${city}', VIN, Make, Model),` +
    `(vehicle(VIN, _, _, _, State, Year, EVType, Range),` +
    ` format("~w|~w|~w|~w|~w|~w|~w~n",` +
    `        [Make, Model, '${city}', State, Year, EVType, Range])))`;

// ── Row mappers (pure) ─────────────────────────────────────────────

const mapFullRow = ([make, model, city, state, year, evType, range]) =>
  buildVehicleDisplay({ make, model, city, state, year, evType, range });

const mapBevRow = ([make, model, city, state, year, range]) =>
  buildVehicleDisplay({ make, model, city, state, year, evType: 'bev', range });

// ── Input sanitisers (pure) ────────────────────────────────────────

const sanitiseThreshold = (value) => sanitizeNonNegativeInt(value);

const sanitiseAtom = (value) => escapeAtom(sanitizeAtomInput(value));

const identity = (value) => value;

// ── Exported query functions via partial application ───────────────
//    queryProlog(goalBuilder)(rowMapper)(sanitiser) → async (input) → [DisplayObject]

const evRangeAbove   = queryProlog(rangeAboveGoal)(mapFullRow)(sanitiseThreshold);
const vehiclesByMake = queryProlog(byMakeGoal)(mapFullRow)(sanitiseAtom);
const allBev         = queryProlog(allBevGoal)(mapBevRow)(identity);
const evsInCity      = queryProlog(inCityGoal)(mapFullRow)(sanitiseAtom);

module.exports = {
  evRangeAbove,
  vehiclesByMake,
  allBev,
  evsInCity
};
