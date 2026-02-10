export function sendJson(res, status, data) {
  return res.status(status).json(data);
}

export function ok(res, data) {
  return sendJson(res, 200, data);
}

export function badRequest(res, message) {
  return sendJson(res, 400, { error: message });
}

export function unauthorized(res, message = "Unauthorized") {
  return sendJson(res, 401, { error: message });
}

export function forbidden(res, message = "Forbidden") {
  return sendJson(res, 403, { error: message });
}

export function notFound(res, message = "Not found") {
  return sendJson(res, 404, { error: message });
}

export function serverError(res, message = "An error occurred. Please try again later.") {
  return sendJson(res, 500, { error: message });
}
