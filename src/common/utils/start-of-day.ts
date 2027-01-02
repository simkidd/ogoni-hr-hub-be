/** Midnight UTC, which is 1 in the morning in Nigeria. For emails that are sent once a day. */
export const startOfDay = () => new Date(new Date().setUTCHours(0, 0, 0, 0));
