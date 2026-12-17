# Consumer GitHub Actions

Copy [the consumer workflow](../examples/consumer-action.yml) to `.github/workflows/webaudit.yml` in your repository. Set the repository variable `WEBAUDIT_TARGET` to an authorized, reachable HTTP(S) URL. The example uses `main` for initial setup. Pin WebAudit to a reviewed full commit SHA for production.

The action accepts `url`, `profile`, `max-pages`, `output-dir`, `allow-local` and `install-browser`. For a preview started within the same runner, set `allow-local: "true"` and use its loopback URL. Start and stop the preview in separate workflow steps. Only enable local access for a trusted preview.

Outputs are `status`, `report-path`, `json-path` and `summary-path`. A failing gate fails the step. Upload artifacts with `if: always()`; setup failures can leave no report.

Use isolated runners without secrets for untrusted pull requests. Avoid `pull_request_target` for contributor code. Configure required checks in branch protection or rulesets separately. Reports may contain sensitive URLs and selectors, so restrict artifact access and retention.
