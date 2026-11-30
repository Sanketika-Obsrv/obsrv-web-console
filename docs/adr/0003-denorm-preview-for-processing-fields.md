# 3. Denorm preview as the field source in the Processing step

## Status

Accepted

Issue: Sanketika-Obsrv/issue-tracker#253. Backend: Sanketika-Obsrv/obsrv-api-service#395.

## Context

PII suggestions in the Processing step ran only on the dataset's own sample event. Fields joined from a master dataset through Data Denormalization (for example `school.INSTITUTION_EMAIL`) exist only after the denormalizer has run, so they were never checked and could not be picked in Add Sensitive Field, Add Transformation or Add Derived Field. They are also absent from `data_schema`, which is where those dropdowns get their options.

## Decision

- The page calls `GET /v2/datasets/denorm-preview/:id?mode=edit` when the dataset has `denorm_config.denorm_fields`. The backend returns the base sample event merged with each master's sample data under its `denorm_out_field`, plus `unavailable_denorm_fields` for masters it could not read (missing, not live, or no sample data).
- The merged event is what PII detection runs on, because it is the event the transformer (where masking happens) sees at runtime. The backend returns it already flattened to dotted keys, because PII detection matches on field names and the base path already sends a flattened event.
- Only keys under a `denorm_out_field` prefix are added to the Sensitive Field, Transformation and Derived Field options. Base fields keep coming from `data_schema` alone, so the two sources can't put two spellings of one field in a dropdown.
- The Dedup Key options are left as they are. Dedup runs in the preprocessor, before the denormalizer, so a joined field doesn't exist yet when the dedup key is read.
- The JSONata playground needs real nesting, so the preview is un-flattened with `unflattenObject` (`services/json-schema.ts`). When a base scalar and a joined field share a name, the joined object wins, matching `event.put(outField, …)` in the denormalizer. If the base field is itself an object, the preview keeps its keys next to the joined ones (the backend merges flat keys), while at runtime the denormalizer replaces the whole object; this only matters when an out-field name matches a base object field.
- The preview query is invalidated after every dataset save, because adding a second denorm field changes `denorm_config` without changing the query key.
- PII detection (`usePiiSuggestions`) runs once per distinct event, so the refetches after a save don't repeat it. A failed call is silent (no message, same as before this change), so the user sees no suggestions until the next save retries it. Suggestions are cleared when there's nothing to check, none are found, or detection fails.

## When the preview is unavailable

- Preview request fails: PII detection falls back to the base event and the Data Privacy section shows a warning that only the dataset's own fields are covered.
- Some masters unavailable: the rest of the event is used and the Data Privacy section names the uncovered `denorm_out_field`s in a warning. Their fields are not in the dropdowns, since there is no sample to read them from.
- The dataset's own sample is empty or the `$schema` placeholder: the backend returns an empty event and lists every `denorm_out_field` as unavailable. There is nothing to run PII detection on, so no detection runs and any earlier suggestions are cleared. The Data Privacy section asks for sample data instead of blaming the masters, and this takes priority over the failed-preview warning, since reloading can't help until a sample exists.
- At most one of these warnings shows at a time. The masters warning needs a real own sample and a successful, current preview, since react-query keeps the last data when a refetch fails.

## Consequences

- The Processing step makes one more API call when denorm is configured and depends on obsrv-api-service#395 being deployed. Without it the request fails and the page degrades as described above.
- Fields inside arrays are unchanged here. They are tracked separately in #271.
- The same change is in obsrv-management-console-ext (#135), which shares this frontend code.
