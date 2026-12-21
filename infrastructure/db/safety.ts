const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const PRODUCTION_ENVIRONMENTS = new Set(["production", "prod"]);

type Env = Record<string, string | undefined>;

/**
 * Fails closed before any command that changes a database. A target is allowed
 * only when it is a verifiable loopback database outside a production
 * environment, or when the operator names the exact target in
 * `CONFIRM_DATABASE_OPERATION` as `<host>/<database>`.
 */
export function assertDatabaseTargetAuthorized(
  url: string | undefined,
  operation: string,
  env: Env = process.env,
): void {
  if (!url) throw new Error(`${operation}: DATABASE_URL is not set.`);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`${operation}: DATABASE_URL is not a valid URL; target cannot be verified.`);
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    throw new Error(`${operation}: DATABASE_URL is not a PostgreSQL URL; target cannot be verified.`);
  }

  const host = parsed.hostname.toLowerCase();
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (!host || !database) {
    throw new Error(`${operation}: DATABASE_URL has no host or database; target cannot be verified.`);
  }

  const environment = [env.DEVIZO_ENV, env.NODE_ENV, env.VERCEL_ENV]
    .map((value) => value?.toLowerCase())
    .find((value) => value && PRODUCTION_ENVIRONMENTS.has(value));
  const target = `${host}/${database}`;

  if (LOOPBACK_HOSTS.has(host) && !environment) return;
  if (env.CONFIRM_DATABASE_OPERATION === target) return;

  throw new Error(
    `${operation} refused for ${target}${environment ? ` (${environment} environment)` : ""}: ` +
      `the target is not a local non-production database. ` +
      `Set CONFIRM_DATABASE_OPERATION=${target} only with explicit authorization.`,
  );
}
