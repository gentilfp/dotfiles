# Herdr app

My setup for the Herdr desktop app (`~/.config/herdr-app`). The TUI's config is in `../herdr/`.

## What is here

| File | Linked to | What |
| --- | --- | --- |
| `layouts/main-folders.json` | `~/.config/herdr-app/layouts/` | My layout: Space Folders in the sidebar, gitview in the Changes panel, `pane-id` as the pane header |
| `mods/pane-id/` | `~/.config/herdr-app/mods/` | Pane header with the terminal id (`t29`); a click copies it, for `hc send t29 "..."` |
| `keys.json` | `~/.config/herdr-app/` | My keys, including the ones gitview and Space Folders added |
| `settings.json` | `~/.config/herdr-app/` | Fonts, zoom, sounds |
| `third-party.json` | (not linked) | The third-party mods I use, and how to install each |
| `sync.sh` | (not linked) | Reports what differs between this machine and this folder |

`install.sh` links the files (`just link`). Third-party mods are not versioned: they have their own installers,
and gitview ships a binary.

Not versioned, on purpose: `shared.json` (app state, including the Space Folders folders, which you create again by
hand), `view.json`, `window.json`, `layouts/.state/`, `data/`, `telemetry/`, `installed.json`, and the files the app
writes itself (`AGENTS.md`, `*.d.ts`, the mods Herdr ships).

## Keeping machines in sync

Run `herdr-app/sync.sh` (also part of `just doctor`). It reports:

1. Versioned files that are not linked here. Fix: `just link`.
2. Packages in `third-party.json` missing here. Fix: run the package's `install`.
3. Mods and layouts here that nobody tracks. A new third-party mod: add an entry to `third-party.json`. A mod or
   layout of your own: move it into this folder and add its link to `install.sh`. Something you don't want to
   sync: list it in `"ignore"` (`"name"` for a mod, `"layout:name"` for a layout).

### For an agent

When asked to sync the Herdr app after a `git pull` of dotfiles:

1. Run `~/dotfiles/herdr-app/sync.sh` and read the report.
2. For a missing package, tell me what its `install` command does, then run it after my yes. Install with
   `main-folders` on screen (`herdr-app status` shows the layout). Afterwards run `herdr-app check` on each of its
   mods and `herdr-app status` (no errors).
3. For an untracked mod, find where it came from (a clone's `git remote`, a `RECIPE.md`, its installer) and add an
   entry to `third-party.json` with `id`, `repo`, `mods`, `install` and `notes`. Ask me when you can't tell.
4. If an installer changed `keys.json` or the layout, that change is already in dotfiles (they are symlinks):
   show me the `git diff`.
5. Run `sync.sh` again until it says "Herdr app in sync". Don't commit unless I ask.

The guide to the app itself is `~/.config/herdr-app/AGENTS.md`.
