/** Phone numbers are stored as +234XXXXXXXXXX, so one number cannot register twice in two formats. */
export const normalizePhone = (phone: string) =>
  phone.trim().replace(/^0(?=\d{10}$)/, "+234");
