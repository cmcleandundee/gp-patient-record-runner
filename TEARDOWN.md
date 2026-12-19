# Teardown after submission

Do this only after the work is submitted.

1. Confirm the public repo `cmcleandundee/gp-patient-record-system` shows the final commit and that the profile contribution graph has the expected days.
2. Save or archive the public repo if the module needs a zip.
3. Delete this private runner repo: Settings > General > Danger zone > Delete this repository.
4. Revoke the token: Settings > Developer settings > Personal access tokens > Tokens (classic) > delete `gp-patient-record-runner-2026`.
5. If the token was an OAuth token instead, revoke it under Settings > Applications > Authorized OAuth Apps.
6. Empty the local secrets file `~/.config/opencode/secrets/github-aura.token`.

The public repo does not depend on this runner after the last batch lands.
