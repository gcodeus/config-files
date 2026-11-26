local options = {
  formatters_by_ft = {
    lua = { "stylua" },
    rust   = { "rustfmt" },
    python = { "ruff_format", "ruff_organize_imports" },
  },

  -- format_on_save = {
  --   -- These options will be passed to conform.format()
  --   timeout_ms = 500,
  --   lsp_fallback = true,
  -- },
}

return options
