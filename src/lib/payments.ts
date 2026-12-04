export const ONLINE_PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_ONLINE_PAYMENTS_ENABLED !== "false";

const PENDING_PAYMENT_KEY = "pendingPayment";

export interface PendingPayment {
  paymentId: string;
  reference: string;
  email: string;
  amount: number;
  currency: string;
  /** "pay-link" when the guest paid from the emailed link for an approved stay. */
  kind?: "pay-link";
}

export function savePendingPayment(pending: PendingPayment) {
  try {
    sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(pending));
  } catch {
    /* the return page then asks the customer to check their email */
  }
}

export function readPendingPayment(): PendingPayment | null {
  try {
    const stored = sessionStorage.getItem(PENDING_PAYMENT_KEY);
    return stored ? (JSON.parse(stored) as PendingPayment) : null;
  } catch {
    return null;
  }
}

export function clearPendingPayment() {
  try {
    sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Sends the browser to the gateway's hosted page by posting the checkout fields as a form. */
export function redirectToGateway(url: string, method: string, fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = method.toUpperCase() === "GET" ? "GET" : "POST";
  form.action = url;
  form.style.display = "none";

  Object.entries(fields).forEach(([name, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}
