# HomeoRemedica

Web app for <https://homeoremedica.com>, built with React 19, Vite, Tailwind CSS v4, and Firebase Hosting. It serves the full HomeoLM-1 chat app at `/` alongside Plans & Billing (`/billing`), Privacy Policy (`/privacy`), and Terms of Use (`/terms`), sharing the API contracts in `src/web/contracts.ts` with [homeoremedica-server](https://github.com/rasagyavatsal/homeoremedica-server) and mirroring the features of [homeoremedica-android](https://github.com/rasagyavatsal/homeoremedica-android).

## Develop

Install dependencies with `npm install` and run `npm run dev` to preview locally on `http://127.0.0.1:5173`, proxying `/api` requests to a local server on port 8000. Run `npm run contracts` after changing `homeoremedica-server/src/contracts.ts`, and run `npm run check` to type-check, run unit tests, build `dist/` with route entry HTML for `/billing`, `/privacy`, and `/terms`, and verify the regression checks.

End-to-end tests live in `e2e/` and run via `npm run e2e` against a sibling `homeoremedica-server` checkout with Firebase emulators.

## Deploy

Run `npm run check` followed by `npm run deploy` to publish `dist/` to production Firebase Hosting (`homeoremedica`), or set `GCP_PROJECT=homeoremedica-dev-1` for the dev site. Merging release-please's pull request on `main` tags a release and runs `.github/workflows/deploy.yml` for production with `VITE_API_ORIGIN`, while pushes to `branch` deploy to dev; see `homeoremedica-server`'s README for the Firebase projects and Workload Identity configuration.

## License

Software and documentation: [MIT](LICENSE). The corpus is proprietary and lives in [homeoremedica-private](https://github.com/rasagyavatsal/homeoremedica-private).
