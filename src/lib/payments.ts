export const ONLINE_PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_ONLINE_PAYMENTS_ENABLED !== "false";

const PENDING_PAYMENT_KEY = "pendingPayment";
const CREATED_INQUIRY_KEY = "checkoutCreatedInquiry";

export interface PendingPayment {
  paymentId: string;
  reference: string;
  email: string;
  amount: number;
  currency: string;
  /** "pay-link" when the guest paid from the emailed link for an approved stay. */
  kind?: "pay-link";
  /** Originating checkout route so cancel / retry returns the guest to the right flow. */
  returnPath?: string;
}

export interface CreatedInquiryCache {
  id: string;
  reference: string;
  createdAt?: string;
  cartSig: string;
}

export function saveCreatedInquiry(cache: CreatedInquiryCache) {
  try {
    sessionStorage.setItem(CREATED_INQUIRY_KEY, JSON.stringify(cache));
  } catch {
    /* ignore storage failures */
  }
}

export function readCreatedInquiry(): CreatedInquiryCache | null {
  try {
    const stored = sessionStorage.getItem(CREATED_INQUIRY_KEY);
    return stored ? (JSON.parse(stored) as CreatedInquiryCache) : null;
  } catch {
    return null;
  }
}

export function clearCreatedInquiry() {
  try {
    sessionStorage.removeItem(CREATED_INQUIRY_KEY);
  } catch {
    /* nothing to clear */
  }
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

declare global {
  interface Window {
    payhere?: {
      startPayment: (payment: Record<string, unknown>) => void;
      onCompleted?: (orderId: string) => void;
      onDismissed?: () => void;
      onError?: (error: string) => void;
    };
  }
}

const PAYHERE_SDK_URL = "https://www.payhere.lk/lib/payhere.js";
let payhereSdkPromise: Promise<boolean> | null = null;

function loadPayHereSdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.payhere && typeof window.payhere.startPayment === "function") {
    return Promise.resolve(true);
  }
  if (payhereSdkPromise) return payhereSdkPromise;

  payhereSdkPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PAYHERE_SDK_URL}"]`);
    const timer = window.setTimeout(() => resolve(Boolean(window.payhere?.startPayment)), 5000);

    const finish = (ok: boolean) => {
      window.clearTimeout(timer);
      if (!ok) payhereSdkPromise = null;
      resolve(ok);
    };

    if (existing) {
      existing.addEventListener("load", () => finish(Boolean(window.payhere?.startPayment)), { once: true });
      existing.addEventListener("error", () => finish(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = PAYHERE_SDK_URL;
    script.async = true;
    script.onload = () => finish(Boolean(window.payhere?.startPayment));
    script.onerror = () => finish(false);
    document.head.appendChild(script);
  });

  return payhereSdkPromise;
}

export interface OnsiteCheckoutCallbacks {
  onCompleted?: (orderId: string) => void;
  onDismissed?: () => void;
  onError?: (message: string) => void;
}

/**
 * Opens PayHere's official Onsite JS Popup modal right over our branded UI
 * (PCI-DSS compliant — card details stay inside PayHere's hosted modal).
 * Falls back automatically to full-page redirect if PayHere SDK cannot load
 * or if the checkout URL is a non-PayHere provider.
 */
export async function startOnsitePayment(
  url: string,
  method: string,
  fields: Record<string, string>,
  callbacks: OnsiteCheckoutCallbacks = {}
): Promise<void> {
  const isPayHere = /payhere\.lk/i.test(url);
  const isSandbox = /sandbox\.payhere\.lk/i.test(url);
  const isAuthorize = /\/pay\/authorize/i.test(url);

  // PayHere's official payhere.js SDK executes a synchronous XMLHttpRequest (async=false)
  // against /pay/checkoutJ on the main UI thread (which freezes the browser tab whenever
  // PayHere Sandbox is slow or returns 502) and does not support /pay/authorize.
  // Posting the signed form directly to PayHere's hosted checkout/authorize page never
  // blocks the main thread, never hits CORS, and loads in <1s.
  if (!isPayHere || isAuthorize || isSandbox) {
    redirectToGateway(url, method, fields);
    return;
  }

  const loaded = await loadPayHereSdk();
  if (!loaded || !window.payhere || typeof window.payhere.startPayment !== "function") {
    redirectToGateway(url, method, fields);
    return;
  }

  const paymentPayload: Record<string, unknown> = {
    sandbox: isSandbox,
    merchant_id: fields.merchant_id,
    return_url: fields.return_url || undefined,
    cancel_url: fields.cancel_url || undefined,
    notify_url: fields.notify_url,
    order_id: fields.order_id,
    items: fields.items,
    amount: fields.amount,
    currency: fields.currency,
    hash: fields.hash,
    first_name: fields.first_name,
    last_name: fields.last_name,
    email: fields.email,
    phone: fields.phone,
    address: fields.address,
    city: fields.city,
    country: fields.country,
    custom_1: fields.custom_1,
    custom_2: fields.custom_2,
  };

  if (isAuthorize) {
    paymentPayload.authorize = true;
  }

  let settled = false;

  window.payhere.onCompleted = (orderId: string) => {
    settled = true;
    callbacks.onCompleted?.(orderId);
    const returnUrl = fields.return_url || "/payment/return";
    window.location.assign(returnUrl);
  };

  window.payhere.onDismissed = () => {
    settled = true;
    callbacks.onDismissed?.();
  };

  window.payhere.onError = (error: string) => {
    settled = true;
    const msg = String(error || "");
    // PayHere's onsite JS popup fails with generic init/CORS errors when sandbox blocks XHR;
    // fall back to hosted form POST (never affected by CORS) so checkout still completes.
    if (/unable to init|occurred in payhere|network|cors|unauthorized/i.test(msg)) {
      redirectToGateway(url, method, fields);
      return;
    }
    callbacks.onError?.(msg || "Payment could not be completed. Please try again.");
  };

  try {
    window.payhere.startPayment(paymentPayload);
    // PayHere injects a wrapper <div> before its XHR completes, so only treat the popup as
    // successfully opened if an actual PayHere <iframe> mounted. Otherwise fall back to form POST.
    window.setTimeout(() => {
      if (settled) return;
      const iframeMounted = Boolean(document.querySelector('iframe[src*="payhere"]'));
      if (!iframeMounted) {
        settled = true;
        redirectToGateway(url, method, fields);
      }
    }, 2200);
  } catch {
    redirectToGateway(url, method, fields);
  }
}
