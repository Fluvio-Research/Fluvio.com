# AWS hosting for fluvio.com.au

The website is moving from GitHub Pages to a private S3 bucket served through CloudFront in the Fluvio AWS account. Both hosts run in parallel until DNS is switched; until then GitHub Pages keeps serving the public site.

This file is the runbook: what exists, how deploys work, what is left to do and how to switch over or roll back.

## Status

| Step                                                               | State                                |
| ------------------------------------------------------------------ | ------------------------------------ |
| S3 bucket, CloudFront distribution, URL function, security headers | Done                                 |
| GitHub Actions deploy role and `aws-production` environment        | Done                                 |
| Deploy workflow `.github/workflows/deploy-s3.yaml`                 | Done, first deploy 2026-12-10        |
| SSL certificate requested                                          | Done, waiting for DNS validation     |
| Certificate validation records added in GoDaddy                    | **To do (GoDaddy account holder)**   |
| Automated comparison with GitHub Pages (pages, locales, 404s)      | Done 2026-12-10, identical           |
| Visual check in a browser on the CloudFront address                | **To do**                            |
| Choose DNS option A (Route 53) or B (stay on GoDaddy)              | **To do (decision)**                 |
| Attach certificate and domain names to CloudFront                  | **To do (after certificate issues)** |
| DNS switch                                                         | **To do (GoDaddy account holder)**   |
| Retire GitHub Pages                                                | **To do (a week after the switch)**  |
| AWS Budget alert                                                   | **To do (needs an alert email)**     |

## What was built

All resources are tagged `Project=fluvio-website`.

| Resource                         | Name / ID                                                                                                                    | Region         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------- |
| AWS account                      | `018478818250` (Fluvio)                                                                                                      |                |
| S3 bucket                        | `fluvio-website`                                                                                                             | ap-southeast-2 |
| CloudFront distribution          | `E13HCN07R9BY2Q`, address `d26z7fpfna35jq.cloudfront.net`                                                                    | global         |
| CloudFront origin access control | `fluvio-website-oac` (`EUR98M8RAW1UG`)                                                                                       | global         |
| CloudFront function              | `fluvio-website-router` (source: `aws/cloudfront-router.js`)                                                                 | global         |
| Response headers policy          | `fluvio-website-security-headers` (`f0fb8f34-6430-4b43-877d-d1fe6bd6e7f7`)                                                   | global         |
| SSL certificate (ACM)            | `fluvio.com.au` + `www.fluvio.com.au`, `arn:aws:acm:us-east-1:018478818250:certificate/f59361db-0b8d-42a3-965d-ac589b9757dc` | us-east-1      |
| IAM OIDC provider                | `token.actions.githubusercontent.com`                                                                                        | global         |
| IAM role                         | `fluvio-website-github-deploy`                                                                                               | global         |
| GitHub environment               | `aws-production` (deploys allowed from `main` only)                                                                          |                |

### Regions

Everything that stores data is in Sydney (`ap-southeast-2`). The one exception is the SSL certificate: CloudFront only accepts certificates from AWS Certificate Manager in `us-east-1`, because it copies the certificate to every edge location worldwide from there. The certificate holds no website content. CloudFront, CloudFront functions and IAM are global services with no region.

### How the pieces fit

- **S3 bucket** holds the built site (`dist/`). It is fully private: public access is blocked, objects are encrypted (SSE-S3), plain HTTP is denied, and only this CloudFront distribution may read it (`aws/bucket-policy.json`). Versioning is on, and old versions expire after 30 days.
- **CloudFront** serves the site over HTTPS (HTTP redirects to HTTPS, HTTP/2 and HTTP/3, compression, all edge locations so Australia and the Pacific are served locally). Missing pages return `/404.html` with status 404.
- **`fluvio-website-router`** runs on every request. It redirects `www.fluvio.com.au` to `https://fluvio.com.au`, and maps page URLs to Astro's files (`/about` and `/about/` both serve `/about/index.html`). GitHub Pages did both automatically; S3 does not.
- **Security headers**: `Strict-Transport-Security` (1 year, this host only), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`. There is no Content-Security-Policy on purpose (see `AGENTS.md`).
- **Deploy access** uses GitHub's OIDC login, so no AWS keys are stored in GitHub. The role trusts only the `aws-production` environment of `Fluvio-Research/Fluvio.com` (`aws/github-deploy-trust-policy.json`), and can only write to this bucket and clear this distribution's cache (`aws/github-deploy-permissions.json`). The repository uses GitHub's immutable OIDC subject, so the trusted subject is `repo:Fluvio-Research@175346019/Fluvio.com@1351432141:environment:aws-production` (organisation and repository IDs included). A renamed or recreated repository with the same name cannot use the role. Check the format with `gh api repos/Fluvio-Research/Fluvio.com/actions/oidc/customization/sub` before changing the trust policy.

## Deploying updates

Nothing changes for editors. Every push to `main`, including CMS publishes, runs two workflows:

- `Deploy to GitHub Pages` (until GitHub Pages is retired)
- `Deploy to AWS S3` (`.github/workflows/deploy-s3.yaml`)

The S3 workflow builds the site, uploads it, deletes files that no longer exist and clears the CloudFront cache. Changes are live within a few minutes.

### Caching

| Files                                       | Cache-Control                         | Why                                                                |
| ------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------ |
| `/_astro/*` (hashed CSS, JS, images, video) | `public, max-age=31536000, immutable` | A changed file gets a new name, so old copies are never wrong.     |
| Everything else (pages, downloads, sitemap) | `public, max-age=300, s-maxage=86400` | Browsers recheck after 5 minutes; CloudFront is cleared on deploy. |

`public/_headers` is a GitHub/Netlify-style file and is not uploaded; the workflow sets the same headers itself.

### Run a deploy by hand

GitHub, **Actions**, **Deploy to AWS S3**, **Run workflow** on `main`. Or:

```bash
gh workflow run deploy-s3.yaml --ref main
gh run watch
```

### Roll back a bad deploy

Revert the commit on `main` and push; the workflow redeploys the previous content. To restore a single file without a deploy, use the bucket's version history (S3 console, **Show versions**), then clear the cache:

```bash
aws cloudfront create-invalidation --distribution-id E13HCN07R9BY2Q --paths "/*"
```

## Testing before the switch

Test on `https://d26z7fpfna35jq.cloudfront.net` while GitHub Pages still serves the public:

- [ ] Home page, every top-level page, a project, an expertise page and a team page
- [ ] All five locales (`/`, `/pijin`, `/es`, `/fr`, `/de`)
- [ ] `/about` and `/services` redirects
- [ ] Hero slider videos play, images load, the brochure in `/downloads/` downloads
- [ ] A missing URL shows the custom 404 page
- [ ] Response headers: `curl -sI https://d26z7fpfna35jq.cloudfront.net/`

The contact form will not send from the CloudFront address. The enquiry server only accepts `fluvio.com.au`, `www.fluvio.com.au` and `fluvio-research.github.io` (`server/enquiry/server.py`), and the reCAPTCHA key is restricted to registered hostnames. This is expected; it works after the switch because the address is `fluvio.com.au` again.

## Step 1: validate the certificate (GoDaddy)

Ask the GoDaddy account holder to add these two **CNAME** records to `fluvio.com.au`. They only prove ownership to AWS; they do not affect the website or email. Leave them in place permanently so the certificate renews automatically.

| Type  | Name (Host)                             | Value (Points to)                                                   |
| ----- | --------------------------------------- | ------------------------------------------------------------------- |
| CNAME | `_3966caee1b527c7ab7f8199e73da5efb`     | `_5d1bc50fc02c7b01b854c255aa3e1375.wzccmgtwzk.acm-validations.aws.` |
| CNAME | `_3fec138ef189d2826f84eac7795b44e1.www` | `_dc0637a8fc7f689e81bc06014f6a2e77.wzccmgtwzk.acm-validations.aws.` |

GoDaddy adds `.fluvio.com.au` to the host itself, so enter the host exactly as shown. Check progress:

```bash
aws acm describe-certificate --region us-east-1 \
  --certificate-arn arn:aws:acm:us-east-1:018478818250:certificate/f59361db-0b8d-42a3-965d-ac589b9757dc \
  --query 'Certificate.Status'
```

It changes from `PENDING_VALIDATION` to `ISSUED`, usually within 30 minutes of the records appearing.

## Step 2: attach the domain to CloudFront

Once the certificate is `ISSUED`, add the domain names and certificate to the distribution. This does not move any traffic; DNS still points at GitHub Pages.

```bash
ID=E13HCN07R9BY2Q
CERT=arn:aws:acm:us-east-1:018478818250:certificate/f59361db-0b8d-42a3-965d-ac589b9757dc
aws cloudfront get-distribution-config --id $ID > dist.json
ETAG=$(jq -r .ETag dist.json)
jq --arg cert "$CERT" '.DistributionConfig
  | .Aliases = {Quantity: 2, Items: ["fluvio.com.au", "www.fluvio.com.au"]}
  | .ViewerCertificate = {ACMCertificateArn: $cert, SSLSupportMethod: "sni-only",
      MinimumProtocolVersion: "TLSv1.2_2021", CertificateSource: "acm"}' dist.json > dist-new.json
aws cloudfront update-distribution --id $ID --if-match "$ETAG" --distribution-config file://dist-new.json
```

## Step 3: switch DNS

The site's main address is the bare domain `fluvio.com.au`. CloudFront has no fixed IP addresses, and GoDaddy DNS can only point a bare domain at IP addresses, so there are two options.

### Option A (recommended): move DNS to Route 53

1. Ask the GoDaddy account holder for a full DNS zone export.
2. Create a Route 53 hosted zone for `fluvio.com.au` in account `018478818250` (about US$0.50 a month).
3. Recreate every record from the export, then add `fluvio.com.au` and `www.fluvio.com.au` as **A** and **AAAA alias** records to the distribution `d26z7fpfna35jq.cloudfront.net`.
4. Compare the new zone with the export record by record (see the email records below).
5. A day ahead, lower the TTL on the existing records in GoDaddy to 600 seconds.
6. The GoDaddy account holder changes the domain's nameservers to the four Route 53 nameservers. The domain stays registered at GoDaddy.

### Option B: keep DNS at GoDaddy

1. Point `www` (CNAME) at `d26z7fpfna35jq.cloudfront.net`.
2. Use GoDaddy forwarding (301, permanent) to send `fluvio.com.au` to `https://www.fluvio.com.au`, and test it over HTTPS.
3. Make `www.fluvio.com.au` the main address: change `site` in `src/config.yaml` and the redirect in `aws/cloudfront-router.js` to go the other way.

### Do not change these records

Email and verification records must be copied exactly (option A) or left alone (option B). Visible in public DNS on 2026-12-10:

| Type  | Name                   | Value                                                                 |
| ----- | ---------------------- | --------------------------------------------------------------------- |
| MX    | `@`                    | `0 fluvio-com-au.mail.protection.outlook.com`                         |
| TXT   | `@`                    | `v=spf1 include:spf.protection.outlook.com ~all`                      |
| TXT   | `@`                    | `v=verifydomain MS=5137456`                                           |
| TXT   | `@`                    | `benq-domain-verification=...` (copy the full value from GoDaddy)     |
| TXT   | `_dmarc`               | `v=DMARC1; p=none; rua=mailto:dmarc@reports.fluvio.com.au;`           |
| CNAME | `selector1._domainkey` | `selector1-fluvio-com-au._domainkey.netorgft15070019.onmicrosoft.com` |
| CNAME | `selector2._domainkey` | `selector2-fluvio-com-au._domainkey.netorgft15070019.onmicrosoft.com` |
| CNAME | `autodiscover`         | `autodiscover.outlook.com`                                            |

Records such as Amazon SES DKIM keys and other subdomains (for example `data`) cannot all be found from outside, which is why option A needs the GoDaddy export.

### Check the switch

```bash
dig +short fluvio.com.au
curl -sI https://fluvio.com.au | grep -iE 'server|x-cache|via'
curl -sI https://www.fluvio.com.au | grep -i location
```

CloudFront responses carry `x-cache` and `via ... cloudfront` headers; GitHub Pages responses say `server: GitHub.com`. Send a real enquiry through the contact form and confirm it arrives.

## Rollback after the switch

GitHub Pages keeps deploying until it is retired, so it is always current. To roll back, restore the previous DNS: the four GitHub Pages **A** records on `@` (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`) and `www` as a CNAME to `fluvio-research.github.io`. With option A, switching the nameservers back to GoDaddy (`ns43.domaincontrol.com`, `ns44.domaincontrol.com`) does the same.

## Step 4: retire GitHub Pages (a week after the switch)

1. Delete `.github/workflows/deploy-pages.yaml`.
2. In the repository settings, turn off GitHub Pages and remove the custom domain.
3. Remove `fluvio-research.github.io` from `ORIGINS` in `server/enquiry/server.py` and redeploy the enquiry service.
4. Remove the GitHub Pages hostname from the reCAPTCHA key, and update the deployment notes in `README.md`.

## Cost

Expected cost is under US$1 a month: about 180 MB of storage, traffic within CloudFront's always-free tier (1 TB and 10 million requests a month), and US$0.50 for a Route 53 zone with option A. The certificate is free.

Set a budget alert so an unexpected spike (for example bots downloading the videos) is noticed early:

```bash
aws budgets create-budget --account-id 018478818250 \
  --budget '{"BudgetName":"fluvio-website","BudgetLimit":{"Amount":"5","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST","CostFilters":{"TagKeyValue":["user:Project$fluvio-website"]}}' \
  --notifications-with-subscribers '[{"Notification":{"NotificationType":"ACTUAL","ComparisonOperator":"GREATER_THAN","Threshold":80,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"ALERT_EMAIL"}]}]'
```

Tag-based filtering needs `Project` activated as a cost allocation tag (Billing console, **Cost allocation tags**); without it, drop `CostFilters` to watch the whole account.

## Changing the infrastructure

The policy and function files in `aws/` are the source of truth. After editing one, apply it:

```bash
# URL function
ETAG=$(aws cloudfront describe-function --name fluvio-website-router --query ETag --output text)
ETAG=$(aws cloudfront update-function --name fluvio-website-router --if-match "$ETAG" \
  --function-config '{"Comment":"www redirect and index.html mapping for fluvio-website","Runtime":"cloudfront-js-2.0"}' \
  --function-code fileb://aws/cloudfront-router.js --query ETag --output text)
aws cloudfront publish-function --name fluvio-website-router --if-match "$ETAG"

# Bucket policy
aws s3api put-bucket-policy --bucket fluvio-website --policy file://aws/bucket-policy.json

# Deploy role
aws iam update-assume-role-policy --role-name fluvio-website-github-deploy \
  --policy-document file://aws/github-deploy-trust-policy.json
aws iam put-role-policy --role-name fluvio-website-github-deploy \
  --policy-name fluvio-website-deploy --policy-document file://aws/github-deploy-permissions.json
```

Test a function change before publishing with `aws cloudfront test-function --stage DEVELOPMENT`.

Use your own AWS SSO login for these commands (Administrator access in account `018478818250`, region `ap-southeast-2`). Never create long-lived access keys for the website.
