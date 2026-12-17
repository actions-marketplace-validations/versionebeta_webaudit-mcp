# Changelog

## Unreleased

- Evaluate AEO answer and FAQ signals only when applicable and report unavailable scores explicitly.
- Exclude linked documents from the HTML crawl and distinguish policy-blocked requests.
- Add a severity chart, prominent gate decision and targeted accessibility remediation guidance.

- Audit desktop and mobile by default, with device-specific findings, scores and gates. Use `--device desktop` or `--device mobile` for a single device.

- Align desktop Lighthouse runs with its desktop configuration and report the native Lighthouse performance score.

- Add a responsive offline HTML dashboard with module scores, severity distribution and an implementation plan.
- Include grouped remediation steps, affected locations and verification in Markdown and MCP fix plans.
- Capture bounded candidate selectors for heuristic unnamed-action findings.

- Initial local-first audit engine, CLI and MCP stdio server.
- Browser-based SEO, accessibility, functional and passive security checks.
- Optional Lighthouse, heuristic signals, visual comparison and safe journeys.
- Local reports, baseline comparison and composite GitHub Action.
