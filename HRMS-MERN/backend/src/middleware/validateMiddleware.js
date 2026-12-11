import { ApiError } from '../utils/ApiError.js';

export function validateRequest(schemas) {
  return (req, _res, next) => {
    try {
      req.validated = {};

      if (schemas.body) {
        req.body = schemas.body.parse(req.body ?? {});
        req.validated.body = req.body;
      }

      if (schemas.query) {
        req.validated.query = schemas.query.parse(req.query ?? {});
      }

      if (schemas.params) {
        req.validated.params = schemas.params.parse(req.params ?? {});
      }

      next();
    } catch (err) {
      if (err?.issues) {
        const errors = err.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        }));
        return next(new ApiError(422, 'Validation failed', 'VALIDATION_ERROR', errors));
      }
      return next(err);
    }
  };
}

