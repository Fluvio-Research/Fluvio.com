# Fluvio Website

The Fluvio consultancy website: water, environmental and climate solutions grounded in field science, monitoring technology and practical delivery.

Built with [Astro](https://astro.build/) and Tailwind CSS on the AstroWind template foundation. The site is fully static, has no server runtime and no client-side framework.

Every project, expertise area and team member has its own page, generated from the content store, in all five languages.

## Commands

All commands run from the project root:

| Command           | Action                                                |
| ----------------- | ----------------------------------------------------- |
| `npm install`     | Install dependencies                                  |
| `npm run dev`     | Start the local dev server at `http://localhost:4321` |
| `npm test`        | Run the content and route contract tests              |
| `npm run check`   | Type-check, lint and verify formatting                |
| `npm run build`   | Build the production site into `./dist/`              |
| `npm run preview` | Preview the production build locally                  |
| `npm run fix`     | Auto-fix lint and formatting issues                   |

Run `npm test`, `npm run check` and `npm run build` after every content or code change. All three must pass before committing.

## Hosting and deployment

Every push to `main` builds the site and deploys it twice: to GitHub Pages (`.github/workflows/deploy-pages.yaml`) and to a private S3 bucket behind CloudFront in the Fluvio AWS account (`.github/workflows/deploy-s3.yaml`). The site is moving to AWS; GitHub Pages keeps serving `fluvio.com.au` until DNS is switched. The CloudFront function and the bucket and deploy role policies live in `aws/`; the hosting runbook is kept outside this public repository.

## Where content lives

All Fluvio content is localized JSON in `src/data/fluvio/content/`, one file per record with `en`, `pijin`, `es`, `fr` and `de` sections side by side:

| Location                       | Owns                                                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `content/projects/*.json`      | The project case studies (`/<slug>`)                                                                                 |
| `content/team/*.json`          | The team profiles (`/team/<file name>`)                                                                              |
| `content/expertise/*.json`     | The expertise areas (`/expertise/<slug>`)                                                                            |
| `content/site/content.json`    | Site name, tagline, vision statement and values                                                                      |
| `content/site/homepage.json`   | Hero slides, homepage section copy, platform descriptions (each platform may carry `highlights` and extra `screens`) |
| `content/site/pages.json`      | Every other page's headings, labels and shared strings                                                               |
| `content/site/navigation.json` | Header menu labels, footer labels and the LinkedIn link                                                              |

`src/data/fluvio/store.ts` loads these files, validates every record in every locale against a zod schema (an invalid record, or a related-slug typo, fails `npm test` and the build), and exposes the typed accessors the pages use. `types.ts` holds the interfaces, `relations.ts` resolves the cross-references between projects, expertise areas and people (related projects, specialists per area, previous/next trails), and `routes.ts` is the single place that knows the URL of each record type. Images live in `src/assets/images/fluvio/` and are referenced with the `~/assets/images/fluvio/...` alias.

### Cross-references between records

- A project's `relatedProjects` lists what to continue to from its page; when the list is short, projects that share an expertise area fill in.
- An expertise area's `relatedProjects` is its evidence, shown on the area page and used to derive the project filter on the Projects page.
- A team member's `expertise` (area slugs) drives their profile page and the specialists list on each area page; `projects` optionally names projects to show first. Projects from their areas fill in otherwise.
- A page never shows the same photograph twice: related grids drop any record whose lead image is already on the page (`withoutImages` in `relations.ts`), and related expertise on a project page is rendered as text cards.

### Heading accents

Wrap one phrase of a heading in asterisks (`Observe water *as it moves*.`) to preserve the heading’s semantic emphasis. `src/utils/accent.ts` renders the markup and strips it wherever plain text is required (page titles, aria labels, slider announcements). A test fails if any heading has an unbalanced pair.

## Editing content without code

The content admin lives in the private `Fluvio-Research/Webiste-CMS` repository, with language tabs for English, Solomon Islands Pijin, Spanish, French and German. Two ways to use it:

- Locally: clone `Webiste-CMS` next to this repository and run `npm run cms` there. Choose **Work with Local Repository** and select this repository's folder; edits are written to the JSON files in your working tree. Review with `git diff`, then commit and push.
- Hosted: `https://data.fluvio.com.au/fluvio-cms/` (behind the Grafana login on that server) edits this repository on GitHub directly; sign in with a GitHub access token.

## Adding a project, team member or expertise area

Use the admin (`npm run cms`, above), or edit the JSON directly:

1. Add images to `src/assets/images/fluvio/` with descriptive kebab-case names. Give each record its own lead photo; the archive in `../Old/images/` has more originals than the site currently uses.
2. Create the record in the matching `src/data/fluvio/content/` folder, filling `en`, `pijin`, `es`, `fr` and `de`. For projects and expertise areas, `slug` becomes the public route and must never change after publishing; a team member's route is the record's file name (an optional `slug` field overrides it). `challenge`, `approach` and `outcome` are arrays of paragraphs, and only verified facts belong in them. Expertise areas take three to five `highlights`; team members list their `expertise` area slugs. A project or expertise area may carry an optional `video` (an `.mp4` or `.webm` in `src/assets/images/fluvio/`, silent, 12 MB at most): on a project it plays over the lead photograph at the top of the project page, on an expertise area it replaces the photograph wherever the area is illustrated. The photograph stays as the poster, for lists and for visitors who prefer reduced motion.
3. Set the `order` field to control display position.
4. Update the pinned lists in `tests/fluvio-content.test.mjs` (`expectedSlugs`, `expectedTeamNames`, `expectedTeamSlugs`, `expectedExpertiseTitles`, and counts).
5. Run `npm test && npm run check && npm run build`.

No page changes are needed: every route, including the record's own page in every language, generates from the content store.

## Languages and translations

The header picker offers English (at the root), Solomon Islands Pijin (`/pijin`), Spanish (`/es`), French (`/fr`) and German (`/de`).

Use [website-copy.json](website-copy.json) to review and edit site copy in all five languages in one file. It groups the site settings, pages, interface, expertise, projects and team records with translations side by side.

1. Run `npm run content:export` before editing to pick up the latest site and CMS changes.
2. Edit the text in `website-copy.json`. Preserve keys, placeholders such as `{count}`, links, media paths and record IDs.
3. Run `npm run content:import` to apply the edits to the site’s content records. Run `npm test` and `npm run build` to validate and preview them.

The build and CMS use the per-record JSON under `src/data/fluvio/content/`. Shared interface labels, form messages and accessibility text live in `site/ui.json`. The store validates all five locales and generates the translated routes from `contentLocales`.

## Updating navigation and metadata

- Header and footer links: `src/navigation.ts`.
- Site name, default SEO metadata, Open Graph image and theme: `src/config.yaml`.
- Per-page titles and descriptions: the `metadata` object passed to `PageLayout` in each file under `src/pages/`.

## Contact enquiries

The contact page submits to `https://data.fluvio.com.au/api/website-enquiry` and offers `info@fluvio.com.au` as an email fallback. Deploy the backend before publishing the frontend:

```bash
bash scripts/deploy-enquiry.sh
git push origin main
```

The deploy script uses the `GrafanaFluvio` SSH alias and imports SMTP settings directly from the running Grafana service configuration and environment on that server. Secrets remain on the server in a root-only environment file. It does not change Grafana configuration. SMTP login is verified on service startup; authentication failures stop the service without a restart loop. No test email is sent by deployment.

The isolated service listens on localhost:3311. The script adds only `/api/website-enquiry` to the existing data.fluvio.com.au nginx host, backs up changed nginx files, validates configuration and reloads nginx. It does not redeploy SIWIS or change its data services. The service uses Python 3 standard-library HTTPS/SMTP support and requires no Node runtime or npm packages on the server. Run `python3 -m unittest discover -s server/enquiry -p 'test_*.py'` for backend validation tests. Verify a real enquiry manually after deployment.

## Routes

Public routes: `/`, `/vision`, `/expertise`, `/projects`, `/team`, `/contact`, one page per record (`/<project-slug>`, `/expertise/<slug>`, `/team/<slug>`), all of the above under `/pijin`, `/es`, `/fr` and `/de`, a custom 404, and permanent redirects `/about -> /vision` and `/services -> /expertise`. Project routes stay flat because they predate this site and are linked externally. `src/data/fluvio/routes.ts` builds every internal link. The template blog is disabled in `src/config.yaml` and its demonstration pages have been removed.

## Design system

- Type: Inter for headings, body copy and interface labels. The variable font is self-hosted by `LocalFonts.astro`.
- Shared components live in `src/components/fluvio/`: `ArrowLink`, `ArrowIcon` and `LinkList` are the only call-to-action treatments (no bare arrow glyphs); `ProjectCard`, `ExpertiseCard` and `TeamCard` are the record cards (one stretched link each); `PageHero`, `Breadcrumbs`, `AdjacentNav` and `SectionFrame` frame every page; `DisciplineTicker` is built from the project disciplines.
- Photographs morph between a card and the page they open through Astro view transitions (`transitionName` on `LargeImage`).

## Tests

`tests/fluvio-content.test.mjs` is the single lean contract file, run with the built-in Node test runner. It pins the content records, routes, accessibility behaviour of the hero slider and the absence of template demonstration content. Keep tests in this file; do not add a browser automation framework for this static site.

## Acknowledgements

Based on the open-source [AstroWind](https://github.com/arthelokyo/astrowind) template by onWidget, used under the MIT licence (see `LICENSE.md`).

## Products and Systems

`content/site/catalog.json` owns the localized Products and Systems pages. The content store validates three products and three systems, with local imagery and related project or expertise links. The companion CMS configuration exposes this catalog. See `docs/media-sources.md` for source provenance and collection notes.

### Google reCAPTCHA Enterprise

The contact form supports a score-based website key. The approved public site key is configured in `EnquiryForm.astro`; `PUBLIC_RECAPTCHA_SITE_KEY` can override it at build time (including the GitHub Actions build environment). Register the production and GitHub Pages hostnames on the key. Google scripts load only when submitting the contact form.

On the enquiry server, configure `RECAPTCHA_ENABLED=true`, `RECAPTCHA_PROJECT_ID`, `RECAPTCHA_SITE_KEY`, and `RECAPTCHA_API_KEY` in the root-only service environment. Restrict the API key to the reCAPTCHA Enterprise API and server IP. Never put the API key in a PUBLIC variable or commit it. Restart the enquiry service after configuration. The backend checks token validity, action, requesting hostname and score (default minimum 0.5; `RECAPTCHA_MIN_SCORE` overrides it). Failed or unavailable assessments reject the submission without sending email. Existing rate limiting and honeypot checks remain.

Deploy the frontend site key before enabling server enforcement. CAPTCHA is inactive until configured on both sides; Google CLI login alone is not a reCAPTCHA key. Localhost is not an allowed origin for the live email service; use a separate test service and key for end-to-end development. Do not use test keys in production.
