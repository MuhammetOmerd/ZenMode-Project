/**
 * Async route handler wrapper.
 * Catches errors thrown in async route handlers and forwards them
 * to Express error handling middleware, preventing unhandled rejections.
 */
export function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
