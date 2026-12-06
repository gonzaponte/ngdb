# NGDB data model

Each JSON file in `data/media/`, `data/datasets/`, `data/parametrizations/`,
and `data/references/` contains an array of records. Stable lowercase IDs
link records. The registry files in `data/registry/` define species, mixture
families, property categories, physical quantities used as axes or conditions,
and properties with canonical units. See the [schema](../data/schema/catalog.schema.json)
for required fields and allowed values.

- Media have a composition and permitted phases. A phase-specific composition
  overrides the general composition. Reported compositions preserve their
  original basis and units. For a varying composition, a constituent can refer
  to a named independent variable. One constituent in a fraction composition
  may specify `"balance": true` to represent the remainder after the reported
  fractions are applied. Complete fraction compositions must sum to one.
  The browser can convert mass and mole fractions using cited molar masses
  when a single source is available per constituent.
- A dataset or model refers to a medium and property and supplies a phase
  when applicable. Use `null` for a phase-independent result or a result
  where the phase cannot be assigned, and explain ambiguous cases in notes.
  For a record spanning multiple phases or describing coexistence, set
  `phase` to `null` and list the phases in `phaseCoverage`. These records
  appear under Mixed phases.
  Axes describe scanned coordinates. Fixed conditions describe conditions for
  the whole record and can be marked approximate. Qualifiers and conventions
  preserve distinctions such as electron versus ion or phase versus group
  refractive index. Compare them before interpreting results.
- Metadata and original numerical values live separately. Dataset records
  identify the columns for axis variables, the dependent result, and optional
  uncertainties or limits. Statistical and systematic errors remain distinct.
  Leave unknown values empty in CSV. A coordinate is required on every row,
  and a scalar dataset has one row.
  Use `ancillary` columns for per-row context such as run temperatures or
  field uncertainties. These columns appear in the record's data table
  and do not become plot axes or dependent-variable uncertainties.
- CSV is suitable for small tables and irregular grids. NetCDF classic (CDF-1)
  and 64-bit offset (CDF-2) are supported for ordered grids or a single shared
  observation dimension. List grid axes in the dependent variable’s dimension
  order. Coordinates must be numeric, and optional file units must match the
  metadata’s scale and offset. For a packed NetCDF export, unpack numeric
  variables first and record how the source file was transformed. Include a
  direct link to the original file when available.
- Unit names use [Math.js notation](https://mathjs.org/docs/datatypes/units.html).
  NGDB adds `Td`, `fraction`, and `percentFraction`. Units are converted for
  viewing and export from the comparison workspace. Original file downloads
  preserve the original values and units.

Each parametrization has one output, typed inputs and parameters, bibliographic
references, and a machine-readable expression. Expression leaves are finite
numbers or declared symbols. Operators are `+`, `-`, `*`, `/`, and `^`
with two arguments, or `neg`, `abs`, `exp`, `log` (natural logarithm),
`log10`, and `sqrt` with one. NGDB interprets this tree directly and generates
LaTeX, Python, C++, and JavaScript from it. Exported functions expect input
values in the published units. The site separately checks validity ranges and
labels samples beyond them or with unknown validity. A model can optionally
store parameter uncertainties and a covariance matrix in parameter order.

The comparison workspace groups distinct property definitions, qualifiers,
and conventions separately. Records must share a physical x quantity. For
multidimensional records select a slice. Source points are the default, with
linear interpolation and in-domain resampling available explicitly. Plot
configuration JSON stores record IDs, axis settings, transformations, and
temporary model options. Plot CSV exports include processing and validity
status. Use the record page to download the original data.
