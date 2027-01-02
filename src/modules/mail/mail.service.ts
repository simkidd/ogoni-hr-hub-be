import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  DEFAULT_MAIL_PROVIDER,
  MAIL_PROVIDERS,
  type MailProviderName,
} from "./mail-providers";

export interface Mail {
  to: string;
  subject: string;
  /** One paragraph each, as plain text. */
  lines: string[];
  /** Shown as a button under the text. */
  action?: { label: string; url: string };
}

const escape = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/** Sends emails with the provider named in MAIL_PROVIDER. */
@Injectable()
export class MailService {
  private readonly logger = new Logger("Mail");

  constructor(private readonly config: ConfigService) {}

  /** An address on the public site. Never built from the request, which a visitor can fake. */
  siteUrl(path: string, params: Record<string, string> = {}) {
    const site =
      this.config.get<string>("APP_URL") ||
      this.config.get<string>("CORS_ORIGINS")?.split(",")[0].trim() ||
      "http://localhost:3000";
    const url = new URL(path, site);
    url.search = new URLSearchParams(params).toString();
    return url.toString();
  }

  /**
   * True when the email was sent. Without an API key nothing is sent: in development the email
   * is printed in the terminal instead.
   */
  async send({ to, subject, lines, action }: Mail): Promise<boolean> {
    const text = [...lines, action && `${action.label}: ${action.url}`]
      .filter(Boolean)
      .join("\n\n");
    const provider =
      MAIL_PROVIDERS[
        this.config.get<MailProviderName>("MAIL_PROVIDER") ||
          DEFAULT_MAIL_PROVIDER
      ];
    const key = this.config.get<string>(provider.keyName);
    const from = this.config.get<string>("MAIL_FROM");
    if (!key || !from) {
      if (this.config.get("NODE_ENV") === "production")
        throw new Error(
          `Set ${provider.keyName} and MAIL_FROM to send emails.`,
        );
      this.logger.log(`Not sent, for ${to}: ${subject}\n\n${text}\n`);
      return false;
    }
    const res = await fetch(provider.url, {
      method: "POST",
      headers: { ...provider.headers(key), "content-type": "application/json" },
      body: JSON.stringify(
        provider.body({
          from,
          to,
          subject,
          text,
          html: this.html(lines, action),
        }),
      ),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok)
      throw new Error(
        `${provider.name} answered ${res.status}: ${(await res.text()).slice(0, 300)}`,
      );
    return true;
  }

  private html(lines: string[], action: Mail["action"]) {
    const paragraph = (content: string) =>
      `<p style="margin:0 0 16px;white-space:pre-line">${content}</p>`;
    return `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f7f7f5;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1f2a24"><div style="max-width:520px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #d5dad4;border-radius:4px"><p style="margin:0 0 20px;font-size:18px;font-weight:bold;color:#145c3a">OGONI HR HUB</p>${lines
      .map((line) => paragraph(escape(line)))
      .join("")}${
      action
        ? `${paragraph(
            `<a href="${escape(action.url)}" style="display:inline-block;padding:12px 20px;background:#d4a645;color:#1f2a24;font-weight:bold;text-decoration:none;border-radius:4px">${escape(action.label)}</a>`,
          )}<p style="margin:0;font-size:13px;color:#5d675f">If the button does not work, copy this address into your browser:<br><span style="word-break:break-all">${escape(action.url)}</span></p>`
        : ""
    }</div></body></html>`;
  }
}
