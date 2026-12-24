/**
 * Guest contact-form rules, shared by /checkout and /booking/contact so both pages catch the same mistakes.
 * Limits match the server (BookingInquiryBase), so nothing passes here only to be rejected later with a 422.
 */
export const CONTACT_LIMITS = {
  name: 100,
  email: 254,
  phone: 20,
  nationality: 100,
  emergencyContact: 200,
  pickupLocation: 200,
  specialRequests: 1000,
  maxTravelers: 50,
} as const;

export interface ContactFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  emergencyContact?: string;
  numberOfTravelers?: number | string;
  specialRequests?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digitCount = (value: string) => value.replace(/\D/g, "").length;

export function validateContact(form: ContactFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const first = String(form.firstName ?? "").trim();
  const last = String(form.lastName ?? "").trim();
  const email = String(form.email ?? "").trim();
  const phone = String(form.phone ?? "").trim();
  const nationality = String(form.nationality ?? "").trim();
  const emergency = String(form.emergencyContact ?? "").trim();
  const travelers = Number(form.numberOfTravelers ?? 1);

  if (!first) errors.firstName = "First name is required";
  else if (!/\p{L}/u.test(first)) errors.firstName = "Enter your first name as it appears on your passport";
  if (!last) errors.lastName = "Last name is required";
  else if (!/\p{L}/u.test(last)) errors.lastName = "Enter your last name as it appears on your passport";

  if (!email) errors.email = "Email is required";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address, like name@example.com";

  if (!phone) errors.phone = "Phone number is required";
  else if (digitCount(phone) < 7 || digitCount(phone) > 15) errors.phone = "Enter a phone number with 7 to 15 digits";
  else if (phone.length > CONTACT_LIMITS.phone) errors.phone = "That phone number is too long";

  if (!nationality) errors.nationality = "Nationality is required";
  else if (nationality.length < 2) errors.nationality = "Enter your country, for example Sri Lanka";

  if (emergency && digitCount(emergency) < 7) errors.emergencyContact = "Include a phone number so we can reach this person";

  if (!Number.isInteger(travelers) || travelers < 1 || travelers > CONTACT_LIMITS.maxTravelers) {
    errors.numberOfTravelers = `Travelers must be between 1 and ${CONTACT_LIMITS.maxTravelers}`;
  }
  return errors;
}

const COMMON_DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "live.com", "proton.me"];

function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return rows[a.length][b.length];
}

/** A likely correction for a mistyped well-known domain (gmial.com -> gmail.com), or null. */
export function suggestEmail(email: string): string | null {
  const value = String(email ?? "").trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1 || at === value.length - 1) return null;
  const domain = value.slice(at + 1);
  if (COMMON_DOMAINS.includes(domain)) return null;
  const match = COMMON_DOMAINS.find((known) => distance(domain, known) <= 2 && Math.abs(domain.length - known.length) <= 2);
  return match ? `${value.slice(0, at)}@${match}` : null;
}
