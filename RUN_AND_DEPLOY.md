# Run and deploy Aangan Market

## Run locally on Windows

Install [Node.js 22 or later](https://nodejs.org/) and [Git](https://git-scm.com/install), then open PowerShell.

```powershell
git clone https://github.com/nmnnrb/EcommBill1.git
cd EcommBill1
npm.cmd ci
npm.cmd run dev
```

Open [the storefront](http://localhost:3000) and [the admin dashboard](http://localhost:3000/admin). With no environment file, the app runs a sample shop. Sample orders, offer banners, and theme changes stay in your browser.

For a production build on your machine, stop the dev server, then run:

```powershell
npm.cmd test
npm.cmd run build
npm.cmd start
```

## Values to change

Copy the template using `Copy-Item .env.example .env.local`. Edit **.env.local** in the repo root. Use all Firebase values from the same project. Restart the local server after editing the file.

| Environment variable | Value to put in it |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase Console → Project settings → Your apps → Web app `apiKey`. |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Web app `authDomain`, usually `YOUR_PROJECT_ID.firebaseapp.com`. |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Web app `projectId`. |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Copy the exact web app `storageBucket` value, including its suffix. |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Web app `messagingSenderId`. |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Web app `appId`. |
| `FIREBASE_PROJECT_ID` | Service account JSON `project_id`, matching the web app project. |
| `FIREBASE_CLIENT_EMAIL` | Service account JSON `client_email`. |
| `FIREBASE_PRIVATE_KEY` | Service account JSON `private_key` including the PEM header and footer. In `.env.local`, wrap the value in double quotes and retain the literal backslash-n sequences. A hosting environment field can use the actual multiline PEM value. |
| `GEMINI_API_KEY` | Google AI Studio API key. Leave empty if you are skipping AI copy generation. |
| `GEMINI_MODEL` | Model available to your Gemini account. The starter is `gemini-2.5-flash`. |
| `PAYMENT_GATEWAY_KEY_ID` | Razorpay dashboard API key ID. Start with Test Mode. |
| `PAYMENT_GATEWAY_KEY_SECRET` | Matching Razorpay test key secret. |
| `PAYMENT_WEBHOOK_SECRET` | Secret configured for this app's Razorpay webhook. |
| `LOGISTICS_API_EMAIL` | Shiprocket API-user email. |
| `LOGISTICS_API_PASSWORD` | Shiprocket API-user password. |
| `LOGISTICS_PICKUP_PINCODE` | Six-digit origin PIN code for your pickup location. |
| `LOGISTICS_WEBHOOK_TOKEN` | Shared secret your Shiprocket webhook sends in the `x-api-key` header. |

The Firebase web app configuration goes into the browser bundle. Keep the Admin service account and other provider secrets in server environment variables. The repository includes only the empty template.

## Firebase setup and first admin

1. In Firebase Console, register a web app, create the Firestore database and Storage bucket, and enable the Authentication providers you plan to use. Email/Password, Email link, and Phone are supported. Add `localhost` for development and your deploy domain under **Authentication → Settings → Authorized domains**. For SMS, configure your allowed regions and test phone numbers.
2. If this is an existing Firebase project, review the included rules alongside your current rules before deploying. For a dedicated project, replace `YOUR_FIREBASE_PROJECT_ID` in these commands with the actual ID. [Firebase rules deployment](https://firebase.google.com/docs/rules/manage-deploy)

   ```powershell
   npx.cmd firebase-tools login
   npx.cmd firebase-tools deploy --only firestore:rules,storage --project YOUR_FIREBASE_PROJECT_ID
   ```

3. Sign up through the app and verify the account. Copy its UID from **Firebase → Authentication → Users**. From the repo root, replace `YOUR_FIREBASE_USER_UID`:

   ```powershell
   node --env-file=.env.local scripts/bootstrap.mjs YOUR_FIREBASE_USER_UID
   ```

4. Sign out and back in to refresh the admin claim. Open `/admin`, add your real products and photos, and set offers and themes. The live catalog starts empty.

## Deploy from GitHub to Vercel

1. In Vercel, create a project by importing [nmnnrb/EcommBill1](https://github.com/nmnnrb/EcommBill1). Use the **Next.js** preset, repository root, and Node.js 22 or newer. Leave the normal Next.js build settings. [Next.js on Vercel](https://vercel.com/kb/guide/nextjs-on-vercel-vs-netlify)
2. Add the Firebase values and any optional provider values from the table under **Project Settings → Environment Variables**. Choose Production for the live store. Use separate provider test credentials and a dedicated Firebase project for Preview if you enable it. Deploy or redeploy after setting the variables, because Next.js embeds the public Firebase settings during the build. [Vercel environment variables](https://vercel.com/docs/environment-variables)
3. Add the assigned domain in Firebase Authentication. Open both `/` and `/admin` on the deployed domain and check sign-in, a test upload, and a storefront theme or banner change.
4. For Razorpay, configure `https://YOUR_DOMAIN/api/hooks/razorpay` for `payment.captured`. For Shiprocket, configure `https://YOUR_DOMAIN/api/hooks/courier-tracking` with the shared token. Use test credentials and verify callbacks before accepting real orders. The [project README](README.md) lists pending release work, including abandoned online-payment inventory recovery.

On another Node.js host, configure the same variables, build with `npm ci && npm run build`, and launch with `npm start`. The application requires a Node.js server for its API routes.
