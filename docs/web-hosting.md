# Web hosting

How the web build of the client is published, the way iOS players reach the
game (D-24, D-33, #230). Read it to understand the setup, to rebuild it in
another AWS account, or to fix a broken deploy.

Site: **https://d213qkfo8sbtyk.cloudfront.net**

## 1. How it fits together

```
merge to main ──> GitHub Actions (deploy-web.yml)
                    │ expo export --platform web
                    │ aws s3 sync / cp  (access key of an IAM user)
                    v
                  S3 bucket hexablock-web (private)
                    │ read only by the distribution (OAC)
                    v
                  CloudFront ── adds COOP / COEP ──> Safari on iOS
                                                       │ login, sync, scores
                                                       v
                                         API on Render (CORS_ORIGINS)
```

| Piece | What it does |
|---|---|
| S3 bucket `hexablock-web` (`us-east-2`) | Stores the files of `dist/`. Public access is blocked. |
| CloudFront distribution | Serves the site over HTTPS from the bucket and caches it near the player. |
| Origin access control (OAC) | Lets only this distribution read the bucket. |
| Response headers policy `hexablock-web-isolation` | Adds the two headers expo-sqlite needs (§2). |
| IAM user `hexablock-web-deploy` | The identity GitHub Actions uses to upload files. |
| Budget "zero spend" | Emails the owner as soon as the account spends anything. |

## 2. Why the site needs COOP and COEP

On the web, `expo-sqlite` runs SQLite as WebAssembly (`wa-sqlite`) in a web
worker and stores the file in the browser's private file system (OPFS). It
needs `SharedArrayBuffer`, which browsers only enable when the page is
*cross-origin isolated*: every response must carry

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Without them the page loads but the database never opens, so the game does
not start. S3 cannot add headers; CloudFront does it with a response headers
policy. Check it in the browser console: `crossOriginIsolated` must be `true`.

Source: MDN, "SharedArrayBuffer: Security requirements"
(https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer#security_requirements).

## 3. Setting it up in the AWS console

Done once, by hand, in the console of the account that owns the site. The
names below are the ones in use; another account can choose its own and
update the GitHub variables (§4).

1. **Budget.** Billing and Cost Management → Budgets → Create budget → Use a
   template → **Zero spend budget**, with the owner's email.
2. **Bucket.** S3 → Create bucket: general purpose, name `hexablock-web`
   (names are unique across AWS), keep **Block all public access** on and
   everything else by default. Do not turn on static website hosting.
3. **Headers policy.** CloudFront → Policies → Response headers → Create:
   name `hexablock-web-isolation`; under **Custom headers** add the two
   headers of §2, each with **Override origin** checked.
4. **Distribution.** CloudFront → Distributions → Create distribution:
   1. Name `hexablock-web`, single website, no domain.
   2. Origin type **Amazon S3**, origin the bucket, origin path empty; keep
      **Allow private S3 bucket access to CloudFront** checked (it creates
      the OAC and writes the bucket policy), and the recommended origin and
      cache settings (HTTPS redirect, `CachingOptimized`).
   3. **Do not enable security protections** (AWS WAF has a monthly fee and
      there is no server code to protect).
   4. Billing **Pay-as-you-go**; create it.
   5. General → Settings → Edit: **Default root object** `index.html`.
   6. Behaviors → `Default (*)` → Edit: **Response headers policy**
      `hexablock-web-isolation`.
5. **Deploy user.** IAM → Users → Create user `hexablock-web-deploy`,
   without console access and without policies. Then, on the user,
   Permissions → Add permissions → **Create inline policy** → JSON:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "ListTheWebBucket",
         "Effect": "Allow",
         "Action": "s3:ListBucket",
         "Resource": "arn:aws:s3:::hexablock-web"
       },
       {
         "Sid": "UploadAndDeleteWebFiles",
         "Effect": "Allow",
         "Action": ["s3:PutObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::hexablock-web/*"
       },
       {
         "Sid": "ClearTheCloudFrontCache",
         "Effect": "Allow",
         "Action": "cloudfront:CreateInvalidation",
         "Resource": "arn:aws:cloudfront::<ACCOUNT_ID>:distribution/<DISTRIBUTION_ID>"
       }
     ]
   }
   ```

   Name it `hexablock-web-deploy`. Nothing else is allowed: the key cannot
   create resources, read other buckets or spend money.
6. **Access key.** On the user, Security credentials → Create access key →
   "Application running outside AWS". AWS shows the secret only once: paste
   both parts straight into GitHub (§4), never into a file or a chat.

Two limits of the AWS **Free plan** met on the way:

- Creating an OIDC identity provider requires upgrading to the paid plan, so
  GitHub uses an access key instead of a role (trade-off in §7).
- Creating a standalone (*managed*) policy failed with "A managed policy must
  have a version string" even with a valid document; the same document works
  as an *inline* policy on the user.

## 4. GitHub configuration

Repository → Settings → Secrets and variables → Actions.

| Name | Kind | Value |
|---|---|---|
| `AWS_ACCESS_KEY_ID` | Secret | Access key id of `hexablock-web-deploy` |
| `AWS_SECRET_ACCESS_KEY` | Secret | Its secret access key |
| `AWS_REGION` | Variable | `us-east-2` |
| `WEB_BUCKET` | Variable | `hexablock-web` |
| `WEB_DISTRIBUTION_ID` | Variable | The distribution's id (starts with `E`) |

## 5. What a deploy does

`.github/workflows/deploy-web.yml` runs on every push to `main` that touches
more than `admin/`, `docs/`, `harness/` or Markdown files, and from the
Actions tab (*Run workflow*). Deploys never cancel each other halfway; a new
one waits.

1. `npm ci` (its `postinstall` copies `canvaskit.wasm` to `public/`) and
   `npx expo export --platform web --output-dir dist`, with
   `EXPO_PUBLIC_API_URL` inlined into the bundle.
2. Stops if `index.html`, `favicon.ico`, `canvaskit.wasm` or the `wa-sqlite`
   wasm is missing. Moves CanvasKit to `assets/canvaskit.<hash>.wasm` and
   updates its preload URL in `index.html`. CI runs both steps on every pull
   request.
3. Uploads `_expo/` and `assets/`, whose names carry a content hash, with
   `Cache-Control: public, max-age=31536000, immutable`, and deletes the old
   ones.
4. Uploads `index.html`, `metadata.json` and `favicon.ico`, whose names
   never change, **after** the hashed files and with `no-cache`, so a new
   `index.html` never points to a missing file and browsers always check for
   a new version.
5. Serves every `.wasm` as `application/wasm`; browsers refuse to compile
   WebAssembly with another type.
6. Invalidates `/*` in CloudFront (1,000 invalidation paths a month are
   free).

## 6. The API: CORS on Render

The browser sends the site's origin with every API call, so the backend must
list it in `CORS_ORIGINS` (backend `render.yaml` and README):
`https://d213qkfo8sbtyk.cloudfront.net`, with no path and no trailing slash.
If the distribution changes, change that value too, or login, progress sync
and score submission fail with a CORS error in the console. The game itself
keeps working offline.

## 7. Trade-offs

- **Access key instead of OIDC.** A key does not expire on its own; if it
  leaks, someone can change or delete the site's files until the key is
  deleted, and nothing else. Rotate it by creating a second key, updating
  the two secrets and deleting the old key. If the account moves to the paid
  plan, replace it with an OIDC role limited to `main` and remove the user.
- **Session token in `localStorage`.** `expo-secure-store` has no web
  implementation, so on the web the account session is kept in
  `localStorage` (`platform-key-value-storage.web.ts`). It survives reloads,
  but it is not encrypted like the Android Keystore and any script on the
  page can read it. The site loads no third-party scripts.
- **One storage engine everywhere.** The web uses the same SQLite adapters
  as Android through `expo-sqlite`'s web build, instead of separate web
  adapters (D-33). The price is the COOP/COEP requirement of §2 and about
  0.6 MB of extra WebAssembly.

## 8. Cost

Expected cost: zero. CloudFront's always-free tier covers 1 TB of transfer
and 10 million requests a month; the site is a few MB (the first visit
downloads about 4 to 5 MB compressed, mostly `canvaskit.wasm`), and S3
stores a few MB. The zero spend budget warns at the first cent.

## 9. Troubleshooting

| Symptom | Likely cause |
|---|---|
| `403` with `x-cache: Error from cloudfront` | The bucket is empty or `index.html` is missing: run the workflow. |
| Blank page, `crossOriginIsolated` is `false` | The headers policy is not on the `Default (*)` behavior. Check with `curl -sI <site> \| grep -i cross-origin`. |
| Blank page, wasm compile error in the console | A `.wasm` file was uploaded without `application/wasm`. |
| Old version after a deploy | The invalidation failed or has not finished; check the workflow log. |
| CORS error on login | The site's origin is missing from `CORS_ORIGINS` on Render (§6). |
| Deploy fails with `AccessDenied` | The key was deleted or the inline policy names another bucket or distribution. |

To try the export locally, serve `dist/` with the two headers of §2; the
Expo web dev server (`npx expo start --web`) does not send them with the
page, so SQLite fails there.
