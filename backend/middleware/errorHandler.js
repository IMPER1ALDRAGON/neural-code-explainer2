/**
 * middleware/errorHandler.js — Global Error Handler
 *
 * Catches any unhandled errors from routes / services
 * and returns a consistent JSON error response.
 */

function errorHandler(err, _req, res, _next) {
    console.error('[ERROR]', err.message || err);

    const statusCode = err.statusCode || 500;
    const message    = err.message || 'Internal Server Error';

    res.status(statusCode).json({
        error: statusCode === 500 ? 'Internal Server Error' : 'Error',
        message: process.env.NODE_ENV === 'production'
            ? 'Something went wrong. Please try again.'
            : message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    });
}

module.exports = errorHandler;
