'use strict';

const express = require('express');

const { publicDir } = require('../config/paths');
const vehiclesRouter = require('./routes/vehicles');
const prologRouter = require('./routes/prolog');

const createApp = () => {
  const app = express();

  app.use(express.static(publicDir));
  app.use('/api/vehicles', vehiclesRouter);
  app.use('/api/prolog', prologRouter);

  app.use((error, req, res, next) => {
    console.error(error.stack || error.message);
    res.status(500).json({ error: error.message });
  });

  return app;
};

module.exports = {
  createApp
};
