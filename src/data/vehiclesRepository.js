'use strict';

const fs = require('fs');

const { processedDataPath } = require('../config/paths');

const loadVehicles = () => {
  if (!fs.existsSync(processedDataPath)) {
    throw new Error(
      `Processed dataset not found at ${processedDataPath}. Run "npm run extract".`
    );
  }

  return JSON.parse(fs.readFileSync(processedDataPath, 'utf8'));
};

module.exports = {
  loadVehicles
};
