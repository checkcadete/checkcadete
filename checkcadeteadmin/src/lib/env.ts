const requiredEnvVars = {
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
  API_URL: process.env.API_URL,
  JWT_SECRET: process.env.JWT_SECRET,
} as const;

const optionalEnvVars = {
  // Quando vazio, o browser usa URLs relativas (/api/v1) e o Next faz de proxy.
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
} as const;

type RequiredEnvVars = typeof requiredEnvVars;
type OptionalEnvVars = typeof optionalEnvVars;

export type EnvVars = RequiredEnvVars & OptionalEnvVars;

function validateEnv(): EnvVars {
  const missing: string[] = [];

  for (const [key, value] of Object.entries(requiredEnvVars)) {
    if (!value) {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    console.error("");
    console.error("❌ Missing required environment variables:");
    missing.forEach((key) => console.error(`   - ${key}`));
    console.error("");
    console.error("Add these to your .env.local file.");
    console.error("See .env.example for reference.");
    console.error("");
    process.exit(1);
  }

  return {
    ...requiredEnvVars,
    ...optionalEnvVars,
  };
}

export const env = validateEnv();
