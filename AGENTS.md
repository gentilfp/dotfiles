# Dotfiles — Agent Instructions

## General rules

- Use `command cp` and `command rm` instead of bare `cp`/`rm` to bypass interactive shell aliases.
- Never commit or push changes unless explicitly asked.

## Syncing Herdr app

When asked to sync or configure the Herdr app ("sync herdr-app", "sincronize minha config do herdr-app", etc.):

1. Read and follow [herdr-app/README.md](herdr-app/README.md) (section **"For an agent"**).
2. Read `~/.config/herdr-app/AGENTS.md` (the official Herdr app guide).
3. **Never** run `just link` or `./install.sh --link-only` for a Herdr sync — they also relink unrelated configs (such as Leader Key). Use `just herdr-link` (`./herdr-app/sync.sh --link`) to link only the Herdr app files.
