# HomoeoLM

Web app for <https://homoeolm.pages.dev>, built with React 19, Vite, Tailwind CSS v4, and Cloudflare Pages. It serves the full HomoeoLM-1 chat app at `/` alongside Plans & Billing (`/billing`), Privacy Policy (`/privacy`), and Terms of Use (`/terms`), sharing the API contracts in `src/web/contracts.ts` with [homoeolm-server](https://github.com/rasagyavatsal/homoeolm-server).

## Develop

Install dependencies with `npm install` and run `npm run dev` to preview locally on `http://127.0.0.1:5173`, proxying `/api` requests to a local server on port 8000. Run `npm run contracts` after changing `homoeolm-server/src/contracts.ts`, and run `npm run check` to type-check, run unit tests, build `dist/` with route entry HTML for `/billing`, `/privacy`, and `/terms`, and verify the regression checks.

End-to-end tests live in `e2e/` and run via `npm run e2e` against a sibling `homoeolm-server` checkout with Firebase emulators.

## Deploy

Run `npm run check` followed by `npm run deploy` to publish `dist/` to production Cloudflare Pages (`homoeolm`), or set `CF_PAGES_PROJECT=homoeolm-dev` for the dev site. Merging release-please's pull request on `main` tags a release and runs `.github/workflows/deploy.yml` for production with `VITE_API_ORIGIN`, while pushes to `branch` deploy to dev; configure `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in GitHub Actions secrets for automated deploys.

## License

Software and documentation: [MIT](LICENSE).
