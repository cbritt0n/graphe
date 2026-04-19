# Compatibility Guarantees

Package: `@graphe/compatibility`

## Policy file

Compatibility policy is stored in `compatibility-policy.json` and defines:

- minimum version per package
- maximum allowed major version per package
- engine policy version metadata

## Command

Run compatibility checks with:

```bash
npm run compat:check
```

This executes:

- package discovery in workspace
- policy loading
- semver compatibility evaluation
- failure on incompatible/missing packages

## CI integration

Compatibility checks run in `.github/workflows/perf-gates.yml` as part of production gates.
