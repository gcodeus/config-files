swayimg.text.set_size(24)
swayimg.viewer.set_default_scale("width")
swayimg.viewer.enable_loop("true")

-- This section sets the colors
path="/home/kirill/.config/swayimg/setColors.lua"
dofile(path)
swayimg.viewer.on_signal("USR1", function()
	dofile(path)
end)
swayimg.slideshow.on_signal("USR1", function()
	dofile(path)
end)
swayimg.gallery.on_signal("USR1", function()
	dofile(path)
end)
