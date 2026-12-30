# V0.1 Test Matrix

Track execution status and evidence in the `Test Log` sheet of the project workbook. Local deterministic tests are run with `node tests/state-init.test.cjs`; live AI Dungeon behaviours must be recorded separately and must not be marked passed based on local tests alone.

| Test | Area | Expected behaviour | Local evidence |
|---|---|---|---|
| TEST-001 | Initialization | Missing state creates the V0.1 RPG root and required domain containers. | `state-init.test.cjs` — creation test |
| TEST-002 | Idempotency | Repeated initialization makes no further changes. | `state-init.test.cjs` — idempotency test |
| TEST-003 | Schema/root shape | Required root keys exist as object containers. Explicit schema version is handled by BOB-007. | `state-init.test.cjs` — root creation test |
| TEST-004 | Malformed state | Malformed known child containers are repaired conservatively; unrelated keys and valid data survive. | `state-init.test.cjs` — repair tests |
| TEST-005 | Version guard | Unsupported future schema is not destructively downgraded. | Deferred to BOB-007 |
| TEST-006 | Helpers | Boundary and malformed values yield deterministic safe results. | Add tests with each helper task. |
| TEST-007 | Parser | Known, unknown and malformed commands parse safely. | Deferred until parser implementation. |
| TEST-008 | Status | Diagnostics are accurate and read-only. | Deferred until diagnostics implementation. |
| TEST-009 | Persistence | State survives normal turns. | Requires disposable live Adventure. |
| TEST-010 | Isolation | Separate Adventures have separate state. | Requires two disposable Adventures. |
| TEST-011 | Undo/retry | Actual platform behaviour is observed and documented. | Requires disposable live Adventure. |
| TEST-012 | Release smoke test | Release candidate runs without script errors in a fresh test Adventure. | V0.1 release gate. |
