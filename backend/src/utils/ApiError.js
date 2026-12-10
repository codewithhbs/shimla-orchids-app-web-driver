export class ApiError extends Error {
  // code: machine readable reason for clients (e.g. MAINTENANCE)
  constructor(status, message, details, code) {
    super(message);
    this.status = status;
    this.details = details;
    if (code) this.errorCode = code;
  }
}
