const sensitiveEnvironmentVariable =
  /(?:PASSWORD|TOKEN|SECRET|API.?KEY|PRIVATE.?KEY|MONGO.*URL|DATABASE.?URL|CREDENTIAL)/i;

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const addSecretVariants = (secrets, value) => {
  if (typeof value !== "string" || value.length === 0) return;

  secrets.add(value);
  secrets.add(encodeURIComponent(value.toWellFormed()));
  secrets.add(Buffer.from(value).toString("base64"));
  secrets.add(Buffer.from(value).toString("base64url"));
};

export const redactSensitiveValues = (value, additionalSecrets = []) => {
  let sanitized = value;
  const secrets = new Set();
  for (const [name, secret] of Object.entries(process.env)) {
    if (sensitiveEnvironmentVariable.test(name)) {
      addSecretVariants(secrets, secret);
    }
  }
  for (const secret of additionalSecrets) {
    addSecretVariants(secrets, secret);
  }

  const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
  const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;
  if (cloudinaryApiKey && cloudinaryApiSecret) {
    addSecretVariants(
      secrets,
      Buffer.from(`${cloudinaryApiKey}:${cloudinaryApiSecret}`).toString(
        "base64",
      ),
    );
  }

  for (const secret of [...secrets].sort(
    (left, right) => right.length - left.length,
  )) {
    sanitized = sanitized.replace(
      new RegExp(escapeRegExp(secret), "g"),
      "[REDACTED]",
    );
  }

  return sanitized
    .replace(/\bmongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, "mongodb://[REDACTED]")
    .replace(
      /\b(https?:\/\/[^/\s:@]+):[^@/\s]+@/gi,
      "$1:[REDACTED]@",
    )
    .replace(
      /\b(password|access[_-]?token|refresh[_-]?token|token|secret|api[_-]?key)\b\s*[:=]\s*(['"]?)[^\s,'";}]+/gi,
      "$1=[REDACTED]",
    )
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\bBasic\s+[A-Za-z0-9+/=_-]+/gi, "Basic [REDACTED]")
    .replace(
      /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+=*\b/g,
      "[REDACTED_JWT]",
    );
};

export const logSafeError = (
  error,
  {
    stage = "request_pipeline",
    path,
    method,
    redactValues = [],
  } = {},
) => {
  const name =
    typeof error?.name === "string" && error.name
      ? error.name
      : "Error";
  const message =
    typeof error?.message === "string"
      ? error.message
      : String(error);
  const stack =
    typeof error?.stack === "string"
      ? error.stack
      : `${name}: ${message}`;

  console.error("BugTrace request failure", {
    stage,
    name: redactSensitiveValues(name, redactValues),
    message: redactSensitiveValues(message, redactValues),
    stack: redactSensitiveValues(stack, redactValues),
    ...(typeof error?.code === "string" ||
    typeof error?.code === "number"
      ? { code: redactSensitiveValues(String(error.code), redactValues) }
      : {}),
    ...(path ? { path: redactSensitiveValues(path, redactValues) } : {}),
    ...(method ? { method: redactSensitiveValues(method, redactValues) } : {}),
  });
};
