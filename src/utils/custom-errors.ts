type AppErrorStatusCode = 400 | 401 | 403 | 404 | 413 | 503 | 507;

export abstract class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: AppErrorStatusCode,
    public errorCode: string,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export class NotFoundError extends AppError {
  constructor(
    public message: string = "Not Found | Does Not Exist",
    public statusCode: 404 = 404,
    public errorCode: string = "NOT_FOUND",
  ) {
    super(message, statusCode, errorCode);
  }
}

export class BodyLimitError extends AppError {
  constructor (
    public message: string = "Body Size Limit Exceed than 128MiB",
    public statusCode: 413 = 413,
    public errorCode: string = "BODY_LIMIT_EXCEED",
  ) {
    super(message, statusCode, errorCode)
  }
}
export class BadRequestError extends AppError {
  constructor(
    public message: string = "Bad Request | Check Request CareFully",
    public statusCode: 400 = 400,
    public errorCode: string = "BAD_REQUEST",
  ) {
    super(message, statusCode, errorCode);
  }
}
export class UserQuotaExceededError extends AppError {
  constructor(
    public message: string = "User Quota Exceeded | Free Up Space Or Upgrade Plan",
    public statusCode: 507 = 507,
    public errorCode: string = "USER_QUOTA_EXCEEDED",
  ) {
    super(message, statusCode, errorCode);
  }
}

export class GlobalStorageFullError extends AppError {
  constructor(
    public message: string = "Global Storage Full | Try Again Later",
    public statusCode: 503 = 503,
    public errorCode: string = "GLOBAL_STORAGE_FULL",
  ) {
    super(message, statusCode, errorCode);
  }
}
