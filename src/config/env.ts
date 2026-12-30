const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'SESSION_COOKIE_SECRET'] as const;

export function validateEnv(env: Record<string, unknown>) {
  const missing = required.filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
  for (const key of ['JWT_ACCESS_SECRET', 'SESSION_COOKIE_SECRET']) if (String(env[key]).length < 32) throw new Error(`${key} must be at least 32 characters.`);
  for (const k of ['PORT', 'ACCESS_TOKEN_TTL_SECONDS', 'REFRESH_TOKEN_TTL_DAYS'])
    if (env[k] && !(Number(env[k]) > 0)) throw new Error(`${k} must be a positive number.`);
  return env;
}
