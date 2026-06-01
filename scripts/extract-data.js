'use strict';

const fs = require('fs');

const {
  processedDataDir,
  processedDataPath,
  sourceDataPath
} = require('../src/config/paths');

const hasFlag = (flag) => (argv) => argv.includes(flag);
const isFullMode = hasFlag('--all')(process.argv.slice(2));

const mapRecord = (record) => ({
  vin: record['VIN (1-10)'],
  county: record.County,
  city: record.City,
  state: record.State,
  postal_code: record['Postal Code'],
  model_year: record['Model Year'],
  make: record.Make,
  model: record.Model,
  ev_type: record['Electric Vehicle Type'],
  electric_range: record['Electric Range'],
  legislative_district: record['Legislative District'],
  electric_utility: record['Electric Utility']
});

// groupBy : (a → String) → [a] → { String: [a] }
// Curried higher-order function using reduce. The accumulator is locally
// scoped — the function is referentially transparent from the caller's
// perspective (same input always produces the same grouped output, no
// external side effects). This is the standard JS-FP groupBy pattern
// used by libraries like Ramda and Lodash.
const groupBy = (keyFn) => (items) =>
  items.reduce((groups, item) => {
    const key = keyFn(item);
    (groups[key] = groups[key] || []).push(item);

    return groups;
  }, {});

const pickDiverse = (count) => (items) => {
  if (items.length === 0) {
    return [];
  }

  if (items.length <= count) {
    return items;
  }

  const sorted = [...items].sort(
    (left, right) => left['Model Year'] - right['Model Year']
  );
  const step = (sorted.length - 1) / (count - 1);

  return Array.from(
    { length: count },
    (_, index) => sorted[Math.round(index * step)]
  );
};

const targets = [
  { make: 'TESLA', type: 'Battery Electric Vehicle (BEV)', count: 10 },
  { make: 'NISSAN', type: 'Battery Electric Vehicle (BEV)', count: 6 },
  { make: 'CHEVROLET', type: 'Battery Electric Vehicle (BEV)', count: 5 },
  { make: 'FORD', type: 'Battery Electric Vehicle (BEV)', count: 4 },
  { make: 'BMW', type: 'Battery Electric Vehicle (BEV)', count: 3 },
  { make: 'KIA', type: 'Battery Electric Vehicle (BEV)', count: 3 },
  { make: 'HYUNDAI', type: 'Battery Electric Vehicle (BEV)', count: 3 },
  { make: 'VOLKSWAGEN', type: 'Battery Electric Vehicle (BEV)', count: 3 },
  { make: 'RIVIAN', type: 'Battery Electric Vehicle (BEV)', count: 3 },
  { make: 'AUDI', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'VOLVO', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'POLESTAR', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'CADILLAC', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'FIAT', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'MAZDA', type: 'Battery Electric Vehicle (BEV)', count: 2 },
  { make: 'BMW', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 5 },
  { make: 'KIA', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 4 },
  { make: 'JEEP', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 4 },
  { make: 'FORD', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 3 },
  { make: 'CHRYSLER', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 3 },
  { make: 'HYUNDAI', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 3 },
  { make: 'MITSUBISHI', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 2 },
  { make: 'VOLVO', type: 'Plug-in Hybrid Electric Vehicle (PHEV)', count: 2 }
];

if (!fs.existsSync(sourceDataPath)) {
  throw new Error(`Source dataset not found: ${sourceDataPath}`);
}

console.log(`Reading source data (${isFullMode ? 'FULL' : 'SAMPLED'} mode)...`);
const raw = JSON.parse(fs.readFileSync(sourceDataPath, 'utf8'));
console.log(`Loaded ${raw.length} source records.`);

const selectRecords = (records) =>
  isFullMode
    ? records
    : targets.flatMap(({ make, type, count }) =>
        pickDiverse(count)(
          groupBy(
            (record) => `${record.Make}___${record['Electric Vehicle Type']}`
          )(records)[`${make}___${type}`] || []
        )
      );

const result = selectRecords(raw).map(mapRecord);

fs.mkdirSync(processedDataDir, { recursive: true });
fs.writeFileSync(processedDataPath, JSON.stringify(result, null, 2));

console.log(
  `Saved ${result.length} records to ${processedDataPath}` +
    (isFullMode ? ' (full dataset).' : '.')
);
