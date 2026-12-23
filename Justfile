# Justfile — daily dotfiles commands. Run `just` to see them.
# Requires `just` (brew install just). https://github.com/casey/just

# list available recipes
default:
    @just --list

# commit local edits, rebase on origin, push, relink (the everyday command)
sync:
    ./bootstrap/sync.sh

# show what 'just sync' would do; changes nothing
sync-check:
    ./bootstrap/sync.sh --check

# (re)create all symlinks into place
link:
    ./install.sh --link-only

# verify the setup: symlinks, tools, mise trust, git identity
doctor:
    ./install.sh --doctor

# compare this machine's Herdr app with herdr-app/ (links, third-party mods, untracked ones)
herdr:
    ./herdr-app/sync.sh

# (re)create only the Herdr app symlinks (backs up existing files; leaves other configs untouched)
herdr-link:
    ./herdr-app/sync.sh --link

# install or update herdr-chat from my fork ('just sync' does it too); --force builds it again
herdr-chat *args:
    ./herdr-app/chat.sh {{args}}

# pull latest, refresh packages, relink
update:
    git pull --ff-only
    brew bundle --file=packages/Brewfile
    ./install.sh --link-only

# upgrade everything already installed (formulae + casks + mise runtimes)
upgrade:
    brew update
    brew upgrade
    mise upgrade --bump

# full interactive bootstrap (fresh machine)
new-mac:
    ./install.sh

# install AI tools and shared settings
agents-setup:
    ./agents/setup.sh

# apply shared settings after pulling this repo; no package upgrades
agents-sync:
    ./agents/sync.sh --apply

# apply shared settings, skipping and unlinking Zoku skills (this machine does not use them)
agents-sync-no-zoku:
    ./agents/sync.sh --apply --exclude 'zok-*'

# detect drift without changing harness settings
agents-check:
    ./agents/sync.sh --check
