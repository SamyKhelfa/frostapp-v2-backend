const REQUIRED_IN_PRODUCTION = [
  'DATABASE_URL',
  'JWT_SECRET',
  'APP_WEB_URL',
  'CORS_ORIGINS',
  'BREVO_API_KEY',
  'BREVO_SENDER_EMAIL',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

const JWT_SECRET_MIN_LENGTH = 32;

/** Refuse de démarrer en production avec une configuration incomplète. */
export function validateEnv(env: Record<string, unknown>) {
  if (env.NODE_ENV !== 'production') return env;

  const problems = REQUIRED_IN_PRODUCTION.filter((name) => !env[name]).map(
    (name) => `${name} est manquant`,
  );

  const secret = String(env.JWT_SECRET ?? '');
  if (secret && secret.length < JWT_SECRET_MIN_LENGTH) {
    problems.push(
      `JWT_SECRET doit faire au moins ${JWT_SECRET_MIN_LENGTH} caractères`,
    );
  }

  const webUrl = String(env.APP_WEB_URL ?? '');
  if (webUrl && !webUrl.startsWith('https://')) {
    problems.push('APP_WEB_URL doit commencer par https://');
  }

  if (problems.length > 0) {
    throw new Error(`Configuration invalide : ${problems.join(', ')}`);
  }

  return env;
}
