#!/usr/bin/env node

/**
 * Server Entrypoint
 * Chooses between jwtServer.js (default) or server.js based on SERVER_MODE environment variable
 */

const serverMode = process.env.SERVER_MODE || 'jwt';

console.log(`🚀 Starting server in ${serverMode} mode...`);

if (serverMode === 'redis' || serverMode === 'server') {
  console.log('📡 Using Redis-based session server');
  require('./server.js');
} else {
  console.log('🔐 Using JWT-based stateless server');
  require('./jwtServer.js');
}
