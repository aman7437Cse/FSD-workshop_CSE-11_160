import http from 'http';
import app from './src/app.js';
import { connectDatabase, disconnectDatabase } from './src/config/db.js';
import { env } from './src/config/env.js';
import { seedInitialData } from './src/seeds/seedData.js';
import { initSocketServer } from './src/utils/socketServer.js';

async function startServer() {
  await connectDatabase();

  if (env.USE_IN_MEMORY_DB) {
    await seedInitialData();
  }

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.log(`PeopleCore HRMS API + Socket.IO listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
