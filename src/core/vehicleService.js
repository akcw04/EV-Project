'use strict';

const formatVehicle = (vehicle) => ({
  makeModel: `${vehicle.make} ${vehicle.model}`,
  cityState: `${vehicle.city}, ${vehicle.state}`,
  evType: vehicle.ev_type,
  electricRange: vehicle.electric_range,
  modelYear: vehicle.model_year
});

const displayAllVehicles = (vehicles) => vehicles.map(formatVehicle);

const filterByField = (field) => (value) => (vehicles) =>
  vehicles.filter((vehicle) => vehicle[field] === value);

const filterByModelYear = filterByField('model_year');
const filterByMake = filterByField('make');

const filterByTextField = (field) => (value) => (vehicles) =>
  vehicles.filter((vehicle) =>
    String(vehicle[field]).toLowerCase() === String(value).toLowerCase()
  );

const filterByCity = filterByTextField('city');

const filterByEvType = (typeKeyword) => (vehicles) =>
  vehicles.filter((vehicle) => vehicle.ev_type.includes(typeKeyword));

const findAllBEV = filterByEvType('BEV');

const filterByRangeThreshold = (threshold) => (vehicles) =>
  vehicles.filter((vehicle) => vehicle.electric_range > threshold);

const hasFilterValue = (value) =>
  value !== undefined && value !== null && String(value).trim() !== '';

const configuredFilterFns = (filters) => [
  { value: filters.modelYear, fn: filterByModelYear },
  { value: filters.make, fn: filterByMake },
  { value: filters.city, fn: filterByCity },
  { value: filters.rangeThreshold, fn: filterByRangeThreshold }
]
  .filter(({ value }) => hasFilterValue(value))
  .map(({ value, fn }) => fn(value));

const applyVehicleFilters = (filters) => (vehicles) =>
  configuredFilterFns(filters).reduce(
    (filteredVehicles, filterFn) => filterFn(filteredVehicles),
    vehicles
  );

const countByEvType = (typeKeyword) => (vehicles) =>
  vehicles.reduce(
    (count, vehicle) => (
      vehicle.ev_type.includes(typeKeyword) ? count + 1 : count
    ),
    0
  );

const countBEV = countByEvType('BEV');
const countPHEV = countByEvType('PHEV');

const sortByField = (field) => (order) => (vehicles) => {
  const copy = [...vehicles];

  return copy.sort((left, right) => (
    order === 'asc'
      ? left[field] - right[field]
      : right[field] - left[field]
  ));
};

const sortByRange = sortByField('electric_range')('desc');
const sortByModelYear = sortByField('model_year')('asc');

const paginate = (pageSize) => (pageNum) => (data) =>
  data.slice((pageNum - 1) * pageSize, pageNum * pageSize);

const pageOf10 = paginate(10);

const averageElectricRange = (vehicles) => {
  if (vehicles.length === 0) {
    return '0.00';
  }

  const total = vehicles.reduce(
    (sum, vehicle) => sum + vehicle.electric_range,
    0
  );

  return (total / vehicles.length).toFixed(2);
};

const maxElectricRange = (vehicles) =>
  vehicles.reduce(
    (best, vehicle) => (
      vehicle.electric_range > best.electric_range ? vehicle : best
    ),
    vehicles[0]
  );

module.exports = {
  applyVehicleFilters,
  averageElectricRange,
  countBEV,
  countPHEV,
  displayAllVehicles,
  findAllBEV,
  formatVehicle,
  maxElectricRange,
  pageOf10,
  sortByModelYear,
  sortByRange
};
