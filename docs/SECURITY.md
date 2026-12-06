# BMUETTE security notes

No app can promise to be unhackable. What we do is make common attacks fail, keep every secret on the server, and make unsafe set-ups refuse to start.

## The golden rule

**The phone app holds no secrets.** Anything inside the app can be pulled out by anyone who installs it. The app only knows the public address of the server (`EXPO_PUBLIC_API_URL`). Every key below lives on the server only.

## Keys that live on the server only (host environment variables)

Never in the app, never on GitHub, never in a chat or screenshot.

| Variable | What it protects |
|---|---|
| `DATABASE_URL`, `REDIS_URL` | Your database and cache |
| `JWT_ACCESS_SECRET` | Signs every login. If it leaks, anyone can pose as any user |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Image storage (Cloudflare R2) |
| `CF_STREAM_API_TOKEN`, `CF_STREAM_WEBHOOK_SECRET` | Video service |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Dollar payments, and proof a payment message is real |
| `FLW_SECRET_KEY`, `FLW_WEBHOOK_HASH` | Naira payments, and proof a payment message is real |
| `RESEND_API_KEY` | Sending email as BMUETTE |
| `EXPO_ACCESS_TOKEN` | Sending push notifications |

## What you keep safe yourself

1. **A password manager** (Bitwarden is free) with a copy of every value above, so you can rebuild the server if the host account is lost.
2. **Two-step login (2FA)** on every account that can hurt you: GitHub, Expo, Cloudflare, domain registrar, hosting, database, Stripe, Flutterwave, Resend, Apple and Google developer accounts, and your email. Keep recovery codes offline.
3. **The Android signing key.** EAS stores it; run `eas credentials` once and download a backup.
4. **Your local `.env`** is for testing only, ignored by git. Use test keys, never live ones.
5. **A strong, unique admin password**, since that account can ban users and approve payouts.

## If a key leaks

Create a new one in that service's dashboard, put it in the host's environment variables, redeploy, then delete the old one. Changing `JWT_ACCESS_SECRET` logs everyone out, which is the right result.

## What the server enforces

- Refuses to start unsafely in production: http base URL, guessable `JWT_ACCESS_SECRET`, payment keys without webhook secrets.
- Passwords hashed with scrypt; sign-in lockout after 8 wrong tries; refresh tokens rotate and reuse signs the device out.
- Rate limits everywhere, stricter on sign-in, uploads, posting, comments and messages.
- Payment confirmations accepted only with a valid signature.
- Admin panel: strict browser rules, hidden from search engines, every action audit-logged.
- Fraud alerts on gifts; payouts pause under review.
- Seller tracking links must be https.

## What the app enforces

- Tokens in the phone's secure store (Keychain / Keystore).
- Release builds talk to the server over https only; Android backups are off.
- External links open only if plain https; payment pages only on Flutterwave or Stripe.

## Not done yet

- Two-step login for admin accounts inside BMUETTE.
- An independent penetration test.
- Alerts for bursts of failed logins or odd-hour admin actions.
- Certificate pinning.
- Make the GitHub repository private.
