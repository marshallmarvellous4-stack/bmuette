import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { API_URL, ApiError } from '@/api/client';

// Links come from other people (a seller's tracking link) or from the server (a payment page).
// We only ever open secure https pages, never javascript:, intent:, file: or plain http, and
// payment pages must be on a payment company's own domain.
const PAYMENT_HOSTS = ['flutterwave.com', 'stripe.com'];
const hostOf = (u: URL) => u.hostname.toLowerCase();
const onDomain = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

function parse(raw: string | null | undefined): URL | null {
  if (!raw || raw.length > 2000) return null;
  try { return new URL(raw.trim()); } catch { return null; }
}

export function isSafeWebUrl(raw: string | null | undefined): boolean {
  const u = parse(raw);
  return !!u && u.protocol === 'https:' && !u.username && !u.password;
}

/** Open a link another person or the server gave us, only if it is a plain secure web page. */
export async function openExternal(raw: string | null | undefined): Promise<boolean> {
  if (!isSafeWebUrl(raw)) return false;
  await Linking.openURL(raw!.trim());
  return true;
}

/** Open a payment page: https, and on Flutterwave or Stripe (or, in development only, your own test server). */
export async function openCheckout(raw: string | null | undefined): Promise<boolean> {
  const u = parse(raw);
  if (!u) return false;
  const host = hostOf(u);
  const own = (() => { try { return new URL(API_URL).hostname.toLowerCase(); } catch { return ''; } })();
  const ok = (u.protocol === 'https:' && PAYMENT_HOSTS.some((d) => onDomain(host, d))) || (__DEV__ && host === own);
  if (!ok) return false;
  await WebBrowser.openBrowserAsync(u.toString());
  return true;
}

/** Same as openCheckout, but stops the payment with a clear message if the page cannot be trusted. */
export async function openCheckoutOrThrow(raw: string | null | undefined): Promise<void> {
  if (!(await openCheckout(raw))) throw new ApiError(400, 'We could not verify this payment page, so we did not open it. You have not been charged.');
}
