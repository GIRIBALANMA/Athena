# Contributing to Athena

Thank you for contributing to Athena!

## Development Setup

1. Clone the repository and run the automated setup:
   ```bash
   git clone https://github.com/GIRIBALANMA/Athena.git
   cd Athena
   npm run setup
   ```
2. Verify your environment:
   ```bash
   npm run doctor
   ```
3. Run the full test suite (unit tests, core demos, sync checks, and bridge e2e tests):
   ```bash
   npm test
   ```

## Important Conventions

- **Extension & Core Sync**: `adapters/extension/content-script.js` intentionally duplicates a small subset of `core/element.js` (`INTERACTABLE_TAGS`, `TEXT_BEARING_TAGS`, `isInteractable`, `labelFor`, `semanticKey`) so it can run as a standalone WebExtension content script. Always run `npm test` (which invokes `scripts/check-sync.js`) after editing either file.
- **Cross-Platform Portability**: Avoid OS-specific shell commands (`lsof`, `taskkill`, etc.) and hardcoded absolute paths. Use `node:path`, `node:os`, and `core/config.js`.
- **No Secrets**: Never commit `.env` files, API keys, or personal domains/paths.
- **Knowledge Graph**: If `graphify` is installed, run `graphify update .` after modifying code.
