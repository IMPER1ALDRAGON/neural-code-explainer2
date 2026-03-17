/**
 * middleware/validate.js — Input Validation Middleware
 *
 * Returns a middleware function that validates request bodies
 * for each API endpoint.
 */

function validate(endpoint) {
    return (req, res, next) => {
        const { body } = req;

        switch (endpoint) {
            case 'chat': {
                if (!body.message || typeof body.message !== 'string' || !body.message.trim()) {
                    return res.status(400).json({
                        error: 'Bad Request',
                        message: 'The "message" field is required and must be a non-empty string.'
                    });
                }
                break;
            }

            case 'predict':
            case 'analyze': {
                if (!body.code || typeof body.code !== 'string' || !body.code.trim()) {
                    return res.status(400).json({
                        error: 'Bad Request',
                        message: 'The "code" field is required and must be a non-empty string.'
                    });
                }
                // Optional: limit payload size
                if (body.code.length > 10000) {
                    return res.status(413).json({
                        error: 'Payload Too Large',
                        message: 'Code snippet must be under 10,000 characters.'
                    });
                }
                break;
            }

            default:
                break;
        }

        next();
    };
}

module.exports = { validate };
