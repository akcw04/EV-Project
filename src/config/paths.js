'use strict';

const path = require('path');

const projectRoot = path.resolve(__dirname, '..', '..');
const fromRoot = (...segments) => path.join(projectRoot, ...segments);

const sourceDataDir = fromRoot('data', 'source');
const processedDataDir = fromRoot('data', 'processed');
const prologDir = fromRoot('data', 'prolog');

module.exports = {
  projectRoot,
  publicDir: fromRoot('public'),
  sourceDataPath: path.join(
    sourceDataDir,
    'Electric_Vehicle_Population_Data.json'
  ),
  processedDataDir,
  processedDataPath: path.join(processedDataDir, 'ev_data.json'),
  prologDir,
  prologOutputPath: path.join(prologDir, 'ev_knowledge.pl')
};
