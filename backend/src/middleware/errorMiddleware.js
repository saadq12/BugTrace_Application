export const errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV !== "test") {
    const diagnostic = {
      name: err.name,
      code: err.code,
      statusCode: err.statusCode || err.status,
      path: req.path,
      method: req.method,
    };
    console.error(diagnostic);
  }

  let statusCode = err.statusCode || err.status || 500;

  if (err.type === "entity.too.large") {
    statusCode = 413;
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
  }

  if (err.name === "CastError") {
    statusCode = 400;
  }

  if (err.name === "ValidationError") {
    statusCode = 400;
  }

  if (err.code === 11000) {
    statusCode = 409;
  }

  if (err.message === "Unsupported file type") {
    statusCode = 415;
  }

  if (err.code === "LIMIT_FILE_SIZE") {
    statusCode = 413;
  }

  if (err.code === "LIMIT_FILE_COUNT") {
    statusCode = 400;
  }

  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    statusCode = 400;
  }

  if (err.message === "Origin is not allowed by CORS") {
    statusCode = 403;
  }

  const clientMessages = {
    400: "Invalid request",
    401: "Unauthorized",
    403: "Origin is not allowed",
    404: "Resource not found",
    405: "Method not allowed",
    408: "Request timed out",
    409: "Duplicate resource",
    413: "Request body is too large",
    414: "Request URL is too long",
    415: "Unsupported file type",
    422: "Invalid request",
    429: "Too many requests",
  };

  if (!Object.hasOwn(clientMessages, statusCode)) {
    statusCode = 500;
  }

  const message =
    statusCode === 500
      ? "Internal server error"
      : clientMessages[statusCode];

  res.status(statusCode).json({
    success: false,
    message,
  });
};