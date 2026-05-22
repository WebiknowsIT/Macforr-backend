require('dotenv').config();

const app = require('./app');

const PORT = Number(process.env.PORT || 5000);

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${PORT} is already in use. Stop the other Node process, then run "npm start" again.`
    );
    process.exit(1);
  }

  console.error('Server failed to start:', err.message);
  process.exit(1);
});