# Noble Gas Database

NGDB is a scientific reference for the physical properties of noble gases and
noble gas detector media. Browse media and property definitions, inspect original
numerical values and references, or compare datasets and models on a shared
axis. The application is static and can be served from a GitHub Pages project
subdirectory.

## Development

Install Nix with flakes enabled, then run `nix develop`. If direnv is configured,
run `direnv allow` once from the repository root. The shell supplies Node.js 24,
npm, just, and nixfmt. Node.js 24 can also be used directly.

```sh
npm ci
npm run dev
npm run validate
npm test
npm run lint
npm run format:check
npm run build
npm run preview
```

`just` lists the equivalent recipes and the separate Nix formatting check.
`npm run build` validates the scientific catalog before writing `dist/`.

## Data and deployment

The repository is the source of truth. Catalog metadata lives in `data/`,
scientific evaluation and presentation in `src/`, and contribution checks in
`scripts/`. The starter catalog includes NIST WebBook records and published
liquid argon measurements and fits. Source links are attached to individual
records. Mixture entries without values are labeled as nominal compositions.

Read the [data model](docs/data-model.md), [contribution workflow](docs/contributing.md),
and [project context](context.txt) for scientific conventions and scope.
The [literature guide](docs/literature.md) tracks source data and candidates for
electron transport, scintillation, and optics.

In the GitHub repository’s **Settings → Pages**, set the source to **GitHub
Actions**. The workflow tests pull requests, then builds and deploys a validated
artifact on pushes to `main`. See [GitHub’s setup instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
