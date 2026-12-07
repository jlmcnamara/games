/* The Saturday Call. Game rules are independent of the render loop and input. */
(function (root) {
  'use strict';

  const KANSAS = 'Kansas City';
  const SIOUX = 'Sioux City';
  const ROOMS = [KANSAS, SIOUX];
  const CAPACITIES = [2, 4, 6, 2, 4, 6];

  const MODES = {
    cozy: {
      duration: 130, lastArrival: 117, parties: 21,
      patience: 43, turnover: 0.79, requestRate: 0.36, walkCost: 40,
      lateWave: [39, 43, 75, 81], openingTurnovers: [0, 0, 0, 0, 7, 0]
    },
    regular: {
      duration: 135, lastArrival: 120, parties: 29,
      patience: 33, turnover: 1, requestRate: 0.58, walkCost: 75,
      lateWave: [29, 31, 51, 52, 78, 79, 99, 100], openingTurnovers: [0, 0, 0, 0, 9, 0]
    },
    rush: {
      duration: 150, lastArrival: 136, parties: 38,
      patience: 26, turnover: 0.88, requestRate: 0.72, walkCost: 100,
      lateWave: [14, 15, 33, 34, 53, 54, 71, 73, 93, 94, 110, 112, 125, 127],
      openingTurnovers: [0, 0, 0, 0, 12, 0]
    }
  };

  const FAMILIES = [
    ['McNamara', 0, 'The kids are comparing the cows outside to the cow on the placemat.'],
    ['Delaney', 1, 'They came in from Lynn and have been arguing over the radio station.'],
    ['Chen', 2, 'Four generations and one Polaroid camera.'],
    ['Romano', 3, 'Grandma dressed for the opera. Everyone else dressed for steak.'],
    ['Reyes', 4, 'The birthday girl is very carefully pretending she knows nothing about the cake.'],
    ['Singh', 5, 'They promised the youngest a booth and a potato as big as his head.'],
    ['Mendes', 6, 'Two cousins are in town. Nobody can agree whose turn it is to pay.'],
    ['O’Leary', 7, 'They have a standing argument about prime rib versus sirloin.'],
    ['Nguyen', 0, 'The oldest brought a pocket camera for the cactus.'],
    ['Costa', 1, 'Celebrating a first paycheck, right down to the good shoes.'],
    ['Kaplan', 2, 'The score from the Bruins game has already changed twice.'],
    ['Haddad', 3, 'Their car made it through the slush. The white dress shoes did not.'],
    ['Fitzgerald', 4, 'They have a babysitter until nine and intend to make it count.'],
    ['Bennett', 5, 'A chocolate milk was promised. You can tell by the look on the kid’s face.'],
    ['Jackson', 6, 'One order was decided in the car. Expect five changes before the menus arrive.'],
    ['Park', 7, 'They drove past the turn twice, even with the cactus.'],
    ['DiCarlo', 0, 'They came for the prime rib. A paper bag from the market is coming home too.'],
    ['Miller', 1, 'A first date, one borrowed coat, and about six practice hellos.'],
    ['Dos Santos', 2, 'The twins are keeping a meticulous count of every cow.'],
    ['Peterson', 3, 'Their father takes the scenic way. Tonight there was a traffic jam on it.'],
    ['Cruz', 4, 'They are celebrating a bowling trophy that must also have a seat.'],
    ['Sullivan', 5, 'They can hear the microphone from the curb and someone keeps answering it.'],
    ['Green', 6, 'The youngest has already memorized the cow chart.'],
    ['Aziz', 7, 'It took three tries to assemble all six cousins in one car.'],
    ['Walsh', 0, 'There is a new ring involved. Only two people at the table know.'],
    ['Hernandez', 1, 'They dressed up to take their mother out after her last shift.'],
    ['DeLuca', 2, 'A pair of immaculate white gloves and a strictly medium-rare order.'],
    ['Sousa', 3, 'They left room in the trunk for a roast from the market.'],
    ['Murphy', 4, 'They are celebrating finding parking right around back.'],
    ['Nassar', 5, 'The grandparents have been waiting all week to tell this story.'],
    ['Wilson', 6, 'They came straight from a matinee and still quote the best line.'],
    ['Avery', 7, 'They are quietly trying to figure out who took whose coat.'],
    ['Ferreira', 0, 'The oldest is attempting to untie a new necktie without being seen.'],
    ['Washington', 1, 'Their mother is judging the beehives, silently and with expertise.'],
    ['Rossi', 2, 'The littlest one thinks Kansas City is past the coatroom.'],
    ['Yamamoto', 3, 'The family has one working flashbulb left. It is for dessert.'],
    ['Kelley', 4, 'They made it here from the rink. Listen for the skates in the trunk.'],
    ['Reed', 5, 'Three of them are still discussing the chalkboard at the butcher counter.'],
    ['Morales', 6, 'They have a birthday present just barely hidden under a coat.'],
    ['Doyle', 7, 'One of them was here last night. He claims that does not count.'],
    ['Stewart', 0, 'They want the quiet corner so a retired uncle can hear the whole table.'],
    ['Lam', 1, 'They have a designated placemat collector and a very full glove box.'],
    ['Murray', 2, 'The family managed to get everyone out before the snow really began.'],
    ['Gonzalez', 3, 'Somebody brought a little notebook to rate the onion rings.'],
    ['Brooks', 4, 'There is just enough space in the car for the usual box of leftovers.'],
    ['Dorsey', 5, 'Their favorite cow is the one closest to the highway.'],
    ['Mitchell', 6, 'They have been rehearsing the toast since before the driveway.'],
    ['Caruso', 7, 'They are all amazed they got Uncle Joe into a sport coat.']
  ];

  function makeRandom(seed) {
    let value = 2166136261;
    for (const character of String(seed)) {
      value = Math.imul(value ^ character.charCodeAt(0), 16777619) >>> 0;
    }
    return function random() {
      value = (value + 0x6D2B79F5) | 0;
      let mixed = Math.imul(value ^ (value >>> 15), value | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffled(values, random) {
    const items = values.slice();
    for (let index = items.length - 1; index > 0; index--) {
      const partner = Math.floor(random() * (index + 1));
      [items[index], items[partner]] = [items[partner], items[index]];
    }
    return items;
  }

  function arrivalSchedule(settings, random) {
    const arrivals = [0, 0, 0, ...settings.lateWave, settings.lastArrival];
    const remaining = settings.parties - arrivals.length;
    for (let index = 0; index < remaining; index++) {
      const spacing = (settings.lastArrival - 15) / remaining;
      arrivals.push(Math.round(8 + spacing * (index + random() * 0.8)));
    }
    arrivals.sort((a, b) => a - b);
    return arrivals;
  }

  function createParties(settings, random) {
    const arrivals = arrivalSchedule(settings, random);
    const families = FAMILIES.slice(0, 3).concat(shuffled(FAMILIES.slice(3), random));
    const openingSizes = [4, 2, 6];
    const openingRooms = [KANSAS, null, SIOUX];
    // Two-tops and four-tops occur most often. The shuffled deck limits unlucky six-top streaks.
    const sizeDeck = [2, 2, 2, 3, 4, 4, 5, 6];
    let sizeOrder = [];
    return arrivals.map((arrival, index) => {
      const opening = index < openingSizes.length;
      if (!opening && sizeOrder.length === 0) sizeOrder = shuffled(sizeDeck, random);
      const [name, look, note] = families[index];
      const size = opening ? openingSizes[index] : sizeOrder.pop();
      let preference = null;
      if (opening) preference = openingRooms[index];
      else if (random() < settings.requestRate) preference = ROOMS[Math.floor(random() * ROOMS.length)];
      const patience = settings.patience + Math.round((random() - 0.5) * 12) + (opening ? 6 : 0);
      const mealTime = Math.max(11, Math.round(settings.turnover * (15 + size * 2.0 + random() * 7)));
      return {
        id: index + 1,
        name,
        look,
        note,
        size,
        preference,
        arrival,
        patience,
        remaining: patience,
        mealTime
      };
    });
  }

  class HilltopGame {
    constructor(mode = 'regular', seed = 'route-one-saturday') {
      if (mode === 'holiday' || mode === 'hard') mode = 'rush';
      if (!Object.hasOwn(MODES, mode)) mode = 'regular';
      this._settings = MODES[mode];
      this._parties = createParties(this._settings, makeRandom(mode + ':' + seed));
      this._nextArrival = 0;
      this._eventId = 0;
      this.state = {
        phase: 'playing',
        mode,
        duration: this._settings.duration,
        elapsed: 0,
        score: 0,
        seated: 0,
        lost: 0,
        guestsSeated: 0,
        roomRequests: 0,
        roomMatches: 0,
        exactFits: 0,
        combo: 0,
        bestCombo: 0,
        arrivalsTotal: this._parties.length,
        arrived: 0,
        nextArrivalAt: 0,
        lotChoice: null,
        queue: [],
        tables: CAPACITIES.map((capacity, id) => {
          const room = ROOMS[Math.floor(id / 3)];
          const remaining = this._settings.openingTurnovers[id];
          return {
            id,
            capacity,
            room,
            remaining,
            mealTime: remaining,
            releaseAt: remaining,
            party: remaining ? { size: capacity, name: 'Early diners', look: 5 } : null
          };
        }),
        events: []
      };
      this._processArrivals();
    }

    _event(type, message, details = {}) {
      const event = { id: ++this._eventId, type, message, time: this.state.elapsed, ...details };
      this.state.events.push(event);
      if (this.state.events.length > 42) this.state.events.shift();
      return event;
    }

    _processArrivals() {
      const state = this.state;
      while (this._nextArrival < this._parties.length &&
        this._parties[this._nextArrival].arrival <= state.elapsed) {
        const party = this._parties[this._nextArrival++];
        state.queue.push(party);
        state.arrived++;
        this._event('arrive', party.name + ', party of ' + party.size + ', checked in.', { partyId: party.id });
      }
      state.nextArrivalAt = this._parties[this._nextArrival]?.arrival ?? null;
    }

    _walk(party, atClosing = false) {
      const state = this.state;
      state.lost++;
      state.combo = 0;
      const points = Math.min(state.score, this._settings.walkCost);
      state.score -= points;
      const reason = atClosing ? 'still waiting at last call.' : 'headed for the parking lot.';
      const message = party.name + ', party of ' + party.size + ' · ' + reason;
      return this._event('walked', message, { partyId: party.id, points: -points });
    }

    _finishIfReady() {
      const state = this.state;
      if (state.elapsed >= state.duration) {
        for (const party of state.queue) this._walk(party, true);
        state.queue.length = 0;
      } else if (state.queue.length > 0 || state.arrived < state.arrivalsTotal) {
        return;
      }
      state.phase = 'results';
      this._event('end', 'The last call is in. Good night, Route 1.');
    }

    tick(dt) {
      const state = this.state;
      if (state.phase !== 'playing' || !Number.isFinite(dt) || dt <= 0) return;
      const until = Math.min(state.duration, state.elapsed + dt);
      // Work at event boundaries so a long frame cannot alter queue deadlines or table availability.
      while (state.elapsed < until && state.phase === 'playing') {
        let next = until;
        const upcoming = this._parties[this._nextArrival];
        if (upcoming) next = Math.min(next, upcoming.arrival);
        for (const party of state.queue) next = Math.min(next, party.arrival + party.patience);
        for (const table of state.tables) if (table.party) next = Math.min(next, table.releaseAt);
        state.elapsed = next;
        for (const table of state.tables) {
          if (!table.party) continue;
          table.remaining = Math.max(0, table.releaseAt - next);
          if (table.remaining === 0) {
            table.party = null;
            this._event('turned', table.room + ' · Table ' + (table.id + 1) + ' is ready.', { tableId: table.id });
          }
        }
        for (let index = state.queue.length - 1; index >= 0; index--) {
          const party = state.queue[index];
          party.remaining = Math.max(0, party.arrival + party.patience - next);
          if (party.remaining === 0) {
            state.queue.splice(index, 1);
            this._walk(party);
          }
        }
        this._processArrivals();
        this._finishIfReady();
      }
    }

    // A voluntary parking-lot encounter. The 4-top joins the ordinary queue, or the host
    // keeps the existing line intact for immediate points. The modal can keep the clock paused.
    resolveLot(choice) {
      const state = this.state;
      if (state.phase !== 'playing' && state.phase !== 'paused') {
        return { ok: false, message: 'Last call is already over.' };
      }
      if (state.lotChoice) return { ok: false, message: 'The parking-lot call is settled.' };
      if (choice !== 'queue' && choice !== 'wait') return { ok: false, message: 'Choose how to handle the parking-lot party.' };

      state.lotChoice = choice;
      if (choice === 'wait') {
        const points = 70;
        state.score += points;
        const event = this._event('lot', 'The cousins will come back after the rush. The line holds.', { choice, points });
        return { ...event, ok: true };
      }

      const patience = this._settings.patience + 18;
      const party = {
        id: this._parties.length + 1,
        name: 'Nicky’s cousins',
        look: 3,
        note: 'They asked for a favor by the cows. Now they’re waiting with everybody else.',
        size: 4,
        preference: KANSAS,
        arrival: state.elapsed,
        patience,
        remaining: patience,
        mealTime: 25,
        lotBonus: 100
      };
      state.arrivalsTotal++;
      state.arrived++;
      state.queue.push(party);
      const event = this._event('lot', 'Nicky’s cousins take their place in line. Seat their party for a 100-point bonus.', {
        choice, points: 0, partyId: party.id
      });
      return { ...event, ok: true };
    }

    waitReason(partyId, tableId) {
      const state = this.state;
      if (state.phase !== 'playing') return 'The shift is paused or over.';
      const party = state.queue.find(candidate => candidate.id === partyId);
      const table = Number.isInteger(tableId) ? state.tables[tableId] : null;
      if (!party) return 'Choose a waiting party first.';
      if (!table) return 'Choose a table.';
      if (table.party) return 'That table is still dining.';
      if (party.size > table.capacity) return 'This party needs ' + party.size + ' seats.';
      return '';
    }

    seat(partyId, tableId) {
      const reason = this.waitReason(partyId, tableId);
      if (reason) return { ok: false, type: 'invalid', message: reason };
      const state = this.state;
      const index = state.queue.findIndex(party => party.id === partyId);
      const [party] = state.queue.splice(index, 1);
      const table = state.tables[tableId];
      const exactFit = table.capacity === Math.ceil(party.size / 2) * 2;
      const roomHonored = party.preference === null || table.room === party.preference;
      const quick = party.remaining / party.patience >= 0.65;
      const perfect = exactFit && roomHonored;
      state.seated++;
      state.guestsSeated += party.size;
      if (party.preference) {
        state.roomRequests++;
        if (roomHonored) state.roomMatches++;
      }
      if (exactFit) state.exactFits++;
      state.combo = perfect ? state.combo + 1 : 0;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const lotBonus = party.lotBonus ?? 0;
      const points = 50 + party.size * 10 + (exactFit ? 35 : 0) +
        (party.preference && roomHonored ? 40 : 0) + (quick ? 20 : 0) +
        Math.min(Math.max(0, state.combo - 1), 5) * 15 + lotBonus;
      state.score += points;
      table.party = party;
      table.mealTime = party.mealTime;
      table.remaining = party.mealTime;
      table.releaseAt = state.elapsed + party.mealTime;
      const message = party.name + ', party of ' + party.size + ' · ' + table.room + '!';
      const event = this._event('seated', message, {
        partyId: party.id, tableId: table.id, partyName: party.name, size: party.size,
        room: table.room, exactFit, roomHonored, perfect, quick, points, lotBonus, combo: state.combo,
        requestedRoom: party.preference
      });
      this._finishIfReady();
      return { ...event, ok: true };
    }

    pause() {
      if (this.state.phase === 'playing') this.state.phase = 'paused';
    }

    resume() {
      if (this.state.phase === 'paused') this.state.phase = 'playing';
    }

    results() {
      const {
        mode, elapsed, score, seated, lost, guestsSeated, exactFits, bestCombo,
        roomMatches, roomRequests, arrivalsTotal
      } = this.state;
      const serviceRate = seated / arrivalsTotal;
      const quality = seated ? exactFits / seated : 0;
      let stars = 0;
      if (serviceRate >= 0.40) stars = 1;
      if (serviceRate >= 0.64 && quality >= 0.45) stars = 2;
      if (serviceRate >= 0.80 && quality >= 0.65) stars = 3;
      if (serviceRate >= 0.90 && quality >= 0.75 && bestCombo >= 5) stars = 4;
      if (serviceRate >= 0.96 && quality >= 0.86 && bestCombo >= 8) stars = 5;
      const titles = ['Back Next Saturday', 'First Night on the Mic', 'Ready for the Rush', 'Route 1 Regular', 'House Favorite', 'Voice of Route 1'];
      return {
        title: titles[stars], stars, mode, elapsed, score, seated, lost, guestsSeated,
        exactFits, bestCombo, roomMatches, roomRequests, arrivalsTotal, serviceRate
      };
    }
  }

  root.HilltopGame = HilltopGame;
})(typeof window === 'undefined' ? globalThis : window);
