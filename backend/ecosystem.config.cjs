module.exports = {
  apps: [
    { name: 'so-api', script: 'src/server.js', env: { NODE_ENV: 'production' } },
    { name: 'so-worker', script: 'src/worker.js', env: { NODE_ENV: 'production' } },
  ],
};
