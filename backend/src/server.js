import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './prisma/client.js';

const server = app.listen(env.PORT, () => {
  console.log(`API running at http://localhost:${env.PORT}/api  (${env.NODE_ENV})`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${env.PORT} is already in use. Stop the other process or change PORT in .env.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

async function shutdown(signal) {
  console.log(`\n${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));