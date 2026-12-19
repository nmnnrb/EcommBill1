# Aangan Market · Website deployment

[**nmnnrb/EcommBill1**](https://github.com/nmnnrb/EcommBill1) · Reviewed main at `2302205` on 19 December 2026. This is a source and configuration review. Build, device, provider and account checks still need to be run for your release.

[Hosting](#hosting-this-project)

Project references — [RUN_AND_DEPLOY.md](RUN_AND_DEPLOY.md) · [API_KEYS_SETUP.txt](API_KEYS_SETUP.txt)

This checkout is a web project. Browser deployment uses the hosting steps below. Play Console app bundles and native AdMob identifiers apply to a separate Android product.

## Hosting this project

This Next.js shop needs server routes for orders, product management and provider callbacks. A build without credentials shows sample content. Test separately before accepting real payments.

| Dashboard field | Enter |
| --- | --- |
| New service | Web Service |
| Name | `aangan-market` or an available variant |
| Branch | `main` after reviewing the release commit |
| Root directory | Blank |
| Runtime | Node |
| Build command | `npm ci && npm run build` |
| Start command | `npm run start -- --hostname 0.0.0.0 --port $PORT` |
| Health check | `/` |
| Plan and region | Use a paid always-on instance for live traffic. Choose a region near the database and intended users. |
| Auto-deploy | Off for the first controlled deployment |
| Environment | `NODE_VERSION=22` and the variables below |
In Firebase Console → Project settings → General → Your apps, register a web app. Add the six browser variables to Render’s Environment tab from that same app, then rebuild.

| Variable | Web configuration field |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

Enable the actual login providers and add the final host under Authentication → Settings → Authorized domains. Test authorization rules with an unrelated user as well as an admin. Public Firebase configuration cannot replace access control.

1. Create Firestore and Storage in the selected region. Compare `firestore.rules` and `storage.rules` against any existing rules before publishing. For a dedicated project follow [the rules and admin bootstrap](RUN_AND_DEPLOY.md). Register the owner, verify the UID in Firebase Auth and run `node --env-file=.env.local scripts/bootstrap.mjs YOUR_FIREBASE_USER_UID` privately. Sign in again to refresh the claim.
2. Add server-only `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from that project’s scoped service account. Preserve the PEM line breaks. Never prefix these with NEXT_PUBLIC. For optional product copy set `GEMINI_API_KEY` and an available `GEMINI_MODEL`.
3. For Razorpay use test values for `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET` and a new `PAYMENT_WEBHOOK_SECRET`. Register the HTTPS `/api/hooks/razorpay` endpoint and confirm signed delivery. For Shiprocket set `LOGISTICS_API_EMAIL`, `LOGISTICS_API_PASSWORD`, `LOGISTICS_PICKUP_PINCODE` and `LOGISTICS_WEBHOOK_TOKEN`. Configure `/api/hooks/shiprocket` with the matching `x-api-key` header.
4. Test storefront, non-admin denial, owner product upload, catalog, inventory, checkout, webhook retries and shipping updates. Confirm prices, policies, tax, refunds and fulfillment before switching to live credentials. A sample order in a browser does not establish a working checkout.

### Hosting, DNS and launch checks

1. **Choose the host before buying anything.** [Render](https://dashboard.render.com/) supplies an HTTPS `onrender.com` address. A static site serves exported files. A Web Service runs a process. A Background Worker runs jobs without a public URL. Choose the recipe above, including its release restrictions. Use [pricing](https://render.com/pricing) to total monthly compute for each service, storage, databases, traffic, backups and build minutes. Set billing alerts. [Free compute](https://render.com/docs/free) can sleep and local writes can disappear. Keep customer records and uploads on backed-up persistent storage.
2. **Connect GitHub**. Sign in, enable two-factor authentication, create or select a workspace and optionally a project. Choose New → the service type above → Git Provider → GitHub → Configure. Grant access to this repository, including private access if needed. Choose the owner/repository shown at the top. Choose a unique service name and the tested branch. Leave root blank for the repo root. Paths and commands are relative to the selected root. Use a nearby permitted region for compute and its database.
3. **Fill the form**. Use the runtime and commands in the recipe. Static sites need a publish directory containing `index.html` and no start command. A Docker service uses its Dockerfile and context, with Docker Command left blank to run CMD unless specified. A Node web process must listen on `0.0.0.0` and the service port. Set the instance type, one instance initially, health path if supplied, and any required persistent disk **before** the first data write.
4. **Environment → Add variable**. Enter each key and its value separately without shell `export`, wrapping quotes or copied equals signs. Use Secret Files for required private files. Omit optional keys until configured. Browser bundles, public prefixes and static assets are readable by visitors. Use separate test and production credentials. Leave advanced filters, pre-deploy command and Docker command blank unless required above. Turn automatic deploys and previews off for the first review, especially for private apps.
5. **Deploy and verify**. Select Create or Deploy. Follow Events and Logs through clone, install, build and ready. Open the generated URL in a signed-out browser. For a private pilot, restrict access before any public ingress or customer data. A random URL alone offers no access control. Check reloads on nested routes, mobile layout, blocked unauthorized actions, persistence after restart and logs for accidental data exposure.
6. **Optional domain**. At a registrar such as [Porkbun](https://porkbun.com/) or [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/), search the desired name, compare renewal cost and TLD restrictions, purchase under an account you control, verify contact email, enable two-factor authentication and auto-renew. A separate shared-hosting package is unnecessary. Keep existing mail and verification records.
7. **Render → service → Settings → Custom Domains → Add**. Enter just the hostname. At the authoritative DNS provider add the record Render shows. For `www` or `app` this is commonly a CNAME pointing to the assigned service hostname without `https://` or a path. For the apex `@` follow the displayed ALIAS, flattened CNAME or A instructions. Remove only conflicting web records after recording their old values. For a VM use its own DNS and TLS instructions instead. Select Verify and wait for HTTPS. Check the canonical redirect, update OAuth origins, callbacks, allowed hosts and API URLs, then rebuild any client with baked-in URLs.
8. **When updating**. Back up persistent data and test restoration. Use staging with isolated credentials, check migrations and keep older clients compatible. Merge reviewed code into the deployment branch and choose Manual Deploy → Deploy latest commit, or use automatic deploy after validation. Confirm the commit in Events and retest. For a failure redeploy the last good build if compatible with the database. Reverting code does not reverse migrations or restore files. Use versioned assets and check cached clients after a web update.

| Symptom | First check |
| --- | --- |
| Repository missing | Correct GitHub owner, installation access and branch |
| Build fails | Root path, case-sensitive names, runtime and lockfile, missing build-time environment |
| No open port or 502 | Start command, public bind address, port, health path and crash logs |
| Blank site or 404 | Publish folder, index file and asset base paths. Add a rewrite only if the app actually uses client-side routing. |
| Login or API fails | HTTPS hostname, callback path, trusted origins, cookies and server credentials |
| Content vanishes on deploy | Disk mount, database URL, backups and number of writers |

[Static sites](https://render.com/docs/static-sites) · [Web services](https://render.com/docs/web-services) · [Domains](https://render.com/docs/custom-domains) · [Deploys](https://render.com/docs/deploys)

## Keep a release record

| Date | Source commit | Version or deployment ID | Tested by | Result and recovery plan |
| --- | --- | --- | --- | --- |
| Fill at release | | | | |
