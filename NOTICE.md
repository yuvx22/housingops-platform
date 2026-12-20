# Third-Party Notices

This project depends on open-source software. No project license has
been applied to this repository yet (see the publication notes provided
alongside this portfolio copy) — this file documents the licenses of
the key third-party packages it depends on, independent of that decision.

| Package | Version | License |
|---|---|---|
| next | 16.2.10 | MIT |
| react / react-dom | 19.2.4 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| tailwindcss | 4.3.2 | MIT |
| drizzle-orm | 0.45.2 | Apache-2.0 |
| better-sqlite3 | 12.11.1 | MIT |
| @anthropic-ai/sdk | 0.111.0 | MIT |
| @playwright/test | 1.61.1 | Apache-2.0 |
| jose | 6.2.3 | MIT |
| framer-motion | 12.42.2 | MIT |
| exceljs | 4.4.0 | MIT |
| @react-pdf/renderer | 4.5.1 | MIT |
| zod | 4.4.3 | MIT |

All listed licenses are permissive (MIT or Apache-2.0) and do not
require source redistribution. Full license text for each package ships
inside its own `node_modules/<package>/LICENSE` file after `npm install`
and is also available from the package's npm registry page or
repository.

This project uses the Anthropic API (`@anthropic-ai/sdk`) as an optional,
functional AI integration — see `.env.example` for the `ANTHROPIC_API_KEY`
variable. The application runs fully offline against a local deterministic
provider when no key is configured.
