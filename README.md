# Runner

Private helper repo. It owns the prepared history in `history.bundle` and pushes each due batch to the public coursework repo.

## Files

- `plan.json` - ordered mainline commits, due times, final sha and tree.
- `history.bundle` - the full prepared history.
- `runner/publish.mjs` - pushes every due commit, with a race retry and a remote head check.
- `runner/verify.mjs` - checks every due commit exists, has the right author and (after the deadline) the right tree.
- `.github/workflows/publish.yml` - every 5 minutes, plus manual dispatch.
- `.github/workflows/verify.yml` - twice daily audit, opens an issue and triggers a catch-up on failure.
- `.github/workflows/seal.yml` - final check after the deadline.

## Manual recovery

1. Dispatch **publish** with `force` unticked.
2. If the remote head is unexpected, inspect it. When it is safe, dispatch with `force` ticked.
3. Run **verify** with `FINAL` not needed; it switches itself after the deadline.

## Teardown

See `TEARDOWN.md` in the private repo copy.
