((root) => {
  "use strict";

  const titles = {
    exterior: "Life-size cows by the driveway of the Cactus Lantern at dusk",
    interior: "A sealed envelope under a butcher’s placemat at a red booth",
    parking: "Nicky and his companion wait by the Cadillac"
  };
  const ending = "ending";
  const choice = (label, to, hint = "", set = {}) => ({ label, to, hint, set });
  const line = (speaker, text) => ({ speaker, text });

  const scenes = {
    title: {
      title: "The Envelope Under the Cow",
      label: "A Saturday Call story",
      at: "Saugus, Massachusetts",
      art: "exterior",
      setup: "Auntie Jo runs the microphone. Nicky runs his mouth. Tonight, you’re the one holding the envelope.",
      choices: [choice("Go out to the Cadillac", "parking")],
      after: "An interactive crime story set in 1968."
    },
    parking: {
      title: "Two by the Cadillac",
      label: "The man at the curb",
      at: "The parking lot",
      art: "parking",
      setup: "Nicky stays by the car. That’s when you know whatever he wants, he doesn’t want the whole room hearing it.",
      lines: [
        line("Nicky", "I pahked by the cow. The cow didn’t make me wait."),
        line("Auntie Jo", "The cow’s got better manners."),
        line("Nicky", "Kansas City. There’s an envelope under the placemat. I’ll save you the trouble. It’s mine.")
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
        line("Nicky", "It’s a personal matter, Jo."),
        line("Auntie Jo", "Then why’d you bring it into my dining room?"),
        line("Auntie Jo", "Go look under the placemat, kid. Read the front before you give it to anybody.")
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
        line("Nicky", "Somebody’s waitin’ on me. I was hopin’ Rose could make it go away."),
        line("You", "Rose tell you that?"),
        line("Nicky", "You’re the first person I told.")
      ],
      choices: [choice("Leave him by the car", "booth", "Check the booth yourself.")]
    },
    booth: {
      title: "Under the cow",
      label: "An empty booth",
      at: "Kansas City",
      art: "interior",
      setup: "You lift a corner of the paper cow. There’s an envelope under its dotted flank, sealed, with a name written across it.",
      choices: [choice("Turn the envelope over", "decision")]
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
        line("Rose", "I want my pay and a coffee I didn’t pour."),
        line("Auntie Jo", "That’s her last week’s pay. My name’s on the checks in this place. Who do you want to hear about it?")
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
          line("Auntie Jo", "Rose Marino. Kansas City. Honey, bring your coffee."),
          line("Rose", "I already got one. Somebody brought it to me.")
        ],
        choices: returnTo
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
          line("Nicky", "I don’t owe a lotta people."),
          line("You", "You do now.")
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
        line("Auntie Jo", "That was her last pay envelope. Now I gotta put together another one."),
        line("Auntie Jo", "Sit. You can help count it.")
      ],
      choices: returnTo
    };
  }

  root.CadillacStory = {
    titles,
    read(id, flags = {}) {
      if (id === "decision") return decision(flags);
      if (id === ending) return resolve(flags);
      return scenes[id];
    }
  };
})(typeof window === "undefined" ? globalThis : window);
