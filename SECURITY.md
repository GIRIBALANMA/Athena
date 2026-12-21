# Security Policy

## Security Model

Athena is designed to run locally on the user's machine:

- The MCP bridge binds strictly to `127.0.0.1` (`ws://127.0.0.1:8787` by default) and communicates with MCP clients over `stdio`.
- No telemetry, analytics, or external logging is collected or transmitted.
- Browser extension permissions are scoped to `tabs` and `scripting` only.
- Cloud vision (`GeminiVisionProvider`) is opt-in and only used when `GEMINI_API_KEY` is explicitly configured.

## Reporting a Vulnerability

If you discover a security issue:

1. **Do not** open a public issue with exploit details.
2. Report the vulnerability privately to the repository maintainers with reproduction steps, affected versions, and potential impact.
3. We will acknowledge receipt, investigate, and release a fix as quickly as possible.
