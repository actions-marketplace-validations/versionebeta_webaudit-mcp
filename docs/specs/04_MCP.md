# MCP contract

Use official TypeScript SDK and supported protocol version, validate initialization, tools/list and tools/call in tests. stdio first; JSON-RPC only on stdout, logs stderr. Optional Streamable HTTP later; never add obsolete transport by default. Use SDK schemas and structuredContent if supported, with concise text fallback. Return consistent envelopes with schemaVersion, runId/status where applicable, pagination, warnings and errors; do not dump all DOM into model context.

| Tool | Inputs (in addition to optional bounded project config) | Output |
|---|---|---|
| get_capabilities | none | versions, profiles, available modules, limits, transport |
| start_audit | url, profile, modules?, maxPages?, devices? | runId, state, accepted scope |
| get_audit_status | runId | state, phase, pages processed/discovered, errors |
| cancel_audit | runId | state, cancellation requested |
| get_audit_summary | runId | coverage, scores, counts, gate, warnings |
| list_findings | runId, module?, severity?, confidence?, cursor?, limit? | bounded findings and nextCursor |
| get_finding | runId, findingId | details, evidence references, remediation |
| get_evidence | runId, evidenceId | bounded redacted text/image or safe resource URI |
| discover_pages | url, maxPages?, maxDepth? | scoped URLs/status/coverage |
| inspect_page | url, modules?, device? | bounded one-page audit/run reference |
| test_journey | journeyId or validated steps, target | step outcomes, evidence, stop reason |
| compare_audits | baselineRunId, currentRunId | introduced/resolved/persistent/incompatible |
| verify_fix | priorRunId, findingId, target? | retest runId and verification result |
| generate_fix_plan | runId, severity?, limit? | rule-based ordered suggestions, no code mutation |
| export_report | runId, format | safe relative artifact ID/path, no arbitrary write path |

Input constraints: HTTP(S), bounded strings and arrays, unknown fields rejected, max pages default 10 hard cap configurable by trusted operator (e.g. 100 local), pagination 25 default 100 max. Remote clients cannot change allowlists, filesystem paths, network policy or authorization. runId lookup scoped to owning user/session in remote. No shell/eval arbitrary commands. Tool errors stable codes INVALID_INPUT, POLICY_DENIED, NOT_FOUND, LIMIT_EXCEEDED, TIMEOUT, RUN_INCOMPLETE, INCOMPATIBLE_BASELINE, INTERNAL. Use protocol error for malformed/unknown requests, tool error for execution failures per SDK. Cancellation cooperative; kill browser if timeout; cleanup. Tool annotations readOnlyHint only where truthful (start creates local artifact, cancel mutates job state); never rely on annotations for security. Provide optional MCP resources/prompts only if tested with clients. Tool content sourced from target must be labeled untrusted, truncated, escaped.

M1 minimum: capabilities, start/status/summary/list/get finding, inspect, export JSON; expand later. If SDK/host cannot support background jobs safely, implement bounded synchronous scan first and document contract changes in ADR. Test actual stdio framing and process lifecycle, no fake client compatibility.
