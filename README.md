# Phethie's Beauty and Glamour: website

Production website for **Phethie's Beauty and Glamour**, a nail, lash and hair studio in Braamfontein, Johannesburg.
A fast static website with a live price list, WhatsApp booking, and a moderated comments and reviews system, hosted entirely on AWS.

| | |
|---|---|
| Live site | https://www.phethiesbeauty.co.za |
| CloudFront address | https://d260k120swgcmk.cloudfront.net |
| Admin page | https://www.phethiesbeauty.co.za/admin.html (password protected, hidden from search engines) |
| Address | 91 Juta Street, Braamfontein, Johannesburg |
| WhatsApp | 074 343 4539 / 063 187 9586 |
| Facebook | https://www.facebook.com/profile.php?id=61589387414254 |
| AWS account / region | 437860542285 / `af-south-1` (Cape Town) |

## Contents

1. [Architecture](#1-architecture)
2. [How it works](#2-how-it-works)
3. [Repository layout](#3-repository-layout)
4. [Frontend](#4-frontend)
5. [Comments backend](#5-comments-backend)
6. [Configuration reference](#6-configuration-reference)
7. [Local development and testing](#7-local-development-and-testing)
8. [Deployment](#8-deployment)
9. [Operations runbook](#9-operations-runbook)
10. [Security](#10-security)
11. [Troubleshooting](#11-troubleshooting)
12. [Investigation: why deploying via git did not work](#12-investigation-why-deploying-via-git-did-not-work)
13. [Recommendations and roadmap](#13-recommendations-and-roadmap)
14. [Things still to confirm](#14-things-still-to-confirm)

---

## 1. Architecture

![Runtime architecture](docs/architecture.png)

The system has two halves that never depend on each other at runtime:

- **Static website:** HTML, CSS and JavaScript files in a **private S3 bucket**, served worldwide through **CloudFront** (HTTPS, caching, Origin Access Control). There is no web server to maintain.
- **Comments backend:** an **API Gateway HTTP API** in front of one **Lambda** function that stores comments in **DynamoDB**. The browser calls it directly with `fetch`. If the backend is down, the website still works; only the comments section shows a friendly message.

Bookings do not touch AWS. The booking form builds a pre-filled message and opens **WhatsApp** (`wa.me`), so the owner confirms every appointment personally.

### Components

| Component | Service | Purpose | Notes |
|---|---|---|---|
| Website files | S3 `phethies-beauty-437860542285` | Stores `index.html`, CSS, JS, images | Private; read only through CloudFront |
| CDN | CloudFront `E90XOUCAX1Q2H` | HTTPS, global caching, compression | Uses Origin Access Control `phethies-beauty-oac` (SigV4) |
| API | API Gateway HTTP API | Public endpoint for comments, CORS, throttling | Created by the SAM stack |
| Logic | Lambda `nodejs22.x`, arm64, 256 MB, 10 s | Validation, moderation, storage | Single function, tiny router, no dependencies (AWS SDK v3 is built into the runtime) |
| Data | DynamoDB (on-demand) | Comments | Point-in-time recovery on; table is **retained** if the stack is deleted |
| Logs | CloudWatch Logs | Lambda logs | Created automatically |
| Access | IAM | Lambda role: CRUD on the one table; GitHub deploy role via OIDC | Least privilege |
| Delivery | `deploy.sh`, GitHub Actions, SAM CLI | See section 8 | |

### Delivery pipeline

![Delivery pipeline](docs/pipeline.png)

---

## 2. How it works

### 2.1 A visitor browses the site

1. The browser requests `https://www.phethiesbeauty.co.za`. DNS points to CloudFront.
2. CloudFront serves the page from its cache, or fetches it from S3 on a cache miss.
3. The page loads Google Fonts (Playfair Display, DM Sans) and `js/config.js`, `js/script.js`, `js/comments.js`.

### 2.2 A visitor books

```mermaid
sequenceDiagram
    actor V as Visitor
    participant S as Website (browser)
    participant W as WhatsApp
    V->>S: Ticks services in the price list
    S->>S: Totals prices, syncs ticks into the booking form
    V->>S: Fills name, date, time and notes, presses Send
    S->>W: Opens wa.me/27743434539 with a pre-filled message
    W-->>V: Visitor sends the message to the owner
    Note over V,W: The owner confirms availability and price on WhatsApp
```

The message lists every selected service with its price, an estimated total (shown as "from R..." when a price is a minimum), the favourite polish shade if chosen, and the preferred date and time.

### 2.3 A visitor leaves a comment, the owner approves it

```mermaid
sequenceDiagram
    actor V as Visitor
    participant API as API Gateway
    participant L as Lambda
    participant D as DynamoDB
    actor O as Owner
    V->>API: POST /comments (name, rating, text)
    API->>L: invoke
    L->>L: validate, trap bots, reject links
    L->>D: put item, status = PENDING
    L-->>V: 201 "Your comment will appear once we have read it"
    O->>API: GET /admin/comments (x-admin-key)
    API->>L: invoke
    L->>D: query byStatus = PENDING
    O->>API: POST /admin/comments/{id}/approve
    L->>D: set status = APPROVED
    V->>API: GET /comments
    L->>D: query byStatus = APPROVED
    L-->>V: approved comments, count, average rating
```

---

## 3. Repository layout

```
.
├── index.html               The whole public site (single page)
├── admin.html               Private moderation page (noindex)
├── css/style.css            All styling
├── js/
│   ├── config.js            API address for comments (the only file edited after backend deploy)
│   ├── script.js            Price list, booking form, WhatsApp message, animations, polish picker
│   └── comments.js          Loads and submits comments
├── assets/                  Logo and photos (.webp used on the page, .jpg kept as originals/previews)
├── backend/
│   ├── template.yaml        AWS SAM template: DynamoDB + API Gateway + Lambda
│   ├── src/index.mjs        Lambda code
│   ├── test/handler.test.mjs   Backend tests (no AWS needed)
│   └── README.md            Backend deploy steps
├── infra/
│   └── github-deploy-role.yaml  IAM role + OIDC trust for GitHub Actions
├── scripts/
│   └── check-deploy.sh      Read-only health check of the whole deployment chain
├── docs/                    Architecture diagrams (PNG)
├── .github/workflows/deploy.yml   GitHub Actions deployment
├── deploy.sh                Manual deployment with the AWS CLI
├── robots.txt, sitemap.xml  Search engine files
└── README.md                This file
```

There is no build step, framework or package manager for the website itself. Editing a file and deploying it is the whole workflow.

---

## 4. Frontend

### 4.1 Page sections (in order)

Services, Prices, Gallery, Pick your polish, About ("Our story"), Offers, Booking, Reviews, FAQ and Contact (Visit us), plus a scrolling two-lane banner and a floating WhatsApp button.

### 4.2 Price list and multi-select

Prices live **only in `index.html`**, as checkboxes:

```html
<input class="pick" type="checkbox" value="Lashes: Classic full set"
       data-min="350" data-max="350" data-label="R350" />
```

| Attribute | Meaning |
|---|---|
| `value` | Name used in the booking form and WhatsApp message |
| `data-min`, `data-max` | Used for the estimated total (a range such as R150 to R200 has different values) |
| `data-label` | Text shown next to the item |
| `data-from="1"` | Marks a "from" price, so totals read "from R..." |

To change a price, edit that checkbox's attributes **and** the visible price text beside it. The booking form's treatment tabs are generated from these checkboxes in JavaScript, so there is one source of truth. Groups are ordered by starting price (Toes, Gel Nails, Acrylic Nails, Lashes, Hair). Massage has no published prices yet and is handled as an enquiry.

Ticking an item in the price list ticks it in the booking form and the reverse. A sticky bar shows the count and estimated total.

### 4.3 Booking form

Treatments are split into category tabs (Toes, Gel Nails, Acrylic Nails, Lashes, Hair, Other) with a count badge per tab. On submit, `script.js` validates the date (today or later), builds the message and opens WhatsApp. Nothing is sent to or stored on AWS.

### 4.4 Comments UI

`comments.js` reads `window.PHETHIE_API` from `config.js`. If it is empty, the form is hidden and the section says "Comments are coming soon". All comment text is inserted with `textContent`, never as HTML, so a visitor cannot inject markup.

### 4.5 Animations

Butterflies in the hero (CSS keyframes), "Pick your polish" colour picker, counting price total with a sparkle burst, and the scrolling banner. All of them respect `prefers-reduced-motion`.

### 4.6 SEO and sharing

Canonical URL, Open Graph and Twitter card tags, `HealthAndBeautyBusiness` structured data (address and both phone numbers), `sitemap.xml`, and a `robots.txt` that keeps `/admin.html` out of search results.

### 4.7 Accessibility

Native `details`/`summary` accordions, labelled form controls, visible focus rings on custom controls, `aria-live` on the comments list, screen-reader-only labels on star ratings, reduced-motion support.

### 4.8 Caching

| Files | `Cache-Control` | Why |
|---|---|---|
| `index.html` | `public,max-age=300` | Content changes often |
| `css/`, `js/` | `public,max-age=3600` | Reasonable freshness |
| Images | `public,max-age=2592000` (30 days) | Rarely change |
| `admin.html` | `no-store` | Never cache the admin page |

Every deploy also creates a CloudFront invalidation for `/*`.

---

## 5. Comments backend

Defined in `backend/template.yaml` (SAM) as the CloudFormation stack **`phethies-comments`** in `af-south-1`.

### 5.1 API

| Method and path | Who | What it does | Responses |
|---|---|---|---|
| `GET /comments` | Public | Up to 100 approved comments, newest first, plus `count` and `average` | 200 |
| `POST /comments` | Public | Submits a comment as `PENDING` | 201, 400 (validation), 413 (too large) |
| `GET /admin/comments?status=PENDING\|APPROVED` | Admin | Lists comments (up to 200), with ids | 200, 401 |
| `POST /admin/comments/{id}/approve` | Admin | Makes a comment public | 200, 401, 404 |
| `DELETE /admin/comments/{id}` | Admin | Deletes a comment permanently | 200, 401 |

Admin routes need the header `x-admin-key`. Public responses never include internal ids.

### 5.2 Data model (DynamoDB)

| Attribute | Type | Notes |
|---|---|---|
| `id` | String, partition key | UUID |
| `name` | String | 1 to 60 characters |
| `rating` | Number | Whole number 1 to 5 |
| `text` | String | 3 to 600 characters |
| `createdAt` | String | ISO 8601 timestamp |
| `status` | String | `PENDING` or `APPROVED` |

Global secondary index **`byStatus`**: partition key `status`, sort key `createdAt`, so each list is one cheap query already in date order. Billing is on-demand. The table has `DeletionPolicy: Retain` and point-in-time recovery.

### 5.3 Validation and abuse protection

- Every comment is held as `PENDING`. **Nothing is public until approved.**
- A hidden form field (`website`) traps bots. If filled in, the API answers "success" but stores nothing.
- Comments or names containing web links are rejected.
- Control characters are stripped; the request body is limited to 4,000 characters.
- Throttling: API-wide 10 requests/second (burst 20); `POST /comments` limited to 1 request/second (burst 3).
- CORS only allows the origins listed in the `AllowedOrigins` parameter.
- The admin key is compared in constant time.

> Throttling on API Gateway is **per route, not per visitor**. A determined attacker could use up the posting allowance for everyone. The approval queue limits the damage, and section 13 lists stronger options.

### 5.4 Tests

`node backend/test/handler.test.mjs` runs the handler against an in-memory store and checks validation, the bot trap, link rejection, wrong and missing admin keys, approve, delete, and size limits. It needs no AWS access.

---

## 6. Configuration reference

| Setting | Where | Value |
|---|---|---|
| Comments API address | `js/config.js` → `window.PHETHIE_API` | `https://w3gzdjnb7b.execute-api.af-south-1.amazonaws.com` (no trailing slash) |
| `AdminKey` | SAM parameter, `NoEcho` | At least 16 characters. **Never commit it.** Stored as the Lambda variable `ADMIN_KEY` |
| `AllowedOrigins` | SAM parameter | `https://www.phethiesbeauty.co.za`, `https://phethiesbeauty.co.za`, the CloudFront address and `http://127.0.0.1:8000` |
| Bucket / distribution | `deploy.sh`, `deploy.yml` | `phethies-beauty-437860542285` / `E90XOUCAX1Q2H` |
| GitHub deploy role | `deploy.yml` | `arn:aws:iam::437860542285:role/PhethiesBeautyGitHubDeployRole` |

The API address is public by design (the browser must know it). The admin password is the secret.

---

## 7. Local development and testing

```bash
python3 -m http.server 8000      # run inside the project folder
# open http://127.0.0.1:8000  and hard refresh with Ctrl+Shift+R
```

- Use `127.0.0.1`, not `localhost`: the API only allows the `127.0.0.1:8000` origin.
- With `config.js` pointing at the live API, local comments are real: delete your test comments in `admin.html` afterwards.
- Run the backend tests with `node backend/test/handler.test.mjs`.
- Validate the AWS templates with `pip install cfn-lint && cfn-lint backend/template.yaml infra/github-deploy-role.yaml`.

---

## 8. Deployment

Three independent paths. Use the website path whenever the site changes and the backend path only when `backend/` changes.

### 8.1 Website: manual (`deploy.sh`), known to work

```bash
export AWS_DEFAULT_REGION=af-south-1
./deploy.sh --dry-run     # preview, uploads nothing
./deploy.sh               # upload and invalidate CloudFront
```

It checks that required files exist, uploads HTML, CSS, JS and images with the right cache headers, then invalidates CloudFront. **Limitation:** it uploads from fixed include lists. A new file type or file name is silently skipped until added to the script (for example, `.jpg` files are not uploaded by `deploy.sh`).

### 8.2 Website: GitHub Actions (automatic on push to `main`)

`.github/workflows/deploy.yml` assumes an AWS role using **OIDC**, so no AWS keys are stored in GitHub. For it to work, all of these must be true:

1. `.github/workflows/deploy.yml`, `sitemap.xml` and `robots.txt` are **committed and pushed** (the workflow copies the last two).
2. The branch is `main`.
3. GitHub Actions is enabled for the repository.
4. The account has a GitHub OIDC provider, and the role `PhethiesBeautyGitHubDeployRole` trusts `repo:bigcatego/phethies-beauty-website:ref:refs/heads/main` and may write to the bucket and invalidate the distribution. `infra/github-deploy-role.yaml` creates exactly this.

Check everything with `./scripts/check-deploy.sh`. See section 12 for what is currently wrong.

### 8.3 Backend (SAM)

```bash
cd backend
sam build
sam deploy --stack-name phethies-comments --region af-south-1 \
  --resolve-s3 --capabilities CAPABILITY_IAM \
  --parameter-overrides "AdminKey=YOUR_SECRET_HERE"
aws cloudformation describe-stacks --stack-name phethies-comments --region af-south-1 \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text
```

Paste the address into `js/config.js`, then deploy the website. Re-running the same command updates the stack; changing `AdminKey` rotates the password and keeps all comments.

### 8.4 Recommended order for a full release

1. Backend changes: `sam build && sam deploy`.
2. Website changes: commit and push (or `./deploy.sh`).
3. Check on the live site in a private window.

---

## 9. Operations runbook

| Task | How |
|---|---|
| Approve or delete comments | `/admin.html`, enter the admin password |
| Change a price | Edit the item in `index.html` (section 4.2), deploy |
| Change the address or phone | Search `index.html` for the old value, including the JSON-LD block near the top |
| Rotate the admin password | Re-run `sam deploy` with a new `AdminKey` |
| Read backend logs | `sam logs --stack-name phethies-comments --region af-south-1 --tail` |
| Recover deleted or damaged comments | DynamoDB point-in-time recovery restores the table to a new table (up to 35 days back) |
| Force fresh pages | `aws cloudfront create-invalidation --distribution-id E90XOUCAX1Q2H --paths "/*"` |
| Check what is live | `./scripts/check-deploy.sh` |
| Remove the backend | Delete the `phethies-comments` stack. The comments table is kept on purpose; delete it manually if truly wanted |

**Cost:** everything used is pay-per-use (S3, CloudFront, API Gateway, Lambda, DynamoDB on-demand) and should stay very small for a local business site. Confirm in the AWS Billing console, and set a budget alert (see section 13).

---

## 10. Security

**In place:** private bucket behind Origin Access Control; HTTPS through CloudFront; no AWS keys stored in GitHub (OIDC); moderated comments; output escaping on every comment; bot trap, link blocking and length limits; throttling; CORS allow-list; constant-time admin key check; least-privilege Lambda role; `admin.html` is `noindex` and `no-store`; no visitor emails or phone numbers are collected by the comments system.

**Known limits:**

- The admin password is a **Lambda environment variable**. Anyone with AWS permission to read the function configuration can see it.
- `admin.html` keeps the password in `sessionStorage` while the tab is open.
- There is no per-visitor rate limiting (section 5.3).
- No security headers are set yet (see section 13).
- Treat anyone with AWS console access as an administrator of the comments.

---

## 11. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Live site shows the old version | Browser or CloudFront cache, or the deploy never ran | Hard refresh; run `./scripts/check-deploy.sh`; invalidate `/*` |
| S3 shows old files after a "deploy" | Deploy did not reach AWS (git push without a workflow, or the script failed) | Section 12 |
| `sam: command not found` | SAM CLI not installed | Install it (see `backend/README.md`) |
| AWS command says bucket or stack "not found" | Wrong region | `export AWS_DEFAULT_REGION=af-south-1` |
| "Comments are coming soon" | `config.js` empty or old copy cached | Set the address, hard refresh, redeploy |
| "Comments could not be loaded", console says CORS | Site address is not in `AllowedOrigins` | Redeploy the stack with the full list |
| Admin page says "Wrong password" | Using an old password | Use the one from the latest `sam deploy` |
| Hidden panels still show | A CSS `display` rule overrides `hidden` | `style.css` ends with `[hidden]{display:none!important}`; keep that rule |
| Actions error "Could not assume role with OIDC" | Missing provider, wrong role trust (repo or branch), or role missing | Section 12, step 3 |
| Social previews show the wrong image | `og:image` is a tall photo or was not uploaded | Section 13 |

---

## 12. Investigation: why deploying via git did not work

**Date of investigation:** 14 December 2026. **Evidence:** the repository snapshot supplied with this project plus the deploy output you shared. AWS-side items could not be inspected from here and are marked as such.

### Findings

**1. Confirmed root cause: the workflow was never committed.**
The repository has a single commit, `58111e4 "Initial website deployment"` (16 Nov 2026). `git status` shows `.github/` as **untracked**, and so are `sitemap.xml` and `robots.txt`. GitHub only runs workflows that exist in the repository. A `git push` of that history sends no workflow, so GitHub has nothing to run and no deployment starts. All later website changes were also uncommitted.

**2. Confirmed consequence: S3 stayed old.**
`aws s3 ls` showed only `script.js` dated 15 Nov and `index.html` without the new form, which matches a deploy that never ran.

**3. Further problems that would appear after fixing #1** (the AWS side is unverified; run the checker):

| Risk | Effect | How to check |
|---|---|---|
| `sitemap.xml` and `robots.txt` not committed | The "Deploy SEO files" step fails after HTML, CSS and JS upload, so the CloudFront **invalidation is skipped** and visitors keep seeing cached old pages | `git ls-files sitemap.xml robots.txt` |
| Role `PhethiesBeautyGitHubDeployRole` missing, or trust policy names another repo or branch | Error: *Could not assume role with OIDC* or *Not authorized to perform sts:AssumeRoleWithWebIdentity* | `./scripts/check-deploy.sh`, or `aws iam get-role --role-name PhethiesBeautyGitHubDeployRole` |
| No GitHub OIDC provider in the account | Same error | `aws iam list-open-id-connect-providers` |
| Actions disabled, or the branch is not `main` | Nothing triggers | Repository → Settings → Actions; `git branch --show-current` |
| Fixed include lists in the workflow and `deploy.sh` | New files are silently not uploaded | Compare `git ls-files` with the bucket |

### Fix, in order

```bash
cd <project folder>
git status                                   # confirm .github/ is untracked
git add .github robots.txt sitemap.xml admin.html backend infra scripts docs js css index.html deploy.sh README.md .gitignore
git rm "ce get-cost-and-usage"               # stray file that was committed by accident
git commit -m "Add prices, comments backend, new address, deployment workflow"
git push origin main
```

Then open **GitHub → Actions**. A run named *Deploy Phethie's Beauty Website* should start.
If it fails at **Configure AWS credentials**, the role or trust is wrong. Create or repair it with:

```bash
aws cloudformation deploy --stack-name phethies-github-deploy-role \
  --template-file infra/github-deploy-role.yaml --capabilities CAPABILITY_NAMED_IAM \
  --region af-south-1 --parameter-overrides CreateOidcProvider=false
```

Use `CreateOidcProvider=true` only if `aws iam list-open-id-connect-providers` shows no GitHub provider. If a role with the same name already exists, either edit its trust policy to match `infra/github-deploy-role.yaml`, or delete it first.

Finally run `./scripts/check-deploy.sh` until every line reads `[ OK ]`.

---

## 13. Recommendations and roadmap

**Priority 1: reliability and safety**

1. **Fix CI/CD** (section 12) and make the workflow deploy by syncing the site with an exclude list (`.git`, `backend`, `infra`, `docs`, `scripts`, `*.md`) instead of include lists, so no file can be silently skipped. Add a CI step that runs the backend test, `node --check` on every script, and `cfn-lint`.
2. **Move the admin password to AWS Systems Manager Parameter Store (SecureString)** and let Lambda read it, so it is not visible in the function configuration.
3. **Add security headers** with a CloudFront response headers policy: HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, and a Content Security Policy that allows only `self`, Google Fonts and the comments API.
4. **Add monitoring:** an AWS Budget with an email alert, plus CloudWatch alarms on Lambda errors and API 5xx responses sent to an email through SNS.
5. **Write the hosting stack as code.** The S3 bucket, CloudFront distribution and Origin Access Control were created by CLI commands and are not in version control (`distribution-config` is a pasted terminal log). An `infra/site.yaml` would make the whole system reproducible and reviewable.

**Priority 2: product**

6. **Email notification for new comments** (DynamoDB Streams, then SES or SNS), so the owner does not have to check the admin page.
7. **Stronger spam control:** an AWS WAF rate-based rule or Cloudflare Turnstile on the comment form.
8. **Social preview image:** make a 1200×630 landscape image with the logo and nails, set `og:image`, `og:image:width/height/alt` and `twitter:image`, and upload it. Currently `og:image` points to a tall 1050×1400 photo, and `deploy.sh` does not upload `.jpg` files.
9. **Star rating in Google results:** once there are real approved reviews, add `aggregateRating` structured data. Only use real, approved reviews.
10. **Massage prices** once available.
11. **Performance and polish pass:** the 17-point pre-publish checklist (preview image, small text sizes and contrast, focus rings, tinted shadows, button wrapping, polish highlights). Add `loading="lazy"` and `srcset` to gallery images and run a Lighthouse audit on mobile.

**Priority 3: housekeeping**

12. Add a staging stack and bucket to test changes before production.
13. Document DNS and certificate setup (section 14).
14. Add a `LICENSE`, remove the stray committed file `ce get-cost-and-usage`, and add Dependabot for GitHub Actions versions.

---

## 14. Things still to confirm

These could not be verified from the repository and should be checked once, then recorded here:

- [ ] **Custom domain:** how `www.phethiesbeauty.co.za` reaches CloudFront (DNS provider, CNAME, and the ACM certificate, which must be in `us-east-1` for CloudFront).
- [ ] **Bucket protection:** S3 Block Public Access is on, and the bucket policy only allows CloudFront (via the distribution's OAC).
- [ ] **Default root object** of the distribution is `index.html`, and `admin.html` resolves correctly.
- [ ] **GitHub deploy role** exists and its trust policy matches section 12.
- [ ] **MFA** is enabled on the AWS root user and on every admin user, and on the GitHub account.
- [ ] **Backups:** DynamoDB point-in-time recovery is enabled on the live table (the template enables it).
