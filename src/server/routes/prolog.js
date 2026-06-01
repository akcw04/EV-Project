'use strict';

const express = require('express');

const {
  allBev,
  evRangeAbove,
  evsInCity,
  vehiclesByMake
} = require('../../core/prologService');

const router = express.Router();

const handleAsync = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res)).catch(next);
};

const requireParam = (value, name) => {
  if (value === undefined || value === null || String(value).trim() === '') {
    const error = new Error(`Missing required query parameter: ${name}`);
    error.status = 400;
    throw error;
  }

  return value;
};

router.get('/range-above', handleAsync(async (req, res) => {
  const threshold = requireParam(req.query.threshold, 'threshold');
  const data = await evRangeAbove(threshold);

  res.json({
    engine: 'prolog',
    rule: 'ev_range_above/5',
    threshold: Number(threshold),
    total: data.length,
    data
  });
}));

router.get('/by-make', handleAsync(async (req, res) => {
  const make = requireParam(req.query.make, 'make');
  const data = await vehiclesByMake(make);

  res.json({
    engine: 'prolog',
    rule: 'vehicles_by_make/5',
    make: String(make).toUpperCase(),
    total: data.length,
    data
  });
}));

router.get('/all-bev', handleAsync(async (req, res) => {
  const data = await allBev();

  res.json({
    engine: 'prolog',
    rule: 'all_bev/4',
    total: data.length,
    data
  });
}));

router.get('/in-city', handleAsync(async (req, res) => {
  const city = requireParam(req.query.city, 'city');
  const data = await evsInCity(city);

  res.json({
    engine: 'prolog',
    rule: 'evs_in_city/4',
    city: String(city),
    total: data.length,
    data
  });
}));

router.use((error, req, res, next) => {
  const status = error.status || 500;

  res.status(status).json({
    engine: 'prolog',
    error: error.message
  });
});

module.exports = router;
