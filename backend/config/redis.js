const redis = require('redis');

// Create a mock Redis client that mimics the real client's interface
// This will be used when Redis is not available
const createMockClient = () => {
  return {
    isOpen: false,
    isReady: false,
    connect: async () => {},
    on: (event, handler) => {
      if (event === 'error') {
        // Don't call the error handler for mock client
      }
    },
    get: async () => null,
    setEx: async () => {},
    quit: async () => {}
  };
};

// Try to create a real Redis client
let client;

try {
  client = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 5) {
          console.error('Redis: Max retries reached, giving up.');
          return new Error('Max retries reached');
        }
        return Math.min(retries * 100, 3000); // Retry every 100ms, max 3s
      },
    },
  });

  client.on('error', (err) => {
    console.error('Redis Client Error:', err.message);
  });

  client.on('connect', () => {
    console.log('Connected to Redis');
  });

  client.on('ready', () => {
    console.log('Redis client ready');
  });

  // Attempt to connect
  client.connect().catch((err) => {
    console.error('Failed to connect to Redis:', err.message);
    // Fall back to mock client if connection fails
    client = createMockClient();
  });
} catch (err) {
  console.error('Error creating Redis client:', err.message);
  // Fall back to mock client if creation fails
  client = createMockClient();
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  if (client && client.quit && typeof client.quit === 'function') {
    console.log('Shutting down Redis client');
    try {
      await client.quit();
    } catch (err) {
      console.error('Error shutting down Redis client:', err.message);
    }
  }
});

module.exports = client;