

export class NotFoundError extends Error {
  constructor(
    public message: string = "Not Found | Does Not Exist",
    public statusCode: 404 | 400 | 401 | 403 = 404,
  ) {
    super(message);
    this.statusCode = statusCode;
  }
}

