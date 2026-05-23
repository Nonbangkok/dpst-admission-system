<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# CodeGraph Code Intelligence

This project uses **CodeGraph** under `.codegraph/` to build a semantic knowledge graph of symbols, imports, files, and routing references.
- **DO NOT** run slow, token-expensive recursive file scans (`grep` or `find`/`glob`) to search for components, exports, or function relations.
- **DO** use the configured CodeGraph MCP server or run the CLI to instantly query symbol references, caller/callee trees, and call graphs.
- **CLI Commands**:
  - `npx codegraph query "<search_term>"` — Instantly find symbols (constants, functions, interfaces, routes) across the codebase.
  - `npx codegraph context "<task_description>"` — Retrieve entry points, related symbols, and relevant code snippets to build context for a task.
  - `npx codegraph status` — Inspect knowledge graph health, size, and statistics.
