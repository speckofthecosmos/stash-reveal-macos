on open location this_url
	-- CONFIGURATION
	-- Set your remote path prefix (what Stash sees)
	set remote_path_prefix to "/data"
	
	-- Set your local mount prefix (where it is on your Mac)
	set local_mount_prefix to "/Users/speck/Mounts/NSecure"
	-- END CONFIGURATION
	
	try
		set is_signal to false
		set raw_path to ""
		
		if this_url starts with "stashreveal://signal/" then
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
		
		if is_signal then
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
