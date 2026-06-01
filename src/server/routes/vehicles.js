'use strict';

const express = require('express');

const { loadVehicles } = require('../../data/vehiclesRepository');
const {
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
} = require('../../core/vehicleService');

const router = express.Router();

const parsePage = (value) => {
  const page = Number.parseInt(value, 10);
  return Number.isNaN(page) || page < 1 ? 1 : page;
};

const countFieldValues = (field) => (vehicles) =>
  Object.fromEntries(
    vehicles.reduce((counts, vehicle) => (
      counts.set(vehicle[field], (counts.get(vehicle[field]) || 0) + 1)
    ), new Map())
  );

const buildResponse = (data, { showAll, page, meta = {} }) => ({
  ...meta,
  total: data.length,
  page: showAll ? 'all' : page,
  totalPages: Math.ceil(data.length / 10),
  data: showAll ? data : pageOf10(page)(data)
});

const getListOptions = (req) => ({
  page: parsePage(req.query.page),
  showAll: req.query.all === 'true'
});

const parseOptionalNumber = (value) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const getCombinedFilters = (query) => ({
  city: query.city ? String(query.city).trim() : undefined,
  make: query.make ? String(query.make).trim().toUpperCase() : undefined,
  modelYear: parseOptionalNumber(query.year),
  rangeThreshold: parseOptionalNumber(query.threshold)
});

const filterMetadata = (filters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined)
  );

const handleRequest = (handler) => (req, res, next) => {
  try {
    handler(req, res);
  } catch (error) {
    next(error);
  }
};

router.get('/', handleRequest((req, res) => {
  const options = getListOptions(req);
  const data = displayAllVehicles(loadVehicles());

  res.json(buildResponse(data, options));
}));

router.get('/filter-options', handleRequest((req, res) => {
  const vehicles = loadVehicles();
  const cityCounts = countFieldValues('city')(vehicles);
  const makeCounts = countFieldValues('make')(vehicles);
  const yearCounts = countFieldValues('model_year')(vehicles);

  const cities = Object.entries(cityCounts)
    .map(([value, count]) => ({ value, count }))
    .sort((left, right) => left.value.localeCompare(right.value));

  const makes = Object.entries(makeCounts)
    .map(([value, count]) => ({ value, count }))
    .sort((left, right) => left.value.localeCompare(right.value));

  const years = Object.entries(yearCounts)
    .map(([value, count]) => ({ value: Number(value), count }))
    .sort((left, right) => right.value - left.value);

  res.json({ cities, makes, years });
}));

router.get('/filter', handleRequest((req, res) => {
  const options = getListOptions(req);
  const filters = getCombinedFilters(req.query);
  const data = displayAllVehicles(applyVehicleFilters(filters)(loadVehicles()));

  res.json(buildResponse(data, {
    ...options,
    meta: { filter: filterMetadata(filters) }
  }));
}));

router.get('/bev', handleRequest((req, res) => {
  const options = getListOptions(req);
  const data = displayAllVehicles(findAllBEV(loadVehicles()));

  res.json(buildResponse(data, {
    ...options,
    meta: { filter: { evType: 'BEV' } }
  }));
}));

router.get('/average-range', handleRequest((req, res) => {
  const vehicles = loadVehicles();

  res.json({
    averageRange: averageElectricRange(vehicles),
    totalVehicles: vehicles.length
  });
}));

router.get('/max-range', handleRequest((req, res) => {
  const vehicles = loadVehicles();
  const bestVehicle = maxElectricRange(vehicles);

  res.json({
    vehicle: formatVehicle(bestVehicle),
    electricRange: bestVehicle.electric_range
  });
}));

router.get('/count-bev', handleRequest((req, res) => {
  res.json({
    count: countBEV(loadVehicles()),
    type: 'Battery Electric Vehicle (BEV)'
  });
}));

router.get('/count-phev', handleRequest((req, res) => {
  res.json({
    count: countPHEV(loadVehicles()),
    type: 'Plug-in Hybrid Electric Vehicle (PHEV)'
  });
}));

router.get('/sort/range', handleRequest((req, res) => {
  const options = getListOptions(req);
  const data = displayAllVehicles(sortByRange(loadVehicles()));

  res.json(buildResponse(data, {
    ...options,
    meta: { sortedBy: 'electric_range (highest to lowest)' }
  }));
}));

router.get('/sort/year', handleRequest((req, res) => {
  const options = getListOptions(req);
  const data = displayAllVehicles(sortByModelYear(loadVehicles()));

  res.json(buildResponse(data, {
    ...options,
    meta: { sortedBy: 'model_year (chronological)' }
  }));
}));

module.exports = router;
