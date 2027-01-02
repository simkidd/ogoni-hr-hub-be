import type { FundingStatus } from "../../generated/prisma/client";
import type { Mail } from "../mail/mail.service";

interface Result {
  fullName: string;
  programme: string;
  business: string;
  amount: number | null;
  reference: string;
  status: FundingStatus;
  note?: string | null;
  /** Where the button leads. */
  url: string;
}

/** What the applicant is told after a step, or null for a step that is not news to them. */
export function fundingEmail({
  fullName,
  programme,
  business,
  amount,
  reference,
  status,
  note,
  url,
}: Result): Omit<Mail, "to"> | null {
  const application = `Your application to ${programme} for ${business}`;
  const news: Partial<
    Record<FundingStatus, { subject: string; lines: string[] }>
  > = {
    SHORTLISTED: {
      subject: "Your funding application is shortlisted",
      lines: [
        `${application} passed the first check.`,
        "The decision comes next. We will email you when it is made.",
      ],
    },
    APPROVED: {
      subject: "Your funding application is approved",
      lines: [
        `${application} is approved.`,
        ...(amount ? [`Amount: ₦${amount.toLocaleString("en-NG")}`] : []),
      ],
    },
    REJECTED: {
      subject: "Your funding application was not approved",
      lines: [
        `${application} was not approved.`,
        "You can apply for another programme.",
      ],
    },
  };
  const result = news[status];
  if (!result) return null;
  const [first, ...rest] = result.lines;
  return {
    subject: result.subject,
    lines: [
      `Hello ${fullName},`,
      first,
      ...(note ? [`The reviewer wrote: “${note}”`] : []),
      ...rest,
      `Reference: ${reference}`,
    ],
    action: { label: "Open your dashboard", url },
  };
}
