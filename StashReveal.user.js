// ==UserScript==
// @name         Stash Reveal in Finder (Clean)
// @namespace    http://tampermonkey.net/
// @version      1.6
// @description  Adds a "Reveal in Finder" button to file paths in Stash (No Duplicates)
// @author       SpeckOfTheCosmos
// @include      http://localhost:9999/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // Must match remote_path_prefix in StashReveal.applescript (what Stash sees)
    const REMOTE_PREFIX = '/data/';

    function addRevealButton() {
        // Broad search to ensure we find the path
        const potentialPaths = document.querySelectorAll('dd, span, div, .scene-file-info, .file-info-path');

        potentialPaths.forEach(pathEl => {
             // 1. Skip if this element OR any ancestor was already processed.
             // Stash nests the path string (e.g. div > span), so an ancestor
             // check is required — a self-only check lets every nesting level
             // get its own button (the "multiple icons" bug).
             if (pathEl.closest('[data-stash-reveal-processed]')) return;

             // 2. Skip if a descendant already has the button (parent processed after child)
             if (pathEl.querySelector('.stash-reveal-btn')) return;

             const pathText = pathEl.textContent.trim();
             
             // 3. Strict validation to ensure it's a file path
             if (!pathText || pathText.length < 5 || pathText.includes('\n')) return;

             // 4. Clean Path
             let cleanPath = pathText;
             if (cleanPath.startsWith('file://')) {
                 cleanPath = cleanPath.replace('file://', '');
             }

             // 5. Only paths under the server's library root. A bare leading '/'
             //    also matches counters like '/ 135', which the app then rejects.
             if (!cleanPath.startsWith(REMOTE_PREFIX)) return;

             // Mark as processed
             pathEl.dataset.stashRevealProcessed = 'true';

             // 6. Create Button
             const btn = document.createElement('a');
             btn.textContent = ' 📂';
             btn.title = 'Reveal in Finder';
             btn.className = 'stash-reveal-btn';
             btn.style.marginLeft = '10px';
             btn.style.cursor = 'pointer';
             btn.style.textDecoration = 'none';
             btn.style.fontSize = '1.2em';
             
             // Protocol link: stashreveal://[REMOTE_PATH]
             // We ensure the path is URI encoded so spaces become %20, etc.
             btn.href = `stashreveal://${encodeURI(cleanPath)}`; 

             pathEl.appendChild(btn);
        });
    }

    // Run periodically
    setInterval(addRevealButton, 2000); 

})();