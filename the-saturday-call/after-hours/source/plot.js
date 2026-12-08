((root) => {
  "use strict";

  const titles = {
    exterior: "Life-size cows by the driveway of the Cactus Lantern at dusk",
    interior: "A sealed envelope under a butcher’s placemat at a red booth",
    parking: "Nicky and his companion wait by the Cadillac"
  };
  const ending = "ending";
  const choice = (label, to, hint = "", set = {}) => ({ label, to, hint, set });
  // line(speaker, printed text, recorded take). The take is the file name in source/voice. "You" has no take: you never speak out loud.
  const line = (speaker, text, voice = null) => ({ speaker, text, voice });

  // Sully and Carmine have had the next booth since the place opened. Each visit to the booth plays two of these,
  // and none comes around again until all eight have been heard.
  const gossip = [
    [
      line("Sully", "King cut, medium rare, potato in the tinfoil. Wicked pissah. I’d marry it, but I’m spoken for.", "s_kingcut"),
      line("Carmine", "By who?", "c_bywho"),
      line("Sully", "The sirloin.", "s_sirloin")
    ],
    [
      line("Carmine", "It’s a known fact. The rib is the laziest part of the cow. Never does a day’s work. That’s why it’s tender.", "c_laziest"),
      line("Sully", "Same as my brother-in-law. And him you can’t get medium rare.", "s_brotherinlaw")
    ],
    [
      line("Sully", "Rose is at the stand with her coat on. Twelve years, and tonight she’s got her coat on.", "s_coat"),
      line("Carmine", "Her mother was a Bertolino from Revere. Italians don’t quit. We get even. The Irish quit. Ask my wife, she’s from Southie.", "c_bertolino"),
      line("Sully", "We don’t quit. We hold it against you for forty years. It’s different.", "s_dontquit")
    ],
    [
      line("Carmine", "See the selectman in Dodge City? That is not Mrs. Selectman.", "c_selectman"),
      line("Sully", "No suh!", "s_nosuh"),
      line("Carmine", "I read the meter at both houses. I’m only tellin’ you what the dial tells me.", "c_bothhouses")
    ],
    [
      line("Sully", "The Hennessey girl’s marrying a Protestant. From Wakefield.", "s_hennessey"),
      line("Carmine", "Which is worse?", "c_worse"),
      line("Sully", "Wakefield.", "s_wakefield")
    ],
    [
      line("Sully", "This is just like the time I got my head stuck in the cow out front.", "s_headstuck"),
      line("Carmine", "It’s fiberglass, Sully.", "c_fiberglass"),
      line("Sully", "Roomier than you’d think. Heh heh heh.", "s_roomier")
    ],
    [
      line("Carmine", "Table of Yankees from Marblehead in Dodge City. One sirloin, four forks.", "c_yankees"),
      line("Sully", "They’ll ask for the bone for the dog.", "s_bone"),
      line("Carmine", "They don’t have a dog.", "c_nodog")
    ],
    [
      line("Sully", "The Greeks got the pizza, the Italians got the Prince, the Yankees got the bank. And us Irish?", "s_greeks"),
      line("Carmine", "You got City Hall. Eat your rib.", "c_cityhall")
    ]
  ];

  // Auntie Jo on the house microphone while you are somewhere else in the building.
  const calls = [
    line("Auntie Jo", "Sixty-one. Sixty-two. Sixty-three. Kansas City.", "j_pa1"),
    line("Auntie Jo", "Sixty-four, sixty-five. Dodge City. Have your tickets out.", "j_pa2"),
    line("Auntie Jo", "Sixty-six through seventy. Sioux City.", "j_pa3"),
    line("Auntie Jo", "Seventy-one. Seventy-one, Carson City. Last call, seventy-one.", "j_pa4"),
    line("Auntie Jo", "Seventy-two, seventy-three, seventy-four. Santa Fe.", "j_pa5"),
    line("Auntie Jo", "Seventy-five, party of eight. Virginia City. Bring the whole family.", "j_pa6"),
    line("Auntie Jo", "To the Cadillac parked by the cow. The cow has seniority.", "j_pa7"),
    line("Auntie Jo", "Prime rib’s goin’ fast. King cut hangs off the plate, both sides. You want it, say so at the door.", "j_pa8"),
    line("Auntie Jo", "Sirloin’s the size of a hubcap tonight. Don’t fill up on the rolls. I’m watchin’.", "j_pa9"),
    line("Auntie Jo", "Will the Yankee in Dodge City, splittin’ one sirloin four ways, please order a second potato. We see you.", "j_pa10")
  ];

  const scenes = {
    title: {
      title: "The Envelope Under the Cow",
      label: "A Saturday Call story",
      at: "Saugus, Massachusetts",
      art: "exterior",
      setup: "Auntie Jo runs the microphone. Nicky runs his mouth. Tonight, you’re the one holding the envelope.",
      choices: [choice("Go out to the Cadillac", "parking")],
      after: "An interactive crime story set in 1968. Voices made with elevenlabs.io. Music made with Suno.",
      pa: true
    },
    parking: {
      title: "Two by the Cadillac",
      label: "The man at the curb",
      at: "The parking lot",
      art: "parking",
      setup: "Nicky stays by the car. That’s when you know whatever he wants, he doesn’t want the whole room hearing it.",
      lines: [
        line("Nicky", "I pahked by the cow. The cow didn’t make me wait.", "n_park1"),
        line("Auntie Jo", "The cow’s got better manners.", "j_manners"),
        line("Nicky", "Kansas City, the booth under the lighthouse. There’s an envelope under the placemat. Not for nothin’, kid, I’ll save you the trouble. It’s mine.", "n_park2"),
        line("Nicky", "And tell the kitchen to hold me a king cut. I didn’t drive up from Revere for the salad.", "n_park3")
      ],
      choices: [
        choice("Walk him through the front", "lobby", "Let the whole room see who came in.", { door: "front" }),
        choice("Talk at the butcher door", "butcher", "Hear what he won’t say in front of Jo.", { door: "side" })
      ]
    },
    lobby: {
      title: "Everyone looks up",
      label: "Through the front",
      at: "The lobby · Kansas City doors",
      art: "diorama",
      setup: "Nicky takes his hat off when he sees Jo. The families by the coat rack recognize him. He knows it.",
      lines: [
        line("Sully", "Hey, it’s Nicky Costa! Nicky! You still owe the Knights of Columbus a turkey!", "s_turkey"),
        line("Nicky", "It’s a personal matter, Jo.", "n_personal"),
        line("Auntie Jo", "Then why’d you walk it through my dinin’ room? On a Saturday, with the prime rib goin’ out?", "j_walk"),
        line("Auntie Jo", "Go look under the placemat, kid. Read the front before you give it to anybody.", "j_placemat")
      ],
      asideLabel: "The regulars, not quietly",
      aside: [
        line("Carmine", "That’s Nicky from Revere. I read his mother’s meter eleven years. Two freezers in that cellar, and only one’s got food in it.", "c_freezers"),
        line("Sully", "What’s in the other one?", "s_otherone"),
        line("Carmine", "I don’t ask. That’s why I still read meters.", "c_dontask")
      ],
      choices: [choice("Go to the Kansas City booth", "booth")]
    },
    butcher: {
      title: "What he left out",
      label: "Around the side",
      at: "The butcher door",
      art: "exterior",
      setup: "The shop has closed. You can still hear the compressor running behind the glass. Nicky lets the car idle.",
      lines: [
        line("Nicky", "Look at that through the glass. Sides of beef hangin’ like Sunday suits. They cut it right here, kid. That’s why the prime rib’s wicked good.", "n_beef"),
        line("Nicky", "Somebody’s waitin’ on me. I was hopin’ Rose could make it go away.", "n_waiting"),
        line("You", "Rose tell you that?"),
        line("Nicky", "You’re the first person I told.", "n_first")
      ],
      choices: [choice("Leave him by the car", "booth", "Check the booth yourself.")],
      pa: true
    },
    booth: {
      title: "Under the cow",
      label: "An empty booth",
      at: "Kansas City",
      art: "interior",
      setup: "You lift a corner of the paper cow. There’s an envelope under its dotted flank, sealed, with a name written across it.",
      asideLabel: "Sully and Carmine, next booth over",
      aside: "gossip",
      choices: [choice("Turn the envelope over", "decision")],
      pa: true
    }
  };

  function decision(flags) {
    return {
      title: "It says Rose",
      label: "Auntie Jo’s handwriting",
      at: "Kansas City · The host stand",
      art: "interior",
      setup: flags.door === "side"
        ? "Rose clocks the envelope in your hand. Through the glass, Nicky is still waiting. He never asked her."
        : "Rose clocks the envelope in your hand. Nicky’s leaning on the host stand, where everybody can see him.",
      lines: [
        line("Rose", "I want my pay, and a coffee regular I didn’t pour.", "r_pay"),
        line("Auntie Jo", "That’s her last week’s pay, and Nicky’s circlin’ it like it’s the end cut. My name’s on the checks in this place. Who do you want to hear about it?", "j_endcut")
      ],
      asideLabel: "Next booth over",
      aside: [
        line("Sully", "Carmine. Carmine. The kid’s got the envelope.", "s_carmine"),
        line("Carmine", "Light dawns over Marblehead. Eat your rib. This is better than Community Auditions.", "c_lightdawns")
      ],
      choices: [
        choice("Put Rose on the house microphone", ending, "Give her the envelope where everybody can see.", { end: "mic" }),
        choice("Get the envelope to Rose quietly", ending, "Give Nicky a way to leave with his hat on.", { end: "quiet" }),
        choice("Hand it to Nicky", ending, "See what that favor costs.", { end: "favor" })
      ]
    };
  }

  function resolve(flags) {
    const side = flags.door === "side";
    const returnTo = [choice("Rewind to the booth", "booth", "", { end: null }), choice("Back to the front door", "title")];
    if (flags.end === "mic") {
      return {
        title: "That’s what it’s wired for",
        label: "Last call · On the record",
        at: "Kansas City · Over the PA",
        art: "interior",
        setup: side
          ? "The lounge goes quiet. Nicky hears Rose’s name through the speaker over the butcher door. He puts the car in gear."
          : "The lounge goes quiet. Rose takes her envelope at the host stand. Nicky is the only man in the room still holding his hat.",
        lines: [
          line("Auntie Jo", "Rose Marino. Kansas City. Rose Marino. Honey, bring your coffee.", "j_rose_pa"),
          line("Rose", "I already got one. Somebody brought it to me.", "r_coffee")
        ],
        asideLabel: "Next booth over",
        aside: [line("Sully", "How do ya like them apples, Nicky!", "s_apples")],
        choices: returnTo,
        hush: true
      };
    }
    if (flags.end === "quiet") {
      return {
        title: "Nicky owes you one",
        label: "Last call · Kept inside",
        at: "The service counter",
        art: "interior",
        setup: side
          ? "Rose slips the envelope into her apron. You tell Nicky there was nothing under the placemat by the time you got there."
          : "Rose slips the envelope into her apron. You hand Nicky his hat and let the families at the door assume he was waiting for a table.",
        lines: [
          line("Nicky", "Nicky Costa don’t owe people, kid. People owe Nicky Costa.", "n_owe"),
          line("You", "Not tonight.")
        ],
        asideLabel: "Next booth over",
        aside: [
          line("Carmine", "Nicky Costa left with his hat on and his mouth shut. Mark the calendar.", "c_calendar"),
          line("Sully", "So don’t I. What are we marking?", "s_sodonti")
        ],
        choices: returnTo
      };
    }
    return {
      title: "Set another place",
      label: "Last call · A favor taken",
      at: "The parking lot",
      art: "parking",
      setup: side
        ? "Nicky takes off before you close the butcher door. When you come back inside, Rose’s apron is folded at the host stand."
        : "Nicky puts the envelope in his coat and walks past every family in the lobby. Rose puts her apron down and walks out the same door.",
      lines: [
        line("Auntie Jo", "That was her last pay envelope. Now I gotta put together another one.", "j_another"),
        line("Auntie Jo", "Sit. You can help count it. And the king cut he ordered comes outta your end.", "j_sit")
      ],
      asideLabel: "The regulars, watching him go",
      aside: [
        line("Sully", "The kid gave it to Nicky? That’s like handing the collection basket to the dog track.", "s_basket"),
        line("Carmine", "Wonderland runs at eight. He’ll make the daily double.", "c_wonderland")
      ],
      choices: returnTo
    };
  }

  root.CadillacStory = {
    titles,
    gossip,
    calls,
    read(id, flags = {}) {
      if (id === "decision") return decision(flags);
      if (id === ending) return resolve(flags);
      return scenes[id];
    }
  };
})(typeof window === "undefined" ? globalThis : window);
