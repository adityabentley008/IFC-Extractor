# IFC to OTXML

Standalone TypeScript package for reconstructing SST tower-panel OTXML from
Bentley iModel OpenTower IFC2X3 exports. Supports `MS TOWER` and `OpenTower`
conventions for `SelfSupported` towers.
Common-data extraction also supports OpenTower monopole exports with explicit
`Pole` components; direct OTXML conversion remains SST-only.

No original OTXML, EC schema, connector installation, or connector source imports
are required. The package produces OTXML; it does not create an iModel.
Common-data extraction automatically uses authenticated catalog APIs when mounts
are present; inputs without mounts do not require catalog configuration.

## IFC to common data X

The IFC reader can also produce versioned common-data JSON directly, without
generating or parsing OTXML. For an incomplete OpenTower export:

```powershell
Set-Location D:\projects\ifc-to-otxml
npm run extract -- "C:\data\tower.ifc" "C:\data\tower.json" --allow-partial
# Omit property sets from the generated JSON:
npm run extract -- "C:\data\tower.ifc" "C:\data\tower-compact.json" --compact
# Include calculated section contour coordinates for an incomplete export:
npm run extract -- "C:\data\tower.ifc" "C:\data\tower-profiles.json" --allowPartial --calculateSectionProfiles
```

Omit `--allow-partial` for complete exports. It permits only a smaller exported
panel count, warns, and records the source count and partial-export status;
missing panels are never synthesized. Output paths must not already exist.
`--allowPartial` is an alias for `--allow-partial`. Add
`--calculateSectionProfiles` to include calculated section contour coordinates
and vertex-count notes. Without it, section dimensions and IDs are still
recovered from IFC mesh geometry, but contours are omitted. Contours may still
be calculated internally to derive the dimensions. OpenTower parametric profiles
do not emit contours even when the flag is enabled.
`--compact` removes every `propertySets` and `faceBracingPropertySets` field
from the JSON, including nested groups, while preserving all other data. It can
be combined with `--allow-partial` in either order. The omitted IFC properties
cannot be recovered from the compact JSON; leave the flag out when they are needed.

For a monopole, Common X contains `poles` instead of `panels`. Each pole keeps
its source IFC and parent IDs, source pole properties, and references to the
shared `members` array. Each pole member represents the source Pole object,
not a separate IFC beam, and refers to the shared endpoint nodes; no section,
material, or beta angle is invented. Pole dimensions are unconverted source
values with units marked unknown; confirm their units before using them. Missing
endpoints are reported in the member's `extractionIssues`. Other nested components,
including rad centers and antennas, follow the existing generic `memberGroups`
behavior. The supplied monopole sample has no separate IFC physical beams.
`--allow-partial` applies to SST panel counts, not monopole pole counts.

For SST and monopole IFCs with OpenTower mounts, `mounts` contains source
mount properties, type, IFC identity, parent rad-center IFC ID, and IDs of
its members. The shared `members` and `nodes` arrays contain those members
and their source endpoint coordinates. Source types are preserved as-is, with
no mount-type allowlist. Mount section/profile and material names are retained,
but mount-member section geometry and material assignments are not normalized from IFC.
The CLI automatically resolves mount sections from catalog APIs; unresolved and
substituted members have `extractionIssues` entries. `--calculateSectionProfiles`
does not calculate mount contours. Mount dimension units have not been confirmed;
the values are unconverted and labeled `unknown`. `--compact` still retains
the normalized mount details but removes additional source property sets.

The independent OTXML generator consumes `mounts` and writes MountProperties,
Mounts, and MountNodes for SST and monopole towers. It omits missing mount
section IDs and warns: the connector needs valid section assignments to render
those members, so XSD-valid output alone does not guarantee a usable iModel.

### Mount pipes

OpenTower `MountPipe` objects are extracted into `mountPipes`, linked by
`mountId` to their parent mount. Each pipe's `members` references a shared
top-level member with `sourceKind: "mountPipe"` and shared endpoint nodes.
Source properties including diameter, thickness, offsets, elevations, angles,
material, and antenna references are preserved without unit conversion.
Property sets remain available unless `--compact` is used.

The extractor calculates endpoints by identifying the axis and end-ring
centres of the IFC mesh after applying IFC placement and mapped geometry
transforms, then converts IFC spatial coordinates to Y-up metres. These are
derived values, not explicit source endpoint properties. IFC placement
rotations are applied by the geometry reader; source yaw, pitch and roll are
retained but are not separately applied a second time. Where available, source
top/bottom elevations are cross-checked assuming feet; differences over 0.1 m
produce a warning. Verify both units and calculated geometry. Meshes whose axis
cannot be identified leave endpoint IDs absent and report `extractionIssues`.
MountPipe section IDs are not yet normalized. The independent OTXML generator
serializes `mountPipes`, using existing section `1` as the fallback for missing
section IDs with a warning. Verify its geometry against each pipe before use.

### Mount section catalogs (TypeScript)

The extraction CLI automatically resolves mount sections using the Detector
catalog lookup and section collection flow ported to TypeScript. It does not
import, execute or require the reference Python files, SQLite databases, or the
Detector installation. Extraction without mounts remains offline. All existing
flags (`--compact`, `--allowPartial`, and `--calculateSectionProfiles`) can be
combined with automatic resolution.

Edit [mount-catalog.local.json](./mount-catalog.local.json) in the package root
and fill in these settings. The file is loaded automatically for inputs with
mounts; no PowerShell environment setup is required. Missing credentials or
failed API requests stop extraction before the output is written.
It is ignored by Git because it contains your token. On a fresh checkout, copy
[mount-catalog.example.json](./mount-catalog.example.json) to
`mount-catalog.local.json` first.

Nonempty JSON values override environment variables. Blank or omitted values
leave any environment variables in effect, so existing environment-based usage
continues to work. The file is located relative to the installed package, not the
terminal's current directory. Invalid JSON, unknown keys and invalid types fail
explicitly. Default-pipe dimensions may be JSON numbers or strings; leave both
blank if no default-pipe fallback is required.

| Setting | Value |
| --- | --- |
| `IFC_MOUNT_BFF_URL` | Full HTTPS GraphQL endpoint supporting `retrieveMountCatalogSharedAccessKey` |
| `IFC_MOUNT_SECTIONS_URL` | Full HTTPS batch section endpoint (including the final `s` used in Detector's `SPCSectionAPIUrl + "s"`) |
| `IFC_MOUNT_ACCESS_TOKEN` | Bearer token authorized for both services |
| `IFC_MOUNT_DEFAULT_PIPE_OUTSIDE_DIAMETER` | `Outside_Dia` from the legacy **Pipe2STD** database record, in inches; required if default-pipe fallback is needed |
| `IFC_MOUNT_DEFAULT_PIPE_NOMINAL_THICKNESS` | `Nominal_Thickness` from that record, in inches; required with the outside diameter |

Use your approved credential tooling to populate the token; never commit it.
URLs must be HTTPS and must not contain embedded usernames/passwords. The bearer
token is sent only to the configured catalog/section endpoints, not to the catalog
download URL. Network requests time out and malformed/error responses stop extraction
without writing output; authentication/service failures never masquerade as missing sections.

```powershell
npm run extract -- "C:\data\mounts.ifc" "C:\data\mounts-sections.json" --compact
```

Mount type/manufacturer/model select the catalog. Section names match its
`SectionDetails`, whose shape specifications select the section API table.
Repeated catalogs and section queries are cached within the extraction. If a
catalog is unavailable or metadata is missing, the extractor reports this and
queries using the source section name and profile-type prefix (for example
`FlatBar` from `FlatBar_10_0.5`); it never derives dimensions from that label.
Designations receive the legacy `X.` to `X0.` normalization. Pipe, rectangular
HSS, channel, wide flange, single/double angle, plate and rod dimensions are mapped
into shared `sections`, with collision-free IDs assigned to mount members'
`sectionId`. Existing tower sections, explicit member assignments, materials,
endpoints and beta angles are unchanged.

Legacy **RB1** substitution for unsupported/custom shapes and **Pipe2STD**
substitution for unresolved sections are retained. Each substituted member gets
an explicit `extractionIssues` entry and warning, also retained in compact JSON.
Pipe dimensions must be provided from the database record rather than guessed.
No synthetic rigid members or unused rigid sections are added. Fallback geometry
is an assumed replacement, **not recovered IFC geometry**. Catalog-derived
section dimensions are interpreted in inches, matching Detector's convention;
confirm the API's units before use.

The port rejects ambiguous matches and missing/malformed dimensions rather than
silently using zeroes. Pipe `ID` is required; the
legacy `A` alias is not used as an inner diameter because it may represent area.
The legacy channel `FlangeWidth=0` placeholder is retained. An omitted API
response item, `results: null`, or an empty `results` array is reported as
unresolved. If default-pipe dimensions are configured, the legacy fallback is
used; otherwise the affected member has no `sectionId` and a warning is recorded.
If only some catalog candidates for a member resolve, its section remains
unassigned rather than choosing an ambiguous match. When one designation returns
multiple results, the first is used as in the legacy implementation, with a
warning. Assignments are applied only after the remaining response has been
validated.

For API callers, the low-level synchronous extraction API stays unchanged and
does not perform network requests. Resolve mounts explicitly after calling it:

```ts
const result = convertIfcToCommonData(ifcText, fileName);
const catalogWarnings = await resolveMountSections(result.data, mountSectionCatalogOptions());
```

These functions are exported from the package root. `resolveMountSections`
updates `data.sections`, mount member assignments and `data.notes`, and returns
the new warnings. `result.warnings` describes the original IFC pass; after
enrichment use the updated `data.notes` for the combined report. This does not
calculate section contours. Channel/wide-flange dimensions include
`WebThickness`, `FlangeWidth` and `FlangeThickness`; downstream OTXML schemas
and consumers must support these attributes before generating those shapes.

The JSON contains project and tower metadata, panel/leg/face/segment hierarchy,
members and their node/section/material references, optional section contours,
and material properties. Material properties marked `assumed` are generic
defaults, not verified engineering values. Material assignment provenance is
also recorded per member. The extractor follows IFC nesting and aggregation
from the site, tower and panels. Unfamiliar component labels are carried in
`memberGroups`, including nested groups, and their member IDs reference the
same top-level `members` collection as leg and face bracing. Named IFC property
sets stay with their owning objects in `propertySets`, rather than requiring
new JSON fields for every property. Members with missing or unsupported data
retain their IDs, membership and available fields, with `extractionIssues`
explaining any missing normalized data. This is not a full IFC archive:
unrelated entities and unsupported relationship or geometry kinds are not
reconstructed. Input is still Bentley iModel OpenTower IFC2X3.
Direct OTXML conversion remains available through `convert:otxml` and `convertIfcToOtxml`.

TypeScript API: `convertIfcToCommonData(ifcText, fileName, { allowPartial, calculateSectionProfiles })`
from the package root. It returns `{ data, warnings, counts }`. The
`1.1-draft` model is in [CommonData.ts](./src/CommonData.ts). The independent
OTXML generator supports SST and monopole generation with separate schemas.

## Install, build, and test

Requires Node.js 18+ and npm. Run inside this folder:

```powershell
npm ci
npm run build
npm test
```

The package has its own manifest, lockfile, TypeScript configurations, dependencies,
and conversion tests. It can be copied out of the connector repository and
built/tested independently. The compatible toolchain is pinned in the lockfile.
The lockfile records this project's Bentley Azure npm mirror, so fresh installs
require access and valid npm authentication to that mirror. If npm reports
`E401`, restore that authentication; if all locked packages are already cached,
`npm ci --offline` also works. Conversion itself requires no registry login.
This package does not change machine-level npm configuration.

## Convert

```powershell
npm run convert:otxml -- "C:\data\tower.ifc" "C:\data\recovered.otxml"
# Explicitly allow a known incomplete export:
npm run convert:otxml -- "C:\data\partial.ifc" "C:\data\partial.otxml" --allow-partial
```

After building, conversion can run without rebuilding:

```powershell
node .\dist\ConvertIfc.js "C:\data\tower.ifc" "C:\data\recovered.otxml"
```

The output must be a new file. Errors and warnings are printed explicitly;
conversion failures return a nonzero exit code.

Incomplete exports fail by default. `--allow-partial` converts only the exported
panels, prints a warning, records their actual `NoofPanel`, and preserves the
declared total in `SourcePanelCount` with `PartialExport="True"`. Source tower
height is retained. Missing panels are never synthesized. Exported panels must
be consecutive from Panel 1 because the consuming connector renumbers them.

The supplied OpenTower-convention sample declares 46 panels but contains only
Panels 1 and 2: 6 legs, 15 braces, and 18 shared nodes. It needs `--allow-partial`.

## Library API

After building, a script in this folder can use:

```javascript
const fs = require("fs");
const { convertIfcToOtxml } = require(".");

const result = convertIfcToOtxml(fs.readFileSync("tower.ifc", "utf8"), {
    allowPartial: true,
});
fs.writeFileSync("recovered.otxml", result.xml, { flag: "wx" });
for (const warning of result.warnings) console.warn(warning);
console.log(result.counts);
```

The same API is available as `require("ifc-to-otxml")` when installed as a local
package. The result contains `xml`, `warnings`, and counts of `panels`, `legs`,
`bracingMembers`, and `nodes`. TypeScript declarations are emitted in `dist`.

## Package layout

- [src/IfcToOtxml.ts](./src/IfcToOtxml.ts): public API and short conversion workflow.
- [src/ConvertIfc.ts](./src/ConvertIfc.ts): standalone CLI.
- [src/ifc](./src/ifc): STEP reader, component builders, and geometry recovery.
- [test](./test): synthetic IFC fixtures and engine-only regression tests.
- [schema/otxml.xsd](./schema/otxml.xsd): extended OTXML validation schema.
- [README_IFC.md](./README_IFC.md): detailed extraction logic and architecture.

The builders follow `Panel -> Leg` and `Panel -> Face -> Segment -> PhysicalMember`.
Nodes, sections, and materials are shared registries within one conversion.
Geometry mathematics is separate from component assembly.

## OTXML schema

The [OTXML XSD](./schema/otxml.xsd) is based on the supplied `otxmlXSD.xml`,
extended to accept the converter's existing output without changing it. The
extensions cover materials, profile polylines, panel properties, member
releases, project coordinates, and partial-export metadata. The original
`Panel` form in `PanelProperties` remains supported.

The supplied schema specified one root-element order, while current converter
output uses another. The extended schema accepts known root elements in any
order, so it is intentionally more permissive than the supplied schema.
Most attributes remain optional strings as in the original; XSD validation
alone does not check required tower data, numeric values, references, units,
engineering correctness, or connector compatibility. This is a working
compatibility schema, not a certified complete OTXML specification.

The converter does **not** automatically validate output against the XSD.
To run the optional schema regression tests, install Python and `lxml`, then:

```powershell
npm run test:schema
```

These tests validate generated complete and partial examples and reject
unknown elements and attributes. Normal conversion and `npm test` do not
require Python or `lxml`. The schema is a foundation for a future common-data
serializer; that architectural split has not yet been implemented.

Runtime dependencies are only `@itwin/core-geometry` (pure geometry math) and
`xml-js` (XML serialization). [LegacyProfileMath.ts](./src/ifc/geometry/LegacyProfileMath.ts)
contains the small compatibility calculation needed to reproduce the original
connector's profile frame, including its rounding and transform order. It has
no connector-code or backend-SDK imports.

## Data sources and limits

- Panel/member classification, hierarchy, connectivity, beta, and releases come
  from IFC properties and `IFCRELNESTS`, not guessed bracing patterns.
- MS TOWER hollow-circle and six-vertex L-shape contours come from mapped faceted
  BREP geometry. Hollow-circle recovery needs a vertical representative with
  outer and inner contours.
- OpenTower solid circular and legacy parametric L-shape dimensions are measured
  from each member's caps, including tilted legs and generic section labels.
  Different measured sizes get separate IDs. Parametric sections intentionally
  have no `PolyLine` entries, preserving the consuming renderer's geometry path.
  Generic solid circles cannot establish engineering wall thickness (rendering
  value 0); named wall metadata is retained where available.
- L-shape `Thickness` reproduces the legacy renderer parameter, not necessarily
  the shortest boundary edge. Unsupported geometry fails, rather than being
  replaced with invented dimensions.
- Endpoints remain Y-up metres; panel dimensions remain exported feet; recovered
  profile dimensions use legacy connector inches (`metres = inches / 39.3701`).
  Site coordinates, exported tower tilt, and concrete height are retained.
- Material names are retained; missing names use `Default Steel`. Engineering
  properties are assumed generic steel values: E=205000, G=78846.153846, Fy=275,
  Fu=430 N/mm2; Poisson ratio=0.3; density=7850 kg/m3; unit weight=76.9822 kN/m3;
  thermal expansion=0.000012 /C; damping=0.03. They are not analysis-certified.
- Supports, mounts, equipment, plan/hip bracing, other profile families, and
  arbitrary IFC exporters remain outside the supported scope. Invalid hierarchy,
  conflicting properties, unsupported units, and unrecoverable profiles fail
  explicitly.
- Exported values are rounded and original source IDs are lost. Five-character
  leg releases are preserved. This is not a byte-identical restoration of the
  original source OTXML or a certified structural model.

## Relationship to the connector

Only the generated OTXML crosses into the connector's normal input flow.
Connector compatibility tests stay in the connector project, not in this package.
The repository root retains optional `convert:ifc` and `test:ifc` shortcuts;
the latter runs the 9 engine tests plus 2 connector-reader compatibility tests.
The connector's runtime code and EC schema are unchanged.
