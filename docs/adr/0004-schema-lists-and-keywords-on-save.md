# 4. Keep schema lists and keywords when a dataset is saved

## Status

Accepted

## Context

Datasets created through the API or imported often have a top-level `required` list and keywords like `enum` and `format`. Editing them in the console broke the schema in three places:

- Saving failed with `required must be array`: before the update call, `omitSuggestions` rebuilt every list as an object (`["order_id"]` became `{"0": "order_id"}`).
- The Schema page rebuilt the schema from its table rows only, so `required`, `enum`, `format` and other keywords it doesn't show were lost on save.
- The Storage page listed timestamp-key options only from the console's `data_type`, so a date field with only `format: date-time` (as written through the API) was missing and the saved timestamp key showed empty.

## Decision

- `omitSuggestions` keeps lists as lists, item by item.
- On Schema page save, the properties from the table are merged with the saved ones: keywords the table doesn't edit are carried over, and `required` lists are kept minus fields deleted on the page. Top-level keywords the page doesn't edit (`title`, `description`, `definitions`, `$id`, ...) are carried over too. If a field's type was changed on the page, type-specific keywords (`enum`, `format`, `items`, ...) are not carried over.
- A field is a timestamp option if either `data_type` or `format` is a date type.

## Consequences

- Editing an API-created or imported dataset in the console no longer changes the parts of its schema the console doesn't show.
- The Schema page's Required toggles still don't reflect the top-level `required` list.
