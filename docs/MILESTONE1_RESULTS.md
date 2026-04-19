# Milestone 1 Results

Date: 2026-04-17

## Completed scope

- Persistent graph adapter package: `@graphe/adapter-file-graph`
- Index-aware query planning in runtime
- Indexed in-memory adapter improvements
- Benchmark and stress harness for 10k and 100k entities

## Validation commands executed

```bash
npm install
npm run typecheck
npm run dev:hello
npm run bench:10k
npm run stress:10k
npm run bench:100k
npm run stress:100k
```

## Baseline benchmark results

### 10k benchmark

- setupMs: 80.33
- tickMs: 1264.10
- avgTickMs: 126.41
- entitiesPerSecond: 79107.91
- movementMatches: 10000

### 100k benchmark

- setupMs: 969.00
- tickMs: 4599.32
- avgTickMs: 1533.11
- entitiesPerSecond: 65227.06
- movementMatches: 100000

## Stress results

- 10k stress: passed, avgTickMs=128.01
- 100k stress: passed, avgTickMs=1499.59

## Notes

- Node.js LTS was installed via `winget install OpenJS.NodeJS.LTS`.
- Existing terminal sessions may require PATH refresh (new terminal) to resolve `node` and `npm` commands directly.
