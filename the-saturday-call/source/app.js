(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const shell = $("shell");
  const overlay = $("overlay");
  const content = $("overlayContent");
  const modes = {
    cozy: { title: "Early Bird", desc: "21 parties · More time to size up the room." },
    regular: { title: "Saturday", desc: "29 parties · A full house on Route 1." },
    rush: { title: "Holiday Rush", desc: "38 parties · The line never lets up." }
  };
  const cuts = [
    { name: "Chuck", target: 1, xy: [203, 99] },
    { name: "Rib", target: 4, xy: [289, 99] },
    { name: "Short loin", target: 8, xy: [380, 99] },
    { name: "Sirloin", target: 13, xy: [470, 99] },
    { name: "Round", target: 19, xy: [558, 99] },
    { name: "Brisket", target: 25, xy: [221, 174] },
    { name: "Flank", target: 33, xy: [437, 174] }
  ];
  const chatter = [
    "Dodge City, somebody left me an envelope. Pick it up where you left it.",
    "Carson City, watch the step coming out. I mean it, honey.",
    "Santa Fe, we got a birthday cake. Everybody act surprised.",
    "Virginia City, your driver’s out front. The one with the big Caddy."
  ];
  const lotLine = "I pahked next to the cow. I got four guys in the Caddy who don’t stand in lines. Tell Auntie Jo, Nicky’s collectin’.";
  const joLine = "Collectin’? Last time you collected, I paid for your mothah’s sofa. You want a table, you talk to me nice.";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let mode = "regular";
  let game = null;
  const titleGame = new window.HilltopGame();
  let selectedId = null;
  let tableFocus = 1;
  let lastEventId = 0;
  let dialogKind = "";
  let dialogReturn = "";
  let useController = false;
  let controllerIndex = null;
  let priorButtons = {};
  let quitting = false;
  let audio = new window.SupperAudio();
  let muted = true;
  let renderer = null;
  let stored = readSave();
  let viewDirty = true;
  let dirtyScene = true;
  let noteUntil = -1;
  let lastScene = -1000;
  let lastUi = -1000;
  let lastFrame = null;
  let resultSummary = null;
  let sightIndex = 0;
  let visiblePhase = "title";
  let roomNodes = [];
  let markerNodes = [];
  let ticketNodes = new Map();
  let emptyQueue;
  let paTimer;

  function readSave() {
    try {
      const data = JSON.parse(localStorage.getItem("saturday-call-v1") || "null");
      if (data?.version === 1) {
        const maxSeated = Math.max(0, Math.min(39, Number(data.maxSeated) || 0));
        const best = Object.fromEntries(Object.keys(modes).map(key => [key, Math.max(0, Number(data.best?.[key]) || 0)]));
        return { version: 1, maxSeated, best };
      }
    } catch {}
    return { version: 1, maxSeated: 0, best: {} };
  }

  function save() {
    try { localStorage.setItem("saturday-call-v1", JSON.stringify(stored)); } catch {}
  }

  function make(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function write(element, value) {
    if (element.textContent !== String(value)) element.textContent = value;
  }

  function toggle(element, className, on) {
    element.classList.toggle(className, Boolean(on));
  }

  function setupRooms() {
    for (const roomName of ["Kansas City", "Sioux City"]) {
      const room = make("section", "room");
      room.dataset.room = roomName;
      const heading = make("h2", "", roomName);
      heading.append(make("span", "", "Dining room"));
      room.append(heading);
      const list = make("div", "room-tables");
      for (const table of titleGame.state.tables.filter(item => item.room === roomName)) {
        const button = make("button", "table-button");
        button.dataset.table = table.id;
        const title = make("strong", "", table.capacity + " seats");
        const stat = make("span", "", "Open");
        button.append(title, stat);
        button.onclick = () => seatAt(table.id);
        roomNodes.push({ button, stat });
        list.append(button);
        const marker = make("button", "marker", table.capacity);
        marker.tabIndex = -1;
        marker.setAttribute("aria-hidden", "true");
        marker.onclick = () => seatAt(table.id);
        markerNodes.push(marker);
        $("markers").append(marker);
      }
      room.append(list);
      $("rooms").append(room);
    }
  }

  function changeMode(value) {
    mode = value;
    for (const button of document.querySelectorAll(".mode")) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === value));
    }
    write($("modeDescription"), modes[value].desc);
  }

  function changePhase(phase) {
    visiblePhase = phase;
    shell.dataset.phase = phase;
    const onShift = phase !== "title";
    $("titleScreen").hidden = onShift;
    for (const name of ["serviceBar", "rooms", "host", "stagePin", "bottomLine"]) $(name).hidden = !onShift;
    $("markers").hidden = !onShift || !renderer;
    $("pauseButton").hidden = phase !== "playing";
    dirtyScene = true;
    viewDirty = true;
  }

  function startShift() {
    removeDialog();
    for (const node of ticketNodes.values()) node.button.remove();
    ticketNodes.clear();
    resultSummary = null;
    game = new window.HilltopGame(mode);
    selectedId = game.state.queue[0]?.id ?? null;
    tableFocus = 1;
    lastEventId = game.state.events.at(-1)?.id || 0;
    noteUntil = -1;
    quitting = false;
    audio.setPaused(false);
    if (!muted) audio.start();
    changePhase("playing");
    announce("Auntie Jo", "McNamara, you’re up when I find a four-top.", false);
    syncGame();
  }

  function setSound() {
    muted = !muted;
    audio.setMuted(muted);
    if (!muted) audio.start();
    $("audioButton").setAttribute("aria-pressed", String(!muted));
    write($("audioLabel"), muted ? "Sound off" : "Sound on");
  }

  function announce(speaker, message, animate = true) {
    const pa = $("paText").closest(".pa");
    write(pa.querySelector("strong"), speaker);
    write($("paText"), message);
    if (!animate) return;
    clearTimeout(paTimer);
    pa.classList.remove("transmit");
    requestAnimationFrame(() => pa.classList.add("transmit"));
    paTimer = setTimeout(() => pa.classList.remove("transmit"), 1550);
  }

  function selectedParty() {
    return game?.state.queue.find(party => party.id === selectedId) ?? null;
  }

  function selectTicket(partyId, scroll = false) {
    if (visiblePhase !== "playing" || overlay.open) return;
    const party = game?.state.queue.find(item => item.id === partyId);
    if (!party) return;
    selectedId = partyId;
    noteUntil = -1;
    suggestTable(party);
    audio.play("select");
    syncGame();
    if (scroll) ticketNodes.get(party.id)?.button.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function suggestTable(party) {
    if (!party) return;
    const open = game.state.tables.filter(table => !table.party && table.capacity >= party.size);
    const rank = table => (table.capacity - party.size) * 2 + (party.preference && party.preference !== table.room ? 1 : 0);
    const suggested = open.sort((a, b) => rank(a) - rank(b))[0];
    if (suggested) tableFocus = suggested.id;
  }

  function seatAt(tableId) {
    if (visiblePhase !== "playing" || overlay.open) return;
    tableFocus = tableId;
    const party = selectedParty();
    if (!party) {
      announce("Auntie Jo", "Pick a numbered slip first, honey.", false);
      audio.play("invalid");
      return;
    }
    const table = game.state.tables[tableId];
    const result = game.seat(party.id, tableId);
    if (!result.ok) {
      announce("Auntie Jo", result.message, false);
      audio.play("invalid");
      syncGame();
      return;
    }
    const bonus = result.exactFit && (!party.preference || result.roomHonored);
    audio.play(bonus ? "perfect" : "seat");
    const numberWords = ["", "one", "two", "three", "four", "five", "six"];
    announce("Auntie Jo on the PA", party.name + ", pahty of " + numberWords[party.size] + ". " + table.room + "!  (+" + result.points + ")");
    audio.call(party, table);
    noteUntil = game.state.elapsed + 6;
    if (game.state.seated > stored.maxSeated) {
      const unlocked = cuts.find(cut => cut.target === game.state.seated);
      if (unlocked) {
        write($("announcer"), "Placemat unlocked: " + unlocked.name);
        $("matButton").classList.add("new-cut");
      }
      stored.maxSeated = game.state.seated;
      save();
    }
    selectedId = game.state.queue[0]?.id ?? null;
    suggestTable(selectedParty());
    dirtyScene = true;
    syncGame();
    if (game.state.phase === "results") showResults();
  }

  function formatClock(seconds) {
    const whole = Math.max(0, Math.ceil(seconds));
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  }

  function buildTicket(party) {
    const button = make("button", "ticket");
    button.dataset.ticket = party.id;
    const avatar = make("span", "ticket-avatar", party.name.charAt(0));
    avatar.dataset.look = party.look;
    avatar.setAttribute("aria-hidden", "true");
    const main = make("span", "ticket-main");
    main.append(make("strong", "", party.name), make("small", "", party.preference || "Either room"));
    const count = make("span", "ticket-count", "#" + String(party.id).padStart(2, "0") + " · " + party.size + " ppl");
    const patience = make("span", "patience");
    patience.setAttribute("aria-hidden", "true");
    const bar = make("i");
    patience.append(bar);
    button.append(avatar, main, count, patience);
    button.onclick = () => selectTicket(party.id);
    const node = { button, bar };
    ticketNodes.set(party.id, node);
    return node;
  }

  function syncGame() {
    if (!game || visiblePhase === "title") return;
    const state = game.state;
    const remaining = state.duration - state.elapsed;
    write($("shiftName"), modes[state.mode].title);
    write($("clock"), formatClock(remaining));
    toggle($("clock"), "late", remaining < 18);
    write($("seatedCount"), state.seated);
    write($("walkedCount"), state.lost);
    write($("scoreCount"), state.score);
    write($("comboCount"), state.combo);
    write($("queueCount"), state.queue.length + " waiting");

    const activeIds = new Set(state.queue.map(party => party.id));
    for (const [id, node] of ticketNodes) {
      if (activeIds.has(id)) continue;
      node.button.remove();
      ticketNodes.delete(id);
    }
    if (!activeIds.has(selectedId)) {
      selectedId = state.queue[0]?.id ?? null;
      suggestTable(selectedParty());
    }
    const party = selectedParty();
    if (!party) {
      emptyQueue.hidden = false;
      write(emptyQueue, state.nextArrivalAt === null ? "That’s the last of them." : "The next car is pulling in.");
    } else {
      emptyQueue.hidden = true;
    }

    for (const entry of state.queue) {
      let node = ticketNodes.get(entry.id);
      if (!node) {
        node = buildTicket(entry);
        $("tickets").append(node.button);
      }
      const left = Math.ceil(entry.remaining);
      node.bar.style.transform = "scaleX(" + Math.max(0, entry.remaining / entry.patience) + ")";
      toggle(node.button, "selected", entry.id === selectedId);
      toggle(node.button, "urgent", left <= 8);
      node.button.setAttribute("aria-pressed", String(entry.id === selectedId));
      node.button.title = entry.note + " " + left + " seconds left.";
    }

    if (party) {
      const detail = party.preference ? party.preference + " requested" : "Either room";
      write($("instructions"), party.name + " · " + party.size + " guests · " + detail + ". " + party.note);
    } else {
      write($("instructions"), "Match the number of seats and honor requests when you can.");
    }

    for (const table of state.tables) {
      const { button, stat } = roomNodes[table.id];
      const marker = markerNodes[table.id];
      const time = table.party ? Math.ceil(table.remaining) : 0;
      const status = table.party ? time + "s" : "Open";
      write(stat, status);
      button.setAttribute("aria-label", table.room + ", " + table.capacity + " seats, " + (time ? "opens in " + time + " seconds" : "open"));
      toggle(button, "busy", table.party);
      toggle(marker, "busy", table.party);
      const bestFit = party && !table.party && table.capacity === 2 * Math.ceil(party.size / 2);
      toggle(button, "fit", bestFit);
      toggle(marker, "focus", table.id === tableFocus && (useController || document.activeElement === button));
      toggle(button, "game-focus", useController && table.id === tableFocus);
    }
    $("lotButton").hidden = state.elapsed < 32 || !!state.lotChoice || remaining < 10 || visiblePhase !== "playing";

    for (const event of state.events) {
      if (event.id <= lastEventId) continue;
      lastEventId = event.id;
      if (event.type === "walked") {
        audio.play("lost");
        announce("At the door", event.message);
        noteUntil = state.elapsed + 5;
      }
      if (event.type === "arrive" && (!party || state.queue.length === 1)) audio.play("arrival");
      if (event.type === "turned" && state.elapsed > noteUntil && event.id % 4 === 0) {
        announce("Auntie Jo on the PA", chatter[Math.floor(event.id / 4) % chatter.length]);
        noteUntil = state.elapsed + 6;
      }
    }
    write($("controlHelp"), useController ? "Stick / D-pad  ·  Confirm to seat  ·  Menu to pause" : "↑ ↓ slip  ·  ← → table  ·  Enter seat  ·  Esc pause");
    viewDirty = false;
  }

  function dialog(kind, html, focus = true) {
    dialogKind = kind;
    content.innerHTML = html;
    if (!overlay.open) overlay.showModal();
    if (focus) content.querySelector("button")?.focus({ preventScroll: true });
    dirtyScene = true;
  }

  function removeDialog() {
    dialogKind = "";
    if (overlay.open) overlay.close();
  }

  function pauseShift() {
    if (!game || visiblePhase !== "playing") return;
    game.pause();
    audio.setPaused(true);
    changePhase("paused");
    showPause();
  }

  function showPause() {
    dialog("pause", `<div class="dialog-inner"><p class="eyebrow">Between calls</p><h2 id="dialogTitle">Hold the line.</h2><p>Auntie Jo’s got the microphone covered.</p><div class="dialog-actions"><button class="main-button" data-action="resume">Resume shift</button><button class="small-button" data-action="placemat">Placemat</button><button class="small-button" data-action="leave">End shift</button></div></div>`);
  }

  function resumeShift() {
    removeDialog();
    if (!game || visiblePhase !== "paused") return;
    game.resume();
    audio.setPaused(false);
    changePhase("playing");
    syncGame();
  }

  function returnToTitle() {
    removeDialog();
    game = null;
    for (const node of ticketNodes.values()) node.button.remove();
    ticketNodes = new Map();
    audio.setPaused(false);
    changePhase("title");
    $("startButton").focus({ preventScroll: true });
  }

  function showResults() {
    if (visiblePhase === "results" || !game) return;
    changePhase("results");
    if (!resultSummary) {
      const stats = game.results();
      const previous = stored.best[mode] || 0;
      resultSummary = { stats, previous };
      if (stats.score > previous) {
        stored.best[mode] = stats.score;
        save();
      }
      audio.play("end");
    }
    const { stats, previous } = resultSummary;
    const line = stats.lost === 0 ? "Auntie Jo put the mic down. Everybody ate." :
      stats.stars >= 4 ? "“Good rush, kid. Take home a piece of pie.”" : "“Next Saturday, you and me. We’ll do it again.”";
    const count = cuts.filter(cut => cut.target <= stored.maxSeated).length;
    dialog("results", `<div class="dialog-inner"><p class="eyebrow">${modes[mode].title} · Last call</p><h2 id="dialogTitle">${stats.title}</h2><div class="stars" aria-label="${stats.stars} of 5 stars">${"★".repeat(stats.stars)}${"☆".repeat(5 - stats.stars)}</div><p>${line}</p>
      <div class="result-numbers"><div><strong>${stats.score}</strong><small>Score</small></div><div><strong>${stats.seated}</strong><small>Seated</small></div><div><strong>${stats.lost}</strong><small>Walked</small></div><div><strong>${stats.bestCombo}</strong><small>Best streak</small></div></div>
      <p class="record">${stats.score > previous ? "New high score" : "High score " + previous} · ${count} of 7 cuts on your placemat</p>
      <div class="dialog-actions"><button class="main-button" data-action="replay">Play another shift</button><button class="small-button" data-action="placemat">Placemat</button><button class="small-button" data-action="title">Front door</button></div></div>`);
  }

  function drawMat() {
    const canvas = $("cutMap");
    const context = canvas.getContext("2d");
    const silhouette = new Path2D("M87 73 L113 80 Q146 54 169 66 L191 57 L493 59 Q546 59 577 79 L638 86 Q669 104 672 130 L662 156 L624 164 L596 150 L580 174 L570 221 L578 248 L560 254 L548 216 L546 185 L524 192 L519 244 L504 249 L498 195 Q391 222 272 189 L254 210 L250 246 L232 249 L224 216 L210 249 L196 245 L203 187 L177 149 L156 131 L143 113 L110 126 L81 117 L66 91 Z");
    context.fillStyle = "#eed7a9";
    context.fillRect(0, 0, 714, 290);
    context.strokeStyle = "#74443a";
    context.lineWidth = 4;
    context.fillStyle = "#e4c694";
    context.fill(silhouette);
    context.save();
    context.clip(silhouette);
    const boundaries = [
      [244, 65, 263, 129], [335, 62, 338, 132], [423, 61, 420, 131],
      [516, 66, 501, 136, 521, 193], [177, 133, 265, 132, 421, 132, 501, 136, 609, 134]
    ];
    context.lineWidth = 2;
    context.setLineDash([5, 5]);
    for (const [x, y, ...points] of boundaries) {
      context.beginPath();
      context.moveTo(x, y);
      for (let index = 0; index < points.length; index += 2) context.lineTo(points[index], points[index + 1]);
      context.stroke();
    }
    context.font = "700 18px Georgia";
    context.textAlign = "center";
    for (const cut of cuts) {
      const unlocked = cut.target <= stored.maxSeated;
      context.fillStyle = unlocked ? "#6f332a" : "#81664e";
      context.fillText(unlocked ? cut.name.toUpperCase() : "•••", ...cut.xy);
    }
    context.restore();
    context.stroke(silhouette);
    context.beginPath();
    context.moveTo(162, 70);
    context.quadraticCurveTo(147, 41, 116, 52);
    context.moveTo(147, 76);
    context.quadraticCurveTo(110, 59, 102, 73);
    context.moveTo(624, 148);
    context.quadraticCurveTo(652, 172, 681, 219);
    context.stroke();
    context.fillStyle = "#74443a";
    context.beginPath(); context.arc(119, 96, 3, 0, Math.PI * 2); context.fill();
  }

  function showPlacemat(from) {
    dialogReturn = from;
    dialog("placemat", $("placeTemplate").innerHTML, false);
    $("matButton").classList.remove("new-cut");
    drawMat();
    const count = cuts.filter(cut => cut.target <= stored.maxSeated).length;
    write($("collectionStatus"), count === cuts.length ? "Complete placemat · All seven cuts collected." : count + " of 7 cuts collected · Seat more parties in one shift to reveal the rest.");
    for (const cut of cuts) {
      const unlocked = cut.target <= stored.maxSeated;
      $("cuts").append(make("span", "cut" + (unlocked ? " unlocked" : ""), unlocked ? cut.name : cut.target + " parties"));
    }
    const archive = make("p", "", "The real Hilltop had numbered paper slips, a booming loudspeaker, a butcher shop and a yard full of cattle. ");
    const archiveLink = make("a", "", "Read the illustrated history and court records");
    archiveLink.href = "field-notes.html";
    archiveLink.target = "_blank";
    archiveLink.rel = "noopener";
    archive.append(archiveLink);
    $("fieldNotes").append(archive);
    content.querySelector("button").focus({ preventScroll: true });
  }

  const sights = [
    { title: "The neon cactus", alt: "Vintage illustration of a roadside steakhouse and its enormous glowing cactus", position: "32% 28%", story: "A cactus in Massachusetts made perfect sense if your dining room was called Kansas City. The one at the Hilltop stood 68 feet tall." },
    { title: "The herd on Route 1", alt: "Vintage illustration of fiberglass cattle and families waiting by the highway", position: "46% 74%", story: "You could see the cattle through the car window before you saw the line. Years later, a Hilltop steer made it all the way onto MIT’s Great Dome." },
    { title: "The butcher window", alt: "Vintage illustration of the warm windows of a low roadside steakhouse", position: "77% 63%", story: "The meat market was its own cold stop. Regulars could take a roast home, and Frank Giuffrida could talk shop right through his office window." },
    { title: "The call at the door", alt: "Vintage illustration of Saturday dinner guests in winter coats near an amber entrance", position: "71% 47%", story: "Diners held on to paper numbers until the woman on the loudspeaker called their room. She could reel off numbers like a bingo caller." }
  ];
  function showSight(index, focusAction = "sight-next") {
    sightIndex = index;
    const item = sights[index];
    dialog("sight", `<div class="dialog-inner sight-card"><p class="eyebrow">A roadside look · ${index + 1} of ${sights.length}</p>
      <h2 id="dialogTitle">${item.title}</h2>
      <figure class="sight-figure"><img src="route-1-postcard.webp" alt="${item.alt}" style="object-position:${item.position}" onerror="this.closest('figure').hidden=true">
      <figcaption>Artist’s illustration</figcaption></figure>
      <p>${item.story}</p><div class="dialog-actions">
      <button class="small-button" data-action="sight-back">Previous stop</button>
      <button class="main-button" data-action="sight-next">Next stop</button>
      <button class="small-button" data-action="close">Back to the doors</button>
      </div><a class="sight-source" href="field-notes.html" target="_blank" rel="noopener">Sources and archival photos</a></div>`, false);
    content.querySelector('[data-action="' + focusAction + '"]').focus({ preventScroll: true });
  }

  function showLot() {
    if (!game || visiblePhase !== "playing" || game.state.lotChoice) return;
    game.pause();
    audio.setPaused(true);
    changePhase("paused");
    dialog("lot", `<div class="dialog-inner lot-card"><p class="eyebrow">Out by the guardrail</p><h2 id="dialogTitle">Two by the Cadillac.</h2><canvas id="lotArt" width="1018" height="370" class="lot-art" aria-label="Two men in suits beside a vintage car under the lights"></canvas>
      <p class="dialogue"><strong>Nicky</strong> “${lotLine}”</p><p class="dialogue"><strong>Auntie Jo</strong> “${joLine}”</p>
      <p id="lotAudioNote" class="audio-note" role="status"></p>
      <div class="voice-buttons"><button class="small-button listen" data-action="line">♪ Nicky</button><button class="small-button listen" data-action="line-jo">♪ Auntie Jo</button></div>
      <p class="lot-stakes">Seat the four-top for a 100-point bonus, or send the Caddy around for 70 now.</p><div class="dialog-actions"><button class="main-button" data-action="lot-queue">Take the favor</button><button class="small-button" data-action="lot-wait">Make them wait</button><button class="small-button" data-action="later">Decide later</button></div></div>`, false);
    if (window.drawLotArt) window.drawLotArt($("lotArt"));
    else $("lotArt").hidden = true;
    content.querySelector('[data-action="lot-queue"]').focus({ preventScroll: true });
  }

  function resolveLot(choice) {
    const result = game?.resolveLot(choice);
    if (!result?.ok) return;
    resumeShift();
    if (result.partyId) selectTicket(result.partyId, true);
    announce("Auntie Jo on the PA", choice === "queue" ?
      "Nicky’s crew, take a slip. Four for Kansas City. You owe me one." :
      "Nicky, take the Caddy around. You heard me.  (+70)");
    noteUntil = game.state.elapsed + 7;
    audio.play("select");
    syncGame();
  }

  function closeCurrent() {
    if (dialogKind === "placemat") {
      const destination = dialogReturn;
      if (destination === "results") {
        visiblePhase = "";
        showResults();
      } else if (destination === "pause") showPause();
      else if (destination === "playing") resumeShift();
      else removeDialog();
    } else if (dialogKind === "results") returnToTitle();
    else if (dialogKind === "lot" || dialogKind === "pause") resumeShift();
    else {
      const wasSight = dialogKind === "sight";
      removeDialog();
      if (wasSight) $("sightButton").focus({ preventScroll: true });
    }
  }

  function activate(action) {
    switch (action) {
      case "resume": case "later": resumeShift(); break;
      case "replay": startShift(); break;
      case "title": returnToTitle(); break;
      case "leave":
        quitting = !quitting;
        if (quitting) {
          dialog("pause", `<div class="dialog-inner"><h2 id="dialogTitle">End this shift?</h2><p>You’ll lose this shift’s score.</p><div class="dialog-actions"><button class="main-button" data-action="resume">Keep playing</button><button class="small-button" data-action="title">End shift</button></div></div>`);
        } else showPause();
        break;
      case "close": closeCurrent(); break;
      case "sight-next": showSight((sightIndex + 1) % sights.length); break;
      case "sight-back": showSight((sightIndex + sights.length - 1) % sights.length, "sight-back"); break;
      case "placemat": showPlacemat(dialogKind || visiblePhase); break;
      case "lot-queue": resolveLot("queue"); break;
      case "lot-wait": resolveLot("wait"); break;
      case "line": case "line-jo":
        if (muted) setSound();
        write($("lotAudioNote"), "");
        {
          const unavailable = () => {
            if ($("lotAudioNote")) write($("lotAudioNote"), "This browser couldn’t play the voice. The line is printed above.");
          };
          const jo = action === "line-jo";
          if (!audio.line(jo ? joLine : lotLine, unavailable, jo ? "jo" : "nicky")) unavailable();
        }
        break;
    }
  }

  function navigate(direction) {
    if (overlay.open) {
      const items = [...content.querySelectorAll("button, summary, a")].filter(item => item.getClientRects().length);
      if (!items.length) return;
      const index = items.indexOf(document.activeElement);
      const step = direction === "left" || direction === "up" ? -1 : 1;
      items[(Math.max(0, index) + step + items.length) % items.length].focus();
    } else if (visiblePhase === "title") {
      const items = [$("startButton"), ...document.querySelectorAll(".mode"), $("sightButton"), $("matButton"), $("audioButton")];
      const index = items.indexOf(document.activeElement);
      const step = direction === "left" || direction === "up" ? -1 : 1;
      const next = index < 0 ? 0 : (index + step + items.length) % items.length;
      items[next].focus();
    } else if (visiblePhase === "playing") {
      if (direction === "left" || direction === "right") {
        const step = direction === "left" ? -1 : 1;
        tableFocus = (tableFocus + step + roomNodes.length) % roomNodes.length;
        roomNodes[tableFocus].button.focus({ preventScroll: true });
        viewDirty = true;
      } else {
        const queue = game.state.queue;
        if (!queue.length) return;
        const step = direction === "up" ? -1 : 1;
        const index = queue.findIndex(party => party.id === selectedId);
        selectTicket(queue[(Math.max(0, index) + step + queue.length) % queue.length].id, true);
      }
    }
  }

  function confirm() {
    if (overlay.open) {
      document.activeElement?.click();
    } else if (visiblePhase === "title") {
      const focus = document.activeElement;
      if (focus?.tagName === "BUTTON") focus.click();
      else startShift();
    } else if (visiblePhase === "playing") {
      seatAt(tableFocus);
    }
  }

  function back() {
    if (overlay.open) closeCurrent();
    else if (visiblePhase === "playing") pauseShift();
  }

  function pollController() {
    let pads;
    try { pads = [...(navigator.getGamepads?.() || [])]; } catch { return; }
    const pad = pads.find(item => item?.mapping === "standard" && item.index === controllerIndex) ||
      pads.find(item => item?.mapping === "standard");
    if (!pad) {
      if (controllerIndex !== null) {
        controllerIndex = null;
        priorButtons = {};
        useController = false;
        viewDirty = true;
      }
      return;
    }
    const next = {
      left: pad.axes[0] < -.55 || pad.buttons[14]?.pressed,
      right: pad.axes[0] > .55 || pad.buttons[15]?.pressed,
      up: pad.axes[1] < -.55 || pad.buttons[12]?.pressed,
      down: pad.axes[1] > .55 || pad.buttons[13]?.pressed,
      confirm: pad.buttons[0]?.pressed,
      back: pad.buttons[1]?.pressed || pad.buttons[9]?.pressed,
      lot: pad.buttons[3]?.pressed,
      mat: pad.buttons[2]?.pressed
    };
    if (controllerIndex !== pad.index) {
      controllerIndex = pad.index;
      priorButtons = next;
      return;
    }
    for (const key of Object.keys(next)) {
      if (!next[key] || priorButtons[key]) continue;
      useController = true;
      viewDirty = true;
      if (key === "confirm") confirm();
      else if (key === "back") back();
      else if (key === "lot") {
        if (!$("lotButton").hidden) showLot();
      } else if (key === "mat") $("matButton").click();
      else navigate(key);
      break;
    }
    priorButtons = next;
  }

  function drawScene(seconds) {
    if (!renderer) return;
    const state = game?.state ?? titleGame.state;
    if (typeof renderer.draw !== "function") return;
    renderer.draw({
      ...state,
      phase: visiblePhase,
      selectedTable: visiblePhase === "playing" ? tableFocus : null,
      reducedMotion: reduced.matches
    }, seconds);
    for (const [index, marker] of markerNodes.entries()) {
      if ($("markers").hidden) break;
      const projected = renderer.project(renderer.tablePositions[index]);
      if (!projected) continue;
      marker.hidden = projected.visible === false || projected.x < .02 || projected.x > .98 || projected.y < .06 || projected.y > .98;
      marker.style.left = (projected.x * 100).toFixed(2) + "%";
      marker.style.top = (projected.y * 100).toFixed(2) + "%";
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    pollController();
    const delta = lastFrame === null ? 0 : Math.min(.25, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (game && visiblePhase === "playing") {
      game.tick(delta);
      if (game.state.phase === "results") showResults();
      if (viewDirty || now - lastUi >= 115) {
        syncGame();
        lastUi = now;
      }
    }
    const animated = !reduced.matches && !document.hidden && !overlay.open && visiblePhase !== "paused" && visiblePhase !== "results";
    if (renderer && (dirtyScene || (animated && now - lastScene >= 31))) {
      drawScene(now / 1000);
      dirtyScene = false;
      lastScene = now;
    }
  }

  setupRooms();
  emptyQueue = make("p", "empty-queue");
  emptyQueue.hidden = true;
  $("tickets").append(emptyQueue);

  function initRenderer() {
    try {
      renderer = window.createDiorama($("diorama"));
      $("noGl").hidden = !!renderer;
    } catch (error) {
      console.warn("WebGL2 scene unavailable", error);
      renderer = null;
      $("noGl").hidden = false;
    }
    $("stage").classList.toggle("illustrated", !renderer);
    $("markers").hidden = !renderer || visiblePhase === "title";
    dirtyScene = true;
  }
  initRenderer();
  $("diorama").addEventListener("webglcontextlost", event => {
    event.preventDefault();
    renderer = null;
    $("markers").hidden = true;
    $("noGl").hidden = false;
    $("stage").classList.add("illustrated");
  });
  $("diorama").addEventListener("webglcontextrestored", initRenderer);

  changeMode(mode);
  changePhase("title");
  for (const button of document.querySelectorAll(".mode")) button.onclick = () => changeMode(button.dataset.mode);
  $("startButton").onclick = startShift;
  $("sightButton").onclick = () => showSight(0);
  if (window.drawJoPortrait) window.drawJoPortrait($("joPortrait"));
  $("pauseButton").onclick = pauseShift;
  $("audioButton").onclick = setSound;
  $("lotButton").onclick = showLot;
  $("matButton").onclick = () => {
    if (overlay.open) return;
    const origin = visiblePhase;
    if (origin === "playing") {
      game.pause();
      audio.setPaused(true);
      changePhase("paused");
    }
    showPlacemat(origin);
  };
  content.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action) activate(action);
  });
  overlay.addEventListener("cancel", event => {
    event.preventDefault();
    closeCurrent();
  });
  window.addEventListener("resize", () => { dirtyScene = true; }, { passive: true });
  reduced.addEventListener("change", () => { dirtyScene = true; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && visiblePhase === "playing") pauseShift();
  });
  document.addEventListener("pointerdown", () => {
    if (useController) {
      useController = false;
      viewDirty = true;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && !overlay.open) {
      event.preventDefault();
      back();
      return;
    }
    if (overlay.open || visiblePhase !== "playing") return;
    const directions = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
    if (directions[event.key]) {
      event.preventDefault();
      navigate(directions[event.key]);
    } else if (event.key === "Enter" && (event.target === document.body || roomNodes.some(node => node.button === event.target))) {
      event.preventDefault();
      confirm();
    } else if (event.key === "l" && !$("lotButton").hidden) {
      showLot();
    }
  });
  requestAnimationFrame(frame);
})();
