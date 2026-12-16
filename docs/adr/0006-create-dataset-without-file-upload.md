# 6. Create a dataset without uploading the sample file

## Status

Accepted

## Context

The Docker Compose install (sizes XS and S, Sanketika-Obsrv/issue-tracker#285) has no object storage. Creating a dataset from the console failed there at the first step with `FILES_GENERATE_URL_FAILURE`.

The Create Dataset page and the Schema page's re-upload read the sample or schema file in the browser and send its content to `/datasets/dataschema` to generate the schema. Before that, they ask dataset-api for an upload URL and upload the file to object storage. The uploaded copy is only kept with the dataset (`dataset_config.file_upload_path`); schema generation does not read it. The schema step only ran after the upload URL came back, so without object storage nothing happened.

## Decision

- New console setting `FILE_UPLOAD_ENABLED`, default `true`. `false` turns the upload off, in any letter case. The server sends it to the browser as a boolean with the other system settings.
- When it is `false`, the Create Dataset page and the re-upload skip the upload URL and the upload, generate the schema directly from the file content, and save an empty `file_upload_path`.
- The default stays `true`, and a missing setting counts as `true`, so existing installs keep uploading. An empty or unset value does not turn the upload off, because the Helm chart does not set this variable today.
- The Docker Compose install sets `FILE_UPLOAD_ENABLED=false`.

## Consequences

- Datasets can be created from the console without object storage.
- With the upload off, the sample file is not kept with the dataset, so nothing can read it back later. A re-upload on the Schema page also clears any file path saved earlier.
- No change to dataset-api: `/datasets/dataschema` already takes the data in the request.
