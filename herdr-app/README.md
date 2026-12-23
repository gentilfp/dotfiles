# Herdr app

My setup for the Herdr desktop app (`~/.config/herdr-app`). The TUI's config is in `../herdr/`.

## What is here

| File | Linked to | What |
| --- | --- | --- |
| `layouts/fpg-herdr.json` | `~/.config/herdr-app/layouts/` | My layout, the same on every machine: `fpg-sidebar` in the sidebar, gitview in the Changes panel, `pane-id` as the pane header |
| `mods/fpg-sidebar/` | `~/.config/herdr-app/mods/` | The spaces and agents lists, with folders and a logo per space |
| `mods/fpg-setup/` | `~/.config/herdr-app/mods/` | **My setup** (`cmd-shift-i`, or **Setup** in the top bar): shows the layout as a map, the mods and where each comes from, the shortcuts, and the plugins of the terminal Herdr |
| `mods/pane-id/` | `~/.config/herdr-app/mods/` | Pane header with the terminal id (`t29`); a click copies it, for `hc send t29 "..."` |
| `keys.json` | `~/.config/herdr-app/` | My keys, including the ones gitview added and the ones for `fpg-sidebar` |
| `settings.json` | `~/.config/herdr-app/` | Fonts, zoom, sounds |
| `third-party.json` | (not linked) | The third-party mods I use, and how to install each |
| `sync.sh` | (not linked) | Reports what differs between this machine and this folder |

### How the layout is built

The layout decides where each block goes and how big it is. The mod draws what is inside the block. This is the window,
with each block's id in `layouts/fpg-herdr.json` and the mod that fills it:

```text
┌─ sidebar ──────┬─ tabs-row ───────────────────────────────────────────┐
│ top            │ tabs       │ setup-btn │ zoku-btn    │ board-switch    │
│  sheet-side    │ sheet-tabs │ fpg-setup │ zoku-button │ herdr-storyblok │
│                │            │           │ one machine │ one machine     │
├────────────────┼─ main ────────────────────┬─ panel ──────────────────┤
│ spaces         │ pane header: pane-id      │ space-links              │
│  fpg-sidebar   │                           │  herdr-storyblok         │
│                │ terminals and chats       │  one machine             │
│ agents         │                           ├──────────────────────────┤
│  fpg-sidebar   │                           │ files                    │
│                │                           │  files                   │
│ foot           │                           │ changes                  │
│  sheet-side    │                           │  gitview                 │
└────────────────┴───────────────────────────┴──────────────────────────┘
```

Overlays have no block in the layout. A key in `keys.json` opens them:

| Key | Opens | Mod |
| --- | --- | --- |
| `cmd-i` | New chat | `new-chat` |
| `cmd-shift-i` | My setup | `fpg-setup` |
| `cmd-shift-b` | Web browser | `herdr-web-browser` |
| `cmd-shift-k` | Storyblok board | `herdr-storyblok` |
| `cmd-shift-r` | Pull request review box | `herdr-storyblok` |
| `cmd-ctrl-k` | Zoku board | `zoku-board` |

Herdr reads only `~/.config/herdr-app`. The files come from these places:

```text
~/.config/herdr-app/
├── layouts/fpg-herdr.json -> ~/dotfiles/herdr-app/layouts/        shared
├── keys.json              -> ~/dotfiles/herdr-app/                shared
├── settings.json          -> ~/dotfiles/herdr-app/                shared
├── layouts/.state/           which blocks are shown               per machine
└── mods/
    ├── fpg-sidebar        -> ~/dotfiles/herdr-app/mods/           shared
    ├── fpg-setup          -> ~/dotfiles/herdr-app/mods/           shared
    ├── pane-id            -> ~/dotfiles/herdr-app/mods/           shared
    ├── herdr-storyblok    -> ~/Developer/herdr-storyblok/mods/    one machine
    ├── zoku-board, zoku-button   copied from ~/Developer/zoku-herdr   one machine
    └── gitview, chat, herdr-web-browser and their helper mods     third party
```

| To change | Edit |
| --- | --- |
| Where a block goes, or its size | `layouts/fpg-herdr.json` |
| A shortcut | `keys.json` |
| What is inside a block, or how it works | The mod, in its own repo |
| Whether a block shows on this machine | `herdr-app do layout.show --id <id>`, or `layout.hide` |

Herdr does not always notice a change behind a symlink. After a `git pull` that changes the layout, the keys or a
mod, run:

```sh
touch -h ~/.config/herdr-app/layouts/fpg-herdr.json ~/.config/herdr-app/keys.json ~/.config/herdr-app/mods/fpg-sidebar ~/.config/herdr-app/mods/fpg-setup
```

### Space logos

`fpg-sidebar` shows a logo in place of a space's color dot. To set one, right-click the space and
choose **Set logo…**, or drop an image file on the space. **Remove logo** brings the dot back.

The logos are not in this repo, so changing one leaves git alone. The mod keeps its own copies in
`~/.config/fpg-herdr/logos/` (an SVG as it is, anything else as a PNG of at most 128 px) and lists them by space name
in `~/.config/fpg-herdr/logos.json`. It creates the folder, and shows a change there at once. To get the logos on
another machine, copy the folder. After renaming a space, set its logo again or change the name in the list.

The mod started as a copy of [herdr-space-folders](https://github.com/jankeesvw/herdr-space-folders) (MIT, see its
`LICENSE`). It still saves folders under the old name: `space-folders` in `shared.json` and
`~/.config/herdr-space-folders.json`. Do not delete that file.

### Blocks for one machine only

Some mods exist on one machine only. Their blocks are in `fpg-herdr.json` with `"hidden": true`, so Herdr accepts the
layout where the mod is missing. On the machine that has the mod, show the block once. Herdr remembers it in
`layouts/.state/`, which is not versioned:

```sh
herdr-app do layout.show --id board-switch
herdr-app do layout.show --id space-links
herdr-app do layout.show --id zoku-btn
```

| Block | Mod | Repo |
| --- | --- | --- |
| `board-switch`, `space-links` | `herdr-storyblok` | `~/Developer/herdr-storyblok`, local only |
| `zoku-btn` | `zoku-button`, `zoku-board` (the board is an overlay, with no block) | [gentilfp/zoku-herdr](https://github.com/gentilfp/zoku-herdr) (private for now); clone to `~/Developer/zoku-herdr` and run its `./install.sh` |

To add another one: put its block in the layout with `"hidden": true`, list the mod in `"ignore"` in
`third-party.json`, and show the block on its machine.

`install.sh` links the files (`just link`). Third-party mods are not versioned: they have their own installers,
and gitview ships a binary.

Not versioned, on purpose: `shared.json` (app state, including the sidebar folders, which you create again by
hand), `view.json`, `window.json`, `layouts/.state/`, `data/`, `telemetry/`, `installed.json`, and the files the app
writes itself (`AGENTS.md`, `*.d.ts`, the mods Herdr ships).

## Keeping machines in sync

Run `herdr-app/sync.sh` (also `just herdr` and part of `just doctor`). It reports:

1. Versioned files that are not linked here. Fix: `just herdr-link` (creates only the Herdr app symlinks with
   backups; unlike `just link`, it does not touch unrelated configs).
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
   `./install.sh --link-only` — they also overwrite unrelated configs.
4. Run `~/dotfiles/herdr-app/sync.sh` and read the report.
5. For each missing package from `third-party.json`, tell me what its `install` command executes and run it **only
   after my yes**, with the `fpg-herdr` layout on screen (`herdr-app status` shows the active layout).
   Afterwards run `herdr-app check` on each of its mods.
6. For any untracked mod or layout on this machine, inspect where it came from (a clone's `git remote`, a
   `RECIPE.md`, its installer) and **ask me** whether it goes into `third-party.json` (with `id`, `repo`, `mods`,
   `install` and `notes`), into `dotfiles/herdr-app/` (and `install.sh`), or into `"ignore"`.
7. If an installer changed `keys.json` or the layout, that change is already in dotfiles (they are symlinks):
   show me the `git diff`.
8. Finish when `~/dotfiles/herdr-app/sync.sh` says `"Herdr app in sync."` and `herdr-app status` reports no errors
   (`"errors": []`). Do not create sidebar folders (e.g. `LABS` in `~/labs-atlas`); I create those by
   hand.
9. Use `command cp` / `command rm`. Don't commit unless I ask.
