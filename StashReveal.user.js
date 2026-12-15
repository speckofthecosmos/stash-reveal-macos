// ==UserScript==
// @name         Stash Reveal in RustyFiles & Signal (Clean)
// @namespace    http://tampermonkey.net/
// @version      2.1
// @description  Adds RustyFiles and Signal compression buttons to scene titles in Stash (details and grid view)
// @author       You
// @include      http://192.168.1.245:9999/*
// @include      http://192.168.1.245/*
// @match        https://stash.local.speckofthecosmos.cyou/*
// @match        http://localhost:9999/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  const REMOTE_PREFIX = "/data/";
  const pathCache = new Map();

  function createButtonGroup(cleanPath, fontSize = "0.75em") {
    const group = document.createElement("span");
    group.className = "stash-reveal-btn-group";
    group.style.marginLeft = "8px";
    group.style.display = "inline-flex";
    group.style.alignItems = "center";
    group.style.gap = "6px";
    group.style.verticalAlign = "middle";
    group.style.fontSize = fontSize;

    // 1. Reveal in RustyFiles button
    const btnRusty = document.createElement("a");
    btnRusty.textContent = "📂";
    btnRusty.title = "Open in RustyFiles";
    btnRusty.className = "stash-reveal-btn stash-reveal-btn-rusty";
    btnRusty.href = `stashreveal://${encodeURI(cleanPath)}`;
    btnRusty.style.cursor = "pointer";
    btnRusty.style.textDecoration = "none";
    btnRusty.style.lineHeight = "1";
    btnRusty.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    // 2. Compress and Copy for Signal button
    const btnSignal = document.createElement("a");
    btnSignal.title = "Compress and Copy for Signal Desktop (<90MB)";
    btnSignal.className = "stash-reveal-btn stash-reveal-btn-signal";
    btnSignal.href = `stashreveal://signal/${encodeURI(cleanPath)}`;
    btnSignal.style.cursor = "pointer";
    btnSignal.style.textDecoration = "none";
    btnSignal.style.display = "inline-flex";
    btnSignal.style.alignItems = "center";
    btnSignal.style.lineHeight = "1";
    btnSignal.addEventListener("click", (e) => {
      e.stopPropagation();
    });
    btnSignal.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="#2C6BED" style="vertical-align: middle;">
      <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.05 21.23a.75.75 0 0 0 .92.92l4.062-1.388A9.956 9.956 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 1.5c4.694 0 8.5 3.806 8.5 8.5s-3.806 8.5-8.5 8.5a8.455 8.455 0 0 1-4.237-1.135.75.75 0 0 0-.528-.102l-3.328 1.137 1.137-3.328a.75.75 0 0 0-.102-.528A8.455 8.455 0 0 1 3.5 12c0-4.694 3.806-8.5 8.5-8.5z"/>
    </svg>`;

    group.appendChild(btnRusty);
    group.appendChild(btnSignal);
    return group;
  }

  async function fetchScenePath(sceneId) {
    if (pathCache.has(sceneId)) {
      return pathCache.get(sceneId);
    }
    try {
      const res = await fetch("/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `query FindScenePath($id: ID!) {
            findScene(id: $id) {
              files {
                path
              }
            }
          }`,
          variables: { id: sceneId },
        }),
      });
      const json = await res.json();
      const files = json?.data?.findScene?.files;
      if (files && files.length > 0 && files[0].path) {
        const path = files[0].path;
        pathCache.set(sceneId, path);
        return path;
      }
    } catch (err) {
      console.error("StashReveal: Failed to query scene path", err);
    }
    return null;
  }

  function getPathFromDOM() {
    const potentialPaths = document.querySelectorAll(
      "dd, span, div, .scene-file-info, .file-info-path",
    );
    for (const el of potentialPaths) {
      const text = el.textContent.trim();
      if (text && text.startsWith(REMOTE_PREFIX) && !text.includes("\n")) {
        return text;
      }
    }
    return null;
  }

  // Handle Scene detail page header
  async function updateSceneDetailHeader() {
    const match = window.location.pathname.match(/\/scenes\/(\d+)/);
    if (!match) return;

    const sceneId = match[1];
    const headerEl = document.querySelector(".scene-header, h3.scene-header");
    if (!headerEl) return;

    if (
      headerEl.dataset.stashSceneId === sceneId &&
      headerEl.querySelector(".stash-reveal-btn-group")
    ) {
      return;
    }

    let cleanPath = await fetchScenePath(sceneId);
    if (!cleanPath) {
      cleanPath = getPathFromDOM();
    }

    if (!cleanPath || !cleanPath.startsWith(REMOTE_PREFIX)) {
      return;
    }

    const existingGroup = headerEl.querySelector(".stash-reveal-btn-group");
    if (existingGroup) {
      existingGroup.remove();
    }

    headerEl.dataset.stashSceneId = sceneId;
    const group = createButtonGroup(cleanPath, "0.75em");
    headerEl.appendChild(group);
  }

  // Handle Grid view cards
  async function updateGridCards() {
    const cards = document.querySelectorAll(
      ".scene-card, .grid-card.scene-card",
    );
    if (!cards.length) return;

    const uncachedIds = new Set();
    const pendingCards = [];

    for (const card of cards) {
      if (card.dataset.stashRevealProcessed) continue;

      const titleEl = card.querySelector(".card-section-title");
      if (!titleEl) continue;

      const linkEl = card.querySelector('a[href*="/scenes/"]');
      if (!linkEl) continue;

      const match = linkEl.getAttribute("href")?.match(/\/scenes\/(\d+)/);
      if (!match) continue;

      const sceneId = match[1];
      pendingCards.push({ card, titleEl, sceneId });

      if (!pathCache.has(sceneId)) {
        uncachedIds.add(sceneId);
      }
    }

    if (uncachedIds.size > 0) {
      try {
        const idList = Array.from(uncachedIds);
        const res = await fetch("/graphql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: `query BatchScenePaths($ids: [ID!]) {
              findScenes(ids: $ids, filter: { per_page: -1 }) {
                scenes {
                  id
                  files {
                    path
                  }
                }
              }
            }`,
            variables: { ids: idList },
          }),
        });
        const json = await res.json();
        const scenes = json?.data?.findScenes?.scenes || [];
        for (const s of scenes) {
          if (s.files && s.files.length > 0 && s.files[0].path) {
            pathCache.set(s.id, s.files[0].path);
          }
        }
      } catch (err) {
        console.error("StashReveal: Failed to batch query scene paths", err);
      }
    }

    for (const { card, titleEl, sceneId } of pendingCards) {
      const cleanPath = pathCache.get(sceneId);
      if (!cleanPath || !cleanPath.startsWith(REMOTE_PREFIX)) continue;

      if (titleEl.querySelector(".stash-reveal-btn-group")) {
        card.dataset.stashRevealProcessed = "true";
        continue;
      }

      const group = createButtonGroup(cleanPath, "0.85em");
      titleEl.appendChild(group);
      card.dataset.stashRevealProcessed = "true";
    }
  }

  function runCycle() {
    updateSceneDetailHeader();
    updateGridCards();
  }

  setInterval(runCycle, 1000);
})();
