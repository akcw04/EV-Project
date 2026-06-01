'use strict';

const { createApp } = require('./createApp');
const { processedDataPath, projectRoot } = require('../config/paths');

const port = Number.parseInt(process.env.PORT, 10) || 3000;
const app = createApp();

const printBanner = () => {
  console.log('');
  console.log('========================================');
  console.log('EV Dashboard');
  console.log(`URL     : http://localhost:${port}`);
  console.log(`PID     : ${process.pid}`);
  console.log(`Project : ${projectRoot}`);
  console.log(`Data    : ${processedDataPath}`);
  console.log('Press Ctrl+C to stop.');
  console.log('========================================');
  console.log('');
};

const handleListenError = (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error('');
    console.error(`[Startup Error] Port ${port} is already in use.`);
    console.error('Another process is already listening on that port.');
    console.error('This project does not auto-run by itself.');
    console.error('Start it on a different port or stop the existing process.');
    console.error('');
    console.error('PowerShell example:');
    console.error(`  $env:PORT=${port + 1}`);
    console.error('  npm start');
    console.error('');
    process.exit(1);
    return;
  }

  console.error('');
  console.error('[Startup Error] Failed to start the server.');
  console.error(error.message);
  console.error('');
  process.exit(1);
};

const server = app.listen(port);

server.once('listening', printBanner);
server.once('error', handleListenError);
