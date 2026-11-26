require("zoxide"):setup { update_db = true }


require("bat"):setup({
    theme_dark  = "OneHalfDark",       -- тема для тёмного терминала
    theme_light = "OneHalfLight",  -- тема для светлого
    style       = "numbers,grid",  -- номера строк + сетка
    wrap        = "never",         -- не переносить длинные строки
})


require("starship"):setup({
    hide_flags = false,           -- скрыть флаги (filter, find и т.д.)
    flags_after_prompt = true,    -- флаги после промпта, а не до
    config_file = nil,            -- отдельный starship.toml для yazi (nil = основной)
    show_right_prompt = false,    -- правая часть промпта (starship prompt --right)
    hide_count = false,           -- скрыть счётчик файлов
    count_separator = " ",        -- разделитель между правым промптом и счётчиком
})
