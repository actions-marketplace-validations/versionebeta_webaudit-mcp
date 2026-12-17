# Product scope and milestones

**Positioning:** The quality assurance engine for AI-built websites. Audit. Fix. Verify. Ship.

Users: developers using coding agents, web agencies, QA, CI maintainers. Core must run without AI services. Audit public HTTP(S) pages or authorized local/staging sites; report objective observations, severity, confidence, remediation and limitations. Agents apply fixes themselves, then re-audit. No autonomous source edits in core. No SEO ranking or legal compliance certification.

P0: TypeScript core, CLI, stdio MCP, GitHub Actions, browser lifecycle, safe network layer, SEO, accessibility, performance, functional basics, report JSON/HTML, baseline diff, documented Codex/Claude/VS Code configs. P1: GEO/AEO and agentic heuristics, consent observations, responsive, PWA, visual diff, journeys, JUnit, Docker, additional clients. P2: optional HTTP transport on isolated host, OAuth-compatible auth, quotas, cloud integration. No SaaS dashboard in v1 core.

Milestones (sequence not delivery promise):
- M0: repository setup, ADRs, workspace, dependency checks, lint/test CI, fixtures.
- M1: one vertical slice with working safe fetch/render, SEO checks, JSON report, CLI and stdio MCP, integration parity.
- M2: multi-page crawling, accessibility, performance, passive security, report HTML, budgets, baseline, first consumer Action.
- M3: agentic/GEO/AEO, functional journeys, privacy, responsive, PWA, visual checks with limitations.
- M4: integration testing, packaging npm tarballs/Docker, CI quality gates, documentation, release candidate.
- M5: optional remote transport hardening (can ship separately); explicit authorization required for deployment.
- Release: independent owner approval to publish; verify name/license, no secrets/history leaks, signed-off test matrix.

Target 150 useful rules eventually, not release quota. Coverage target 85% core branches where meaningful. Release blocker: any known critical security or correctness defect. Keep compatibility matrix with verified/unverified states. MIT is declared in LICENSE. Review package names, runtime versions and score weights before publishing.
