// ANSI color codes for terminal output
const colors = {
    reset: '\x1b[0m',
    dim: '\x1b[2m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    cyan: '\x1b[36m',
    magenta: '\x1b[35m',
    white: '\x1b[37m',
};

function getMethodColor(method) {
    switch (method) {
        case 'GET': return colors.green;
        case 'POST': return colors.cyan;
        case 'PUT': return colors.yellow;
        case 'PATCH': return colors.magenta;
        case 'DELETE': return colors.red;
        default: return colors.white;
    }
}

function getStatusColor(code) {
    if (code >= 500) return colors.red;
    if (code >= 400) return colors.yellow;
    if (code >= 300) return colors.cyan;
    return colors.green;
}

function formatDuration(ms) {
    if (ms < 1) return '<1ms';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * HTTP request logger middleware.
 * Logs: timestamp, method, path, status code, response time.
 */
export function requestLogger(req, res, next) {
    const start = process.hrtime.bigint();

    // Hook into response finish event
    res.on('finish', () => {
        const duration = Number(process.hrtime.bigint() - start) / 1_000_000; // nanoseconds to ms
        const status = res.statusCode;
        const method = req.method;
        const path = req.originalUrl || req.url;
        const timestamp = new Date().toISOString();

        const methodCol = getMethodColor(method);
        const statusCol = getStatusColor(status);
        const durationStr = formatDuration(duration);

        // Format: 2026-03-04T00:00:00.000Z  GET    /api/tasks  200  4ms
        const line = [
            `${colors.dim}${timestamp}${colors.reset}`,
            `${methodCol}${method.padEnd(7)}${colors.reset}`,
            `${path}`,
            `${statusCol}${status}${colors.reset}`,
            `${colors.dim}${durationStr}${colors.reset}`,
        ].join('  ');

        console.log(line);
    });

    next();
}

/**
 * Startup banner for the server.
 */
export function logStartupBanner(port, env) {
    console.log('');
    console.log(`${colors.cyan}╔══════════════════════════════════════╗${colors.reset}`);
    console.log(`${colors.cyan}║${colors.reset}  🚀 ${colors.white}TeamAI Hub API Server${colors.reset}            ${colors.cyan}║${colors.reset}`);
    console.log(`${colors.cyan}╠══════════════════════════════════════╣${colors.reset}`);
    console.log(`${colors.cyan}║${colors.reset}  Port:        ${colors.green}${String(port).padEnd(22)}${colors.reset}${colors.cyan}║${colors.reset}`);
    console.log(`${colors.cyan}║${colors.reset}  Environment: ${colors.yellow}${String(env).padEnd(22)}${colors.reset}${colors.cyan}║${colors.reset}`);
    console.log(`${colors.cyan}║${colors.reset}  URL:         ${colors.green}${'http://localhost:' + port}${' '.repeat(Math.max(0, 22 - ('http://localhost:' + port).length))}${colors.reset}${colors.cyan}║${colors.reset}`);
    console.log(`${colors.cyan}╚══════════════════════════════════════╝${colors.reset}`);
    console.log('');
}
