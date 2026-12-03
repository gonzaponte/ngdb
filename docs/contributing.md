# Contributing scientific records

1. Check the registry for the physical property, axes, and measurement
   conventions. Add a registry definition when an existing one would change
   the meaning of the published result.
2. Add the source to `data/references/`. Include a DOI, a page describing the
   result, and a direct data link where possible. Record whether the values
   were measured, simulated, compiled, digitized, or derived. Record the
   extraction or simulation method when known.
3. Add a record under `data/datasets/` and place its numeric file in
   `data/datasets/files/`, or add a model under `data/parametrizations/`.
   Keep the source units and numbers. Use notes for limitations and unknowns.
   Follow the [data model](data-model.md); existing records are examples.
4. Run `npm run validate` and `npm test`, then use `npm run dev` to inspect
   the result, reference links, conditions, and graph. Run `npm run format`
   before committing metadata and code.
5. Open a focused pull request. Include source links and describe any
   transcriptions, digitization, or transformations. Validation errors block
   the production build. Scientific warnings require maintainer review.

Tests can use invented measurements only in clearly identified fixtures, kept
outside the published `data/` catalog. Confirm reuse terms for source material
before contributing large tables, figures, or binaries.
