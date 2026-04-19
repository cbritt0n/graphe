# Milestone 2 Results

Date: 2026-04-17

## Completed scope

- Fixed-tick timeline orchestration in runtime.
- Deterministic random streams keyed by frame and stream id.
- Replay capture and deterministic replay comparison.
- Rollback checkpoints and snapshot diff tools.
- Neo4j adapter scaffold package with async lifecycle and batch writes.
- CI benchmark and determinism gates.

## Validation commands executed

```bash
npm install
npm run typecheck
npm run dev:hello
npm run determinism:10k
npm run bench:gate
```

## Key outputs

### Hello runtime demo

```text
frame=0 t=0.00 -> x=2.04, y=0.46
frame=1 t=0.50 -> x=4.02, y=0.98
frame=2 t=1.00 -> x=5.96, y=1.54
frame=3 t=1.50 -> x=8.00, y=2.00
frame=4 t=2.00 -> x=10.05, y=2.45
```

### Determinism validation

```text
determinism passed: frames=8, rollbackCheckpoints=8
```

### Performance gate

```text
gate entities=10000 avgTickMs=123.97 throughput=80665.15
gate entities=100000 avgTickMs=1441.22 throughput=69385.55
performance gate passed
```

## Notes

- `determinism:10k` is tuned to 8 ticks to keep CI runtime practical while still validating replay and rollback behavior at 10k entities.
- Neo4j scaffold currently uses an async API and is not yet plugged directly into sync runtime interfaces.
