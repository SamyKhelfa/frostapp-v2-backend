import { validateEnv } from './validate-env';

const valid = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://db',
  JWT_SECRET: 'x'.repeat(32),
  APP_WEB_URL: 'https://frost.example',
  CORS_ORIGINS: 'https://frost.example',
  BREVO_API_KEY: 'key',
  BREVO_SENDER_EMAIL: 'frost@example.test',
  CLOUDINARY_CLOUD_NAME: 'cloud',
  CLOUDINARY_API_KEY: 'key',
  CLOUDINARY_API_SECRET: 'secret',
};

describe('validateEnv', () => {
  it('accepte une configuration de production complète', () => {
    expect(validateEnv(valid)).toBe(valid);
  });

  it('nomme chaque variable manquante', () => {
    const env = { ...valid, DATABASE_URL: '', BREVO_API_KEY: undefined };

    expect(() => validateEnv(env)).toThrow(/DATABASE_URL.*BREVO_API_KEY/);
  });

  it('refuse une clé JWT trop courte sans la révéler', () => {
    const env = { ...valid, JWT_SECRET: 'trop-court' };

    expect(() => validateEnv(env)).toThrow(/JWT_SECRET/);
    expect(() => validateEnv(env)).not.toThrow(/trop-court/);
  });

  it('refuse une adresse web sans HTTPS', () => {
    const env = { ...valid, APP_WEB_URL: 'http://frost.example' };

    expect(() => validateEnv(env)).toThrow(/APP_WEB_URL/);
  });

  it('ne contrôle rien en développement', () => {
    expect(() => validateEnv({})).not.toThrow();
  });
});
