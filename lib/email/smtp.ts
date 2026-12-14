import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import type { EmailProvider } from "./types.js";

// Mail goes out over SMTP, Fastmail by default. Why (Ray, 2026-12-14): Stoin's mail moved from
// Proton to Fastmail on 12-11, but this site still sent its lead, contact and design-quote emails
// through smtp.protonmail.ch (the host was fixed in code). The Proton tokens and settings were
// removed the same day.
const DEFAULT_HOST = "smtp.fastmail.com";
const DEFAULT_PORT = 587;

type Transport = {
  sendMail(message: {
    from: string;
    to: string;
    bcc?: string;
    replyTo?: string;
    subject: string;
    text: string;
  }): Promise<{ messageId?: string; response?: string; accepted?: unknown[]; rejected?: unknown[] }>;
  close?(): void;
};

type SmtpProviderOptions = {
  env?: NodeJS.ProcessEnv;
  createTransport?: (options: SMTPTransport.Options) => Transport;
};

export function smtpSetting(env: NodeJS.ProcessEnv, name: "USER" | "TOKEN" | "FROM" | "HOST" | "PORT") {
  return env[`SMTP_${name}`]?.trim() || undefined;
}

export function createSmtpProvider(options: SmtpProviderOptions = {}): EmailProvider {
  const env = options.env ?? process.env;
  const transportFactory = options.createTransport ?? ((transportOptions) => nodemailer.createTransport(transportOptions));

  return {
    async send(message) {
      const username = smtpSetting(env, "USER");
      const token = smtpSetting(env, "TOKEN");
      if (!username || !token) return { skipped: true };

      const transport = transportFactory({
        host: smtpSetting(env, "HOST") ?? DEFAULT_HOST,
        port: Number(smtpSetting(env, "PORT") ?? DEFAULT_PORT),
        secure: false,
        requireTLS: true,
        auth: { user: username, pass: token },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
        dnsTimeout: 10_000,
        logger: false,
        debug: false,
      });

      // Ray, 2026-12-14: "All of the corporate traffic goes to the synth, some of it also goes to
      // me. That way, we don't lose context." Every email also goes to Lyra's mailbox.
      const copy = env.EMAIL_COPY_TO?.trim();
      const bcc = copy && copy.toLowerCase() !== message.to.trim().toLowerCase() ? copy : undefined;

      try {
        const result = await transport.sendMail(bcc ? { ...message, bcc } : message);
        // Why (Ray, 2026-12-14: notifications logged as "sent" never arrived, while the same mail
        // sent by hand did): what the mail server said, as counts and its queue line only.
        console.log("SMTP answer", JSON.stringify({
          accepted: result.accepted?.length ?? null,
          rejected: result.rejected?.length ?? null,
          copy: Boolean(bcc),
          response: String(result.response ?? "").slice(0, 120),
          fromDomain: message.from.split("@").pop()?.replace(">", ""),
          toDomain: message.to.split("@").pop(),
        }));
        return { id: result.messageId };
      } catch (error) {
        throw new Error(sanitizedSmtpError(error));
      } finally {
        transport.close?.();
      }
    },
  };
}

export function sanitizedSmtpError(error: unknown) {
  const details = typeof error === "object" && error !== null ? error as { code?: unknown; responseCode?: unknown } : {};
  const code = typeof details.code === "string" ? details.code.toUpperCase() : "";
  const responseCode = typeof details.responseCode === "number" ? details.responseCode : undefined;

  if (code === "EAUTH" || responseCode === 535) return "SMTP authentication failed.";
  if (["ETIMEDOUT", "ESOCKET", "ECONNECTION", "EDNS"].includes(code)) return "SMTP connection failed or timed out.";
  if (responseCode) return `SMTP delivery failed with response code ${responseCode}.`;
  return "SMTP delivery failed.";
}
