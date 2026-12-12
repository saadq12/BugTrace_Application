export const validateEnvironment = ({
  nodeEnv = process.env.NODE_ENV,
} = {}) => {
  const missing = [];
  const invalid = [];

  if (!process.env.MONGO_DB_URL) {
    missing.push("MONGO_DB_URL");
  } else {
    try {
      const mongoUrl = new URL(process.env.MONGO_DB_URL);
      if (
        !/^mongodb(?:\+srv)?:$/.test(mongoUrl.protocol) ||
        !mongoUrl.hostname
      ) {
        invalid.push("MONGO_DB_URL");
      }
    } catch {
      invalid.push("MONGO_DB_URL");
    }
  }

  if (!process.env.JWT_SECRET) {
    missing.push("JWT_SECRET");
  } else if (
    !process.env.JWT_SECRET.trim() ||
    process.env.JWT_SECRET.length < 32
  ) {
    invalid.push("JWT_SECRET");
  }

  for (const name of [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ]) {
    if (!process.env[name]?.trim()) {
      missing.push(name);
    }
  }

  const isProduction = nodeEnv === "production";
  if (isProduction && !process.env.CORS_ORIGINS) {
    missing.push("CORS_ORIGINS");
  }

  if (isProduction &&
      !process.env.CRON_SECRET &&
      !process.env.CLEANUP_SCHEDULE_SECRET) {
    missing.push("CRON_SECRET or CLEANUP_SCHEDULE_SECRET");
  }

  if (process.env.CORS_ORIGINS) {
    const originPattern = isProduction
      ? /^https:\/\/[^/\s]+$/
      : /^https?:\/\/[^/\s]+$/;

    if (
      process.env.CORS_ORIGINS
        .split(",")
        .some((origin) => !originPattern.test(origin.trim()))
    ) {
      invalid.push("CORS_ORIGINS");
    }
  }

  if (process.env.API_PUBLIC_URL) {
    const apiUrlPattern = isProduction
      ? /^https:\/\/[^/\s]+$/
      : /^https?:\/\/[^/\s]+$/;
    if (!apiUrlPattern.test(process.env.API_PUBLIC_URL.trim())) {
      invalid.push("API_PUBLIC_URL");
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }

  if (invalid.length > 0) {
    throw new Error(
      `Invalid environment variables: ${invalid.join(", ")}`,
    );
  }
};
