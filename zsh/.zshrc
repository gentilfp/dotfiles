# ~/.zshrc — curated, portable zsh. Symlinked from ~/dotfiles/zsh/.zshrc
# Order matters: options → oh-my-zsh → tools → prompt → local overrides.

# ── p10k instant prompt (must stay near the top) ─────────────────────────────
if [[ -r "${XDG_CACHE_HOME:-$HOME/.cache}/p10k-instant-prompt-${(%):-%n}.zsh" ]]; then
  source "${XDG_CACHE_HOME:-$HOME/.cache}/p10k-instant-prompt-${(%):-%n}.zsh"
fi

# ── Homebrew (Apple Silicon or Intel) ────────────────────────────────────────
if [[ -x /opt/homebrew/bin/brew ]]; then
  eval "$(/opt/homebrew/bin/brew shellenv)"
elif [[ -x /usr/local/bin/brew ]]; then
  eval "$(/usr/local/bin/brew shellenv)"
fi
BREW_PREFIX="${HOMEBREW_PREFIX:-/opt/homebrew}"

# ── History ──────────────────────────────────────────────────────────────────
HISTFILE="$HOME/.zsh_history"
HISTSIZE=50000
SAVEHIST=50000
setopt HIST_IGNORE_ALL_DUPS HIST_IGNORE_SPACE HIST_REDUCE_BLANKS
setopt SHARE_HISTORY INC_APPEND_HISTORY EXTENDED_HISTORY
setopt AUTO_CD INTERACTIVE_COMMENTS

# ── oh-my-zsh (plugins/completions only; prompt = powerlevel10k, below) ───────
export ZSH="$HOME/.oh-my-zsh"
ZSH_THEME=""                        # p10k is sourced below (Homebrew), not an omz theme
DISABLE_AUTO_UPDATE="true"
zstyle ':omz:update' mode disabled
plugins=(git docker fzf mise)
[[ -d "$ZSH" ]] && source "$ZSH/oh-my-zsh.sh"

# ── Dotfiles fragments ───────────────────────────────────────────────────────
DOTFILES="${DOTFILES:-$HOME/dotfiles}"
for frag in exports aliases functions; do
  [[ -f "$DOTFILES/zsh/$frag.zsh" ]] && source "$DOTFILES/zsh/$frag.zsh"
done

# ── Tools (guarded so a missing tool never breaks the shell) ──────────────────
command -v mise      >/dev/null && eval "$(mise activate zsh)"
command -v zoxide    >/dev/null && eval "$(zoxide init zsh --cmd cd)"
command -v direnv    >/dev/null && eval "$(direnv hook zsh)"

# fzf keybindings & completion (Ctrl-R, Ctrl-T, Alt-C)
if command -v fzf >/dev/null; then
  source <(fzf --zsh) 2>/dev/null || true
fi

# atuin — searchable/synced shell history; init after fzf so it owns Ctrl-R
command -v atuin >/dev/null && eval "$(atuin init zsh)"
# Keep atuin search on Ctrl-R only; restore zsh default ↑ (atuin binds ↑ to its search)
bindkey -M emacs '^[[A' up-line-or-search
bindkey -M emacs '^[OA' up-line-or-search
bindkey -M viins '^[[A' up-line-or-search
bindkey -M viins '^[OA' up-line-or-search
bindkey -M vicmd '^[[A' up-line-or-search
bindkey -M vicmd '^[OA' up-line-or-search
bindkey -M vicmd 'k' up-history

# zsh plugins from Homebrew (order: autosuggestions BEFORE syntax-highlighting)
[[ -f "$BREW_PREFIX/share/zsh-autosuggestions/zsh-autosuggestions.zsh" ]] && \
  source "$BREW_PREFIX/share/zsh-autosuggestions/zsh-autosuggestions.zsh"
[[ -f "$BREW_PREFIX/share/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh" ]] && \
  source "$BREW_PREFIX/share/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh"

# ── Prompt (powerlevel10k) ───────────────────────────────────────────────────
[[ -r "$BREW_PREFIX/share/powerlevel10k/powerlevel10k.zsh-theme" ]] && \
  source "$BREW_PREFIX/share/powerlevel10k/powerlevel10k.zsh-theme"
[[ -f "$HOME/.p10k.zsh" ]] && source "$HOME/.p10k.zsh"

# ── Machine-specific overrides (secrets, work paths) — NOT tracked ───────────
[[ -f "$HOME/.zshrc.local" ]] && source "$HOME/.zshrc.local"

# To customize prompt, run `p10k configure` or edit ~/.p10k.zsh.
[[ ! -f ~/.p10k.zsh ]] || source ~/.p10k.zsh

# source ~/.bash_alias
export PATH="$(brew --prefix postgresql@17)/bin:$PATH"

# Homebrew keg-only postgresql@17 (needed by Rails db:test:prepare / psql CLI)
export PATH="/opt/homebrew/opt/postgresql@17/bin:$PATH"

# druk
export PATH="$HOME/.druk/bin:$PATH"

# >>> railway initialize >>>
[[ -f "$HOME/.railway/env" ]] && source "$HOME/.railway/env"
# <<< railway initialize <<<

# opencode
export PATH=/Users/gentilfp/.opencode/bin:$PATH
export PATH=$PATH:$HOME/.maestro/bin

# MiniMax Code CLI
export PATH="/Users/gentilfp/.minimax-code/bin:$PATH"

# Launch PR reviewers picked by the Orca review queue: rv 2 3, rv 2 with opus
alias rv='"$HOME/labs-atlas/60-storyblok/scripts/review.sh"'
