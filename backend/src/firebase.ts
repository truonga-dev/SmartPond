import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { config } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Resolve configuration from the backend directory even when npm runs elsewhere.
config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const databaseURL = process.env.FIREBASE_DATABASE_URL;
if (!databaseURL) {
  throw new Error('FIREBASE_DATABASE_URL is required');
}

function resolveCredential() {
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (credPath && existsSync(credPath)) {
    try {
      const parsed = JSON.parse(readFileSync(credPath, 'utf8'));
      if (typeof parsed.private_key === 'string' && typeof parsed.client_email === 'string') {
        return cert(parsed);
      }
    } catch {
      // Fall back to applicationDefault() if the file is not a service account key JSON.
    }
  }
  return applicationDefault();
}

const app = initializeApp({
  credential: resolveCredential(),
  databaseURL,
  projectId: process.env.GOOGLE_CLOUD_PROJECT || undefined,
});

export const auth = getAuth(app);
export const database = getDatabase(app);
