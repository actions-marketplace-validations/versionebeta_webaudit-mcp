# Security

Use GitHub private vulnerability reporting when available. Otherwise, contact the maintainer through their GitHub profile to arrange private disclosure. Avoid posting secrets or exploit details in public issues.

Web content is untrusted. WebAudit restricts navigation to one origin, pins validated addresses through a local proxy, blocks third-party resources and WebSockets, and disables service workers. The browser uses its sandbox. Local loopback access requires an explicit operator allowlist. Public mode rejects private, link-local, reserved and loopback addresses.

The browser route blocks mutation methods. GET requests can still have side effects on a poorly designed target. Audit only systems you own or are authorized to test. HTTPS CONNECT does not expose request paths or methods to the proxy, so browser routing is an additional control. A compromised browser requires OS-level isolation. Remote operation is unsupported.

Reports strip query strings and avoid raw HTML, cookie values and form contents. URL paths, selectors and screenshots can still contain sensitive data. Review reports before sharing. Screenshots are created only by the explicit visual command. No telemetry is sent by the application. Browser and dependency installation contact their package sources.

The local store is controlled by the operator. Restrict its permissions and remove old runs according to your retention needs. The process does not automatically delete existing runs. Use an isolated environment for untrusted targets and review dependency advisories.
