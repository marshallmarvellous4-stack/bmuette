# Going live: step by step

Do the steps in order. Each one ends with a **Check** so you know it worked before moving on.
Use **test keys** everywhere until step 9. Never paste a real key into a file in this repo; keys go only into your host's "Environment variables" screen.

Rough monthly cost to start: a small server, a small database and domain are the main costs. Check each provider's current pricing page before you pay.

---

## 0. What you will end up with

| Piece | Service (suggested) | Why |
| --- | --- | --- |
| API server | Railway or Render | Runs the Docker image in `apps/api`, gives you an https address |
| Database | Neon (Postgres) | Managed Postgres with the `pgvector` extension |
| Photos | Cloudflare R2 | Cheap file storage, no download fees |
| Videos | Cloudflare Stream | Converts and streams video for every phone |
| Payments | Flutterwave (Nigeria, naira) + Stripe (optional, dollars) | Hosted checkout pages |
| Email | Resend | Sends sign-up codes and receipts |
| Phone app | Expo EAS Build | Makes the Android and iPhone apps |
| Domain | Cloudflare Registrar or any registrar | `yourdomain.com`, `api.yourdomain.com`, `media.yourdomain.com` |

Keep a private note (password manager) where you paste every key you create. You will need them in step 6.

---

## 1. Buy a domain and put it on Cloudflare

1. Buy a domain (for example `cuppa.app` or `bmuette.app`).
2. Create a free Cloudflare account and add the domain. Cloudflare shows two "nameservers"; paste them into your registrar. (If you bought the domain at Cloudflare, skip this.)
3. Wait until Cloudflare says the site is **Active**.

**Check:** the domain shows Active in Cloudflare.

## 2. Database (Neon)

1. Create a Neon account and a new project. Pick the region closest to your users (Europe is usually the closest option for Nigeria).
2. Open the project's SQL editor and run: `create extension if not exists vector;`
3. Copy the **connection string** (it starts with `postgres://` or `postgresql://`). This is your `DATABASE_URL`.

**Check:** the connection string is saved in your private note.

## 3. Photos (Cloudflare R2)

1. In Cloudflare, open **R2** and create a bucket called `bmuette-media`.
2. Create an **API token** for R2 with Object Read and Write on that bucket. Save the **Access Key ID** and **Secret Access Key**, and your **account's S3 endpoint** (`https://<account-id>.r2.cloudflarestorage.com`).
3. Attach a custom domain to the bucket: `media.yourdomain.com`. This is your `S3_PUBLIC_BASE_URL`.
4. Add a CORS rule on the bucket that allows `PUT` and `GET` from any origin (the app uploads straight to R2).

**Check:** opening `https://media.yourdomain.com` gives a Cloudflare response, not a "site can't be reached" error.

## 4. Videos (Cloudflare Stream)

1. In Cloudflare, turn on **Stream** (it is paid; add a payment method).
2. Create an **API token** with the permission **Stream: Edit** and save it (`CF_STREAM_API_TOKEN`).
3. Copy your **Account ID** (`CF_ACCOUNT_ID`) and the **customer code** shown on the Stream page (`CF_STREAM_CUSTOMER_CODE`).
4. You will add the webhook in step 7, after the server has an address.

## 5. Email (Resend)

1. Create a Resend account and add your domain. Resend shows a few DNS records; add them in Cloudflare DNS (set them to "DNS only", not proxied).
2. Wait until the domain says Verified, then create an **API key** (`RESEND_API_KEY`).
3. Decide the sender, for example `BMUETTE <no-reply@yourdomain.com>` (`EMAIL_FROM`).

**Check:** domain shows Verified in Resend.

## 6. Put the API online (Railway or Render)

1. Push the code to GitHub (done) and keep the repo **private**.
2. In Railway (or Render) create a new service from the GitHub repo. Set the **root directory** to `apps/api` and tell it to build with the `Dockerfile`.
3. Add these **environment variables** (replace the values):

```
NODE_ENV=production
PORT=3000
DATABASE_URL=<from step 2>
JWT_ACCESS_SECRET=<run: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))">
PUBLIC_BASE_URL=https://api.yourdomain.com

STORAGE_DRIVER=s3
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_BUCKET=bmuette-media
S3_ACCESS_KEY_ID=<from step 3>
S3_SECRET_ACCESS_KEY=<from step 3>
S3_PUBLIC_BASE_URL=https://media.yourdomain.com

VIDEO_DRIVER=cloudflare
CF_ACCOUNT_ID=<step 4>
CF_STREAM_API_TOKEN=<step 4>
CF_STREAM_CUSTOMER_CODE=<step 4>
CF_STREAM_WEBHOOK_SECRET=<you get this in step 7; set it then>

EMAIL_DRIVER=resend
RESEND_API_KEY=<step 5>
EMAIL_FROM=BMUETTE <no-reply@yourdomain.com>

PLATFORM_FEE_BPS=500
CHECKOUT_RETURN_URL=bmuette://checkout
PUSH_DRIVER=expo
SUPPORT_EMAIL=support@yourdomain.com
LEGAL_ENTITY_NAME=CUPPA
```

4. Deploy. The server creates all database tables by itself when it starts.
5. Add the custom domain `api.yourdomain.com` to the service. Add the DNS record your host shows in Cloudflare.
6. Redis is optional. Run **one** server at first. When you run several, add Redis and set `REDIS_URL`.

**Check:** `https://api.yourdomain.com/health` shows `{"status":"ok"}`.

## 7. Webhooks (the payment and video companies call your server)

| Service | Address to register | Extra step |
| --- | --- | --- |
| Flutterwave | `https://api.yourdomain.com/webhooks/flutterwave` | Set a **secret hash** there and the same value as `FLW_WEBHOOK_HASH` |
| Stripe | `https://api.yourdomain.com/webhooks/stripe` | Select events: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`. Copy the signing secret into `STRIPE_WEBHOOK_SECRET` |
| Cloudflare Stream | `https://api.yourdomain.com/webhooks/stream` | Copy the signing secret into `CF_STREAM_WEBHOOK_SECRET` |

After adding any new variable, redeploy.

## 8. Payments (test first)

**Flutterwave (Nigeria, naira)**
1. Create an account and finish business verification (needs your business details and an account for settlements; this can take days, so start early).
2. In test mode copy the **Secret key** (`FLW_SECRET_KEY`, starts with `FLWSECK_TEST-`).
3. Set the webhook (step 7).

**Stripe (dollars, optional)**
Stripe is not open to every country. Check that your business can open a Stripe account; if not, skip it, because Flutterwave also takes dollar cards. If yes: copy the **test secret key** (`STRIPE_SECRET_KEY`, starts with `sk_test_`) and set the webhook (step 7).

**Test payment:** buy something in the app using the provider's test card, then check that the order shows as **paid** in the admin dashboard (`https://api.yourdomain.com/admin/`) and that the shop's balance goes up.

## 9. Switch to real money

Only after test payments work end to end:
1. Replace the test keys with live keys (`FLW_SECRET_KEY` without `TEST`, `STRIPE_SECRET_KEY` starting `sk_live_`) and register the webhooks again in **live** mode.
2. Make one real purchase of a small amount, then refund it from the admin dashboard to confirm refunds work.
3. Keep your payout process: shops request payouts, you pay them by bank transfer and mark them paid in the admin dashboard.

## 10. Make yourself the admin

Run once from your host's shell (or Railway/Render's "run command"):
```
node dist/db/make-admin.js you@example.com
```
Sign up in the app with that email first. Then open `https://api.yourdomain.com/admin/`.

## 11. Build the phone app (Expo EAS)

1. Create a free account at expo.dev and in PowerShell run, inside `apps\mobile`:
   ```
   npm install -g eas-cli
   eas login
   eas init
   ```
2. Open `apps/mobile/eas.json` and replace `https://api.YOURDOMAIN.com` with your real API address.
3. **Android test build (a file you install on your phone):**
   ```
   eas build --platform android --profile preview
   ```
   When it finishes, open the link on your phone and install the app. Real push notifications work in this build (not in Expo Go).
4. **Store builds:**
   ```
   eas build --platform android --profile production
   eas build --platform ios --profile production
   ```
   - Google Play needs a developer account (one-time fee). iPhone apps need an Apple Developer account (yearly fee).
   - Check Apple's and Google's rules for selling **coins** inside the app before you submit: digital goods often have to use their own in-app purchase. Ask me and I'll add it.

## 12. Before inviting people

- [ ] Lawyer has reviewed the Terms, Privacy Policy and Community Rules (served at `https://api.yourdomain.com/legal/`).
- [ ] The repo is private; GitHub secret scanning is on.
- [ ] Test payments, a refund and a payout all worked.
- [ ] Sign-up email codes arrive in a real inbox (check spam).
- [ ] You uploaded a video from your phone and it plays on another phone.
- [ ] Database backups are on (Neon keeps history; check the plan's retention).
- [ ] You know where to read errors: admin dashboard → Errors, and your host's logs.

## If something goes wrong

| Problem | Likely cause |
| --- | --- |
| Server won't start, says "Invalid environment" | A variable is missing or misspelled; the message names it |
| "must not be local in production" | `STORAGE_DRIVER` or `VIDEO_DRIVER` still set to `local` |
| App says "Cannot reach BMUETTE" | Wrong `EXPO_PUBLIC_API_URL` in `eas.json`, or the server is down |
| Payment done but order stays unpaid | Webhook address or secret hash is wrong; look at the admin dashboard → Webhooks |
| Videos upload but won't play | Stream webhook not set (step 7) or `CF_STREAM_CUSTOMER_CODE` wrong |
| No sign-up emails | Resend domain not verified, or `EMAIL_FROM` uses a different domain |
