
const sanitizeValue = (value) => {
    if (Array.isArray(value)) {
        return value.map(sanitizeValue);
    }

    if (
        value === null ||
        typeof value !== "object" ||
        (
            Object.getPrototypeOf(value) !== Object.prototype &&
            Object.getPrototypeOf(value) !== null
        )
    ) {
        return value;
    }

    const sanitized = {};

    for (const key of Object.keys(value)) {
        // Remove MongoDB operators and unsafe property names.
        if (
            key.startsWith("$") ||
            key.includes(".") ||
            ["__proto__", "constructor", "prototype"].includes(key)
        ) {
            continue;
        }

        sanitized[key] = sanitizeValue(value[key]);
    }

    return sanitized;
};

const noSqlSanitizeMiddleware = (req, res, next) => {
    try {
        // Sanitize request body.
        if (req.body && typeof req.body === "object") {
            req.body = sanitizeValue(req.body);
        }

        // Sanitize query parameters.
        const sanitizedQuery = sanitizeValue(req.query);

        // Express 5 req.query is getter-only.
        Object.defineProperty(req, "query", {
            configurable: true,
            enumerable: true,
            writable: true,
            value: sanitizedQuery
        });

        // Sanitize route parameters.
        if (req.params && typeof req.params === "object") {
            req.params = sanitizeValue(req.params);
        }

        next();
    } catch (error) {
        next(error);
    }
};

module.exports = noSqlSanitizeMiddleware;
