export const respondWithDataError = (res, error, operation, fallbackMessage) => {
  const status =
    error?.code === 11000
      ? 409
      : error?.name === "VersionError"
        ? 409
        : ["ValidationError", "CastError"].includes(error?.name)
          ? 400
          : 500;
  const message =
    error?.code === 11000
      ? "A conflicting record already exists"
      : error?.name === "VersionError"
        ? "The resource was changed by another request"
        : status === 400
          ? "Invalid data"
          : fallbackMessage;

  const rawErrorCode =
    typeof error?.code === "string" || typeof error?.code === "number"
      ? String(error.code)
      : undefined;
  const errorCode =
    rawErrorCode && /^[A-Z0-9_-]{1,40}$/i.test(rawErrorCode)
      ? rawErrorCode
      : undefined;

  console.error("Data operation failed", {
    operation,
    errorName:
      typeof error?.name === "string" ? error.name : "UnknownError",
    errorCode,
  });

  return res.status(status).json({
    success: false,
    message,
  });
};
