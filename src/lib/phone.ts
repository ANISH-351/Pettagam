// Indian mobile numbers are stored as "+91" followed by 10 digits that start with 6, 7, 8 or 9.

/**
 * Accepts what people type ("98765 43210", "+91-98765-43210", "09876543210", "919876543210")
 * and returns "+919876543210", or null if it isn't a valid Indian mobile number.
 */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.trim().replace(/[\s\-().]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.startsWith("0091")) digits = digits.slice(4);
  else if (/^91\d{10}$/.test(digits)) digits = digits.slice(2);
  else if (/^0\d{10}$/.test(digits)) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

/** "+919876543210" → "+91 98765 43210" */
export function formatPhone(stored: string): string {
  const match = /^\+91(\d{5})(\d{5})$/.exec(stored);
  return match ? `+91 ${match[1]} ${match[2]}` : stored;
}

/** "+919876543210" → "9876543210", for a form field that shows the number without +91. */
export function localPart(stored: string | null | undefined): string {
  return stored?.startsWith("+91") ? stored.slice(3) : (stored ?? "");
}

/** The digits someone typed, ready to find inside "+919876543210" (a leading 0 is dropped). */
export function phoneDigits(text: string): string | null {
  let digits = text.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.length >= 3 ? digits : null;
}

/** Number in the form WhatsApp's click-to-chat links want: "919876543210". */
export function whatsappNumber(stored: string): string {
  return stored.replace(/^\+/, "");
}

export function telHref(stored: string): string {
  return `tel:${stored}`;
}

/** wa.me click-to-chat link. Without a number, WhatsApp lets the user pick the chat. */
export function whatsappLink(stored: string | null, text: string): string {
  const target = stored ? whatsappNumber(stored) : "";
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}
