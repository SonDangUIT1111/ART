/**
 * Neon's connection strings say sslmode=require. pg treats require (and
 * prefer, verify-ca) as verify-full today but warns that its next major
 * version will weaken them to libpq's meaning, which skips the certificate
 * check. Asking for verify-full keeps today's behaviour and silences the
 * warning. Other URLs (local Docker without SSL) are left alone.
 */
export function withVerifiedSsl(connectionString: string): string {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    return connectionString;
  }
  const mode = url.searchParams.get("sslmode");
  if (mode === "prefer" || mode === "require" || mode === "verify-ca") {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}
