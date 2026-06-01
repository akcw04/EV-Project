'use strict';

const fs = require('fs');

const {
  processedDataPath,
  prologDir,
  prologOutputPath
} = require('../src/config/paths');

const isFullMode = process.argv.slice(2).includes('--all');

const toPrologAtom = (value) =>
  `'${String(value).toLowerCase().replace(/'/g, "\\'")}'`;

// safeInt : any → Number
// Coerces null, undefined, NaN, or non-numeric values to 0 so the
// resulting Prolog fact always contains a proper integer.
const safeInt = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
};

const evTypeAtom = (evType) => (
  String(evType || '').includes('BEV') ? 'bev' : 'phev'
);

const toFact = (vehicle) => [
  'vehicle(',
  `  ${toPrologAtom(vehicle.vin)},`,
  `  ${toPrologAtom(vehicle.make)},`,
  `  ${toPrologAtom(vehicle.model)},`,
  `  ${toPrologAtom(vehicle.city)},`,
  `  ${toPrologAtom(vehicle.state)},`,
  `  ${safeInt(vehicle.model_year)},`,
  `  ${evTypeAtom(vehicle.ev_type)},`,
  `  ${safeInt(vehicle.electric_range)}`,
  ').'
].join('\n');

const rules = `
%% ============================================================
%% RULES
%% ============================================================

ev_range_above(Threshold, VIN, Make, Model, Range) :-
    vehicle(VIN, Make, Model, _, _, _, _, Range),
    Range > Threshold.

vehicles_by_make(Make, VIN, Model, City, Year) :-
    vehicle(VIN, Make, Model, City, _, Year, _, _).

all_bev(VIN, Make, Model, Range) :-
    vehicle(VIN, Make, Model, _, _, _, bev, Range).

evs_in_city(City, VIN, Make, Model) :-
    vehicle(VIN, Make, Model, City, _, _, _, _).
`;

if (!fs.existsSync(processedDataPath)) {
  throw new Error(`Processed data not found: ${processedDataPath}`);
}

const vehicles = JSON.parse(fs.readFileSync(processedDataPath, 'utf8'));

if (vehicles.length > 10000 && !isFullMode) {
  console.warn(
    `Note: generating ${vehicles.length} Prolog facts. ` +
    `Pass --all to silence this warning.`
  );
}

const factsBlock = vehicles.map(toFact).join('\n\n');

const content = [
  '%% Electric Vehicle Knowledgebase',
  '%% Auto-generated from data/processed/ev_data.json',
  '%% Fact structure:',
  '%%   vehicle(VIN, Make, Model, City, State, Year, EVType, ElectricRange)',
  '%%',
  '%% EVType values:',
  '%%   bev  -> Battery Electric Vehicle',
  '%%   phev -> Plug-in Hybrid Electric Vehicle',
  '',
  '%% ============================================================',
  '%% FACTS',
  '%% ============================================================',
  '',
  factsBlock,
  rules
].join('\n');

fs.mkdirSync(prologDir, { recursive: true });
fs.writeFileSync(prologOutputPath, content, 'utf8');

console.log(`Generated ${prologOutputPath}`);
