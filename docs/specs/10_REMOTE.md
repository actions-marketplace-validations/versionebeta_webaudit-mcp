# Optional remote MCP

The local CLI and stdio server remain the supported interfaces. No HTTP gateway, hosted service or account system is included.

A future gateway could expose the shared engine through authenticated MCP Streamable HTTP. Use isolated, non-root browser workers, network-level egress enforcement, per-user storage, bounded queues and retention. Deny private, link-local and metadata destinations. Validate every redirect and browser request. Keep host credentials and infrastructure sockets outside workers.

Authenticate clients using a compatible authorization flow, validate token audience and scope, and support revocation. Enforce quotas server-side. Test cross-user access, DNS rebinding, resource exhaustion, cleanup and client compatibility before enabling any service.
