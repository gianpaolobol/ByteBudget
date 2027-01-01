# Open data pilot

Build with `BYTEBUDGET_OPEN_PILOT=true npm run build`, or select `open-pilot`
in the internal store workflow. The installed client has a bundled catalog
and uses foreground GPS, with no network calls for discovery. The GPS area now covers the Metropolitan City of Bologna (all 55 municipalities, following ISTAT generalized administrative boundaries as of 1 January 2026, CC BY 4.0; polygon/multipolygon containment including boundaries). The historical catalog (1,414 listings) remains byte-identical. An additional 5,070 Overture Places entries from release 2026-12-16.0 are distributed as separate data files by license group; the 6,484 combined distinct app IDs reach all 55 municipalities, not a guarantee of complete business inventory. The app combines the independent datasets in memory and preserves original IDs and hours; no historic ODbL records or unmatched duplicate overlays are rewritten. An area can still have no recorded venue within 1 km. The catalog is a snapshot, not evidence that a business is currently open. Refreshing it requires verified source data and rebuilding the pilot.

## Inputs and processing

- OpenStreetMap Overpass extract around Rialto (1 km, snapshot 2026-10-21) and
  OSM API map extracts around Rialto, Mercanzia and Savigno (2026-11-11).
- Overture Maps Places release 2026-10-21.0. Use the Overture STAC index and
  bounding boxes in the catalog to retrieve rows. The importer expects JSON
  arrays with the published Places fields, including `bbox`, `taxonomy`,
  `names`, `operating_status`, `confidence`, and optional `websites`.
- Run `python scripts/build-open-pilot-catalog.py EXTRACTS public/open-pilot-catalog.json`.
  The expected input filenames are in the script. The importer keeps source
  IDs, excludes inactive and low-confidence Overture records, and merges
  records when nearby names match. It can still miss aliases or merge
  similar names and does not establish that a listing is currently in business.
- The JSON catalog is also shipped as a downloadable asset. OpenStreetMap
  data are available under ODbL. Overture credits and source licenses are
  published at https://docs.overturemaps.org/attribution/.

## Comparison

Counts are distinct catalog candidates before any time-of-day filter, with
the same radii as the prior OpenStreetMap sample.

| Zone | Radius | OSM in merged catalog | Additional Overture records | Combined | With raw opening hours |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cinema Rialto | 350 m | 43 | 24 | 67 | 18 |
| Piazza della Mercanzia | 350 m | 186 | 90 | 276 | 52 |
| Savigno | 1 km | 3 | 10 | 13 | 1 |

The Mercanzia count differs from the first OSM sample (163) because the importer
now includes explicitly tagged wine, ice cream, pastry and deli shops and resolves aliases across extracts. Five of the six named
Rialto examples appear in the combined catalog: Fram, O' Sole Mio, Miky &
Max, Sombrero and Bar Baldi. Pizzeria da Rialto remains unconfirmed. This is
a comparison with a small previously verified list, not a full coverage or
recall estimate. Overture confidence is used to qualify catalog entries and
is never shown as a customer rating. None of the pilot entries has a verified
price or customer rating. The pilot shows distance order, category icons and
known weekly hours. It shows unknown hours for missing or unsupported rules.

The category rail filters the distance-ordered list and keeps the selection
when the location changes. Specialized categories require explicit source tags
or taxonomy. A generic bar is shown with the café pictogram.

## Metropolitan additions — 2027-01-01 [Codex]

- Source: Overture Places, release 2026-12-16.0; confidence threshold 0.7, source-reported closed businesses excluded, no opening, customer reviews or prices inferred.
- 5,070 accepted new IDs; 177 source conflicts held. The original OpenStreetMap/Overture historical catalog is unchanged. The source-specific addition is distributed in `public/overture-metropolitan/`, with manifest checksums and per-record provider/source/field licensing.
- Licenses: 4,002 new CDLA-only entries; 1,036 with Apache/Foursquare and CDLA components; 32 with CC0 and CDLA components. Complete notices and license texts ship alongside the data, including [NOTICE](../public/overture-metropolitan/NOTICE.txt) and [Foursquare NOTICE](../public/overture-metropolitan/Foursquare-NOTICE.txt). Copyright 2024 Foursquare Labs, Inc. All rights reserved.
- Modified 2027-01-01: geographic subset, category/address normalisation, source confidence filtering and duplicate exclusion. No claim of on-site verification. Attribution also appears in the app credits.
