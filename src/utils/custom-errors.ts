

export class NotFoundError extends Error {
  constructor(
    public message: string = "Not Found | Does Not Exist",
    public statusCode: 404 | 400 | 401 | 403 = 404,
  ) {
    super(message);
    this.statusCode = statusCode;
  }
}

export class BadRequestError extends Error {
  constructor(
    public message: string = "Bad Request | Check Request CareFully",
    public statusCode: 404 | 400 | 401 | 403 = 400,
  ) {
    super(message);
    this.statusCode = statusCode;
  }
}

