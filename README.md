# HomeoRemedica

Website for <https://homeoremedica.com>, presenting the Android app along with the Privacy Policy and Terms of Use. It is built with React 19, Vite, and Tailwind CSS v4. The full React web app is temporarily paused and preserved untouched on the `web-app` branch while development focuses on [homeoremedica-android](https://github.com/rasagyavatsal/homeoremedica-android) and [homeoremedica-server](https://github.com/rasagyavatsal/homeoremedica-server).

## Develop

Install dependencies with `npm install` and run `npm run dev` to preview locally on `http://127.0.0.1:5173`. Run `npm run check` to type-check and produce the static bundle in `dist/`, including route entry HTML for `/privacy` and `/terms`.

The Android showcase on the landing page automatically switches from the static preview to a playable video once `demo.mp4` (or `demo.webm`) is placed in `public/media/`.

## Deploy

Run `npm run check` followed by `npm run deploy` to publish `dist/` to production Firebase Hosting (`homeoremedica`), or set `GCP_PROJECT=homeoremedica-dev-1` for the dev site. Merging release-please's pull request on `main` tags a release and runs `.github/workflows/deploy.yml` for production, while pushes to `branch` deploy to dev; see `homeoremedica-server`'s README for the Firebase projects and Workload Identity configuration.

## License

Software and documentation: [MIT](LICENSE). The corpus is proprietary and lives in [homeoremedica-private](https://github.com/rasagyavatsal/homeoremedica-private).
