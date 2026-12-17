# Rule catalogue seed

Each rule has stable ID, version, title, prerequisites, assertion, severity default (context-adjustable), confidence, evidence, remediation, source and fixture cases. Implement individual checks incrementally; don't claim coverage for a category until rules are executed. `not_run` is not pass. External APIs optional only, no mandatory keys.

| Prefix | Checks to implement | Evidence / limitations |
|---|---|---|
| CRAWL | HTTP status, loops, broken internal links, redirect chains, sitemap parse, robots interpretation, duplicate candidates, crawl depth | URLs/status/chain; orphans only relative to provided sitemap/inventory |
| SEO | title presence, duplicates, description, canonical validity, conflicting canonicals, robots directives, hreflang return links, language, headings, alt coverage, OG, schema JSON-LD parse, internal link anchors | DOM selectors and raw directives; missing canonical/description not automatically critical, schema validity not rich-result eligibility |
| PERF | Lighthouse lab LCP, CLS, TBT, response size, request count, render blockers, image dimensions/format, cache headers | version/device/throttle, repeated samples; INP field data unavailable unless separately sourced, no fake Core Web Vitals pass |
| A11Y | axe rules, accessible names, form labels, landmarks, contrast, keyboard focus/traps, modal behavior, touch targets | axe rule IDs, selectors; automated findings do not certify WCAG; manual checklist |
| SEC | TLS availability, mixed content, passive headers, observed cookie attributes, policy inconsistencies | header/URL evidence; missing CSP context-sensitive; no active exploit tests, no secret probing |
| GEO | visible text extraction without JS/with JS, robots rules for configured agents, entity name/contact consistency, structured data parse, source attribution signals | observable facts only, no guarantee of AI citations; policy list versioned, no universal llms.txt requirement |
| AEO | question/answer structures, informative headings, identifiable facts, semantic markup | heuristics with confidence, not ranking predictor |
| AGENT | accessible names for actions, role/state, link discovery, input label/error association, stable selectors, keyboard path, defined journey completion | snapshots/trace; scripted reachability is proxy not proof arbitrary LLM success |
| FUNC | broken navigation, console errors, failed first-party requests, non-destructive interaction, expected state assertions | classify third-party failures, skip unsafe steps, only authorized fixtures for submissions |
| PRIV | observed cookies/storage/third-party requests before consent, after reject/accept/revoke when explicit selectors configured | observations only, no legal conclusions; clean context, redaction |
| RESP | overflow, clipped targets, overlapping candidates, viewport metadata, device width and screenshot | heuristics/manual review, ignore intended scroll regions |
| PWA | manifest parse, icon references, service worker registration, offline scenario in test context | report applicability, platform-specific installability not guaranteed |
| VIS | screenshot comparison with baseline, masks, fixed viewport/font/browser, threshold | no auto-accept baseline, record nondeterminism, no claim of semantic correctness |

Profiles: quick = single/few pages, SEO + accessibility + passive security + functional signals; full = bounded multi-page with selected all applicable modules; ci = deterministic checks + budgets + baseline; agentic = semantic/interaction checks + explicit journeys. Default quick; expensive performance and full-site scans explicit. Example severity: broken primary journey in fixture high/critical per project; missing meta description low; heuristic concern informational or low. Document false positives and exceptions.
