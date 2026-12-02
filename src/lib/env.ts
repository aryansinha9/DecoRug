import "server-only";

function read(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

export const env = {
  get siteUrl() {
    return read("SITE_URL", "http://localhost:3000").replace(/\/$/, "");
  },
  get authSecret() {
    const secret = read("AUTH_SECRET");
    if (process.env.NODE_ENV === "production" && secret.length < 32) {
      throw new Error("AUTH_SECRET must be at least 32 characters in production");
    }
    return secret;
  },
  get emailDriver(): "log" | "resend" {
    return (process.env.EMAIL_DRIVER as "log" | "resend") || "log";
  },
  get emailFrom() {
    return process.env.EMAIL_FROM || "Decorug Castle Hill <hello@example.com>";
  },
  get resendApiKey() {
    return process.env.RESEND_API_KEY;
  },
  get storageDriver(): "local" | "supabase" {
    return (process.env.STORAGE_DRIVER as "local" | "supabase") || "local";
  },
  get supabaseUrl() {
    return process.env.SUPABASE_URL;
  },
  get supabaseServiceKey() {
    return process.env.SUPABASE_SERVICE_ROLE_KEY;
  },
  get publicBucket() {
    return process.env.SUPABASE_PUBLIC_BUCKET || "public-media";
  },
  get privateBucket() {
    return process.env.SUPABASE_PRIVATE_BUCKET || "customer-uploads";
  },
  get cronSecret() {
    return process.env.CRON_SECRET;
  },
};
