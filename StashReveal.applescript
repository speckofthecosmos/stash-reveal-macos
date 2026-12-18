on open location this_url
	-- CONFIGURATION
	-- Set your remote path prefix (what Stash sees)
	set remote_path_prefix to "/data"
	
	-- Set your local mount prefix (where it is on your Mac)
	set local_mount_prefix to "/Users/speck/Mounts/NSecure"
	-- END CONFIGURATION
	
	-- Marker preview for Signal: stashreveal://signal-marker/<sceneId>/<markerId>,
	-- or into a drag tile: stashreveal://drag-marker/<sceneId>/<markerId> (2026-12-18).
	-- The script downloads the preview from Stash itself, so no mount is needed.
	set marker_prefix to ""
	set marker_flag to ""
	if this_url starts with "stashreveal://signal-marker/" then
		set marker_prefix to "stashreveal://signal-marker/"
		set marker_flag to "--marker"
	else if this_url starts with "stashreveal://drag-marker/" then
		set marker_prefix to "stashreveal://drag-marker/"
		set marker_flag to "--marker-drag"
	end if
	if marker_prefix is not "" then
		set id_part to text ((length of marker_prefix) + 1) through -1 of this_url
		set AppleScript's text item delimiters to "/"
		set id_items to text items of id_part
		set AppleScript's text item delimiters to ""
		set ids_ok to ((count of id_items) is 2)
		if ids_ok then
			repeat with an_id in id_items
				set an_id to an_id as text
				if an_id is "" then set ids_ok to false
				repeat with c in characters of an_id
					if "0123456789" does not contain (c as text) then set ids_ok to false
				end repeat
			end repeat
		end if
		if not ids_ok then
			display dialog "Invalid marker link." buttons {"OK"} default button "OK"
			return
		end if
		do shell script "$HOME/.local/bin/stash-signal-compress " & marker_flag & " " & quoted form of (item 1 of id_items) & " " & quoted form of (item 2 of id_items) & " >/dev/null 2>&1 &"
		return
	end if

	try
		set is_signal to false
		set is_drag to false
		set raw_path to ""
		
		if this_url starts with "stashreveal://drag/" then
			-- Drag tile: a floating tile holding the real file (Speck, 2026-12-18)
			set is_drag to true
			set prefix_length to length of "stashreveal://drag/"
			set raw_path to text (prefix_length + 1) through -1 of this_url
		else if this_url starts with "stashreveal://signal/" then
			set is_signal to true
			set prefix_length to length of "stashreveal://signal/"
			set raw_path to text (prefix_length + 1) through -1 of this_url
		else if this_url starts with "stashreveal://" then
			set prefix_length to length of "stashreveal://"
			set raw_path to text (prefix_length + 1) through -1 of this_url
		end if
		
		-- URL Decode (handle %20, etc.)
		set decoded_path to do shell script "python3 -c \"import sys, urllib.parse; print(urllib.parse.unquote(sys.argv[1]))\" " & quoted form of raw_path
		
		-- Replace remote prefix with local prefix
		if decoded_path starts with remote_path_prefix then
			set local_path to local_mount_prefix & text ((length of remote_path_prefix) + 1) through -1 of decoded_path
		else
			display dialog "Path does not match remote prefix: " & decoded_path buttons {"OK"} default button "OK"
			return
		end if
		
		if is_drag then
			do shell script "$HOME/.local/bin/drag-tile " & quoted form of local_path & " >/dev/null 2>&1 &"
		else if is_signal then
			-- Compress for Signal and copy to clipboard
			do shell script "$HOME/.local/bin/stash-signal-compress " & quoted form of local_path & " >/dev/null 2>&1 &"
		else
			-- Reveal in RustyFiles (Speck, 2026-12-14)
			do shell script "open -b com.rustyfiles.mac " & quoted form of local_path
		end if
		
	on error errMsg
		display dialog "Error: " & errMsg buttons {"OK"} default button "OK"
	end try
end open location
