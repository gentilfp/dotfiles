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

Run `herdr-app/sync.sh` (also `just herdr` and part of `just doctor`). It reports:

1. Versioned files that are not linked here. Fix: `just herdr-link` (creates only the Herdr app symlinks with
   backups; unlike `just link`, it does not touch unrelated configs like Leader Key).
2. Packages in `third-party.json` missing here. Fix: run the package's `install`.
3. Mods and layouts here that nobody tracks. A new third-party mod: add an entry to `third-party.json`. A mod or
   layout of your own: move it into this folder and add its link to `install.sh`. Something you don't want to
   sync: list it in `"ignore"` (`"name"` for a mod, `"layout:name"` for a layout).

### For an agent

When asked to sync or configure the Herdr app on a machine:

1. In `~/dotfiles`, run `git pull --ff-only`.
2. Read `~/.config/herdr-app/AGENTS.md` (the official app guide).
3. Link **only** the Herdr app files by running `just herdr-link` (`~/dotfiles/herdr-app/sync.sh --link`), which
   backs up any existing real file or directory to `*.bak-<timestamp>`. **Do not** run `just link` or
   `./install.sh --link-only` — they also overwrite unrelated configs such as Leader Key.
4. Run `~/dotfiles/herdr-app/sync.sh` and read the report.
5. For each missing package from `third-party.json`, tell me what its `install` command executes and run it **only
   after my yes**, with the `main-folders` layout on screen (`herdr-app status` shows the active layout).
   Afterwards run `herdr-app check` on each of its mods.
6. For any untracked mod or layout on this machine, inspect where it came from (a clone's `git remote`, a
   `RECIPE.md`, its installer) and **ask me** whether it goes into `third-party.json` (with `id`, `repo`, `mods`,
   `install` and `notes`), into `dotfiles/herdr-app/` (and `install.sh`), or into `"ignore"`.
7. If an installer changed `keys.json` or the layout, that change is already in dotfiles (they are symlinks):
   show me the `git diff`.
8. Finish when `~/dotfiles/herdr-app/sync.sh` says `"Herdr app in sync."` and `herdr-app status` reports no errors
   (`"errors": []`). Do not create Space Folders directories (e.g. `LABS` in `~/labs-atlas`); I create those by
   hand.
9. Use `command cp` / `command rm`. Don't commit unless I ask.
