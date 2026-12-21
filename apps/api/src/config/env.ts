import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  CORS_ORIGIN: z.string().trim().min(1).default("*"),
});

const parsedEnv = EnvSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid API environment configuration: ${issues}`);
}

const serviceKey = parsedEnv.data.SUPABASE_SERVICE_ROLE_KEY;
const isSecretKey = /^sb_secret_[A-Za-z0-9_-]+$/.test(serviceKey);
const isLegacyJwtKey = serviceKey
  .split(".")
  .every((part) => /^[A-Za-z0-9_-]+$/.test(part)) &&
  serviceKey.split(".").length === 3;

if (!isSecretKey && !isLegacyJwtKey) {
  throw new Error(
    "SUPABASE_SERVICE_ROLE_KEY must be a Supabase sb_secret_ key or a legacy JWT-based service_role key. Do not use the publishable/anon key.",
  );
}

export const env = parsedEnv.data;
