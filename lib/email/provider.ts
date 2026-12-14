import { createSmtpProvider, smtpSetting } from "./smtp.js";
import { createResendProvider } from "./resend.js";
import type { EmailProvider } from "./types.js";

// "proton" is the old name for "smtp" (Fastmail since 2026-12-14) and still works.
export type EmailProviderName = "smtp" | "resend" | "disabled";

export function selectedEmailProvider(env: NodeJS.ProcessEnv = process.env): EmailProviderName {
  const value = env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (value === "smtp" || value === "proton") return "smtp";
  if (value === "resend") return value;
  return "disabled";
}

export function createEmailProvider(env: NodeJS.ProcessEnv = process.env): EmailProvider {
  const selected = selectedEmailProvider(env);
  if (selected === "smtp") return createSmtpProvider({ env });
  if (selected === "resend") return createResendProvider(env);
  return { async send() { return { skipped: true }; } };
}

export function emailFromAddress(env: NodeJS.ProcessEnv = process.env) {
  const selected = selectedEmailProvider(env);
  if (selected === "smtp") return smtpSetting(env, "FROM");
  if (selected === "resend") return env.RESEND_FROM_EMAIL?.trim();
  return undefined;
}

export function emailProviderConfigured(env: NodeJS.ProcessEnv = process.env) {
  const selected = selectedEmailProvider(env);
  if (selected === "smtp") {
    return Boolean(smtpSetting(env, "USER") && smtpSetting(env, "TOKEN") && smtpSetting(env, "FROM"));
  }
  if (selected === "resend") return Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim());
  return false;
}
