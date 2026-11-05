// Augment NodeJS.ProcessEnv with our environment variables
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV: "development" | "production" | "test";

      // Public variables (accessible in browser)
      NEXT_PUBLIC_API_URL: string;
      NEXT_PUBLIC_APP_NAME: string;

      // Private variables (server-side only)
      API_URL: string;
      JWT_SECRET?: string;
    }
  }
}

export {};
