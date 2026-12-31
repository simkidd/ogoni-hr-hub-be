/**
 * Phone numbers are stored with their country code and no spaces, for example +2348030000000,
 * so one number cannot register twice in two formats. A number without a code is Nigerian.
 */
export const normalizePhone = (phone: string) =>
  phone
    .trim()
    .replace(/[\s().-]/g, "")
    .replace(/^00/, "+")
    .replace(/^0(?=\d{10}$)/, "+234")
    // People often keep the first 0 after the code.
    .replace(/^\+2340(?=\d{10}$)/, "+234");

/** Nigerian numbers have exactly 10 digits after the code. Other countries vary. */
export const PHONE = /^\+(234\d{10}|(?!234)[1-9]\d{7,14})$/;

export const PHONE_MESSAGE =
  "phone must be a valid number. Start with the country code if it is not Nigerian";
