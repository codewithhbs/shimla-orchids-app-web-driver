import { ApiError } from '../utils/ApiError.js';

// validate({ body, params, query }) -> parsed data in req.valid
export const validate = (schemas) => (req, res, next) => {
  req.valid = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) throw new ApiError(422, 'Validation failed', result.error.flatten().fieldErrors);
    req.valid[part] = result.data;
  }
  next();
};
