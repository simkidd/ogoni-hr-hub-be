export interface OutgoingMail {
  /** `Name <address>` or only the address. */
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

interface MailProvider {
  name: string;
  /** The environment variable with its API key. */
  keyName: string;
  url: string;
  headers: (key: string) => Record<string, string>;
  body: (mail: OutgoingMail) => object;
}

const splitSender = (from: string) => {
  const [, name, email] = /^(.*)<([^<>]+)>\s*$/.exec(from) ?? [];
  const label = name?.trim().replace(/^"(.*)"$/, "$1");
  return { email: (email ?? from).trim(), ...(label && { name: label }) };
};

/** MAIL_PROVIDER picks one of these. Web APIs, because Render blocks SMTP on the free plan. */
export const MAIL_PROVIDERS = {
  resend: {
    name: "Resend",
    keyName: "RESEND_API_KEY",
    url: "https://api.resend.com/emails",
    headers: (key) => ({ authorization: `Bearer ${key}` }),
    body: ({ to, ...mail }) => ({ ...mail, to: [to] }),
  },
  brevo: {
    name: "Brevo",
    keyName: "BREVO_API_KEY",
    url: "https://api.brevo.com/v3/smtp/email",
    headers: (key) => ({ "api-key": key }),
    // Brevo asks for one kind of content for each email, so the plain text is left out.
    body: ({ from, to, subject, html }) => ({
      sender: splitSender(from),
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  },
} satisfies Record<string, MailProvider>;

export type MailProviderName = keyof typeof MAIL_PROVIDERS;
export const DEFAULT_MAIL_PROVIDER: MailProviderName = "resend";
