import { logger } from '../utils/logger.js';

/**
 * Global error handler — catches uncaught errors in routes
 */
export function errorMiddleware(err, _req, res, _next) {
  logger.error('Unhandled error', {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
}

/**
 * 404 handler for unmatched routes
 */
export function notFoundMiddleware(_req, res) {
  res.status(404).json({ error: 'Route tidak ditemukan' });
}
