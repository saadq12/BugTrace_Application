import dns from "dns/promises";
import net from "net";

const MONGO_TCP_PORT = 27017;
const DNS_LOOKUP_TIMEOUT_MS = 10000;
const TCP_CONNECT_TIMEOUT_MS = 8000;

/**
 * Extracts only the hostname from a MongoDB connection URI.
 * Never returns credentials, username, password, or the full URI.
 */
const extractHostname = (mongoUrl) => {
  if (typeof mongoUrl !== "string" || mongoUrl.length === 0) return null;
  try {
    const url = new URL(mongoUrl);
    return url.hostname || null;
  } catch {
    return null;
  }
};

const isSrvUri = (mongoUrl) =>
  typeof mongoUrl === "string" && /^mongodb\+srv:/i.test(mongoUrl);

const resolveWithCode = async (resolver, ...args) => {
  try {
    const records = await resolver(...args);
    return { status: "ok", records, errorCode: null };
  } catch (error) {
    return {
      status: "failed",
      records: [],
      errorCode:
        typeof error?.code === "string" && error.code
          ? error.code
          : "UnknownError",
    };
  }
};

/**
 * Probes a single TCP port with a timeout. Resolves with a sanitized result:
 * status ("reachable" | "failed" | "timeout") and errorCode only.
 */
const tcpProbe = (host, port, timeoutMs) =>
  new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {}
      resolve({ host, port, status: "timeout", errorCode: "ETIMEDOUT" });
    }, timeoutMs);

    socket.once("connect", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.end();
      } catch {}
      resolve({ host, port, status: "reachable", errorCode: null });
    });

    socket.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        host,
        port,
        status: "failed",
        errorCode:
          typeof error?.code === "string" && error.code
            ? error.code
            : "UnknownError",
      });
    });

    socket.connect({ host, port });
  });

/**
 * Runs MongoDB Atlas connectivity diagnostics from the current runtime.
 * Returns only sanitized results: DNS status, resolved hosts, TCP status,
 * and error codes. Never includes the MongoDB URI, username, or password.
 */
export const runMongoDiagnostics = async (mongoUrl) => {
  const hostname = extractHostname(mongoUrl);
  const isSrv = isSrvUri(mongoUrl);

  const diagnostic = {
    timestamp: new Date().toISOString(),
    uriScheme: isSrv ? "mongodb+srv" : "mongodb",
    hostname,
    dns: {
      hostnameResolution: {
        status: "skipped",
        records: [],
        errorCode: null,
      },
      srv: { status: "skipped", records: [], errorCode: null },
      txt: { status: "skipped", records: [], errorCode: null },
    },
    tcp: { port: MONGO_TCP_PORT, results: [], anyReachable: false },
    errorCode: null,
  };

  if (!hostname) {
    diagnostic.errorCode = "InvalidMongoUri";
    return diagnostic;
  }

  // 1. Hostname (A/AAAA) resolution
  diagnostic.dns.hostnameResolution = await resolveWithCode(
    dns.lookup,
    hostname,
    { all: true }
  );

  // 2. MongoDB Atlas SRV discovery: _mongodb._tcp.<hostname>
  diagnostic.dns.srv = await resolveWithCode(
    dns.resolveSrv,
    `_mongodb._tcp.${hostname}`
  );

  // 3. TXT records (Atlas connection options; public DNS records only)
  diagnostic.dns.txt = await resolveWithCode(dns.resolveTxt, hostname);

  // Build TCP probe targets: SRV targets first, then A/AAAA addresses,
  // finally the raw hostname as a last resort.
  const tcpTargets = [];

  if (diagnostic.dns.srv.status === "ok") {
    for (const record of diagnostic.dns.srv.records) {
      if (record.name) {
        tcpTargets.push({
          host: record.name,
          port: Number(record.port) || MONGO_TCP_PORT,
        });
      }
    }
  }

  if (
    tcpTargets.length === 0 &&
    diagnostic.dns.hostnameResolution.status === "ok"
  ) {
    for (const address of diagnostic.dns.hostnameResolution.records || []) {
      if (address && address.address) {
        tcpTargets.push({ host: address.address, port: MONGO_TCP_PORT });
      }
    }
  }

  if (tcpTargets.length === 0) {
    tcpTargets.push({ host: hostname, port: MONGO_TCP_PORT });
  }

  // Deduplicate targets
  const seen = new Set();
  const uniqueTargets = [];
  for (const target of tcpTargets) {
    const key = `${target.host}:${target.port}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueTargets.push(target);
    }
  }

  diagnostic.tcp.results = await Promise.all(
    uniqueTargets.map(({ host, port }) =>
      tcpProbe(host, port, TCP_CONNECT_TIMEOUT_MS)
    )
  );
  diagnostic.tcp.anyReachable = diagnostic.tcp.results.some(
    (result) => result.status === "reachable"
  );

  if (!diagnostic.tcp.anyReachable) {
    const codes = [
      ...new Set(
        diagnostic.tcp.results
          .map((result) => result.errorCode)
          .filter(Boolean)
      ),
    ];
    diagnostic.errorCode = codes.length > 0 ? codes[0] : "NoReachableHost";
  }

  return diagnostic;
};
