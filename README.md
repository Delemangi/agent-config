# agent-config

My configuration for the agent CLIs and apps I use day to day: OpenCode, Claude Code, Codex, Antigravity, and Herdr.

`home/` mirrors the home directory, so `home/.claude/settings.json` belongs at `~/.claude/settings.json`. There is no install script — copy whichever files you want and adapt them. Some entries are specific to this machine, such as the Windows paths for the REA MCP server's toolchain, so expect to edit before reusing.

## What's in here

- **OpenCode** — `home/.config/opencode/`: `opencode.jsonc` for providers, MCP servers and permissions; `cli.json` for the TUI; `oh-my-opencode-slim.json` for per-preset agent models, skills and MCP access, with prompt appendices in `oh-my-opencode-slim/`; and global instructions in `AGENTS.md`.
- **Claude Code** — `home/.claude/`: `settings.json`, `CLAUDE.md`, a custom `statusline.mjs`, and `mods/agent-row-status/`, a small plugin that renders subagent rows with model, context, tokens and elapsed time.
- **Codex** — `home/.codex/`: `config.toml` and `AGENTS.md`.
- **Antigravity** — `home/.gemini/`: `GEMINI.md`, CLI settings, and MCP config.
- **Herdr** - `home/.config/herdr-app/`: settings, keybindings, and the main-panels layout. The [Sandglass](https://github.com/Delemangi/sandglass) usage mod is installed separately, not vendored.
- **Skills** — `home/.agents/.skill-lock.json` records which skills are installed and where they came from. The skill files themselves are ignored by Git, so this lockfile is what makes the set reproducible.

## Validation

`npm run validate` checks everything in here: it parses each JSON, JSONC, TOML and YAML file, syntax-checks the `.mjs` scripts, enforces LF endings, a final newline, no trailing whitespace and no byte order mark, resolves relative Markdown links, and scans for credential-shaped strings. Binary files are skipped. CI runs the same command on pushes to `main` and on pull requests, plus `actionlint` on the workflows and `gitleaks` over the history.

## License

This project is licensed under the terms of the MIT license.
