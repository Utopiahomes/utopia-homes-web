import { describe, expect, it, vi } from "vitest";
import { createSmtpProvider } from "@/lib/email/smtp";
import { emailFromAddress, emailProviderConfigured, selectedEmailProvider } from "@/lib/email/provider";

const env = {
  ...process.env,
  SMTP_USER: "lucy@stoin.example",
  SMTP_TOKEN: "smtp-token-that-must-never-leak",
  SMTP_FROM: "Lyra at Utopia Homes <lyra@utopiahomes.example>",
};

const message = {
  from: "Lyra at Utopia Homes <lyra@utopiahomes.example>",
  to: "ray@utopiahomes.example",
  replyTo: "guest@example.com",
  subject: "New contact request",
  text: "Stored submission details",
};

describe("SMTP provider (Fastmail)", () => {
  it("sends through Fastmail's STARTTLS submission by default and returns the message ID", async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: "smtp-message-1" });
    const close = vi.fn();
    const createTransport = vi.fn().mockReturnValue({ sendMail, close });
    const provider = createSmtpProvider({ env, createTransport });

    await expect(provider.send(message)).resolves.toEqual({ id: "smtp-message-1" });
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      host: "smtp.fastmail.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "lucy@stoin.example", pass: "smtp-token-that-must-never-leak" },
      debug: false,
      logger: false,
    }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ replyTo: "guest@example.com" }));
    expect(sendMail.mock.calls[0][0].bcc).toBeUndefined();
    expect(close).toHaveBeenCalledOnce();
  });

  it("copies every email to the synth's mailbox (Ray, 2026-12-14)", async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: "m" });
    const provider = createSmtpProvider({
      env: { ...env, EMAIL_COPY_TO: "lyra@utopiahomes.example" },
      createTransport: vi.fn().mockReturnValue({ sendMail }),
    });
    await provider.send(message);
    await provider.send({ ...message, to: "lyra@utopiahomes.example" });
    expect(sendMail.mock.calls[0][0].bcc).toBe("lyra@utopiahomes.example");
    expect(sendMail.mock.calls[1][0].bcc).toBeUndefined();
  });

  it("still reads the old Proton setting names, and 'proton' means SMTP", () => {
    const old = {
      ...process.env,
      EMAIL_PROVIDER: "proton",
      PROTON_SMTP_USER: "u@x.example",
      PROTON_SMTP_TOKEN: "t",
      PROTON_SMTP_FROM: "U <u@x.example>",
    };
    expect(selectedEmailProvider(old)).toBe("smtp");
    expect(emailProviderConfigured(old)).toBe(true);
    expect(emailFromAddress(old)).toBe("U <u@x.example>");
    // The new names win when both are set.
    expect(emailFromAddress({ ...old, EMAIL_PROVIDER: "smtp", SMTP_FROM: "New <n@x.example>" })).toBe("New <n@x.example>");
  });

  it("sanitizes bad-credential failures", async () => {
    const createTransport = vi.fn().mockReturnValue({
      sendMail: vi.fn().mockRejectedValue(Object.assign(new Error(`535 ${env.SMTP_TOKEN}`), { code: "EAUTH", responseCode: 535 })),
    });
    const provider = createSmtpProvider({ env, createTransport });

    await expect(provider.send(message)).rejects.toThrow("SMTP authentication failed.");
    await expect(provider.send(message)).rejects.not.toThrow(String(env.SMTP_TOKEN));
  });

  it("sanitizes provider timeouts", async () => {
    const createTransport = vi.fn().mockReturnValue({
      sendMail: vi.fn().mockRejectedValue(Object.assign(new Error("socket timed out with sensitive context"), { code: "ETIMEDOUT" })),
    });
    const provider = createSmtpProvider({ env, createTransport });

    await expect(provider.send(message)).rejects.toThrow("SMTP connection failed or timed out.");
  });

  it("skips safely when the SMTP credentials are absent", async () => {
    const createTransport = vi.fn();
    const provider = createSmtpProvider({ env: { ...process.env, SMTP_USER: "", SMTP_TOKEN: "", PROTON_SMTP_USER: "", PROTON_SMTP_TOKEN: "" }, createTransport });

    await expect(provider.send(message)).resolves.toEqual({ skipped: true });
    expect(createTransport).not.toHaveBeenCalled();
  });
});
