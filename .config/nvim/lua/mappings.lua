require "nvchad.mappings"

-- add yours here

local map = vim.keymap.set

map("n", ";", ":", { desc = "CMD enter command mode" })


map("n", "<A-h>", "<C-w><C-w>", { desc = "switch to terminal" })
map("t", "<A-h>", "<C-w><C-w>", { desc = "switch to file" })

map("v", "c", "y", { desc = "copy" })

map("n", "<leader>s", "<cmd>w<CR>", { desc = "Save file" })

map("n", "<leader>z", function()
  local file = vim.fn.expand("%:p")
  local ext = vim.fn.expand("%:e")
  local cmd

  if ext == "py" then
    cmd = "python " .. file
  elseif ext == "rs" then
    cmd = "cargo run"
  elseif ext == "js" then
    cmd = "node " .. file
  elseif ext == "sh" then
    cmd = "bash " .. file
  end

  if not cmd then
    vim.notify("Неподдерживаемый тип файла", vim.log.levels.WARN)
    return
  end

  local function send()
    for _, win in ipairs(vim.api.nvim_list_wins()) do
      local buf = vim.api.nvim_win_get_buf(win)
      if vim.bo[buf].buftype == "terminal" then
        local chan = vim.bo[buf].channel
        if type(chan) == "number" then
          vim.api.nvim_set_current_win(win)
          vim.api.nvim_chan_send(chan, cmd .. "\r")
          return
        end
      end
    end
  end

  local found = false
  for _, win in ipairs(vim.api.nvim_list_wins()) do
    local buf = vim.api.nvim_win_get_buf(win)
    if vim.bo[buf].buftype == "terminal" then
      found = true
      break
    end
  end

  if found then
    send()
  else
    require("nvchad.term").toggle { pos = "sp", id = "htoggleTerm" }
    vim.defer_fn(send, 200)
  end
end, { desc = "Run file" })

map("t", "<Esc>", "<C-\\><C-n><C-w>w", { desc = "exit term, switch to file" })
map("n", "<Esc>", "<C-w>w", { desc = "switch to terminal" })   
