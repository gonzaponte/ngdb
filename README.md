# Noble Gas Database

NGDB is a scientific reference project for the physical properties of noble
gases and noble gas detector media. The planned static web application will let
researchers explore and compare datasets and trace them to their original
sources.

## Development setup

Install Nix with flakes enabled. Run `nix develop` from the repository root to
enter the pinned development shell. If you have direnv installed and hooked
into your shell, run `direnv allow` once from the repository root to load the
same environment automatically.

Run `just` to list the available commands. Use `just fmt` to format `flake.nix`,
`just fmt-check` to check its formatting, and `just check` to run the flake
checks.

## Repository layout

| Path | Purpose |
| --- | --- |
| `data/` | Scientific datasets, metadata, schemas, and registries |
| `src/` | Static application, scientific computation, and visualization |
| `scripts/` | Data validation, processing, and generation |
| `docs/` | Architecture, scientific conventions, and contribution guides |
| `tests/` | Automated tests and fixtures |
| `.github/workflows/` | Continuous integration and GitHub Pages deployment |

Development proceeds in small, focused commits. The scientific requirements
and planned milestones are described in [context.txt](context.txt).
