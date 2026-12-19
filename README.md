# Aangan Market

[Open the hosting guide](PUBLISHING.md)

A Next.js storefront and operations dashboard for an India-focused homewares shop. The sample catalog, public discovery tools, festival preview, and local sample checkout run without provider credentials.

[Run and deployment guide](RUN_AND_DEPLOY.md) covers the commands, every environment variable, Firebase setup, and Vercel deployment.

[API credential setup](API_KEYS_SETUP.txt) shows where to obtain Firebase, Shiprocket, Razorpay, and Gemini credentials.

## Run locally

From this folder with Node.js 22 or later:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The dashboard is at http://localhost:3000/admin. Sample checkout creates a browser-local test record only. Sample admin changes to themes, banners, coupons, products, and categories are saved in this browser and reflected on the storefront.

## Themes and promotions

In the dashboard, open **Festival themes** to activate a preset immediately or schedule it with a start and end time. The base theme resumes when the schedule ends. Under **Banners**, create an offer with a destination and placement. Show or hide it and move it up or down within its placement. Under **Coupons**, create the discount code separately so the banner can advertise it and checkout can validate it.

## Connect Firebase

1. In Firebase Console create a Firebase project, register a web app, and enable Firestore and Storage.
2. Enable Email/Password, Email link, and Phone under Authentication. Add your deployed web domain and your development domain to Authorized Domains where appropriate. For phone login, set the SMS regions and configure Firebase test numbers for development.
3. Copy `.env.example` to `.env.local` and fill in the public web app settings and private service account fields. Paste the service account private key in quotes with literal backslash-n separators. Keep the private values on the server.
4. Deploy `firestore.rules` and `storage.rules` to your Firebase project with Firebase CLI or copy them into the console. The browser subscribes to public catalog, promotion and theme updates and can read its own orders. All Firestore writes go through the verified Next.js API. Storage accepts catalog photos from admin claims.
5. Register and verify the first staff account via the storefront, then copy its Firebase UID. Run `node --env-file=.env.local scripts/bootstrap.mjs FIREBASE_USER_UID`. Sign back in to refresh the claim.
6. In `/admin`, create products and upload actual catalog images. An empty live collection displays an empty storefront.
7. Restart the server after env changes. When deploying, enter the same env values in your Node host and set browser Firebase values before building. Next.js inlines the public config at build time.

## Providers

| Provider | Environment and account setup |
| --- | --- |
| Gemini | Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. Generate product copy from an admin product edit and review before saving. |
| Razorpay | Set `PAYMENT_GATEWAY_KEY_ID`, `PAYMENT_GATEWAY_KEY_SECRET`, and `PAYMENT_WEBHOOK_SECRET`. In test mode, register the public HTTPS endpoint `/api/hooks/razorpay` for `payment.captured`. Enable the payment methods you want in your account. The app matches recorded payments to the gateway order and amount. |
| Shiprocket | Set `LOGISTICS_API_EMAIL`, `LOGISTICS_API_PASSWORD`, `LOGISTICS_PICKUP_PINCODE`, and `LOGISTICS_WEBHOOK_TOKEN`. Configure courier tracking callbacks at `/api/hooks/courier-tracking` using the shared `x-api-key`. Enter a shipment ID from the Shiprocket account in the dashboard to assign an AWB and generate a label, or attach an existing AWB before relying on callbacks. [Shiprocket API reference](https://apidocs.shiprocket.in/) Without courier credentials, the app returns a store estimate. |

## Checks and handoff

- `npm test` verifies coupon boundaries, stock checks, checkout inputs, webhook authentication, and theme scheduling.
- `npm run check` type-checks the app. `npm run build` compiles the Node-hosted production bundle.
- Preview acceptance: filter the catalog, inspect a product and a delivery estimate, add an item, apply `AANGAN10` to a qualifying bag, place a sample COD order, and check the account timeline. Confirm refresh preserves guest cart and sample order history.
- Before taking live orders, test Firebase account verification and Storage upload in a real project, and execute sandbox checkout, signed capture callbacks, courier callbacks, and concurrent checkouts. No service credentials are included.
- Pending production work includes automatic release/reconciliation of abandoned online-payment inventory holds, refund and cancellation workflows, automatic Shiprocket shipment creation, provider rate limiting, and a full browser regression suite. The local preview passed the browser sample COD flow and festival switch. Online checkout reserves stock atomically before opening Razorpay. Use COD until online reservation recovery has been validated for your operation.
- Brand, sample merchandise, and text are placeholders for your real catalog. Built-in ImageGen produced the local hero and product photos from two briefs: an Indian homewares still life with brass, ceramic, and block-printed cloth, and a four-quadrant catalog sheet with a mug, cushion, brass bowl, and vases. Assets are in `public/images/`.

Deployment requires a Node.js host that can run the Firebase Admin SDK, plus your provider accounts and credentials.
