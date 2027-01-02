import type { Mail } from "../mail/mail.service";
import type { ReviewDto, subjects } from "./dto/verification.dto";

interface Result {
  fullName: string;
  type: (typeof subjects)[number];
  /** The name of the person, business or employer that was checked. */
  name: string;
  status: ReviewDto["status"];
  note?: string | null;
  /** Where the button leads. */
  url: string;
}

const approved = {
  person: "Your profile now has the verified badge.",
  business:
    "It now has the verified badge, and you can send funding applications for it.",
  employer: "It now has the verified badge.",
};
const hidden = {
  person: "It is not shown in the public directory.",
  business: "It is not shown in the public directory.",
  employer: "Its jobs are hidden from everyone.",
};

/** What the person, the business owner or the employer is told after a check. */
export function verificationEmail({
  fullName,
  type,
  name,
  status,
  note,
  url,
}: Result): Omit<Mail, "to"> {
  const record = type === "person" ? "Your profile" : name;
  const checked = type === "person" ? "your profile" : name;
  const hello = `Hello ${fullName},`;
  const action = { label: "Open your dashboard", url };
  if (status === "VERIFIED")
    return {
      subject: `${record} is verified`,
      lines: [
        hello,
        `An officer checked and approved ${checked}.`,
        approved[type],
      ],
      action,
    };
  if (status === "CHANGES_REQUESTED")
    return {
      subject: `${record} needs a change`,
      lines: [
        hello,
        `An officer checked ${checked} and asks you to change something:`,
        `“${note}”`,
        "When you save your changes, it goes back to be checked.",
      ],
      action,
    };
  return {
    subject: `${record} was not approved`,
    lines: [
      hello,
      `An officer checked ${checked} and did not approve it:`,
      `“${note}”`,
      `${hidden[type]} Your community centre can help you.`,
    ],
    action,
  };
}
