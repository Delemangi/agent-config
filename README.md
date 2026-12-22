# agent-config

My configuration for the agent CLIs and apps I use day to day: OpenCode, Claude Code, Codex, GitHub Copilot CLI, Antigravity, Cursor CLI, and Herdr.

`home/` mirrors the home directory, so `home/.claude/settings.json` belongs at `~/.claude/settings.json`. There is no install script — copy whichever files you want and adapt them. Some entries are specific to this machine, such as the Windows paths for the REA MCP server's toolchain, so expect to edit before reusing.

## What's in here

- **OpenCode** — `home/.config/opencode/`: `opencode.jsonc` for providers, global permissions, agent overrides and MCP servers; `cli.json` for the TUI; `oh-my-opencode-slim.json` for per-preset agent models, Council seats, and prompt appendices in `oh-my-opencode-slim/`; and global instructions in `AGENTS.md`. `gh_grep` and `context7` are declared explicitly so they remain available without OMO Slim; using the same names lets OMO Slim reuse them instead of injecting duplicate built-ins.
- **Claude Code** — `home/.claude/`: `settings.json`, `CLAUDE.md`, a custom `statusline.mjs`, and `mods/agent-row-status/`, a small plugin that renders subagent rows with model, context, tokens and elapsed time.
- **Codex** - `home/.codex/`: `config.toml` and `AGENTS.md`.
- **GitHub Copilot CLI** - `home/.copilot/`: personal `copilot-instructions.md`, `mcp-config.json` for shared MCP servers, and `settings.json`. Skills come from `home/.agents/skills` like the other agents.
- **Antigravity** - `home/.gemini/`: `GEMINI.md`, CLI settings, and MCP config.
- **Cursor CLI** - `home/.cursor/`: portable `cli-config.json` settings and `mcp.json` for shared MCP servers. Account and runtime state are intentionally not tracked.
- **Herdr** - `home/.config/herdr-app/`: settings, keybindings, and the main-panels layout. The [Sandglass](https://github.com/Delemangi/sandglass), Cowbell, and [Flock](https://github.com/Delemangi/flock) mods are installed separately, not vendored; see `mods/README.md`.
- **Skills** — `home/.agents/.skill-lock.json` records which skills are installed and where they came from. The skill files themselves are ignored by Git, so this lockfile is what makes the set reproducible.

## Platform-specific settings

The shared configs include a few Windows-specific values; adjust these if reusing on macOS or Linux:

- **OpenCode** (`home/.config/opencode/opencode.jsonc`): `references.keys.path` (`D:/Keys`), `worktree.directory` (`E:/worktrees`), and the disabled `rea` MCP's `GHIDRA_INSTALL_DIR` / `JAVA_HOME` Windows paths.
- **Herdr** (`home/.config/herdr-app/settings.json`): `worktrees.directory` is `E:/worktrees`; use a valid absolute path on other hosts.
- **Claude Code** (`home/.claude/settings.json`): `defaultShell` is `powershell` and `CLAUDE_CODE_USE_POWERSHELL_TOOL` is `1`; change these on hosts without PowerShell (for example to `bash`). The `statusline.mjs` script itself is portable Node.
- **MCP servers**: several configs invoke `codegraph`; it must be installed and on `PATH` on each host.
- **Herdr mods**: the `main-panels` layout references separately installed Sandglass, Cowbell, and Flock mods.

## License

This project is licensed under the terms of the MIT license.
