set -U fish_greeting ""
set -gx POKEMON_ICAT_DATA $HOME/.local/share/pokemon-icat
set -gx EDITOR nvim

if status is-interactive
    fastfetch
end

zoxide init fish | source


# Сокращенные команды 
abbr -a zapret ~/scripts/zapret-discord-youtube-linux/service.sh run --config ~/scripts/zapret-discord-youtube-linux/conf.env
abbr -a c clear
abbr -a trans ~/go/bin/translate

# Пути к исполняемым файлам
fish_add_path ~/.local/bin

function safe-eject
    udiskie-umount -d /run/media/$USER/argv[1] 2>/dev/null
    echo "✓ /run/media/$USER/argv[1] safely removed"
end

function cfg-push
    cfg add .config
    cfg commit -m "update"
    cfg push
end
