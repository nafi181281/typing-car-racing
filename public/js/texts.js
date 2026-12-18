/* ==========================================================================
   Typing Car Racing — Curated Text Library (4 Topics x 4 Levels)
   Includes anti-repeat history tracking & endless chunk generator.
   ========================================================================== */

(function (global) {
  'use strict';

  const TCR = (global.TCR = global.TCR || {});

  const TEXT_LIBRARY = {
    stories: {
      words: [
        'road rain wind lamp night race fast gear drift track curve wheel spark flash boost road rain dark mist glow speed turn dash line finish win rush roar tire lane curb',
        'river boat shore wave cloud moon star camp fire tent trail pine hill peak breeze dusk dawn fog path bridge stone cabin lantern map compass guide journey rest',
        'clock bell tower gate street shop bread warm tea book page ink quill desk chair lamp rain glass window roof chime shadow step voice echo smile friend letter',
        'ship sail deck mast rope knot wind storm coast cliff light beam harbor dock crate gold coin chart tide foam crest hull timber wave anchor voyage port',
        'train rail steam smoke wheel spark track bridge tunnel valley town station ticket seat window field hill river whistle bell platform journey dusk',
        'forest leaf moss bark root creek fern bird wing song nest branch shade sunbeam deer path stone berry acorn breeze quiet clearing meadow dusk'
      ],
      sentences: [
        'Tom and Mark went rafting on a misty morning, and the current was unusually strong that day so they had to take turns rowing.',
        'Rain hammered the wet asphalt under amber streetlamps while five supercars revved softly behind the painted checkered starting line.',
        'At the crest of the mountain pass, the fog parted just enough to reveal a winding ribbon of highway glowing beneath the clouds.',
        'She folded the handwritten letter into her coat pocket and hurried across the cobblestones before the last midnight train departed.',
        'Every autumn, the old lighthouse keeper polished the brass lens until its beam sliced cleanly across the dark restless harbor.',
        'When the thunder rolled over the pine valley, the hikers ducked beneath a cedar ridge and shared warm tea from a dented flask.',
        'A stray ginger cat trotted along the harbor wall, pausing only to watch the fishing boats rock gently against the wooden pier.',
        'Before dawn broke over the coastal highway, the mechanic tightened the final lug nut and listened to the engine settle into a calm purr.'
      ],
      stories: [
        'Tom and Mark went rafting on a cool Sunday morning when the river was swollen from an overnight storm. The current was unusually strong that day, pulling their raft around sharp bends lined with towering pines. They got swept into a narrow canyon and had to take turns rowing with everything they had until the calm valley finally opened ahead.',
        'The rain fell in slanted silver sheets across the midnight circuit as five drivers lined up along the navy checkered stripe. Steam rose from warm tires meeting chilled asphalt while amber streetlamps cast golden halos through the mist. The instant the green light flashed, engines roared in unison and water sprayed behind spinning alloy rims down the straightaway.',
        'For thirty years, Elias kept the small clock shop tucked between a bakery and a narrow alley near the river. Whenever the weather turned damp, travelers stepped inside to hear hundreds of brass pendulums ticking in quiet harmony. One evening, a stranger brought in a tarnished pocket watch that had stopped at the exact minute the harbor bridge opened.',
        'Mara packed her compass, a weathered notebook, and two extra batteries before setting out along the northern ridge trail. Clouds drifted low between the blue peaks, turning every pine tree into a dark silhouette against the dusk sky. By the time she reached the stone lookout tower, the town lights far below twinkled like scattered sparks on velvet.',
        'Down at the old railyard, sparks danced off the tracks as the night express pulled away from platform four. Inside the dining car, rain streaked the tall windows while passengers traded stories over steaming cups of dark coffee. Nobody noticed the lone musician in the corner sketching a new melody timed to the steady rhythm of iron wheels.',
        'Just past the red and white curbs of the coastal loop, the road hugged a sheer cliff overlooking the foaming bay. Every weekend, amateur racers gathered at dusk to test their nerve through the sweeping downhill hairpin. Victory rarely belonged to the loudest engine; it always went to the driver with the steadiest hands and cleanest rhythm.'
      ],
      symbols: [
        'Lap #1 started @ 11:45 PM! Rain fell at 18.5 mm/hr while Car #4 hit 142 mph — 100% throttle & zero slip!',
        'Checkpoints: [01] Pine Ridge (2.4 km), [02] Mist Bridge (5.8 km), [03] Harbor Loop (9.2 km) -> ETA: 04:12.8s!',
        'Rider log #209: "Current = 14.2 knots; wind @ 22 km/h!" Mark yelled, "Hold tight — 3... 2... 1... GO!"',
        'Ticket #A-847 | Platform #4 | Departure: 00:15 AM (Delay: 0 min) -> Seat 12B, Fare: $24.50 + tax (5%).',
        'Telemetry alert! Tire temp = 92.4C, boost +18.6 psi, nitro charge: 100% -> Auto-ignite @ 12/12 clean words!',
        'Parcel #77-K weighed 4.75 kg (dimensions: 30x20x15 cm); courier note: "Deliver before 6:30 PM @ Pier #9!"'
      ]
    },

    quotes: {
      words: [
        'truth grace mind craft focus build dream climb spark brave heart grit skill calm path light goal aim clear strong bold wise fair kind steady rise work hope joy',
        'time step start finish learn grow push test fail rise try keep move lead guide trust vision habit daily craft power patience courage discipline action',
        'simple clean sharp bright deep pure honest quiet swift true steady agile nimble clear open ready steady flow rhythm pace poise balance focus',
        'create shape design invent refine polish master practice repeat measure improve adapt overcome endure prevail shine inspire uplift mentor share',
        'spark flame forge steel anvil hammer temper strength resolve purpose clarity energy momentum direction stride leap summit horizon dawn',
        'thought word deed habit character destiny virtue honor respect humility curiosity wonder wisdom courage kindness freedom peace'
      ],
      sentences: [
        'Simplicity is prerequisite for reliability, and calm precision always outruns frantic haste when the pressure rises.',
        'We are what we repeatedly do; excellence, therefore, is not an occasional act but a disciplined daily habit.',
        'The secret of getting ahead is getting started, and the secret of staying ahead is never breaking your rhythm.',
        'Small daily improvements over time lead to stunning results that look effortless to everyone watching from the sidelines.',
        'Smooth is fast, and accuracy builds the foundation upon which true typing speed can grow without limits.',
        'It does not matter how slowly you go as long as you do not stop pushing toward the finish line.',
        'Fortune favors the prepared mind, especially when a sudden curve demands steady focus instead of panic.',
        'Action is the foundational key to all success, turning quiet intentions into measurable progress every single day.'
      ],
      stories: [
        'True mastery rarely arrives in a single dramatic breakthrough. Instead, it grows quietly from hundreds of deliberate sessions where you focus on accuracy first and let speed follow naturally. When your fingers stay relaxed and your eyes read slightly ahead of the caret, difficult passages turn into effortless flow.',
        'In racing as in craftsmanship, rushing the corner almost always costs you time on the straightaway. Great drivers brake smoothly, hit the apex with calm precision, and accelerate cleanly out of the turn. Keep your posture light, trust your rhythm, and watch your speed climb lap after lap.',
        'Every expert began as a beginner who refused to quit when the first few tries felt clumsy and slow. Mistakes are not signs of defeat; they are simple telemetry telling you exactly where to sharpen your technique. Reset your breath, fix the pattern, and keep moving forward.',
        'Discipline is choosing between what you want right now and what you want most in the long run. Anyone can sprint when motivation feels bright and fresh, yet real progress happens on ordinary evenings when you show up anyway and put in clean, focused work.',
        'Great ideas mean very little until they meet consistent execution. Sketch the plan, test the first version, measure what works, and refine the rough edges without losing heart. Momentum rewards the builders who keep shipping one steady milestone at a time.',
        'Courage does not mean the absence of doubt; it means deciding that your goal matters more than the fear of stumbling. Step onto the grid, keep your eyes on the road ahead, and let steady execution answer every question.'
      ],
      symbols: [
        '"Focus = 90% saying NO & 10% saying YES!" — Productivity Rule #1 (tested @ 100+ teams, 99.4% agree).',
        'Formula for growth: (1.01)^365 = 37.78x! Meanwhile (0.99)^365 = 0.03x -> Every +1% day counts!',
        'Coach\'s note #4: "Accuracy >= 98% first; WPM follows!" Target: 0 errors / 12 words = Nitro @ 100%!',
        '"Ship v1.0 today; iterate -> v1.1, v1.2, v2.0!" Perfectionism costs 80% of momentum & yields 0% feedback.',
        'Rule #7: "Measure twice, cut once!" Ratio: 20% planning + 80% execution = 100% predictable delivery.',
        'Quote [2026]: "Don\'t wait for 100% certainty — act @ 70% clarity, adapt fast, and stay sharp!"'
      ]
    },

    movies: {
      words: [
        'scene cut film reel lens cast shot fade dark neon hero cape mask vault heist chase roof jump wire stunt script drama score chord cue stage light camera action',
        'space ship warp star moon void orbit beam shield laser droid pilot fleet bridge helm signal planet nebula comet galaxy mission launch',
        'knight sword crown shield castle throne dragon flame siege banner tower quest magic spell portal forest oath kingdom legend',
        'agent code vault laser spy mask disguise dossier train chase rooftop signal gadget watch escape cipher shadow target',
        'racer turbo gear clutch nitro drift apex track trophy podium helmet visor pit crew fuel lap finish champion',
        'detective clue note rain alley coat hat shadow witness alibi trail case file lamp desk midnight mystery'
      ],
      sentences: [
        'I live my life a quarter mile at a time, and for those ten seconds or less, nothing else in the world matters.',
        'Do or do not, there is no try, because hesitation at the edge of a leap always pulls you short of the landing.',
        'Roads? Where we are going we do not need roads, just a clear runway and enough speed to punch through the clouds.',
        'Why do we fall? So we can learn to pick ourselves back up and walk back into the storm stronger than before.',
        'It is not who I am underneath, but what I do on the track and in the dark that truly defines me.',
        'Great men are not born great; they grow great through the choices they make when nobody is watching.',
        'May the force be with you as you launch out of the hangar and weave cleanly through the asteroid field.',
        'Keep your friends close, keep your eyes on the horizon, and never lift off the throttle before the checkered flag.'
      ],
      stories: [
        'The rain streaked down the windshield as the neon skyline reflected across the wet boulevard below. Five engines hummed in a tense standoff beneath the elevated highway while the countdown lights flickered through the mist. One driver adjusted his gloves, smiled into the rearview mirror, and waited for the green flash to split the night open.',
        'Inside the dimly lit control room, radar blips blinked across a wall of curved glass monitors as the countdown reached thirty seconds. The captain leaned over the console and whispered that every calculation had to be flawless on the first attempt. Outside on the launch pad, white vapor curled off the hull under blazing floodlights.',
        'At the top of the rain-slicked clock tower, the detective held the brass key up against the pale moonlight. Every clue from the past three nights had pointed straight back to the midnight express leaving Grand Central. With only four minutes left on the dial, she vaulted the iron railing and raced toward the waiting platform.',
        'The pit wall erupted into cheers as the crimson prototype carved cleanly through the final chicane in pouring rain. Half a lap earlier, nobody thought the tires would hold grip through the high-speed sweeping left-hander. Yet the driver held a razor-thin line on the dry strip and surged past the leader right before the finish line.',
        'A lone starship drifted silently above the ringed gas giant while amber warning lights pulsed softly across the cockpit. The navigator tapped a rapid sequence into the flight computer to reroute auxiliary power to the thrusters. With a deep resonant hum, the engines flared bright blue and the vessel slipped clean out of gravity\'s pull.',
        'Behind the velvet curtain, the orchestra tuned its final note while stagehands slid the painted backdrop into position. The director raised two fingers from the wings, signaling the lighting booth to fade the house lamps to black. A hush fell over the entire hall right before the opening spotlight snapped onto center stage.'
      ],
      symbols: [
        'SCENE #42 [EXT. HIGHWAY - NIGHT/RAIN]: Car #1 hits 88.0 mph! Flux capacitor @ 1.21 GW -> "Hold on!"',
        'MISSION BRIEF #007: Vault PIN = [49-18-06], time remaining: 00:45.0s! Disable lasers #1 & #2 -> GO!',
        'ACT III, TAKE #5: "Cue rain FX @ 100%, camera B zoom 1.5x, dolly speed = 12 ft/s — AND... ACTION!"',
        'STARSHIP LOG [2089-12-19]: Warp factor = 9.4! Shields @ 82% (down -18%), thruster boost: +250%!',
        'BOX OFFICE REPORT: Weekend #1 grossed $142.8M (+34.5% vs forecast); Rating: 9.2/10 (96% fresh)!',
        'PIT RADIO [LAP 58/58]: "Gap to P1 is -0.42s! Switch engine mode -> [OVERTAKE #3] & push 100%!"'
      ]
    },

    coding: {
      words: [
        'const let var func return async await class array object string number bool map filter reduce push pop shift slice sort find loop while break try catch throw',
        'html head body div span main nav form input button label canvas table grid flex block inline border margin padding color width height radius shadow',
        'git init clone pull push fetch merge rebase branch commit status diff log stash reset tag remote origin main build test deploy lint format',
        'node react next vite prisma mysql mongo redis docker linux bash shell port host route query fetch json token auth hash salt cache queue worker',
        'stack queue tree graph heap hash sort search binary depth breadth greedy dynamic memo table index pointer struct enum trait generic module package',
        'state props hooks effect context store slice action reducer router middleware schema model entity service controller client server socket stream'
      ],
      sentences: [
        'Clean code reads like well written prose, making every intent obvious to the next engineer who opens the file.',
        'Always measure performance with real profiling data before refactoring hot loops or adding complex caching layers.',
        'Small composable functions with clear input and output contracts make debugging ten times faster under deadline pressure.',
        'Writing meaningful commit messages turns your version control history into a searchable roadmap of every design decision.',
        'Immutable state updates prevent subtle side effects and keep complex user interfaces predictable across rapid interactions.',
        'Good variable names eliminate the need for redundant comments and help reviewers spot logic flaws within seconds.',
        'When an unexpected bug appears in production, write a minimal failing test first so the same regression never returns.',
        'Fast keyboard fluency lets developers translate architecture directly from thought into working software without breaking flow.'
      ],
      stories: [
        'During the final hour of the hackathon, our backend queue began dropping websocket updates whenever twenty clients connected simultaneously. Instead of guessing at the cause, we added lightweight timing logs around the event loop and spotted a blocking synchronous file read hidden inside the auth middleware. Swapping it to an async buffer cut response latency from two seconds down to nine milliseconds.',
        'Building a smooth browser game starts with decoupling your simulation clock from the monitor refresh rate. By tracking elapsed delta time on every animation frame, cars accelerate at the exact same physical pace on a sixty hertz laptop and a high refresh desktop display. Pair that with device pixel ratio scaling on the canvas, and every diagonal rain streak renders razor sharp.',
        'Database indexing feels like magic until you forget to inspect the actual query execution plan. A single missing composite index on user identifier and creation timestamp can turn a crisp ten millisecond feed query into a full table scan. Always verify slow queries with explain output before reaching for bigger hardware.',
        'Refactoring legacy modules works best in tiny, verifiable steps rather than a giant weekend rewrite. Extract one pure helper function, cover its edge cases with unit tests, ship the improvement, and move cleanly to the next boundary. Over a few weeks, brittle spaghetti transforms into modular code you genuinely enjoy maintaining.',
        'Responsive design is far more than shrinking desktop columns to fit a narrow screen. On mobile phones, the virtual keyboard suddenly cuts viewport height in half, pushing poorly anchored controls out of sight. Listening to visual viewport changes lets your layout adapt smoothly so players keep both the track and the typing lines in clear view.',
        'Great developer tools respect muscle memory and stay completely out of the way until you need them. Zero clutter around the typing canvas, crisp monospace typography, instant restart on a single key press, and reliable local storage persistence turn a simple web app into something people return to every day.'
      ],
      symbols: [
        'const calcWpm = (chars, sec) => sec > 0 ? Math.round((chars / 5) / (sec / 60)) : 0; // @returns WPM',
        'if (streak >= 12 && !hasError) { car.nitro = 1.0; triggerBoost({ power: 1.85, ms: 3500 }); }',
        'SELECT u.name, MAX(r.wpm) AS best_wpm FROM races r JOIN users u ON u.id = r.user_id GROUP BY u.id;',
        'async function fetchGhost(id) { const res = await fetch(`/api/ghost/${id}?v=2`); return res.json(); }',
        'const regex = /^[A-Za-z0-9_!@#$%^&*()-+=]{8,32}$/; // validate strong token #2026',
        'export default { host: "0.0.0.0", port: 8080, cors: ["https://race.app"], retry: { max: 3, ms: 250 } };'
      ]
    }
  };

  // Anti-repeat queue per (topic:level) key
  const recentHistory = new Map();

  function pickPassage(topic, level) {
    const t = TEXT_LIBRARY[topic] ? topic : 'stories';
    const l = TEXT_LIBRARY[t][level] ? level : 'sentences';
    const pool = TEXT_LIBRARY[t][l];
    const key = t + ':' + l;

    let history = recentHistory.get(key) || [];
    const maxRemember = Math.max(1, pool.length - 2);

    let candidates = [];
    for (let i = 0; i < pool.length; i++) {
      if (!history.includes(i)) candidates.push(i);
    }
    if (candidates.length === 0) {
      history = [];
      for (let i = 0; i < pool.length; i++) candidates.push(i);
    }

    const chosenIdx = candidates[Math.floor(Math.random() * candidates.length)];
    history.push(chosenIdx);
    if (history.length > maxRemember) history.shift();
    recentHistory.set(key, history);

    return pool[chosenIdx];
  }

  /**
   * Builds a passage of appropriate length for the selected mode.
   * For bots/ghost races: targets ~38-60 words (sweet spot for a 25-45s exciting race).
   * For time/practice modes: builds a rich initial stream and can append more seamlessly.
   */
  function getRaceText(topic, level, mode) {
    const chunks = [];
    const targetWords = mode === 'time' || mode === 'practice'
      ? 95
      : (level === 'words' ? 42 : level === 'sentences' ? 44 : level === 'symbols' ? 36 : 54);

    let wordCount = 0;
    let guard = 0;
    while (wordCount < targetWords && guard < 6) {
      const p = pickPassage(topic, level);
      chunks.push(p);
      wordCount += p.trim().split(/\s+/).length;
      guard++;
    }

    let combined = chunks.join(' ').replace(/\s+/g, ' ').trim();
    if (mode !== 'time' && mode !== 'practice' && level === 'words') {
      const w = combined.split(' ');
      combined = w.slice(0, targetWords).join(' ');
    }
    return combined;
  }

  function getMoreWords(topic, level) {
    return pickPassage(topic, level).replace(/\s+/g, ' ').trim().split(' ');
  }

  TCR.TextLibrary = {
    getRaceText,
    getMoreWords,
    TOPICS: ['stories', 'quotes', 'movies', 'coding'],
    LEVELS: ['words', 'sentences', 'stories', 'symbols']
  };
})(window);
