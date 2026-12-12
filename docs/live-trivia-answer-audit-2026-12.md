# Live Trivia answer-key audit, 2026-12

Written by `npm run live-trivia:answer-audit -- --apply` (docs/admin-simplification-plan.md Phase 11). 3922 questions; 3922 proposed; 509 answers added to the key, where both AI checks agreed (D14). Shortest list first.

## Proposed but the second check said no (9)

These stay out of the key. Phase 12's judge rules on them if a player types one.

| Question | Text | Key | Proposed | From |
|---|---|---|---|---|
| seismic-waves-instrument | What instrument is used to detect and record earthquakes? | Seismograph | Seismometer | ai |
| cleveland-guardians-former-name | What was the official baseball team moniker used by the Cleveland MLB franchise from 1915 until their rebrand to the Guardians in 2021? | Cleveland Indians / Indians | Tribe | ai |
| danica-patrick-indy-500-start-finish-pole | What sport is Danica Patrick known for? | NASCAR / Auto Racing / IndyCar | Motorsport | ai |
| that-70s-show-basement-circle | On That '70s Show, what is the first name of Eric Forman's formidable, hyper-strict, war-veteran father who constantly threatens to kick Eric's butt? | Red | Richard | ai |
| happy-endings-alex-kerkovich-boutique-shop | On Happy Endings, Alex Kerkovich, who famously leaves Dave at the altar in the pilot episode, operates a quirky, under-patronized retail clothing boutique named what? | Xanadu | Xela | ai |
| liquid-to-gas-term | What scientific term describes the phase transition in which a liquid turns into a gas below its boiling point? | Evaporation | Vaporization | twin |
| liquid-to-gas-term | What scientific term describes the phase transition in which a liquid turns into a gas below its boiling point? | Evaporation | Vaporisation | twin |
| what-term-is-used-in-golf-for-a-score-of-two-strokes-under-par-on-a-single-hole | In golf, what term is used for a score of two strokes under par on a single hole? | Eagle | Albatross | twin |
| olympic-rings-count | How many rings are on the Olympic flag? | Five / 5 | Continents | twin |

## Near-duplicate questions whose keys differ (29)

Each side's extra answers went through the second check for the other (source "twin" in the added list). Retiring one needs your OK (plan §8 Q2).

| Question A | Question B | Key A | Key B |
|---|---|---|---|
| world-war-one-trigger | assassination-franz-ferdinand-war | Franz Ferdinand | Franz Ferdinand / Archduke Franz Ferdinand |
| mongol-empire-founder | who-founded-the-mongol-empire-becoming-its-first-great-khan | Genghis Khan / Temujin | Genghis Khan / Chinggis Khan / Temüjin |
| which-major-historical-event-occurred-on-december-7-1941-leading-to-the-united-states-entry-into-world-war-ii | what-significant-event-occurred-on-december-7-1941-leading-to-the-united-states-entry-into-world-war-ii | Attack on Pearl Harbor / Pearl Harbor / Bombing of Pearl Harbor / Japanese Attack on Pearl Harbor | Attack on Pearl Harbor |
| titanic-jack-dawson-actor | who-played-the-role-of-jack-dawson-in-the-film-titanic | Leonardo DiCaprio / DiCaprio / Leonardo Di Caprio | Leonardo DiCaprio / Leo DiCaprio / DiCaprio |
| music-easy-beethoven | which-composer-wrote-the-famous-fifth-symphony | Ludwig van Beethoven | Ludwig van Beethoven / Beethoven / L. van Beethoven |
| music-easy-madonna | which-pop-icon-is-known-for-her-songs-like-a-virgin-and-vogue | Madonna / Madge | Madonna / Madge / The Queen of Pop |
| which-pop-star-released-the-hit-song-single-ladies-put-a-ring-on-it | which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé / Beyonce / Bey / Beyonce Knowles | Beyoncé / Bey |
| which-pop-superstar-is-known-for-her-album-21-and-hits-like-rolling-in-the-deep | which-artist-released-the-album-21-featuring-hits-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele / Adele Adkins |
| which-pop-superstar-is-known-for-hits-like-rolling-in-the-deep-and-someone-like-you | which-artist-released-the-album-21-featuring-hits-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele / Adele Adkins |
| which-artist-released-the-hit-song-single-ladies-put-a-ring-on-it | which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé / Bey / Beyonce Knowles | Beyoncé / Bey |
| which-singer-is-known-for-her-lemonade-album-and-hits-like-single-ladies-put-a-ring-on-it | which-singer-is-known-for-hits-like-single-ladies-put-a-ring-on-it | Beyoncé / Beyonce / Queen Bey | Beyoncé |
| blood-type-universal-donor | universal-blood-donor-type | O negative / O- | O-negative / O- / O negative / Type O negative / O neg |
| galaxy-earth-location | what-is-the-name-of-the-galaxy-our-solar-system-resides-in | Milky Way | Milky Way Galaxy / Milky Way |
| largest-planet-solar-system | giant-storm-jupiter | Jupiter | Jupiter / Great Red Spot / The Great Red Spot |
| what-is-the-chemical-formula-for-table-salt | table-salt-compound | NaCl | Sodium chloride / NaCl |
| liquid-to-gas-term | what-is-the-process-called-when-a-liquid-turns-into-a-gas | Evaporation | Evaporation / Vaporization / Vaporisation |
| resistance-measurement-unit | in-physics-what-is-the-unit-of-electrical-resistance | Ohm / Ohms / Ω | Ohm / Ω |
| strongest-longest-bone | longest-bone-human-body | Femur / Thigh bone | Femur |
| thyroid-butterfly-gland | metabolism-regulating-gland | Thyroid / Thyroid gland | Thyroid |
| nfl-perfect-season-team | what-is-the-only-nfl-team-to-complete-a-perfect-undefeated-season-including-the-super-bowl | 1972 Dolphins / 72 Dolphins | 1972 Miami Dolphins / Miami Dolphins / Dolphins |
| boxing-heavyweight-champion | who-was-the-first-boxer-to-win-the-world-heavyweight-championship-three-times | Muhammad Ali | Muhammad Ali / Ali / Cassius Clay |
| nfl-arizona | oldest-nfl-franchise | Cardinals / Cards | Arizona Cardinals / Cardinals / Phoenix Cardinals / St. Louis Cardinals / Chicago Cardinals / Cards |
| what-is-the-only-nfl-team-to-complete-a-perfect-undefeated-season-including-the-super-bowl | which-nfl-team-completed-the-only-perfect-undefeated-season-in-history-including-the-super-bowl | 1972 Miami Dolphins / Miami Dolphins / Dolphins | Miami Dolphins / Dolphins / The Dolphins |
| in-golf-what-is-the-term-for-a-score-of-three-strokes-under-par-on-a-single-hole | what-term-is-used-in-golf-for-a-score-of-two-strokes-under-par-on-a-single-hole | Albatross / Double Eagle | Eagle |
| which-international-organization-is-the-governing-body-of-association-football-soccer | which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA / F.I.F.A. / International Federation of Association Football / Fédération Internationale de Football Association | FIFA / F.I.F.A. |
| how-many-yards-must-an-american-football-team-advance-to-earn-a-first-down | nfl-yards-before-first-down | 10 / ten / 10 yards / ten yards | 10 / Ten |
| how-many-yards-must-an-american-football-team-advance-to-earn-a-first-down | how-many-yards-must-an-american-football-team-advance-to-get-a-first-down | 10 / ten / 10 yards / ten yards | 10 / ten |
| how-many-yards-must-an-american-football-team-advance-to-earn-a-first-down | yards-for-first-down-american-football | 10 / ten / 10 yards / ten yards | 10 / ten |
| olympic-rings-meaning | olympic-rings-count | Inhabited continents / Continents / The continents / Five continents | Five / 5 |

## Already in the key, and lets a shorter answer score (41)

Pre-existing (F-D2): 558 in all. Phase 12 sends these shorter answers to the AI judge instead of paying them.

| Question | Official answer | Accepted answer | Shorter forms it lets score |
|---|---|---|---|
| language-portmanteau | Portmanteau | Blend word | Blend |
| language-oxford-comma | Oxford Comma | Serial Comma | Serial |
| language-oxford-comma | Oxford Comma | Harvard Comma | Harvard |
| language-conjunction | Conjunction | Coordinating conjunction | Coordinating |
| language-superlative | Superlative | Superlative adjective | adjective |
| hero-batman | Batman | Bruce Wayne | Bruce, Wayne |
| hero-batman | Batman | The Dark Knight | Dark, The Dark, Knight, The Knight, Dark Knight |
| hero-green-lantern | Green Lantern | Hal Jordan | Hal, Jordan |
| hero-green-lantern | Green Lantern | John Stewart | John, Stewart |
| hero-deadpool | Deadpool | Wade Wilson | Wade, Wilson |
| hero-iron-man | Iron Man | Tony Stark | Tony, Stark |
| hero-superman | Superman | Clark Kent | Clark, Kent |
| hero-the-flash | The Flash | Barry Allen | Barry, Allen |
| hero-the-flash | The Flash | Wally West | Wally |
| hero-captain-america | Captain America | Steve Rogers | Steve, Rogers |
| hero-spiderman | Spider-Man | Peter Parker | Peter, Parker |
| hero-spiderman | Spider-Man | Miles Morales | Miles, Morales |
| hero-storm | Storm | Ororo Munroe | Ororo, Munroe |
| hero-cyclops | Cyclops | Scott Summers | Scott, Summers |
| hero-rogue | Rogue | Anna Marie | Anna, Marie |
| hero-professor-x | Professor X | Professor Charles Xavier | Professor Charles, Professor Xavier |
| hero-wonder-woman | Wonder Woman | Diana Prince | Diana, Prince |
| hero-aquaman | Aquaman | Arthur Curry | Arthur, Curry |
| hero-thor | Thor | Thor Odinson | Odinson |
| hero-nightwing | Nightwing | Dick Grayson | Dick, Grayson |
| hero-green-arrow | Green Arrow | Oliver Queen | Oliver, Queen |
| hero-black-widow | Black Widow | Natasha Romanoff | Natasha, Romanoff |
| hero-hawkeye | Hawkeye | Clint Barton | Clint, Barton |
| hero-shazam | Shazam | Captain Marvel | Captain, Marvel |
| hero-human-torch | Human Torch | Johnny Storm | Johnny, Storm |
| villain-green-goblin | Green Goblin | Norman Osborn | Norman, Osborn |
| villain-doctor-doom | Doctor Doom | Victor Von Doom | Victor, Von, Victor Von, Von Doom |
| villain-loki | Loki | Loki Laufeyson | Laufeyson |
| villain-venom | Venom | Eddie Brock | Eddie, Brock |
| villain-catwoman | Catwoman | Selina Kyle | Selina, Kyle |
| villain-doc-ock | Doctor Octopus | Doc Ock | Doc, Ock |
| villain-doc-ock | Doctor Octopus | Otto Octavius | Otto, Octavius |
| villain-harley-quinn | Harley Quinn | Harleen Quinzel | Harleen, Quinzel |
| villain-penguins | The Penguin | Oswald Cobblepot | Oswald, Cobblepot |
| villain-reverse-flash | Reverse-Flash | Professor Zoom | Professor, Zoom |
| … 518 more | | | |

## Question may have two right answers (172)

Your call: reword, add the other answer, or leave.

| Question | Text | Official answer | Why |
|---|---|---|---|
| hero-green-lantern | Which superhero belongs to an intergalactic police force and uses a powerful green ring powered by willpower? | Green Lantern | Several individual Green Lanterns fit, including Kyle Rayner and Guy Gardner. |
| hero-hawkeye | Which expert archer and marksman fights alongside the Avengers using no actual superpowers, just perfect aim? | Hawkeye | Kate Bishop is also a non-superpowered expert archer who fights alongside the Avengers. |
| hero-ant-man | Which Marvel superhero uses Pym Particles to shrink down to the size of an insect or grow into a giant? | Ant-Man | Wasp and Giant-Man also use Pym Particles to change size. |
| hero-captain-marvel | What superhero name does Carol Danvers use after gaining immense cosmic powers, energy projection abilities, and the power of flight? | Captain Marvel | Carol Danvers also used the name Ms. Marvel after gaining these powers. |
| spiderman-real-name | What is Spider-Man's real name? Include first and last name. | Peter Parker | Miles Morales also uses the Spider-Man identity. |
| spiderman-peter-parker-job | In the Spiderman universe, what is Peter Parker's primary occupation when he's not fighting crime? | Photographer | Peter has also worked primarily as a scientist or teacher in different periods and versions. |
| hero-thor-hammer | What weapon does the Marvel superhero Thor wield? | Hammer | Thor also wields the axe Stormbreaker in the Marvel films. |
| the-fellowship-of-the-ring-novel | What 1954 epic high-fantasy novel by J.R.R. Tolkien details the hobbit Frodo Baggins as he inherits a powerful artifact and sets out from the Shire on a quest to destroy it in Mount Doom? | The Fellowship of the Ring | The description fits both The Fellowship of the Ring and the encompassing novel The Lord of the Rings, which the key already accepts. |
| who-painted-sistine-chapel | Who painted the Sistine Chapel? | Michelangelo | Michelangelo painted the ceiling and Last Judgment, but Botticelli, Perugino, and others also painted the chapel. |
| king-arthur-excalibur | According to the legend of King Arthur, what is the name of the sword he pulls from the stone in order to prove his lineage and become King of Britain? | Excalibur | Some traditions identify it as Excalibur, while others distinguish the unnamed Sword in the Stone from Excalibur. |
| bob-dylan-nobel-prize-literature | Who is the only author to win the Nobel Prize in Literature for a work that includes song lyrics? | Bob Dylan | Dylan's prize recognized his body of work, not a specific work, and fellow laureate Rabindranath Tagore also wrote song lyrics. |
| 1984-truth-is-what-state-says | What dystopian novel by George Orwell imagined a society where truth is whatever the state says it is? | 1984 | Animal Farm also depicts a dystopian society in which the rulers dictate and rewrite the truth. |
| dead-sea-elevation | The Dead Sea borders Jordan and which other territory? | Israel | The Dead Sea also borders the West Bank, so Palestine or the West Bank also answers the question. |
| largest-city-by-population | Which city is currently considered the most populous metropolitan area in the world? | Tokyo | Rankings depend on metropolitan boundaries and date; Tokyo traditionally leads, while newer urban-area rankings put Jakarta first. |
| country-with-most-volcanoes | Which country has the highest number of active volcanoes? | Indonesia | The United States generally ranks first by Holocene-active volcano counts, while Indonesia leads under some narrower definitions of active. |
| south-of-europe-continental-us | Which European capital city shares roughly the same latitude as New York City (40 degrees north)? | Madrid | The word 'roughly' also allows other nearby latitudes, such as Tirana at about 41.3° north. |
| what-is-the-name-of-the-longest-river-in-the-world | What is the name of the longest river in the world? | Nile River | The Amazon also has a defensible claim to being the longest, depending on source and measurement method. |
| us-states-weird-gator-lotto | Which southern state has a lottery system dedicated exclusively to awarding a limited number of hunting tags for alligators each year due to the sheer population density of the reptiles? | Florida | Other southern states, including Georgia and South Carolina, also allocate limited alligator hunting permits through lotteries. |
| largest-english-official-language-city | What is the largest city in the world with English listed as the official language? | Lagos | Delhi has English as an official language and a larger metropolitan population; city-boundary definitions also affect the ranking. |
| us-states-weird-time-zone-split | Which midwestern state is uniquely split between the Eastern and Central time zones, resulting in a confusing quirk where driving across certain county lines shifts your clock by an hour without leaving the state region? | Indiana | Michigan is also a midwestern state split between Eastern and Central time, so Indiana is not unique. |
| through-which-country-does-the-prime-meridian-0-longitude-primarily-pass | Through which country does the Prime Meridian (0° longitude) primarily pass? | United Kingdom | The Prime Meridian also crosses France, Spain, Algeria, Mali, Burkina Faso, Togo and Ghana; 'primarily' does not select the UK uniquely. |
| which-european-capital-city-is-famously-built-on-seven-hills | What European capital city is famously built on seven hills? | Rome | Lisbon is also a European capital famously built on seven hills. |
| which-is-the-only-continent-to-have-land-in-all-four-hemispheres | Which is the only continent to have land in all four hemispheres? | Africa | Africa is not unique: Asia also has land in all four hemispheres, including southern Indonesian islands and Russia east of the antimeridian. |
| what-is-the-worlds-largest-archipelago | What country is home to the world's largest archipelago? | Indonesia | The Malay Archipelago also includes the Philippines and parts of Malaysia, so Indonesia is not the only country home to it. |
| which-country-is-home-to-the-most-volcanoes | Which country is home to the most volcanoes? | Indonesia | The United States generally leads in total volcanoes; rankings vary with the definition of active volcanoes. |
| which-major-mountain-range-runs-along-the-western-side-of-north-america | Which major mountain range runs along the western side of North America? | Rocky Mountains | The Cascades, Sierra Nevada, and Coast Mountains also run along western North America. |
| larger-land-area-france-vs-madagascar | Which country is larger by total land area: France or Madagascar? | Madagascar | France is larger when its overseas territories are included; Madagascar is larger than metropolitan France alone. |
| most-alcohol-consumption-per-capita-country | What country consumes the most alcohol per capita by far? | Romania | Romania leads recent WHO estimates, but other years and datasets rank countries such as Moldova first. |
| highest-plastic-surgeons-per-capita-state | What state has the highest number of plastic surgeons per capita? | Utah | The ranking needs a source and year; Florida is also reported as having the most plastic surgeons per capita. |
| from-which-country-do-croissants-originate | From which country do croissants originate? | Austria | The modern croissant originated in France; Austria is the origin of its precursor, the kipferl. |
| the-nile-river-empties-into-the-mediterranean-sea-after-flowing-primarily-through-which-country | The Nile River empties into the Mediterranean Sea after flowing primarily through which country? | Egypt | The vague word 'primarily' also permits Sudan, which contains a longer stretch of the Nile than Egypt. |
| which-european-capital-city-is-renowned-for-its-numerous-bridges-and-canals-often-called-the-venice-of-the-north | Which European capital city is renowned for its numerous bridges and canals, often called the "Venice of the North"? | Amsterdam | Stockholm and Copenhagen are also European capitals known as the 'Venice of the North'. |
| which-major-mountain-range-forms-a-traditional-geographical-boundary-between-europe-and-asia | Which major mountain range forms a traditional geographical boundary between Europe and Asia? | Ural Mountains | The Caucasus Mountains also form a traditional boundary between Europe and Asia. |
| which-mountain-range-forms-a-natural-boundary-between-europe-and-asia | Which mountain range forms a natural boundary between Europe and Asia? | Urals | The Caucasus Mountains also form a natural boundary between Europe and Asia. |
| modern-country-most-roman-ruins | Outside of Italy, which modern country contains the most preserved Roman ruins? | Algeria | There is no established ranking or defined measure of preserved Roman ruins; Turkey and Tunisia are also plausible contenders. |
| ancient-greek-philosopher-plato-teacher | Who was the teacher of Plato? | Socrates | Cratylus is also recorded as a teacher of Plato. |
| voyage-of-beagle-scientist | Which scientist traveled on the HMS Beagle? | Charles Darwin | Other scientists, including naturalist Robert McCormick, also traveled on HMS Beagle. |
| tiananmen-square-protest-year | In what year did the Tiananmen Square protests occur? | 1989 | Tiananmen Square also saw protests in 1976. |
| tokugawa-shogunate-end-year | In what year did the Tokugawa Shogunate end? | 1868 | 1867 is also used, dating the end to the last shogun's resignation rather than the 1868 abolition. |
| civil-rights-act-year | In what year was the US Civil Rights Act signed into law? | 1964 | Multiple US Civil Rights Acts were signed into law, including those of 1866, 1957, 1960, and 1964. |
| first-circumnavigation-leader | Who led the first expedition to circumnavigate the globe? | Ferdinand Magellan | Juan Sebastián Elcano also led the expedition, taking command and completing the circumnavigation after Magellan died. |
| first-person-to-circumnavigate-globe | Who was the first person to circumnavigate the globe? | Ferdinand Magellan | Magellan died before completing the voyage; Elcano and his surviving crewmates completed the first circumnavigation. |
| first-person-to-climb-mt-everest | Who was the first person to reach the summit of Mount Everest? | Edmund Hillary | Hillary and Tenzing Norgay reached the summit together and are jointly credited as the first. |
| civil-war-president | Who was the President of the United States during the Civil War? | Abraham Lincoln | Andrew Johnson was also president during the final weeks of the Civil War. |
| russian-revolution-leader | Who led the Bolshevik Revolution in Russia in 1917? | Vladimir Lenin | Leon Trotsky also led the Bolshevik Revolution, organizing the October insurrection. |
| indian-independence-leader | Who was the leader of India's independence movement against British rule? | Mahatma Gandhi | Jawaharlal Nehru was also a leader of India's independence movement. |
| womens-suffrage-leader | Who co-founded the National Woman Suffrage Association (NWSA) in 1869 and drafted the first version of the federal constitutional amendment to grant women the right to vote in 1878? | Susan B. Anthony | Elizabeth Cady Stanton also co-founded the NWSA and is credited with drafting the amendment alongside Anthony. |
| haitian-revolution-leader | Who led the successful slave revolt that established the independent nation of Haiti? | Toussaint Louverture | Jean-Jacques Dessalines also fits and led the final victory and independence; Louverture died before independence. |
| washington-farewell-warning | What did George Washington explicitly warn Americans against forming in his 1796 Farewell Address? | Political parties | Washington also explicitly warned against permanent alliances with foreign nations. |
| web-du-bois-naacp | Which civil rights leader co-founded the NAACP in 1909 to fight for institutional equality? | W.E.B. Du Bois | Other civil rights leaders, including Ida B. Wells and Mary Church Terrell, also co-founded the NAACP. |
| paul-revere-midnight-ride | Who made a famous midnight ride in 1775 to warn that British troops were marching toward Concord? | Paul Revere | William Dawes also rode that night to warn of the British march toward Concord. |
| economic-system-capitalism | What is the economic system in the United States? | Capitalism | A mixed economy is also a correct description of the US economic system. |
| declaration-of-independence-signed-july-3 | Americans celebrate Independence Day on July 4th, but the Declaration of Independence was actually signed on which date? | July 3 | Most delegates signed on August 2, 1776, with some signing later; July 3 is incorrect. |
| which-famous-queen-of-england-reigned-for-over-60-years-and-had-an-era-named-after-her | Which famous queen of England reigned for over 60 years and had an era named after her? | Queen Victoria | Elizabeth II also reigned for over 60 years and gave her name to the second Elizabethan era. |
| who-formulated-the-theory-of-evolution-by-natural-selection | Who formulated the theory of evolution by natural selection? | Charles Darwin | Alfred Russel Wallace independently formulated the theory of evolution by natural selection. |
| quote-terminator-back | In what film does Arnold Schwarzenegger say,'I'll be back'? | The Terminator | Schwarzenegger also says this in Terminator 2: Judgment Day, Commando, and other films. |
| harison-ford-archaeologist | Name that movie: Harrison Ford stars as an archaeologist and adventurer in this movie franchise. | Indiana Jones | Indiana Jones names the franchise, but individual films such as Raiders of the Lost Ark also fit the request for a movie. |
| johnny-depp-pirate | Name that movie: Johnny Depp stars as a swashbuckling pirate in this adventure series. | Pirates of the Caribbean | The clue also fits individual installments such as Pirates of the Caribbean: The Curse of the Black Pearl. |
| mel-gibson-max | Name that movie: Mel Gibson stars as Max Rockatansky, a former police officer fighting for survival in a post-apocalyptic wasteland. | Mad Max | The description also fits Mad Max 2 (The Road Warrior) and Mad Max Beyond Thunderdome. |
| wesley-snipes-blade | Name that movie: Wesley Snipes stars as a half-vampire, half-mortal warrior who hunts vampires. | Blade | The description also fits Blade II and Blade: Trinity. |
| will-smith-j | Name that movie: Will Smith stars as Agent J, a member of a secret agency that monitors alien activity on Earth. | Men in Black | The description also fits Men in Black II and Men in Black 3. |
| clint-eastwood-dirty-harry | Name that movie: Clint Eastwood stars as a San Francisco police inspector who must stop a serial killer. | Dirty Harry | The Dead Pool also stars Eastwood as a San Francisco police inspector pursuing a serial killer. |
| chris-pratt-guardians | Name that movie: Chris Pratt stars as a roguish space adventurer who teams up with a group of misfits to save the galaxy. | Guardians of the Galaxy | Guardians of the Galaxy Vol. 2 also fits the description of Pratt teaming up with misfits to save the galaxy. |
| ryan-reynolds-deadpool | Name that movie: Ryan Reynolds stars as a wisecracking, fast-healing mercenary with a disfigured face. | Deadpool | Deadpool 2 and Deadpool & Wolverine also star Reynolds as the mercenary described. |
| anthony-perkins-norman | Name that movie: Anthony Perkins stars as Norman Bates, a motel owner with a disturbing secret. | Psycho | Psycho II and Psycho III also feature Anthony Perkins as motel owner Norman Bates with disturbing secrets. |
| star-wars-opening | In what movie does the opening line read: 'A long time ago in a galaxy far, far away...'? | Star Wars | Other Star Wars films, including The Empire Strikes Back and Return of the Jedi, open with the same text. |
| which-animated-pixar-film-features-a-forgetful-blue-tang-named-dory | Which animated Pixar film features a forgetful blue tang named Dory? | Finding Nemo | Finding Dory also features Dory. |
| fred-astaire-birth-name-austerlitz | Which dancer was born with the surname 'Austerlitz'? | Fred Astaire | His sister Adele Astaire was also a dancer born with the surname Austerlitz. |
| which-pixar-animated-film-features-a-cowboy-doll-named-woody-and-a-space-ranger-action-figure-named-buzz-lightyear | Which Pixar animated film features a cowboy doll named Woody and a space ranger action figure named Buzz Lightyear? | Toy Story | Toy Story 2, Toy Story 3, and Toy Story 4 also feature Woody and Buzz Lightyear. |
| frank-sinatra-nickname | What was Frank Sinatra's famous nickname? | Ol' Blue Eyes | Sinatra was also famously nicknamed 'The Voice' and 'Chairman of the Board'. |
| amy-winehouse-27-club | Amy Winehouse is a member of the '27 Club'; which other legendary guitarist died at that same age? | Jimi Hendrix | Other guitarists who died at 27 include Kurt Cobain, Robert Johnson, and Brian Jones. |
| woodwind-double-reed | Which of these woodwind instruments uses a double reed? | Bassoon | No choices are supplied, and oboe and English horn also use double reeds. |
| elton-john-real-name | What is the real name of Elton John? | Reginald Dwight | Reginald Dwight is his birth name, but his current legal name is Elton Hercules John. |
| beatles-original-drummer | Who was the original drummer for The Beatles before Ringo Starr? | Pete Best | Tommy Moore was an earlier Beatles drummer, so 'original' does not uniquely identify Pete Best. |
| marvin-gaye-whats-going-on-label | Which iconic record label released Marvin Gaye's 'What's Going On'? | Motown | Tamla is also correct: the album was released on that Motown imprint in the US. |
| which-composer-wrote-the-famous-fifth-symphony | Which composer wrote the famous 'Fifth Symphony'? | Ludwig van Beethoven | Other composers, including Tchaikovsky and Shostakovich, also wrote famous Fifth Symphonies. |
| which-instrument-is-commonly-associated-with-traditional-scottish-folk-music | Which instrument is commonly associated with traditional Scottish folk music? | Bagpipes | The fiddle and accordion are also commonly associated with traditional Scottish folk music. |
| which-reggae-icon-sang-no-woman-no-cry | Who sang the iconic reggae song "No Woman, No Cry"? | Bob Marley | The Fugees also recorded a hit version of "No Woman, No Cry"; the question does not specify the original. |
| which-classical-composer-was-deaf-for-a-significant-portion-of-his-career-but-continued-to-compose | What famous classical composer continued to compose despite being deaf for a significant portion of his career? | Beethoven | Bedřich Smetana also continued composing while deaf for a significant portion of his career. |
| what-instrument-is-louis-armstrong-famously-associated-with | What instrument is Louis Armstrong famously associated with? | Trumpet | Armstrong is also famously associated with the cornet, which he played early in his career. |
| which-classical-music-term-means-fast-or-lively | Which classical music term means "fast" or "lively"? | Allegro | Vivace means lively, and presto means fast, so both also fit the wording. |
| sabrina-carpenter-please-please-please-hit | Sabrina Carpenter became the first artist since Olivia Rodrigo to top the charts with a song called what in 2024? | Please Please Please | The chart and supposed record are unspecified; Espresso also topped charts in 2024. |
| what-is-generally-considered-the-most-commonly-played-musical-instrument-in-the-world | What is generally considered the most commonly played musical instrument in the world? | Guitar | There is no universally established ranking, and piano is also commonly cited as the most played instrument. |
| janet-jackson-2004-super-bowl-halftime | Which artist famously performed at the 2004 Super Bowl halftime show, leading to a controversial wardrobe malfunction? | Janet Jackson | Justin Timberlake also performed and directly participated in the wardrobe malfunction. |
| which-artist-famously-smashed-a-guitar-on-stage-during-a-performance-at-the-monterey-pop-festival-in-1967 | Which artist famously smashed a guitar on stage during a performance at the Monterey Pop Festival in 1967? | Jimi Hendrix | Pete Townshend also famously smashed his guitar at the 1967 Monterey Pop Festival. |
| creedence-clearwater-revival-original-name | What was the original name of the band Creedence Clearwater Revival before they changed it? | The Golliwogs | The band originally formed as the Blue Velvets before becoming the Golliwogs and then Creedence Clearwater Revival. |
| the-cars-just-what-i-needed-lyric | Complete this The Cars lyric from 'Just What I Needed': 'I guess you're just what I needed, I needed someone to _________.' | feed | The repeated chorus also uses 'bleed' in this position. |
| janis-joplin-backup-band | What was the name of Janis Joplin's backup band? | Big Brother and the Holding Company | Joplin also performed with the Kozmic Blues Band and the Full Tilt Boogie Band. |
| who-invented-the-light-bulb | Who invented the light bulb? | Thomas Edison | Edison developed a practical incandescent bulb, but earlier inventors including Joseph Swan also have valid claims. |
| what-gas-do-plants-absorb-from-the-atmosphere | What gas do plants absorb from the atmosphere? | Carbon Dioxide | Plants also absorb oxygen from the atmosphere for respiration. |
| subatomic-particle-negative-charge | Which subatomic particle carries a negative electric charge? | Electron | Muons and tau particles also carry a negative electric charge. |
| blood-clotting-cells | Which component of blood is responsible for clotting? | Platelets | Fibrin and clotting factors are also blood components responsible for clotting. |
| earliest-antibiotic | What was the first antibiotic to be discovered? | Penicillin | Penicillin is the conventional answer, but earlier antibiotics such as mycophenolic acid, discovered in 1893, also qualify. |
| star-group-patterns | What technical term refers to a group of stars forming a recognized pattern in the night sky? | Constellation | Asterism also correctly describes a recognized pattern of stars in the night sky. |
| liquid-rock-volcano | What geological term describes the opening or rupture in the Earth's crust that allows hot magma, ash, and gases to escape from below? | Volcano | A volcanic vent also fits the description of an opening through which magma, ash, and gases escape. |
| epipen-allergic-reaction | What is the brand name of the portable, automated device used to deliver a life-saving dose of epinephrine during a severe allergic reaction? | EpiPen | Other brands of epinephrine auto-injectors, such as Auvi-Q and Jext, also fit the question. |
| viagra-original-target-condition | Viagra is famous for being a happy accident. What medical condition was Pfizer actually trying to treat when they discovered the drug's lucrative side effect? | High blood pressure | Sildenafil was investigated for both hypertension and angina, so both conditions fit and are already accepted. |
| abo-blood-types-count | How many blood types are there in humans? | Four | Four counts ABO types alone; eight is also correct when Rh-positive and Rh-negative types are distinguished. |
| radiation-measurement-unit | What is the standard unit of measurement for radiation exposure? | Roentgen | The roentgen is a traditional exposure unit, but coulombs per kilogram (C/kg) is the SI unit and also correct. |
| pacemaker-function | What medical device is implanted to regulate a patient's heartbeat? | Pacemaker | An implantable cardioverter-defibrillator also regulates abnormal heartbeats. |
| mammogram-screening-test | What medical screening test is used to detect breast cancer? | Mammogram | Breast MRI is also used to screen for breast cancer, particularly in high-risk patients. |
| earths-outermost-layer | What is the outermost layer of Earth called? | Crust | The crust is Earth's outermost solid layer, but the atmosphere also fits the unrestricted wording. |
| which-subatomic-particle-possesses-a-negative-electrical-charge | Which subatomic particle possesses a negative electrical charge? | Electron | Other subatomic particles, including muons and tau particles, also have negative electrical charge. |
| which-venomous-spider-is-identifiable-by-a-red-hourglass-shape-on-its-underside | Which venomous spider is identifiable by a red hourglass shape on its underside? | Black Widow | Brown widow spiders can also have a red hourglass marking on their underside. |
| what-is-the-name-of-the-supercontinent-that-existed-on-earth-millions-of-years-ago-before-breaking-apart-into-the-continents-we-know-today | What is the name of the ancient supercontinent that eventually broke apart to form the continents we know today? | Pangea | Earlier supercontinents such as Rodinia also eventually broke apart into the continents we know today. |
| nfl-perfect-season-team | Which is the only NFL team to complete an entire season undefeated? | 1972 Dolphins | Earlier teams also finished undefeated with ties, including the 1922 and 1923 Canton Bulldogs; Miami alone completed a perfect season including the playoffs. |
| tennis-golden-slam-winner | Who is the only tennis player to achieve a 'Golden Slam' (all 4 majors + Olympic Gold) in a single year? | Steffi Graf | Wheelchair players Diede de Groot and Dylan Alcott also achieved calendar-year Golden Slams in 2021. |
| nfl-team-most-super-bowl-losses | Which team is tied for the most Super Bowl losses in NFL history (5)? | Denver Broncos | The New England Patriots have also lost five Super Bowls. |
| nfl-team-with-most-super-bowls | Which NFL team has won the most Super Bowls? | New England Patriots | The Pittsburgh Steelers are tied with the Patriots at six Super Bowl wins. |
| nba-chicago | Name the professional basketball team from Chicago. | Bulls | The WNBA's Chicago Sky are also a professional basketball team from Chicago. |
| nhl-boston | Name the professional hockey team from Boston. | Bruins | The PWHL's Boston Fleet are also a professional hockey team representing Boston. |
| nba-los-angeles | Name the professional basketball team from Los Angeles that is not named the 'Lakers.' | Clippers | The Los Angeles Sparks also satisfy the question. |
| nhl-chicago | Name the professional hockey team from Chicago. | Blackhawks | The AHL's Chicago Wolves are also a professional hockey team representing Chicago. |
| nba-golden-state | Name the professional basketball team from the San Francisco Bay Area. | Golden State Warriors | The WNBA's Golden State Valkyries are also a professional basketball team from the San Francisco Bay Area. |
| nhl-ottawa | Name the professional hockey team from Ottawa. | Senators | The Ottawa Charge are also a professional hockey team from Ottawa. |
| nba-minnesota | Name the professional basketball team from Minnesota. | Timberwolves | The Minnesota Lynx are also a professional basketball team from Minnesota. |
| nfl-arizona | Name the professional football team from Arizona. | Cardinals | The Arizona Rattlers are also a professional football team from Arizona. |
| nhl-calgary | Name the professional hockey team from Calgary. | Flames | The Calgary Wranglers are also a professional hockey team from Calgary. |
| nba-portland | Name the professional basketball team from Portland. | Trail Blazers | The Portland Fire are also a professional basketball team from Portland. |
| nhl-montreal | Name the professional hockey team from Montreal. | Canadiens | The Montreal Victoire are also a professional hockey team from Montreal. |
| nhl-toronto | Name the professional hockey team from Toronto. | Maple Leafs | The Toronto Marlies and Toronto Sceptres are also professional hockey teams from Toronto. |
| nhl-vancouver | Name the professional hockey team from Vancouver. | Canucks | The Vancouver Goldeneyes are also a professional hockey team representing Vancouver. |
| nhl-colorado | Name the professional hockey team from Colorado. | Avalanche | The Colorado Eagles are also a professional hockey team in Colorado. |
| nba-phoenix | Name the professional basketball team from Phoenix. | Suns | The Phoenix Mercury are also a professional basketball team from Phoenix. |
| nba-indiana | Name the professional basketball team from Indiana. | Pacers | The Indiana Fever are also a professional basketball team from Indiana. |
| nba-utah | Name the professional basketball team from Utah. | Jazz | The Salt Lake City Stars are also a professional basketball team from Utah. |
| nfl-jacksonville | Name the professional football team from Jacksonville. | Jaguars | The Jacksonville Sharks are also a professional football team from Jacksonville. |
| nfl-carolina | Name the professional football team from Carolina. | Panthers | The Carolina Cobras are also a professional football team from Carolina. |
| what-is-the-name-of-the-traditional-japanese-martial-art-that-focuses-on-throws-joint-locks-and-pins | Name the traditional Japanese martial art that emphasizes throws, joint locks, and pins.? | Judo | Jujutsu and aikido also emphasize throws, joint locks, and pins. |
| in-which-sport-is-a-shuttlecock-used | What sport uses a shuttlecock? | Badminton | Crossminton also uses a shuttlecock. |
| which-nfl-team-holds-the-record-for-the-most-super-bowl-victories | Which NFL team holds the record for the most Super Bowl victories? | New England Patriots | The Pittsburgh Steelers are tied with the New England Patriots at six Super Bowl victories each. |
| which-martial-art-originated-in-korea-and-emphasizes-kicks | Which martial art originated in Korea and emphasizes kicks? | Taekwondo | Tang Soo Do and Taekkyeon also originated in Korea and emphasize kicks. |
| rick-flair-wooo-catchphrase | What famous catchphrase is wrestling legend Ric Flair known for? | Wooo! | Flair is also known for the catchphrase 'To be the man, you gotta beat the man.' |
| dwayne-johnson-wrestling-name | Before becoming a Hollywood star, what was Dwayne Johnson's WWF wrestling name? | The Rock | Johnson also wrestled in the WWF as Rocky Maivia before becoming a Hollywood star. |
| nfl-false-start-vs-offsides | In American football, which penalty occurs when a player crosses the line of scrimmage before the snap? | Offsides | Depending on contact and the offense's reaction, crossing before the snap can also produce encroachment or a neutral zone infraction. |
| baseball-infield-fly-rule | In baseball, what is the rule called that prevents a fielder from intentionally dropping a fly ball with runners on base? | Infield fly rule | The separate intentional-drop rule also prevents deliberate drops with runners on base. |
| super-bowl-most-wins-team | Which NFL team holds the record for the most Super Bowl wins? | New England Patriots | The Pittsburgh Steelers and New England Patriots share the record with six Super Bowl wins each. |
| in-soccer-what-is-awarded-if-a-player-commits-a-foul-inside-their-own-penalty-area | In soccer, what is awarded if a player commits a foul inside their own penalty area? | Penalty kick | An indirect-free-kick offense inside the penalty area results in an indirect free kick, not a penalty kick. |
| in-volleyball-what-is-the-maximum-number-of-times-a-team-can-hit-the-ball-before-it-must-cross-the-net | In volleyball, what is the maximum number of times a team can hit the ball before it must cross the net? | 3 | Counting a block contact, an indoor volleyball team can touch the ball four times before returning it. |
| in-which-sport-would-you-commonly-find-terms-like-love-deuce-and-advantage | In which sport would you commonly find terms like 'love', 'deuce', and 'advantage'? | Tennis | Badminton also commonly uses love, deuce, and advantage. |
| what-is-the-name-of-the-professional-basketball-league-in-the-united-states-and-canada | What is the name of the professional basketball league in the United States and Canada? | NBA | The NBA G League is also a professional basketball league with teams in the United States and Canada. |
| nfl-team-most-super-bowls-6-wins | What NFL team is tied for the most Super Bowl titles with 6 wins? | New England Patriots | The Pittsburgh Steelers are also tied for the most Super Bowl titles with six wins. |
| mlb-single-season-strikeout-record-batter | Which MLB player holds the record for most strikeouts in a single season? | Mark Reynolds | Reynolds holds the batting record, but pitcher Matt Kilroy holds the overall single-season pitching strikeout record with 513. |
| grand-slam-tennis-most-titles | Which tennis player has won the most Grand Slam singles titles (24)? | Novak Djokovic | Margaret Court also won 24 Grand Slam singles titles. |
| world-cup-most-goals-tournament-record-number | What is the record for the most goals scored in a single World Cup tournament? | 13 | Thirteen is the individual men's record; the tournament-wide record is 172 goals, scored in 2022. |
| how-many-sets-must-a-male-player-win-to-claim-a-grand-slam-tennis-match | How many sets must a male player win to claim a Grand Slam tennis match? | 3 | Three sets are required in men's singles, but men's doubles matches at Grand Slams now require two. |
| how-many-squares-are-there-on-a-standard-chessboard | How many squares are there on a standard chessboard? | 64 | There are 64 individual cells, but 204 squares if all sizes are counted. |
| in-which-team-sport-must-a-team-win-a-set-by-at-least-two-points | In which team sport must a team win a set by at least two points? | Volleyball | Table tennis, which also has team competitions, likewise requires a two-point margin to win a set. |
| what-is-the-only-city-to-have-hosted-the-summer-olympics-three-times | What is the only city to have hosted the Summer Olympics three times? | London | London is no longer the only such city: Paris hosted its third Summer Olympics in 2024. |
| which-racket-sport-uses-scoring-terms-such-as-love-deuce-and-advantage | Which racket sport uses scoring terms such as 'love', 'deuce', and 'advantage'? | Tennis | Padel and real tennis also use love, deuce, and advantage. |
| who-is-the-only-golfer-to-have-won-all-four-major-championships-at-least-twice | Who is the only golfer to have won all four major championships at least twice? | Jack Nicklaus | Nicklaus is not the only one: Tiger Woods, Ben Hogan, and Gary Player have also won each major at least twice. |
| which-sport-uses-the-term-birdie | Which sport commonly uses the term 'birdie'? | Golf | Badminton also commonly uses 'birdie' as a name for the shuttlecock. |
| olympics-frequency-years | The Olympics are held every how many years? | Four years | Each Summer or Winter edition occurs every four years, but Olympic Games alternate every two years. |
| first-boxer-defeat-muhammad-ali | Which boxer was the first to defeat Muhammad Ali? | Joe Frazier | Frazier was his first professional conqueror, but Ronnie O'Keefe defeated him earlier as an amateur. |
| tennis-love-score | In what game is 'love' a score? | Tennis | Badminton, squash and table tennis also use 'love' for a score of zero. |
| first-womens-world-cup-winner | Which country won the first women's World Cup? | The United States | The sport is unspecified; England won the first Women's Cricket World Cup. |
| schitts-creek-motel | Purchased by Johnny Rose as a joke, what is the name of the run-down roadside lodging where the Rose family is forced to live in Schitt's Creek? | Rosebud Motel | It was originally called the Schitt's Creek Motel; Johnny purchased the town as a joke, not the motel. |
| i-love-lucy-ethel-mertz-middle-name | On I Love Lucy, while Fred Mertz's middle name is Hobart, what is his wife Ethel's middle name, which is used to mock her in a few episodes? | Roberta | Ethel's middle name is also given as Louise in the series. |
| family-guy-news-anchors-tom-tricia | On Family Guy, the local Quahog Channel 5 news broadcasts are anchored by a slick, condescending man named Tom Tucker and his intense investigative co-anchor. What is her name? | Tricia Takanawa | Tricia Takanawa is a reporter, not Tucker's co-anchor; Diane Simmons and later Joyce Kinney occupy that role. |
| i-love-lucy-ricky-ricardo-nightclub | On I Love Lucy, Ricky Ricardo works as a prominent orchestra leader and entertainer at which famous fictional New York City nightclub? | Tropicana | Ricky also leads the orchestra at Club Babalu, the Tropicana's later name. |
| seinfeld-art-vandelay-profession | On Seinfeld, George Costanza frequently uses the fake alias 'Art Vandelay' when lying to employers or women, famously claiming Vandelay works as what type of professional? | Architect | Both architect and importer-exporter are professions attributed to Art Vandelay, as the key already allows. |
| sopranos-tony-boat-name | On The Sopranos, what is the multi-word name of Tony Soprano's beloved personal yacht where he frequently relaxes and holds private conversations? | The Stugots | Tony owns two successive yachts, Stugots and Stugots II, both of which fit and are already accepted. |
| late-night-jay-leno-tonight-show-garage-hobby | Aside from his decades hosting The Tonight Show, Jay Leno is world-famous for his massive collection of what? | Cars | Both cars and motorcycles correctly answer the question, though they are distinct collections. |
| which-hbo-series-features-dragons-and-warring-noble-houses-vying-for-the-iron-throne | Name the HBO series known for its dragons and warring noble houses vying for the Iron Throne.? | Game of Thrones | House of the Dragon also features dragons and noble houses vying for the Iron Throne. |
| kardashian-jenner-family-reality-series | What is the name of the reality TV series that follows the Kardashian-Jenner family? | Keeping Up with the Kardashians | The Kardashians is another reality series following the Kardashian-Jenner family. |
| big-brother-us-original-format | In the US version of Big Brother, what is the maximum number of houseguests that typically start a regular season? | 16 | Sixteen is typical, but 17 houseguests have participated in regular seasons, making 'maximum' misleading. |
| big-brother-head-of-household | In Big Brother, what is the name of the weekly competition that grants a player power over nominations? | Head of Household | The Power of Veto competition also grants power over nominations by allowing a nomination to be removed. |
| digital-tv-transition-year-us | In what year did the United States officially complete the transition from analog to digital television broadcasting? | 2009 | Full-power stations transitioned in 2009, but low-power television's digital transition was completed in 2021. |
| star-trek-interracial-kiss-first-show-name | What show made history by airing the first interracial kiss on American television? | Star Trek | Star Trek's kiss was not the first; earlier examples include Movin' with Nancy (1967), and the answer depends on how interracial is defined. |
| cable-tv-inventor-pennsylvania | In what state was the first community antenna television system, the precursor to cable TV, invented in 1948? | Pennsylvania | Oregon also qualifies through Ed Parsons's independently developed 1948 community antenna system. |
| nielsen-ratings-introduced-year | What is the name for the ratings system that measures television audiences? | Nielsen ratings | The question does not specify a country or provider, so BARB's television audience ratings also fit. |
| quiz-show-scandals-1950s-show-name | What famously rigged 1950s quiz show led to a major scandal that changed television game show regulations? | Twenty-One | The $64,000 Question and Dotto were also implicated in the 1950s quiz-show scandals that prompted regulation. |

## Stored answer may be wrong (307)

Your call: fix the key in the JSON, or tell the agent to.

| Question | Text | Official answer | AI | Why |
|---|---|---|---|---|
| quote-oscar-wilde-themselves | Which Irish playwright famously advised readers, 'Be yourself; everyone else is already taken'? | Oscar Wilde | wrong | This quotation is widely attributed to Wilde, but there is no reliable evidence he said or wrote it; its origin is unknown. |
| title-self-portrait-van-gogh | What artist painted this 1887 self portrait? | Vincent van Gogh | unsure | The unseen portrait cannot be verified as Van Gogh's from its date alone. |
| artist-self-portrait-van-gogh | Which artist painted this famous Self-Portrait from 1889? | Vincent van Gogh | unsure | The unseen portrait cannot be verified as Van Gogh's from its date alone. |
| first-full-length-animated-feature | What was the first full-length animated feature film based on a fairy tale? | Snow White and the Seven Dwarfs | wrong | The Adventures of Prince Achmed (1926), based on Arabian Nights tales, predates Snow White (1937). |
| mary-poppins-nanny-umbrella | Which 1964 novel features a nanny who flies with an umbrella and makes medicine taste like cherries? | Mary Poppins | wrong | Mary Poppins is a 1934 novel; 1964 is the year of its film adaptation. |
| james-joyce-ulysses-nearly-blind | What Nobel Prize-winning Irish writer was nearly blind while writing Ulysses? | James Joyce | wrong | James Joyce wrote Ulysses with severe eyesight problems but never won a Nobel Prize. |
| jane-austen-burned-letters | What author famously destroyed many of her letters and asked her sister to burn her unpublished work after her death? | Jane Austen | wrong | Cassandra Austen destroyed many of Jane's letters; Jane is not known to have requested the burning of her unpublished work. |
| toni-morrison-nobel-literature | Who was the first African woman to win the Nobel Prize in Literature? | Toni Morrison | wrong | Nadine Gordimer was the first African woman to win; Toni Morrison was the first Black woman and was American. |
| franz-kafka-the-trial | What writer fled the Nazis, escaped to America, and wrote 3 novels: The Trial (1925), The Castle (1926), and Amerika (1927), all published by his friend after his death? | Franz Kafka | wrong | Kafka wrote those novels but died in 1924, never fled the Nazis, and never escaped to America. |
| bob-dylan-nobel-prize-literature | Who is the only author to win the Nobel Prize in Literature for a work that includes song lyrics? | Bob Dylan | wrong | Dylan's prize recognized his body of work, not a specific work, and fellow laureate Rabindranath Tagore also wrote song lyrics. |
| leo-tolstoy-exiled-siberia | What Russian author was exiled to Siberia for revolutionary activities before writing Anna Karenina? | Leo Tolstoy | wrong | Tolstoy wrote Anna Karenina but was not exiled to Siberia; that biographical detail belongs to Dostoevsky. |
| salman-rushdie-satanic-verses | What Pakistani author wrote the novel 'The Satanic Verses' which sparked global protests and a fatwa calling for his death? | Salman Rushdie | wrong | Salman Rushdie wrote the novel, but he is an Indian-born British-American author, not Pakistani. |
| in-september-2026-amazon-added-shopping-alerts-to-which-assistant-also-the-voice-of-echo | In September 2026, Amazon added shopping alerts to which assistant, also the voice of Echo speakers? | Alexa | unsure | Alexa fits the description, but I cannot verify the claimed September 2026 shopping-alert announcement. |
| in-june-2026-spacex-made-its-stock-market-debut-under-which-billionaire-founder | In June 2026, SpaceX made its stock-market debut under which billionaire founder? | Elon Musk | unsure | Elon Musk is the founder intended, but I cannot verify the claimed June 2026 SpaceX stock-market debut. |
| in-april-2026-reed-hastings-announced-his-board-exit-from-what-streaming-giant-that-began | In April 2026, Reed Hastings announced his board exit from what streaming giant that began by mailing DVDs? | Netflix | unsure | Netflix fits the description, but I cannot verify the claimed April 2026 board-exit announcement. |
| in-march-2026-which-company-introduced-the-599-macbook-neo-laptop | In March 2026, which company introduced the $599 MacBook Neo laptop? | Apple | unsure | Apple is the intended company, but I cannot verify the claimed MacBook Neo launch or price. |
| in-january-2026-which-toy-company-unveiled-a-smart-brick-that-adds-lights-and-sounds-to | In January 2026, which toy company unveiled a Smart Brick that adds lights and sounds to its plastic building sets? | Lego | unsure | Lego is the intended company, but I cannot verify the claimed January 2026 Smart Brick unveiling. |
| in-july-2026-which-country-beat-argentina-10-to-win-the-mens-soccer-world-cup | In July 2026, which country beat Argentina 1–0 to win the men's soccer World Cup? | Spain | unsure | I cannot verify the claimed 2026 World Cup final result naming Spain as the winner. |
| in-october-2026-which-company-behind-mario-released-switch-sports-resort-for-its-newest | In October 2026, which company behind Mario released Switch Sports Resort for its newest console? | Nintendo | unsure | Nintendo owns Mario, but I cannot verify the claimed October 2026 release of Switch Sports Resort. |
| deepest-point-in-oceans | What is the name of the deepest point in the world's oceans? | Mariana Trench | wrong | The deepest point is Challenger Deep, which lies within the Mariana Trench. |
| largest-city-by-population | Which city is currently considered the most populous metropolitan area in the world? | Tokyo | unsure | Rankings depend on metropolitan boundaries and date; Tokyo traditionally leads, while newer urban-area rankings put Jakarta first. |
| country-with-most-volcanoes | Which country has the highest number of active volcanoes? | Indonesia | wrong | The United States generally ranks first by Holocene-active volcano counts, while Indonesia leads under some narrower definitions of active. |
| atlantic-end-panama-canal | Which ocean terminal of the Panama Canal sits further west: the Atlantic side or the Pacific side? | Atlantic | wrong | The Pacific terminal is farther west than the Atlantic terminal. |
| closest-foreign-capital-to-us | What is the closest foreign capital city to the contiguous United States? | Nassau | wrong | Ottawa is closer to the contiguous United States than Nassau is. |
| geography-map-texas | Which U.S. state is shown highlighted on this map? | Texas | unsure | The map is unavailable, so Texas cannot be verified. |
| geography-map-florida | Which U.S. state is shown highlighted on this map? | Florida | unsure | The map is unavailable, so Florida cannot be verified. |
| geography-map-california | Which U.S. state is shown highlighted on this map? | California | unsure | The map is unavailable, so California cannot be verified. |
| geography-map-alaska | Which U.S. state is shown highlighted on this map? | Alaska | unsure | The map is unavailable, so Alaska cannot be verified. |
| geography-map-france | Which country is shown highlighted on this map? | France | unsure | The map is unavailable, so France cannot be verified. |
| geography-map-brazil | Which country is shown highlighted on this map? | Brazil | unsure | The map is unavailable, so Brazil cannot be verified. |
| geography-map-australia | Which country is shown highlighted on this map? | Australia | unsure | The map is unavailable, so Australia cannot be verified. |
| geography-map-japan | Which country is shown highlighted on this map? | Japan | unsure | The map is unavailable, so Japan cannot be verified. |
| geography-map-new-york | Which U.S. state is shown highlighted on this map? | New York | unsure | The map is unavailable, so New York cannot be verified. |
| geography-map-ohio | Which U.S. state is shown highlighted on this map? | Ohio | unsure | The map is unavailable, so Ohio cannot be verified. |
| geography-map-michigan | Which U.S. state is shown highlighted on this map? | Michigan | unsure | The map is unavailable, so Michigan cannot be verified. |
| geography-map-illinois | Which U.S. state is shown highlighted on this map? | Illinois | unsure | The map is unavailable, so Illinois cannot be verified. |
| geography-map-pennsylvania | Which U.S. state is shown highlighted on this map? | Pennsylvania | unsure | The map is unavailable, so Pennsylvania cannot be verified. |
| geography-map-colorado | Which U.S. state is shown highlighted on this map? | Colorado | unsure | The map is unavailable, so Colorado cannot be verified. |
| geography-map-washington | Which U.S. state is shown highlighted on this map? | Washington | unsure | The map is unavailable, so Washington cannot be verified. |
| geography-map-arizona | Which U.S. state is shown highlighted on this map? | Arizona | unsure | The map is unavailable, so Arizona cannot be verified. |
| geography-map-georgia | Which U.S. state is shown highlighted on this map? | Georgia | unsure | The map is unavailable, so Georgia cannot be verified. |
| geography-map-north-carolina | Which U.S. state is shown highlighted on this map? | North Carolina | unsure | The map is unavailable, so North Carolina cannot be verified. |
| geography-map-tennessee | Which U.S. state is shown highlighted on this map? | Tennessee | unsure | The map is unavailable, so Tennessee cannot be verified. |
| geography-map-minnesota | Which U.S. state is shown highlighted on this map? | Minnesota | unsure | The map is unavailable, so Minnesota cannot be verified. |
| geography-map-nevada | Which U.S. state is shown highlighted on this map? | Nevada | unsure | The map is unavailable, so Nevada cannot be verified. |
| geography-map-canada | Which country is shown highlighted on this map? | Canada | unsure | The map is unavailable, so Canada cannot be verified. |
| geography-map-germany | Which country is shown highlighted on this map? | Germany | unsure | The map is unavailable, so Germany cannot be verified. |
| geography-map-italy | Which country is shown highlighted on this map? | Italy | unsure | The map is unavailable, so Italy cannot be verified. |
| geography-map-spain | Which country is shown highlighted on this map? | Spain | unsure | The map is unavailable, so Spain cannot be verified. |
| geography-map-united-kingdom | Which country is shown highlighted on this map? | United Kingdom | unsure | The map is unavailable; England and Great Britain are not equivalent to the United Kingdom. |
| geography-map-china | Which country is shown highlighted on this map? | China | unsure | The map is unavailable, so China cannot be verified. |
| geography-map-india | Which country is shown highlighted on this map? | India | unsure | The map is unavailable, so India cannot be verified. |
| geography-map-russia | Which country is shown highlighted on this map? | Russia | unsure | The map is unavailable, so Russia cannot be verified. |
| geography-map-argentina | Which country is shown highlighted on this map? | Argentina | unsure | The map is unavailable, so Argentina cannot be verified. |
| geography-map-south-africa | Which country is shown highlighted on this map? | South Africa | unsure | Cannot verify the highlighted country without the map. |
| geography-map-egypt | Which country is shown here? | Egypt | unsure | Cannot verify the country without the picture. |
| geography-map-nigeria | Which country is shown highlighted on this map? | Nigeria | unsure | Cannot verify the highlighted country without the map. |
| geography-map-south-korea | Which country is shown highlighted on this map? | South Korea | unsure | Cannot verify the highlighted country without the map. |
| geography-map-sweden | Which country is shown highlighted on this map? | Sweden | unsure | Cannot verify the highlighted country without the map. |
| geography-map-norway | Which country is shown highlighted on this map? | Norway | unsure | Cannot verify the highlighted country without the map. |
| geography-map-poland | Which country is shown highlighted on this map? | Poland | unsure | Cannot verify the highlighted country without the map. |
| geography-map-ukraine | Which country is shown highlighted on this map? | Ukraine | unsure | Cannot verify the highlighted country without the map. |
| geography-map-turkey | Which country is shown highlighted on this map? | Turkey | unsure | Cannot verify the highlighted country without the map. |
| geography-map-indonesia | Which country is shown highlighted on this map? | Indonesia | unsure | Cannot verify the highlighted country without the map. |
| geography-map-new-zealand | Which country is shown highlighted on this map? | New Zealand | unsure | Cannot verify the highlighted country without the map. |
| geography-map-alabama | Which U.S. state is shown highlighted on this map? | Alabama | unsure | Cannot verify the highlighted state without the map. |
| geography-map-arkansas | Which U.S. state is shown highlighted on this map? | Arkansas | unsure | Cannot verify the highlighted state without the map. |
| geography-map-connecticut | Which U.S. state is shown highlighted on this map? | Connecticut | unsure | Cannot verify the highlighted state without the map. |
| geography-map-delaware | Which U.S. state is shown highlighted on this map? | Delaware | unsure | Cannot verify the highlighted state without the map. |
| geography-map-hawaii | Which U.S. state is shown highlighted on this map? | Hawaii | unsure | Cannot verify the highlighted state without the map. |
| geography-map-idaho | Which U.S. state is shown highlighted on this map? | Idaho | unsure | Cannot verify the highlighted state without the map. |
| geography-map-indiana | Which U.S. state is shown highlighted on this map? | Indiana | unsure | Cannot verify the highlighted state without the map. |
| geography-map-iowa | Which U.S. state is shown highlighted on this map? | Iowa | unsure | Cannot verify the highlighted state without the map. |
| geography-map-kansas | Which U.S. state is shown highlighted on this map? | Kansas | unsure | Cannot verify the highlighted state without the map. |
| geography-map-kentucky | Which U.S. state is shown highlighted on this map? | Kentucky | unsure | Cannot verify Kentucky without seeing the map. |
| geography-map-louisiana | Which U.S. state is shown highlighted on this map? | Louisiana | unsure | Cannot verify Louisiana without seeing the map. |
| geography-map-maine | Which U.S. state is shown highlighted on this map? | Maine | unsure | Cannot verify Maine without seeing the map. |
| geography-map-maryland | Which U.S. state is shown highlighted on this map? | Maryland | unsure | Cannot verify Maryland without seeing the map. |
| geography-map-massachusetts | Which U.S. state is shown highlighted on this map? | Massachusetts | unsure | Cannot verify Massachusetts without seeing the map. |
| geography-map-mississippi | Which U.S. state is shown highlighted on this map? | Mississippi | unsure | Cannot verify Mississippi without seeing the map. |
| geography-map-missouri | Which U.S. state is shown highlighted on this map? | Missouri | unsure | Cannot verify Missouri without seeing the map. |
| geography-map-montana | Which U.S. state is shown highlighted on this map? | Montana | unsure | Cannot verify Montana without seeing the map. |
| geography-map-nebraska | Which U.S. state is shown highlighted on this map? | Nebraska | unsure | Cannot verify Nebraska without seeing the map. |
| geography-map-new-hampshire | Which U.S. state is shown highlighted on this map? | New Hampshire | unsure | Cannot verify New Hampshire without seeing the map. |
| geography-map-new-jersey | Which U.S. state is shown highlighted on this map? | New Jersey | unsure | Cannot verify New Jersey without seeing the map. |
| geography-map-new-mexico | Which U.S. state is shown highlighted on this map? | New Mexico | unsure | Cannot verify New Mexico without seeing the map. |
| geography-map-north-dakota | Which U.S. state is shown highlighted on this map? | North Dakota | unsure | Cannot verify North Dakota without seeing the map. |
| geography-map-oklahoma | Which U.S. state is shown highlighted on this map? | Oklahoma | unsure | Cannot verify Oklahoma without seeing the map. |
| geography-map-oregon | Which U.S. state is shown highlighted on this map? | Oregon | unsure | Cannot verify Oregon without seeing the map. |
| geography-map-rhode-island | Which U.S. state is shown highlighted on this map? | Rhode Island | unsure | Cannot verify Rhode Island without seeing the map. |
| geography-map-south-carolina | Which U.S. state is shown highlighted on this map? | South Carolina | unsure | Cannot verify South Carolina without seeing the map. |
| geography-map-south-dakota | Which U.S. state is shown highlighted on this map? | South Dakota | unsure | Cannot verify South Dakota without seeing the map. |
| geography-map-utah | Which U.S. state is shown highlighted on this map? | Utah | unsure | Cannot verify Utah without seeing the map. |
| geography-map-vermont | Which U.S. state is shown highlighted on this map? | Vermont | unsure | Cannot verify Vermont without seeing the map. |
| geography-map-virginia | Which U.S. state is shown highlighted on this map? | Virginia | unsure | Cannot verify Virginia without seeing the map. |
| geography-map-west-virginia | Which U.S. state is shown highlighted on this map? | West Virginia | unsure | Cannot verify West Virginia without seeing the map. |
| geography-map-wisconsin | Which U.S. state is shown highlighted on this map? | Wisconsin | unsure | Cannot verify Wisconsin without seeing the map. |
| geography-map-wyoming | Which U.S. state is shown highlighted on this map? | Wyoming | unsure | Cannot verify Wyoming without seeing the map. |
| geography-map-albania | Which country is shown highlighted on this map? | Albania | unsure | Cannot verify Albania without seeing the map. |
| geography-map-austria | Which country is shown highlighted on this map? | Austria | unsure | Cannot verify Austria without seeing the map. |
| geography-map-belarus | Which country is shown highlighted on this map? | Belarus | unsure | Cannot verify Belarus without seeing the map. |
| geography-map-belgium | Which country is shown highlighted on this map? | Belgium | unsure | Cannot verify Belgium without seeing the map. |
| geography-map-bosnia-and-herzegovina | Which country is shown highlighted on this map? | Bosnia and Herzegovina | unsure | Cannot verify Bosnia and Herzegovina without seeing the map. |
| geography-map-bulgaria | Which country is shown highlighted on this map? | Bulgaria | unsure | Cannot verify Bulgaria without seeing the map. |
| geography-map-croatia | Which country is shown highlighted on this map? | Croatia | unsure | Cannot verify Croatia without seeing the map. |
| geography-map-czech-republic | Which country is shown highlighted on this map? | Czech Republic | unsure | Cannot verify the Czech Republic without seeing the map. |
| geography-map-denmark | Which country is shown highlighted on this map? | Denmark | unsure | Cannot verify Denmark without seeing the map. |
| geography-map-estonia | Which country is shown highlighted on this map? | Estonia | unsure | Cannot verify Estonia without seeing the map. |
| geography-map-finland | Which country is shown highlighted on this map? | Finland | unsure | Cannot verify Finland without seeing the map. |
| geography-map-greece | Which country is shown highlighted on this map? | Greece | unsure | Cannot verify Greece without seeing the map. |
| geography-map-hungary | Which country is shown highlighted on this map? | Hungary | unsure | Cannot verify Hungary without seeing the map. |
| geography-map-ireland | Which country is shown highlighted on this map? | Ireland | unsure | Cannot verify Ireland without seeing the map. |
| geography-map-latvia | Which country is shown highlighted on this map? | Latvia | unsure | Cannot verify Latvia without seeing the map. |
| geography-map-lithuania | Which country is shown highlighted on this map? | Lithuania | unsure | Cannot verify Lithuania without seeing the map. |
| geography-map-luxembourg | Which country is shown highlighted on this map? | Luxembourg | unsure | Cannot verify Luxembourg without seeing the highlighted map. |
| geography-map-montenegro | Which country is shown highlighted on this map? | Montenegro | unsure | Cannot verify Montenegro without seeing the highlighted map. |
| geography-map-netherlands | Which country is shown highlighted on this map? | Netherlands | unsure | Cannot verify the Netherlands without seeing the highlighted map. |
| geography-map-north-macedonia | Which country is shown highlighted on this map? | North Macedonia | unsure | Cannot verify North Macedonia without seeing the highlighted map. |
| geography-map-portugal | Which country is shown highlighted on this map? | Portugal | unsure | Cannot verify Portugal without seeing the highlighted map. |
| geography-map-romania | Which country is shown highlighted on this map? | Romania | unsure | Cannot verify Romania without seeing the highlighted map. |
| geography-map-serbia | Which country is shown highlighted on this map? | Serbia | unsure | Cannot verify Serbia without seeing the highlighted map. |
| geography-map-slovakia | Which country is shown highlighted on this map? | Slovakia | unsure | Cannot verify Slovakia without seeing the highlighted map. |
| geography-map-slovenia | Which country is shown highlighted on this map? | Slovenia | unsure | Cannot verify Slovenia without seeing the highlighted map. |
| geography-map-switzerland | Which country is shown highlighted on this map? | Switzerland | unsure | Cannot verify Switzerland without seeing the highlighted map. |
| geography-map-bolivia | Which country is shown highlighted on this map? | Bolivia | unsure | Cannot verify Bolivia without seeing the highlighted map. |
| geography-map-chile | Which country is shown highlighted on this map? | Chile | unsure | Cannot verify Chile without seeing the highlighted map. |
| geography-map-colombia | Which country is shown highlighted on this map? | Colombia | unsure | Cannot verify Colombia without seeing the highlighted map. |
| geography-map-costa-rica | Which country is shown highlighted on this map? | Costa Rica | unsure | Cannot verify Costa Rica without seeing the highlighted map. |
| geography-map-cuba | Which country is shown highlighted on this map? | Cuba | unsure | Cannot verify Cuba without seeing the highlighted map. |
| geography-map-dominican-republic | Which country is shown highlighted on this map? | Dominican Republic | unsure | Cannot verify the Dominican Republic without seeing the highlighted map. |
| geography-map-ecuador | Which country is shown highlighted on this map? | Ecuador | unsure | Cannot verify Ecuador without seeing the highlighted map. |
| geography-map-el-salvador | Which country is shown highlighted on this map? | El Salvador | unsure | Cannot verify El Salvador without seeing the highlighted map. |
| geography-map-guatemala | Which country is shown highlighted on this map? | Guatemala | unsure | Cannot verify Guatemala without seeing the highlighted map. |
| geography-map-haiti | Which country is shown highlighted on this map? | Haiti | unsure | Cannot verify Haiti without seeing the highlighted map. |
| geography-map-honduras | Which country is shown highlighted on this map? | Honduras | unsure | Cannot verify Honduras without seeing the map. |
| geography-map-jamaica | Which country is shown highlighted on this map? | Jamaica | unsure | Cannot verify Jamaica without seeing the map. |
| geography-map-nicaragua | Which country is shown highlighted on this map? | Nicaragua | unsure | Cannot verify Nicaragua without seeing the map. |
| geography-map-panama | Which country is shown highlighted on this map? | Panama | unsure | Cannot verify Panama without seeing the map. |
| geography-map-paraguay | Which country is shown highlighted on this map? | Paraguay | unsure | Cannot verify Paraguay without seeing the map. |
| geography-map-peru | Which country is shown highlighted on this map? | Peru | unsure | Cannot verify Peru without seeing the map. |
| geography-map-uruguay | Which country is shown highlighted on this map? | Uruguay | unsure | Cannot verify Uruguay without seeing the map. |
| geography-map-venezuela | Which country is shown highlighted on this map? | Venezuela | unsure | Cannot verify Venezuela without seeing the map. |
| geography-map-algeria | Which country is shown highlighted on this map? | Algeria | unsure | Cannot verify Algeria without seeing the map. |
| geography-map-angola | Which country is shown highlighted on this map? | Angola | unsure | Cannot verify Angola without seeing the map. |
| geography-map-cameroon | Which country is shown highlighted on this map? | Cameroon | unsure | Cannot verify Cameroon without seeing the map. |
| geography-map-dem-rep-of-the-congo | Which country is shown highlighted on this map? | Democratic Republic of the Congo | unsure | Cannot verify the Democratic Republic of the Congo without seeing the map. |
| geography-map-ethiopia | Which country is shown highlighted on this map? | Ethiopia | unsure | Cannot verify Ethiopia without seeing the map. |
| geography-map-ghana | Which country is shown highlighted on this map? | Ghana | unsure | Cannot verify Ghana without seeing the map. |
| geography-map-kenya | Which country is shown highlighted on this map? | Kenya | unsure | Cannot verify Kenya without seeing the map. |
| geography-map-libya | Which country is shown highlighted on this map? | Libya | unsure | Cannot verify Libya without seeing the map. |
| geography-map-madagascar | Which country is shown highlighted on this map? | Madagascar | unsure | Cannot verify Madagascar without seeing the map. |
| geography-map-mali | Which country is shown highlighted on this map? | Mali | unsure | Cannot verify Mali without seeing the map. |
| geography-map-morocco | Which country is shown highlighted on this map? | Morocco | unsure | Cannot verify Morocco without seeing the map. |
| geography-map-mozambique | Which country is shown highlighted on this map? | Mozambique | unsure | Cannot verify Mozambique without seeing the map. |
| geography-map-senegal | Which country is shown highlighted on this map? | Senegal | unsure | Cannot verify Senegal without seeing the map. |
| geography-map-somalia | Which country is shown highlighted on this map? | Somalia | unsure | Cannot verify Somalia without seeing the map. |
| geography-map-tanzania | Which country is shown highlighted on this map? | Tanzania | unsure | Cannot verify Tanzania without seeing the map. |
| geography-map-tunisia | Which country is shown highlighted on this map? | Tunisia | unsure | Cannot verify Tunisia without seeing the map. |
| geography-map-uganda | Which country is shown highlighted on this map? | Uganda | unsure | Cannot verify Uganda without seeing the map. |
| geography-map-zambia | Which country is shown highlighted on this map? | Zambia | unsure | Cannot verify Zambia without seeing the map. |
| geography-map-zimbabwe | Which country is shown highlighted on this map? | Zimbabwe | unsure | Cannot verify Zimbabwe without seeing the map. |
| geography-map-afghanistan | Which country is shown highlighted on this map? | Afghanistan | unsure | Cannot verify Afghanistan without seeing the map. |
| geography-map-azerbaijan | Which country is shown highlighted on this map? | Azerbaijan | unsure | Cannot verify Azerbaijan without seeing the map. |
| geography-map-bangladesh | Which country is shown highlighted on this map? | Bangladesh | unsure | Cannot verify Bangladesh without seeing the map. |
| geography-map-cambodia | Which country is shown highlighted on this map? | Cambodia | unsure | Cannot verify Cambodia without seeing the map. |
| geography-map-iran | Which country is shown highlighted on this map? | Iran | unsure | Cannot verify Iran without seeing the map. |
| geography-map-iraq | Which country is shown highlighted on this map? | Iraq | unsure | Cannot verify Iraq without seeing the map. |
| geography-map-jordan | Which country is shown highlighted on this map? | Jordan | unsure | Cannot verify Jordan without seeing the map. |
| geography-map-kazakhstan | Which country is shown highlighted on this map? | Kazakhstan | unsure | Cannot verify Kazakhstan without seeing the map. |
| geography-map-laos | Which country is shown highlighted on this map? | Laos | unsure | Cannot verify Laos without seeing the map. |
| geography-map-malaysia | Which country is shown highlighted on this map? | Malaysia | unsure | Cannot verify Malaysia without seeing the map. |
| geography-map-mongolia | Which country is shown highlighted on this map? | Mongolia | unsure | Cannot verify Mongolia without seeing the map. |
| geography-map-myanmar | Which country is shown highlighted on this map? | Myanmar | unsure | Cannot verify Myanmar without seeing the map. |
| geography-map-nepal | Which country is shown highlighted on this map? | Nepal | unsure | Cannot verify Nepal without seeing the map. |
| geography-map-pakistan | Which country is shown highlighted on this map? | Pakistan | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-philippines | Which country is shown highlighted on this map? | Philippines | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-saudi-arabia | Which country is shown highlighted on this map? | Saudi Arabia | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-sri-lanka | Which country is shown highlighted on this map? | Sri Lanka | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-syria | Which country is shown highlighted on this map? | Syria | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-taiwan | Which country is shown highlighted on this map? | Taiwan | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-thailand | Which country is shown highlighted on this map? | Thailand | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-united-arab-emirates | Which country is shown highlighted on this map? | United Arab Emirates | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-uzbekistan | Which country is shown highlighted on this map? | Uzbekistan | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-vietnam | Which country is shown highlighted on this map? | Vietnam | unsure | The highlighted country cannot be verified without seeing the map. |
| geography-map-yemen | Which country is shown highlighted on this map? | Yemen | unsure | The highlighted country cannot be verified without seeing the map. |
| landmark-photo-taj-mahal | What famous landmark is shown in this photo? | Taj Mahal | unsure | The photo is unavailable, so the Taj Mahal identification cannot be verified. |
| landmark-photo-colosseum | Name the ancient structure pictured here. | Colosseum | unsure | The photo is unavailable, so the Colosseum identification cannot be verified. |
| landmark-photo-machu-picchu | What ancient citadel is pictured here? | Machu Picchu | unsure | The photo is unavailable, so the Machu Picchu identification cannot be verified. |
| us-states-weird-caribou-jail | In which northern US state is it a long-standing (though rarely enforced) misdemeanor to push a live caribou out of an airplane? | Alaska | unsure | This appears to be a variant of an unsubstantiated Alaska airplane-and-moose law legend, rather than a verifiable caribou statute. |
| us-states-weird-milk-fight | Which midwestern state hosted a quirky historical event in 1993 where lawmakers legally designated milk as the official state beverage, only for the governor to sign the bill into law while drinking a glass of chocolate milk? | Wisconsin | wrong | The 1993 chocolate-milk signing involved Rhode Island Governor Bruce Sundlun, not Wisconsin, and Rhode Island is not midwestern. |
| highest-average-sexual-partners-country | What country's inhabitants have the highest average number of sexual partners over the course of their lives? | Turkey | unsure | Turkey tops a widely cited survey, but the claim needs a survey source and date to be verified. |
| most-snowfall-per-year-country | What country gets the most snowfall every year? | Japan | unsure | Japan is famous for exceptionally snowy cities, but the question provides no metric or source establishing the snowiest country overall. |
| largest-english-official-language-city | What is the largest city in the world with English listed as the official language? | Lagos | wrong | Delhi has English as an official language and a larger metropolitan population; city-boundary definitions also affect the ranking. |
| us-states-weird-island-ratio | While famous for its massive open plains and fields, which midwestern state oddly contains a point where you can stand on an island, in a lake, on an island, in a lake? | Minnesota | unsure | The question does not identify the nested islands and lakes, and I cannot verify the claimed Minnesota location. |
| us-states-weird-frog-jumping | Which western state features an official annual legislative recess specifically so lawmakers can attend a historic, county-fair frog jumping jubilee inspired by a Mark Twain short story? | California | unsure | California hosts the jubilee and a legislative frog-jumping contest, but an official annual recess to attend the county fair is unverified. |
| us-states-weird-flamingo-law | Which US state features a historic municipality where it was once technically illegal to let your pet flamingo wander into a local barber shop? | Florida | wrong | The commonly circulated flamingo-in-a-barbershop claim concerns Juneau, Alaska, not Florida, and its legal authenticity is doubtful. |
| us-states-weird-whale-blubber | Which coastal New England state features a historic law on the books stating that any whale found dead on the shore belongs technically to the governor, specifically for its blubber? | Massachusetts | unsure | The governor's ownership of beached whales is a circulated Massachusetts legal oddity, but the claimed law on the books is unverified. |
| us-states-weird-pickle-bounce | Which northeast state has a famous blue law stating that a pickle cannot legally be considered a pickle unless it can bounce when dropped from a height of one foot? | Connecticut | wrong | Connecticut's pickle-bouncing story came from a 1948 inspection test, not an actual blue law or a statutory one-foot requirement. |
| which-continent-is-entirely-in-the-northern-and-eastern-hemispheres | Which continent is entirely in the Northern and Eastern Hemispheres? | Europe | wrong | Europe extends into the Western Hemisphere; no continent lies entirely in both the Northern and Eastern Hemispheres. |
| which-is-the-only-continent-to-have-land-in-all-four-hemispheres | Which is the only continent to have land in all four hemispheres? | Africa | wrong | Africa is not unique: Asia also has land in all four hemispheres, including southern Indonesian islands and Russia east of the antimeridian. |
| which-sea-is-bordered-by-europe-to-the-north-africa-to-the-west-and-asia-to-the-east | Which sea is bordered by Europe to the north, Africa to the west, and Asia to the east? | Mediterranean Sea | wrong | Africa borders the Mediterranean to the south, not the west, so the stated geography is incorrect. |
| first-kfc-restaurant-utah | In WHICH US state was the first ever KFC restaurant? | Utah | wrong | Sanders's original restaurant was in Kentucky; Utah hosted the first KFC franchise. |
| which-country-is-home-to-the-most-volcanoes | Which country is home to the most volcanoes? | Indonesia | wrong | The United States generally leads in total volcanoes; rankings vary with the definition of active volcanoes. |
| bigger-land-area-germany-vs-japan | Which country is bigger by total land area: Germany or Japan? | Germany | wrong | Japan has more land area than Germany. |
| bigger-land-area-portugal-vs-ireland | Which country is bigger by total land area: Portugal or Ireland? | Ireland | wrong | Portugal is larger than Ireland. |
| larger-land-area-uk-vs-romania | Which country is larger by total land area: The United Kingdom or Romania? | Romania | wrong | The United Kingdom has more land area than Romania. |
| larger-land-area-france-vs-madagascar | Which country is larger by total land area: France or Madagascar? | Madagascar | wrong | France is larger when its overseas territories are included; Madagascar is larger than metropolitan France alone. |
| highest-plastic-surgeons-per-capita-state | What state has the highest number of plastic surgeons per capita? | Utah | unsure | The ranking needs a source and year; Florida is also reported as having the most plastic surgeons per capita. |
| from-which-country-do-croissants-originate | From which country do croissants originate? | Austria | wrong | The modern croissant originated in France; Austria is the origin of its precursor, the kipferl. |
| modern-country-most-roman-ruins | Outside of Italy, which modern country contains the most preserved Roman ruins? | Algeria | unsure | There is no established ranking or defined measure of preserved Roman ruins; Turkey and Tunisia are also plausible contenders. |
| quote-marilyn-monroe-imperfect | Which American actress and cultural icon famously said, 'Imperfection is beauty, madness is genius and it's better to be absolutely ridiculous than absolutely boring'? | Marilyn Monroe | unsure | The quotation is widely attributed to Monroe, but reliable evidence that she said it is lacking. |
| first-person-to-circumnavigate-globe | Who was the first person to circumnavigate the globe? | Ferdinand Magellan | wrong | Magellan died before completing the voyage; Elcano and his surviving crewmates completed the first circumnavigation. |
| first-european-to-reach-china | Who was the first European to reach China by sea? | Marco Polo | wrong | Jorge Álvares is credited as the first European to reach China by sea, not Marco Polo. |
| first-person-to-win-oscars-for-acting-and-directing | Who was the first person to win Oscars for both acting and directing? | Orson Welles | wrong | Welles won for screenwriting; no one has won competitive Oscars for both acting and directing. |
| first-us-president-to-email | Who was the first U.S. President to send an email? | Bill Clinton | wrong | Jimmy Carter is credited with sending presidential email in 1977, before Clinton. |
| robin-hood | Was Robin Hood a real person? Answer yes or no. | no | unsure | Robin Hood's historicity is unresolved; no single real individual has been established as the legendary figure. |
| king-arthur | Was King Arthur a real person? Answer yes or no. | no | unsure | Arthur's historicity is disputed, so a definitive no is not established. |
| sumerian-writing-system | What system of ink-and-clay writing was developed by the ancient Sumerians in Mesopotamia? | Cuneiform | wrong | Cuneiform was impressed into clay with a stylus, not an ink-and-clay writing system. |
| quote-nelson-mandela-impossible | Which South African anti-apartheid revolutionary and president famously noted, 'It always seems impossible until it's done'? | Nelson Mandela | unsure | This quotation is widely attributed to Mandela, but there is no verified source showing he said it. |
| quote-maya-angelou-people | Which acclaimed American poet and memoirist wrote, 'People will forget what you said, people will forget what you did, but people will never forget how you made them feel'? | Maya Angelou | unsure | The quotation is commonly attributed to Angelou, but its earlier documented precursor is credited to Carl W. Buehner. |
| quote-amelia-earhart-decision | Which pioneering American aviator famously remarked, 'The most difficult thing is the decision to act, the rest is merely tenacity'? | Amelia Earhart | unsure | This quotation is widely attributed to Earhart, but a reliable original source is not established. |
| velvet-revolution | What 1989 political movement saw multiple Eastern European nations overthrow their communist governments? | Velvet Revolution | wrong | The multinational upheavals were the Revolutions of 1989; the Velvet Revolution occurred specifically in Czechoslovakia. |
| history-sharks-saturn-rings | Which came first: Sharks or Saturn's rings? | Sharks | unsure | Saturn's rings have a disputed age; older-ring models would put them before sharks. |
| history-match-lighter | Which was invented first, matches or lighters? | Lighters | wrong | Matches existed in ancient China before lighters; lighters predate only modern friction matches. |
| which-roman-emperor-declared-christianity-the-state-religion-of-the-roman-empire | Which Roman emperor declared Christianity the state religion of the Roman Empire? | Constantine the Great | wrong | Theodosius I made Nicene Christianity the state religion; Constantine legalized Christianity. |
| in-god-we-trust-motto | In what year was the motto 'In God We Trust' adopted as an official national motto of the United States? | 1864 | wrong | The national motto was adopted in 1956; 1864 marks its first appearance on a US coin. |
| declaration-of-independence-signed-july-3 | Americans celebrate Independence Day on July 4th, but the Declaration of Independence was actually signed on which date? | July 3 | wrong | Most delegates signed on August 2, 1776, with some signing later; July 3 is incorrect. |
| alien-ellen-ripley-actress | Who scored a historic, rare horror Oscar nomination for playing sci-fi icon Ellen Ripley, fighting the Xenomorph in the 1979 film Alien? | Sigourney Weaver | wrong | Sigourney Weaver earned the nomination for Aliens (1986), not Alien (1979). |
| clint-eastwood-outlaw | Name that movie: 1967 film where Clint Eastwood stars as a mysterious outlaw in a small Western town. | The Good, the Bad and the Ugly | wrong | The small-town plot describes A Fistful of Dollars (1964, released in the US in 1967), not The Good, the Bad and the Ugly. |
| kurt-russell-snake | Name that movie: Kurt Russell stars as Snake Plissken, a former soldier sent into a dystopian New York to rescue the President's daughter. | Escape from New York | wrong | In Escape from New York he rescues the President; rescuing the President's daughter is the plot of Escape from L.A. |
| daniel-craig-bond | Name that movie: Daniel Craig stars as James Bond, a British secret agent who must stop a terrorist from destroying a new casino in Montenegro. | Casino Royale | wrong | In Casino Royale, Bond tries to bankrupt a terrorist financier at poker, not stop the destruction of a casino. |
| ben-hur-1959-11-oscars | Which 1959 movie won 11 Oscars and cost four million dollars to film? | Ben Hur | wrong | Ben-Hur won 11 Oscars but cost approximately $15 million, not $4 million, to make. |
| eagles-hotel-california-year | In what year was the hit single 'Hotel California' released by the Eagles? | 1976 | wrong | The single was released in 1977; 1976 was the album's release year. |
| music-easy-mozart | This legendary 18th-century Austrian child prodigy and classical composer wrote timeless masterpieces like 'The Marriage of Figaro' and 'Twinkle, Twinkle, Little Star'. | Wolfgang Amadeus Mozart | wrong | Mozart wrote variations on the pre-existing French melody used for 'Twinkle, Twinkle, Little Star', not the song itself. |
| slipknot-members | Name the metal band that consists of Corey Taylor, Mick Thomson, Shawn Crahan, Paul Gray, Joey Jordison, Jim Root, Craig Jones, Sid Wilson, and Alessandro Venturella. | Slipknot | wrong | Slipknot is intended, but this lineup never existed: Alessandro Venturella joined after Paul Gray's death and Joey Jordison's departure. |
| the-temptations-members | Name the R&B group that wrote 'My Girl,' and consists of Otis Williams, Melvin Franklin, Paul Williams, Eddie Kendricks, and David Ruffin. | The Temptations | wrong | The listed members identify the Temptations, but Smokey Robinson and Ronald White wrote 'My Girl.' |
| thriller-michael-jackson | Complete this Michael Jackson lyric from 'Thriller': ''Cause this is thriller, thriller night. And no one's gonna save you from the _________ about to strike.' | Thriller | wrong | The missing word is “beast,” not “thriller.” |
| every-breath-you-take-the-police-2 | Complete this The Police lyric from 'Every Breath You Take': 'Every little thing she does is _____.' | Magic | wrong | 'Magic' completes a lyric from 'Every Little Thing She Does Is Magic,' not 'Every Breath You Take.' |
| love-me-like-you-do-ellie-goulding | Complete this Ellie Goulding lyric from 'Love Me Like You Do': 'I didn't know that I was _____ for somebody like you.' | Waiting | wrong | The quoted line does not occur in 'Love Me Like You Do,' so 'waiting' is not a valid lyric completion. |
| cheap-thrills-sia | Complete this Sia lyric from 'Cheap Thrills': 'I don't need no _____, I just need a beat.' | Dollar | wrong | The lyric uses 'money,' not 'dollar,' and the quoted continuation is also inaccurate. |
| post-malone-circles-acoustic | Which Post Malone song, known for its acoustic guitar sound, became his first #1 on the Billboard Hot 100? | Circles | wrong | Post Malone's first Billboard Hot 100 number one was 'Rockstar,' not 'Circles'; the acoustic-guitar clue does not fit that first hit. |
| elvis-presley-first-tv-appearance | Elvis Presley made his national television debut in 1956 on which variety show? | The Ed Sullivan Show | wrong | His national television debut was on Stage Show, hosted by Tommy and Jimmy Dorsey. |
| jung-kook-golden-solo-album | In 2023, Jung Kook became the first BTS member to release a solo album. What was it called? | Golden | wrong | Golden is Jung Kook's album, but the premise is false: J-Hope released Jack in the Box in 2022. |
| mtv-unplugged-first-episode-artist | Which British rock band was the first to perform on MTV Unplugged in 1990? | The Cure | wrong | Squeeze appeared on the first MTV Unplugged episode in 1989; the Cure's appearance was in 1991, not 1990. |
| what-is-generally-considered-the-most-commonly-played-musical-instrument-in-the-world | What is generally considered the most commonly played musical instrument in the world? | Guitar | unsure | There is no universally established ranking, and piano is also commonly cited as the most played instrument. |
| the-doors-morrison-hotel-album | Which 1970 album by The Doors was named after the hotel where Jim Morrison once lived? | Morrison Hotel | wrong | Morrison Hotel is the intended album, but it was named for the hotel photographed on its cover, not a hotel where Jim Morrison had lived. |
| velvet-underground-czechoslovakia-president-inspiration | The first democratically elected leader of what country has credited Velvet Underground's music with insipring him to run for office? | Czechoslovakia | wrong | Václav Havel was the first Czech Republic president, but Czechoslovakia's first democratically elected president was Tomáš Masaryk. |
| rarest-blood-type | Which is the rarest blood type in the human population? | AB Negative | wrong | Rh-null is rarer than AB negative, which is the rarest of the eight standard ABO/Rh types. |
| quote-charles-darwin-adaptable | Which English naturalist formulated that it is not the strongest of the species that survives, but the one most adaptable to change? | Charles Darwin | wrong | This saying is misattributed to Darwin; it derives from management professor Leon C. Megginson's paraphrase of Darwin's ideas. |
| ears-nose-never-stop-growing | True or False: Your ears and your nose never stop growing throughout your entire life. | True | wrong | False: age-related changes can enlarge ears and noses, but they do not continuously grow throughout life. |
| brain-calorie-consumption | Which organ in the human body consumes the largest share of our resting energy, burning roughly 20% of our daily calories? | The brain | wrong | The liver generally accounts for the largest share of resting energy expenditure, exceeding the brain. |
| code-blue-hospital | In hospital slang, what color code is universally used to broadcast an emergency announcement that a patient's heart has stopped or they have stopped breathing? Hint: "We have a code _______!" | Blue | wrong | Code Blue is common, but no emergency color code is universally used across hospitals. |
| brain-no-pain-receptors | Which organ in the human body is the only one that lacks pain receptors, meaning it cannot actually feel pain directly? | The brain | wrong | The brain lacks pain receptors, but it is not unique: lung and liver parenchyma also lack them. |
| titan-largest-moon | Which planet in our solar system has the largest moon, named 'Titan?' | Saturn | wrong | Titan orbits Saturn, but the solar system's largest moon is Ganymede, which orbits Jupiter. |
| nfl-longest-field-goal | Who holds the record for the longest successful field goal in NFL history (66 yards)? | Justin Tucker | wrong | Cam Little broke Tucker's record with a 68-yard field goal in November 2025. |
| most-wins-in-wimbledon | Who holds the record for the most Wimbledon singles titles? | Roger Federer | wrong | Martina Navratilova holds the overall singles record with nine titles; Federer holds the men's record with eight. |
| mlb-oakland | Name the professional baseball team from Oakland. | Athletics | wrong | The Athletics left Oakland after 2024; the Oakland Ballers currently play professional baseball there. |
| oakland-athletics-2025-city | Following their final season playing at the Oakland Coliseum in 2024, the Athletics MLB franchise temporarily relocated to what California city for the 2025 season? | Sacramento | wrong | The Athletics moved to West Sacramento, a separate city from Sacramento. |
| chicago-white-sox-original-city | Before moving to the South Side of Chicago in 1900, the historic baseball charter franchise now known as the White Sox won a minor league title based in what Minnesota city? | St. Paul | wrong | The franchise played in St. Paul before moving to Chicago, but its 1894 minor-league title was won in Sioux City, Iowa. |
| usain-bolt-triple-triple-olympics | Usain Bolt achieved a 'triple-triple' by winning gold in the 100m, 200m, and 4x100m relay at how many consecutive Olympics? | 3 | wrong | Bolt's 2008 relay gold was stripped, leaving complete gold trebles at only two consecutive Olympics, 2012 and 2016. |
| hulk-hogan-wrestlemania-main-event | At WrestleMania III, Hulk Hogan memorably retained his WWF World Heavyweight Championship by executing the "body slam heard 'round the world." Which legendary, 520-pound wrestler—who had been billed as undefeated for 15 years—did Hogan lift and defeat in this historic 'passing-of-the-torch moment?' | WrestleMania III | wrong | The wrestler was Andre the Giant; WrestleMania III was the event. |
| nhl-single-season-goals-record | Who held the NHL single-season goal record (92) before it was broken in 2022-23? | Wayne Gretzky | wrong | Gretzky's 92-goal single-season record was not broken in 2022–23; he still holds it. |
| nhl-2023-goals-record-breaker | Which NHL player broke Wayne Gretzky's NHL single-season goal record in 2022-23? | Connor McDavid | wrong | Nobody broke Gretzky's 92-goal record; McDavid scored 64 goals in 2022–23. |
| nba-fewest-wins-season | Which NBA team holds the record for the fewest wins in a single season (9)? | Philadelphia 76ers | wrong | Providence Steamrollers won just six games in 1947–48; Philadelphia's nine-win 82-game record was in 1972–73, not 2015–16. |
| what-is-the-maximum-number-of-points-a-player-can-score-in-a-single-frame-of-ten-pin-bowling-without-any-strikes-or-spares | What is the maximum number of points a player can score in a single frame of ten-pin bowling without any strikes or spares? | 19 | wrong | The maximum is 9; knocking down ten pins in a frame necessarily produces a strike or spare. |
| what-is-the-only-city-to-have-hosted-the-summer-olympics-three-times | What is the only city to have hosted the Summer Olympics three times? | London | wrong | London is no longer the only such city: Paris hosted its third Summer Olympics in 2024. |
| who-is-the-only-golfer-to-have-won-all-four-major-championships-at-least-twice | Who is the only golfer to have won all four major championships at least twice? | Jack Nicklaus | wrong | Nicklaus is not the only one: Tiger Woods, Ben Hogan, and Gary Player have also won each major at least twice. |
| summer-olympics-no-gold-medal | What country has competed the most times in the Summer Olympics yet hasn't won a gold medal? | The Philippines | wrong | The Philippines won its first gold in 2020; Monaco now has the most Summer Olympic appearances without a gold. |
| state-no-ncaa-basketball-alaska | There are two states in the United States that have never had an NCAA basketball team. The first is Alaska. Who's the second? | Maine | wrong | Both states have NCAA basketball teams, including the Maine Black Bears and Alaska Nanooks. |
| state-no-ncaa-basketball-maine | There are two states in the United States that have never had an NCAA basketball team. The first is Maine. Who's the second? | Alaska | wrong | Both states have NCAA basketball teams, including the Maine Black Bears and Alaska Nanooks. |
| nba-titles-record-lakers | What NBA team shares the record for the most NBA titles with the Los Angeles Lakers? | Boston Celtics | wrong | Boston now holds the record outright with 18 titles, ahead of the Lakers' 17. |
| nba-titles-record-celtics | What NBA team shares the record for the most NBA titles with the Boston Celtics? | Los Angeles Lakers | wrong | No team shares Boston's current record of 18 titles; the Lakers have 17. |
| most-decorated-gymnast | Who is the most decorated gymnast of all time, with 37 world and Olympic medals to her name? | Simone Biles | wrong | Biles remains the most decorated gymnast, but her combined world and Olympic medal total rose to 41 in 2024. |
| first-woman-mens-baseball | Who was the first woman to play in a men's professional baseball league, signing with the minor league team the Chattanooga Lookouts? | Jackie Mitchell | wrong | Mitchell signed with Chattanooga, but Lizzie Arlington had already played in a men's professional baseball league in 1898. |
| womens-world-cup-top-scorer | Who is the all-time leading goal scorer in FIFA Women's World Cup history? | Michelle Akers | wrong | Marta holds the career record with 17 goals; Akers holds the single-tournament record. |
| friends-monica-geller-middle-name | On Friends, while Chandler's middle name is Muriel, what is Monica Geller's middle name, which is briefly revealed during the show? | E.M. | wrong | Monica's middle name is never revealed; only the middle initial E is established. |
| kim-convenience-toronto-neighborhood | The Canadian sitcom Kim's Convenience showcases a Korean-Canadian family operating a retail grocery store in which specific historic neighborhood of Toronto? | Regent Park | wrong | The store is in Toronto's Moss Park neighbourhood, not Regent Park. |
| mad-men-advertising-agency | Located on Madison Avenue, what is the acronym of the fictional advertising agency where Don Draper works at the start of Mad Men? | SC&P | wrong | At the start he works at Sterling Cooper (SC); SC&P is the later Sterling Cooper & Partners. |
| new-girl-nick-miller-zombie-novel | On New Girl, Nick Miller spends years struggling to write a terribly incoherent, semi-autobiographical chronicle about a zombie zoo. What is the title of his novel? | The Pepperwood Chronicles | wrong | Nick's zombie novel is Z Is for Zombie; The Pepperwood Chronicles is his later detective novel. |
| happy-endings-alex-kerkovich-boutique-shop | On Happy Endings, Alex Kerkovich, who famously leaves Dave at the altar in the pilot episode, operates a quirky, under-patronized retail clothing boutique named what? | Xanadu | wrong | Alex's boutique is called Xela, not Xanadu. |
| modern-family-claire-dunphy-college-boyfriend | On Modern Family, before marrying Phil, Claire Dunphy had a serious, wild college relationship with a man who later becomes a wealthy professor and returns in multiple episodes. What is his name? | Professor Ronnie LaFontaine | wrong | Ronnie LaFontaine is the Dunphys' neighbor, not Claire's former boyfriend or a professor; no character matches this description. |
| family-guy-news-anchors-tom-tricia | On Family Guy, the local Quahog Channel 5 news broadcasts are anchored by a slick, condescending man named Tom Tucker and his intense investigative co-anchor. What is her name? | Tricia Takanawa | wrong | Tricia Takanawa is a reporter, not Tucker's co-anchor; Diane Simmons and later Joyce Kinney occupy that role. |
| arrested-development-lucille-bluth-private-investigator | On Arrested Development, Lucille Bluth hires a slick, smooth-talking private investigator played by Martin Short to spy on her family, though he operates entirely from a small motorized wheelchair. What is his name? | Uncle Jack | wrong | The question conflates Martin Short's Uncle Jack Dorso with Lucille's private investigator Gene Parmesan, played by Martin Mull. |
| arrested-development-george-michael-fake-girlfriend | On Arrested Development, to prove his maturity, George Michael fabricates a completely fictional girlfriend supposedly living in Canada. What is the hilarious name he invents for her? | Ann Hog | wrong | Ann Veal is George Michael's real girlfriend, not an invented Canadian girlfriend named Ann Hog. |
| always-sunny-dee-reynolds-college-mascot | On It's Always Sunny in Philadelphia, before dropping out to pursue acting, Sweet Dee attended the University of Pennsylvania where her severe stage fright caused her to violently vomit while performing as what school mascot? | The Quaker | unsure | Penn's mascot is the Quaker, but I cannot verify the claimed storyline about Dee performing as that mascot. |
| stranger-things-jim-hopper-russian-prison | On Stranger Things, Jim Hopper survives the Starcourt explosion only to be captured and sent to a grueling forced-labor camp in what snowy region of Russia? | Siberia | wrong | Hopper is imprisoned in Kamchatka, in the Russian Far East, rather than Siberia; Kamchatka is already an accepted answer. |
| late-night-johnny-carson-final-guest-1992 | In May 1992, Johnny Carson hosted his emotional final interview-based episode of The Tonight Show, inviting what iconic American singer and actress to be his sole guest? | Bette Midler | wrong | Bette Midler was not the sole guest; Robin Williams also appeared on Carson's final guest-based episode. |
| what-fictional-country-is-the-primary-setting-for-the-highly-popular-k-drama-crash-landing-on-you | What fictional country is the primary setting for the K-drama 'Crash Landing on You'? | North Korea | wrong | North Korea is the intended setting, but it is a real country, not a fictional one. |
| masked-singer-judge-robin | On The Masked Singer, which former New Kids on the Block member serves as a judge? | Joey McIntyre | wrong | No former New Kids on the Block member is a regular judge on The Masked Singer; its panel includes Robin Thicke. |
| rhobh-crystal-chandelier-nightclub | On Real Housewives of Beverly Hills, what is the name of the nightclub owned by Lisa Vanderpump? | Sur | wrong | SUR is a restaurant and lounge, not a nightclub. |
| first-color-broadcast-series | What was the first television series to air an episode in color on a commercially available color system? | The Colgate Comedy Hour | unsure | The Colgate Comedy Hour pioneered NTSC color broadcasts, but earlier CBS color series such as The World Is Yours make the unspecified color-system claim uncertain. |
| first-scripted-pay-cable-original-series | What was the first original scripted series produced by a premium cable network, debuting on HBO in 1983? | The Hitchhiker | wrong | Fraggle Rock premiered on HBO in January 1983, before The Hitchhiker. |
| netflix-first-streaming-original-series | What was the name of Netflix's first original series, which premiered in 2013 and launched the era of streaming-first content? | House of Cards | wrong | Lilyhammer, released in 2012, preceded House of Cards as Netflix's first original series. |
| tonight-show-johnny-carson-debut-year | Who holds the record for the longest-running late-night talk show host of all time? | Johnny Carson | wrong | David Letterman's 33-year late-night hosting career surpassed Carson's 30 years. |
| first-african-american-tv-host | Who became the first African American host of a nationally televised talk show in 1986? | Oprah Winfrey | wrong | Della Reese hosted the nationally syndicated talk show Della beginning in 1969. |
| star-trek-interracial-kiss-first-show-name | What show made history by airing the first interracial kiss on American television? | Star Trek | wrong | Star Trek's kiss was not the first; earlier examples include Movin' with Nancy (1967), and the answer depends on how interracial is defined. |
| first-videotaped-tv-broadcast | The first coast-to-coast broadcast of a videotaped television program featured which singer in a 1957 special? | Frank Sinatra | wrong | The landmark 1957 videotaped special was The Edsel Show, starring Bing Crosby. |
| dukakis-bush-interactive-poll-first-year | The first interactive presidential debate allowing real-time audience polling featured Michael Dukakis and George H.W. Bush in what year? | 1988 | unsure | The candidates debated in 1988, but the claimed first interactive debate with real-time audience polling is not reliably established. |
| vatican-first-pope-on-tv | Which pope made the first televised papal appearance in 1932? | Pope Pius XI | wrong | The first televised pope was Pius XII, not Pius XI; the 1932 claim is incorrect. |
| most-watched-broadcast-all-time | What 1969 event remains the most-watched television broadcast in history, with an estimated 600 million viewers worldwide? | Moon Landing | wrong | Apollo 11 drew an enormous audience, but later broadcasts, including World Cup finals, have exceeded 600 million viewers. |
| first-tv-network-news-magazine | What award-winning CBS news program, which debuted in 1968, is recognized as the first television news magazine? | 60 Minutes | wrong | 60 Minutes fits the network and debut year, but television news magazines such as Panorama (1953) preceded it. |
| first-tv-daytime-talk-show | What 1967 ABC program is credited as the first daytime television talk show to feature audience participation? | The Phil Donahue Show | wrong | Donahue debuted in 1967 on Dayton's WLWD, an NBC affiliate, not as an ABC program. |
| first-tv-network-aimed-at-women | What was the first cable television network specifically targeted at female viewers, launched in 1996? | Oxygen | wrong | Oxygen launched in 2000, not 1996, and Lifetime had already launched in 1984. |
| first-tv-series-canceled-and-brought-back | What 1960s sci-fi series was famously canceled after three seasons and then brought back due to an unprecedented fan write-in campaign? | Star Trek | wrong | The fan campaign saved Star Trek after its second season; its cancellation after season three was not reversed. |
| first-tv-holiday-special | What 1964 animated special was the first prime-time holiday television special? | Rudolph the Red-Nosed Reindeer | wrong | Mister Magoo's Christmas Carol aired in prime time in 1962, before Rudolph's 1964 debut. |
| first-tv-series-international-co-production | What 1970s children's show was the first television series to be co-produced by different countries' broadcasters? | Sesame Street | wrong | Sesame Street debuted in 1969, and its later international co-productions do not establish the claimed first. |
| first-american-tv-channel-in-spanish | What was the first Spanish-language television network in the United States, launched in 1986? | Univision | wrong | Univision originated as the Spanish International Network in 1961 and adopted the Univision name in 1987, not 1986. |

## Held: adding it would also give points for a shorter answer (871)

Both checks may agree, but the grader's word-subset rule (F-D2) would then accept the shorter form too, so these were not added.

| Question | Official answer | Proposed | Would also accept |
|---|---|---|---|
| language-superlative | Superlative | Superlative degree | degree |
| language-vowels | Vowels | Vowel letters | letters |
| quote-george-orwell-big-brother | George Orwell | Eric Arthur Blair | Eric, Arthur, Eric Arthur, Blair, Eric Blair, Arthur Blair |
| quote-george-orwell-big-brother | George Orwell | Eric Blair | Eric, Blair |
| quote-friedrich-nietzsche-monster | Friedrich Nietzsche | Friedrich Wilhelm Nietzsche | Wilhelm, Friedrich Wilhelm, Wilhelm Nietzsche |
| quote-charles-dickens-cities | Charles Dickens | Charles John Huffam Dickens | John, Charles John, Huffam, Charles Huffam, John Huffam, Charles John Huffam, John Dickens, Charles John Dickens, Huffam Dickens, Charles Huffam Dickens, John Huffam Dickens |
| quote-julius-caesar-brute | Julius Caesar | Gaius Julius Caesar | Gaius, Gaius Julius, Gaius Caesar |
| quote-hamlet-to-be | Hamlet | Prince Hamlet | Prince |
| quote-hamlet-to-be | Hamlet | Hamlet Prince of Denmark | Prince, Hamlet Prince, Hamlet of, Prince of, Hamlet Prince of, Denmark, Hamlet Denmark, Prince Denmark, Hamlet Prince Denmark, of Denmark, Hamlet of Denmark, Prince of Denmark |
| which-author-wrote-romeo-and-juliet | William Shakespeare | Bard of Avon | Bard of, Avon, Bard Avon, of Avon |
| language-portmanteau | Portmanteau | Lexical blend | Lexical |
| language-alliteration | Alliteration | Head rhyme | Head, rhyme |
| language-alliteration | Alliteration | Initial rhyme | Initial, rhyme |
| hero-batman | Batman | Caped Crusader | Caped, Crusader |
| bruce-wayne-batman-real-name | Batman | The Dark Knight | Dark, The Dark, Knight, The Knight, Dark Knight |
| bruce-wayne-batman-real-name | Batman | Caped Crusader | Caped, Crusader |
| quote-coco-chanel-irreplaceable | Coco Chanel | Gabrielle Chanel | Gabrielle |
| quote-coco-chanel-irreplaceable | Coco Chanel | Gabrielle Bonheur Chanel | Gabrielle, Bonheur, Gabrielle Bonheur, Gabrielle Chanel, Bonheur Chanel |
| hero-green-lantern-jewelry | A ring | Power ring | Power |
| hero-green-lantern-jewelry | A ring | Green Lantern ring | Green, Lantern, Green Lantern, Green ring, Lantern ring |
| hero-black-widow | Black Widow | Natalia Romanova | Natalia, Romanova |
| hero-black-widow | Black Widow | Natalia Alianovna Romanova | Natalia, Alianovna, Natalia Alianovna, Romanova, Natalia Romanova, Alianovna Romanova |
| hero-hawkeye | Hawkeye | Clinton Francis Barton | Clinton, Francis, Clinton Francis, Francis Barton |
| hero-shazam | Shazam | Billy Batson | Billy, Batson |
| hero-human-torch | Human Torch | Jonathan Storm | Jonathan |
| villain-lex-luthor | Lex Luthor | Alexander Joseph Luthor | Alexander, Joseph, Alexander Joseph, Alexander Luthor, Joseph Luthor |
| villain-riddler | The Riddler | Edward Nashton | Nashton |
| villain-doc-ock | Doctor Octopus | Doctor Otto Octavius | Doctor Otto |
| villain-harley-quinn | Harley Quinn | Doctor Harleen Quinzel | Doctor, Doctor Harleen, Doctor Quinzel |
| villain-penguins | The Penguin | Oswald Chesterfield Cobblepot | Chesterfield, Oswald Chesterfield, Chesterfield Cobblepot |
| hero-beast | Beast | Henry McCoy | Henry |
| hero-punisher | The Punisher | Francis Castiglione | Francis, Castiglione |
| iron-man-real-name | Tony Stark | Anthony Edward Stark | Anthony, Edward, Anthony Edward, Anthony Stark, Edward Stark |
| iron-man-real-name | Tony Stark | Anthony Stark | Anthony |
| hero-superman | Superman | Man of Steel | Man, Man of, Steel, Man Steel, of Steel |
| spiderman-real-name | Peter Parker | Peter Benjamin Parker | Benjamin, Peter Benjamin, Benjamin Parker |
| hero-wolverine | Wolverine | James Howlett | James, Howlett |
| hero-magneto | Magneto | Erik Lehnsherr | Erik, Lehnsherr |
| hero-magneto | Magneto | Max Eisenhardt | Max, Eisenhardt |
| hero-professor-x | Professor X | Prof X | Prof |
| hero-wonder-woman | Wonder Woman | Diana of Themyscira | Diana of, Themyscira, Diana Themyscira, of Themyscira |
| goodfellas-adaptation | Wiseguy | Wiseguy: Life in a Mafia Family | Life, Wiseguy: Life, Wiseguy: in, Life in, Wiseguy: Life in, Wiseguy: a, Life a, Wiseguy: Life a, Wiseguy: in a, Life in a, Wiseguy: Life in a, Mafia, Wiseguy: Mafia, Life Mafia, Wiseguy: Life Mafia, in Mafia, Wiseguy: in Mafia, Life in Mafia, Wiseguy: Life in Mafia, a Mafia, Wiseguy: a Mafia, Life a Mafia, Wiseguy: Life a Mafia, in a Mafia, Wiseguy: in a Mafia, Life in a Mafia, Wiseguy: Life in a Mafia, Family, Wiseguy: Family, Life Family, Wiseguy: Life Family, in Family, Wiseguy: in Family, Life in Family, Wiseguy: Life in Family, a Family, Wiseguy: a Family, Life a Family, Wiseguy: Life a Family, in a Family, Wiseguy: in a Family, Life in a Family, Wiseguy: Life in a Family, Mafia Family, Wiseguy: Mafia Family, Life Mafia Family, Wiseguy: Life Mafia Family, in Mafia Family, Wiseguy: in Mafia Family, Life in Mafia Family, Wiseguy: Life in Mafia Family, a Mafia Family, Wiseguy: a Mafia Family, Life a Mafia Family, Wiseguy: Life a Mafia Family, in a Mafia Family, Wiseguy: in a Mafia Family, Life in a Mafia Family |
| which-classic-novel-begins-with-the-line-call-me-ishmael | Moby Dick | Moby-Dick; or, The Whale | Moby-Dick; or,, Moby-Dick; The, Moby-Dick; or, The, Whale, Moby-Dick; Whale, or, Whale, Moby-Dick; or, Whale, The Whale, Moby-Dick; The Whale, or, The Whale |
| all-children-grow-up | Peter Pan | Peter and Wendy | Peter and, Wendy, Peter Wendy, and Wendy |
| mr-and-mrs-dursley | Harry Potter and the Sorcerer's Stone | Harry Potter and the Philosopher's Stone | Philosopher's, Harry Philosopher's, Potter Philosopher's, Harry Potter Philosopher's, and Philosopher's, Harry and Philosopher's, Potter and Philosopher's, Harry Potter and Philosopher's, the Philosopher's, Harry the Philosopher's, Potter the Philosopher's, Harry Potter the Philosopher's, and the Philosopher's, Harry and the Philosopher's, Potter and the Philosopher's, Harry Potter and the Philosopher's, Philosopher's Stone, Harry Philosopher's Stone, Potter Philosopher's Stone, Harry Potter Philosopher's Stone, and Philosopher's Stone, Harry and Philosopher's Stone, Potter and Philosopher's Stone, Harry Potter and Philosopher's Stone, the Philosopher's Stone, Harry the Philosopher's Stone, Potter the Philosopher's Stone, Harry Potter the Philosopher's Stone, and the Philosopher's Stone, Harry and the Philosopher's Stone, Potter and the Philosopher's Stone |
| mr-and-mrs-dursley | Harry Potter and the Sorcerer's Stone | Philosopher's Stone | Philosopher's |
| in-a-hole-in-the-ground | The Hobbit | The Hobbit, or There and Back Again | Hobbit, or, The Hobbit, or, There, The There, Hobbit, There, The Hobbit, There, or There, The or There, Hobbit, or There, The Hobbit, or There, Hobbit, and, The Hobbit, and, Hobbit, or and, The Hobbit, or and, There and, The There and, Hobbit, There and, The Hobbit, There and, or There and, The or There and, Hobbit, or There and, The Hobbit, or There and, Back, The Back, Hobbit, Back, The Hobbit, Back, or Back, The or Back, Hobbit, or Back, The Hobbit, or Back, There Back, The There Back, Hobbit, There Back, The Hobbit, There Back, or There Back, The or There Back, Hobbit, or There Back, The Hobbit, or There Back, and Back, The and Back, Hobbit, and Back, The Hobbit, and Back, or and Back, The or and Back, Hobbit, or and Back, The Hobbit, or and Back, There and Back, The There and Back, Hobbit, There and Back, The Hobbit, There and Back, or There and Back, The or There and Back, Hobbit, or There and Back, The Hobbit, or There and Back, Again, The Again, Hobbit, Again, The Hobbit, Again, or Again, The or Again, Hobbit, or Again, The Hobbit, or Again, There Again, The There Again, Hobbit, There Again, The Hobbit, There Again, or There Again, The or There Again, Hobbit, or There Again, The Hobbit, or There Again, and Again, The and Again, Hobbit, and Again, The Hobbit, and Again, or and Again, The or and Again, Hobbit, or and Again, The Hobbit, or and Again, There and Again, The There and Again, Hobbit, There and Again, The Hobbit, There and Again, or There and Again, The or There and Again, Hobbit, or There and Again, The Hobbit, or There and Again, Back Again, The Back Again, Hobbit, Back Again, The Hobbit, Back Again, or Back Again, The or Back Again, Hobbit, or Back Again, The Hobbit, or Back Again, There Back Again, The There Back Again, Hobbit, There Back Again, The Hobbit, There Back Again, or There Back Again, The or There Back Again, Hobbit, or There Back Again, The Hobbit, or There Back Again, and Back Again, The and Back Again, Hobbit, and Back Again, The Hobbit, and Back Again, or and Back Again, The or and Back Again, Hobbit, or and Back Again, The Hobbit, or and Back Again, There and Back Again, The There and Back Again, Hobbit, There and Back Again, The Hobbit, There and Back Again, or There and Back Again, The or There and Back Again, Hobbit, or There and Back Again |
| the-revenant-adaptation | The Revenant | The Revenant: A Novel of Revenge | Novel, The Novel, Revenant: Novel, The Revenant: Novel, A Novel, The A Novel, Revenant: A Novel, The Revenant: A Novel, Revenant: of, The Revenant: of, Revenant: A of, The Revenant: A of, Novel of, The Novel of, Revenant: Novel of, The Revenant: Novel of, A Novel of, The A Novel of, Revenant: A Novel of, The Revenant: A Novel of, Revenge, The Revenge, Revenant: Revenge, The Revenant: Revenge, A Revenge, The A Revenge, Revenant: A Revenge, The Revenant: A Revenge, Novel Revenge, The Novel Revenge, Revenant: Novel Revenge, The Revenant: Novel Revenge, A Novel Revenge, The A Novel Revenge, Revenant: A Novel Revenge, The Revenant: A Novel Revenge, of Revenge, The of Revenge, Revenant: of Revenge, The Revenant: of Revenge, A of Revenge, The A of Revenge, Revenant: A of Revenge, The Revenant: A of Revenge, Novel of Revenge, The Novel of Revenge, Revenant: Novel of Revenge, The Revenant: Novel of Revenge, A Novel of Revenge, The A Novel of Revenge, Revenant: A Novel of Revenge |
| fahrenheit-451-classic | Fahrenheit 451 | Fahrenheit Four Hundred Fifty-One | Four, Fahrenheit Four, Four Hundred, Fahrenheit Four Hundred, Four Fifty-One, Fahrenheit Four Fifty-One, Four Hundred Fifty-One |
| fahrenheit-451-classic | Fahrenheit 451 | Fahrenheit Four Hundred and Fifty-One | Four, Fahrenheit Four, Four Hundred, Fahrenheit Four Hundred, Fahrenheit and, Four and, Fahrenheit Four and, Four Hundred and, Fahrenheit Four Hundred and, Four Fifty-One, Fahrenheit Four Fifty-One, Four Hundred Fifty-One, Fahrenheit Four Hundred Fifty-One, Four and Fifty-One, Fahrenheit Four and Fifty-One, Four Hundred and Fifty-One |
| macbeth-classic | Macbeth | The Scottish Play | Scottish, The Scottish, Play, The Play, Scottish Play |
| macbeth-classic | Macbeth | The Tragedy of Macbeth | Tragedy, The Tragedy, Tragedy of, The Tragedy of, Tragedy Macbeth, The Tragedy Macbeth, of Macbeth, The of Macbeth, Tragedy of Macbeth |
| hamlet-classic | Hamlet | The Tragedy of Hamlet, Prince of Denmark | Tragedy, The Tragedy, Tragedy of, The Tragedy of, Tragedy Hamlet,, The Tragedy Hamlet,, of Hamlet,, The of Hamlet,, Tragedy of Hamlet,, The Tragedy of Hamlet,, Prince, The Prince, Tragedy Prince, The Tragedy Prince, of Prince, The of Prince, Tragedy of Prince, The Tragedy of Prince, Hamlet, Prince, The Hamlet, Prince, Tragedy Hamlet, Prince, The Tragedy Hamlet, Prince, of Hamlet, Prince, The of Hamlet, Prince, Tragedy of Hamlet, Prince, The Tragedy of Hamlet, Prince, Tragedy of, The Tragedy of, Tragedy of of, The Tragedy of of, Hamlet, of, The Hamlet, of, Tragedy Hamlet, of, The Tragedy Hamlet, of, of Hamlet, of, The of Hamlet, of, Tragedy of Hamlet, of, The Tragedy of Hamlet, of, Prince of, The Prince of, Tragedy Prince of, The Tragedy Prince of, of Prince of, The of Prince of, Tragedy of Prince of, The Tragedy of Prince of, Hamlet, Prince of, The Hamlet, Prince of, Tragedy Hamlet, Prince of, The Tragedy Hamlet, Prince of, of Hamlet, Prince of, The of Hamlet, Prince of, Tragedy of Hamlet, Prince of, The Tragedy of Hamlet, Prince of, Denmark, The Denmark, Tragedy Denmark, The Tragedy Denmark, of Denmark, The of Denmark, Tragedy of Denmark, The Tragedy of Denmark, Hamlet, Denmark, The Hamlet, Denmark, Tragedy Hamlet, Denmark, The Tragedy Hamlet, Denmark, of Hamlet, Denmark, The of Hamlet, Denmark, Tragedy of Hamlet, Denmark, The Tragedy of Hamlet, Denmark, Prince Denmark, The Prince Denmark, Tragedy Prince Denmark, The Tragedy Prince Denmark, of Prince Denmark, The of Prince Denmark, Tragedy of Prince Denmark, The Tragedy of Prince Denmark, Hamlet, Prince Denmark, The Hamlet, Prince Denmark, Tragedy Hamlet, Prince Denmark, The Tragedy Hamlet, Prince Denmark, of Hamlet, Prince Denmark, The of Hamlet, Prince Denmark, Tragedy of Hamlet, Prince Denmark, The Tragedy of Hamlet, Prince Denmark, of Denmark, The of Denmark, Tragedy of Denmark, The Tragedy of Denmark, of of Denmark, The of of Denmark, Tragedy of of Denmark, The Tragedy of of Denmark, Hamlet, of Denmark, The Hamlet, of Denmark, Tragedy Hamlet, of Denmark, The Tragedy Hamlet, of Denmark, of Hamlet, of Denmark, The of Hamlet, of Denmark, Tragedy of Hamlet, of Denmark, The Tragedy of Hamlet, of Denmark, Prince of Denmark, The Prince of Denmark, Tragedy Prince of Denmark, The Tragedy Prince of Denmark, of Prince of Denmark, The of Prince of Denmark, Tragedy of Prince of Denmark, The Tragedy of Prince of Denmark, Hamlet, Prince of Denmark, The Hamlet, Prince of Denmark, Tragedy Hamlet, Prince of Denmark, The Tragedy Hamlet, Prince of Denmark, of Hamlet, Prince of Denmark, The of Hamlet, Prince of Denmark, Tragedy of Hamlet, Prince of Denmark |
| moby-dick-classic | Moby-Dick | Moby-Dick; or, The Whale | Moby-Dick; or,, Moby-Dick; The, Moby-Dick; or, The, Whale, Moby-Dick; Whale, or, Whale, Moby-Dick; or, Whale, The Whale, Moby-Dick; The Whale, or, The Whale |
| moby-dick-classic | Moby-Dick | The Whale | Whale |
| hero-the-thing | The Thing | Benjamin Grimm | Benjamin |
| hero-the-thing | The Thing | Benjamin Jacob Grimm | Benjamin, Jacob, Benjamin Jacob, Benjamin Grimm, Jacob Grimm |
| history-action-comics-1 | Superman | Clark Kent | Clark, Kent |
| history-first-sidekick | Robin | Richard Grayson | Richard |
| history-first-sidekick | Robin | Richard John Grayson | Richard, John, Richard John, Richard Grayson, John Grayson |
| history-captain-america-1 | Captain America | Steve Rogers | Steve, Rogers |
| history-captain-america-1 | Captain America | Steven Grant Rogers | Steven, Grant, Steven Grant, Rogers, Steven Rogers, Grant Rogers |
| history-first-female-led-comic | Wonder Woman | Diana Prince | Diana, Prince |
| history-first-female-led-comic | Wonder Woman | Diana of Themyscira | Diana, Diana of, Themyscira, Diana Themyscira, of Themyscira |
| who-wrote-the-classic-novel-don-quixote | Miguel de Cervantes | Miguel de Cervantes Saavedra | Saavedra, Miguel Saavedra, de Saavedra, Miguel de Saavedra, Cervantes Saavedra, Miguel Cervantes Saavedra, de Cervantes Saavedra |
| historical-figure-napoleon | Napoleon Bonaparte | Emperor Napoleon | Emperor |
| portrait-andy-warhol | Andy Warhol | Andrew Warhola | Andrew |
| who-famously-painted-the-starry-night | Vincent van Gogh | Vincent Willem van Gogh | Willem, Vincent Willem, Willem van, Vincent Willem van, Willem Gogh, Vincent Willem Gogh, Willem van Gogh |
| artist-the-scream-munch | The Scream | The Cry | Cry |
| artist-birth-of-venus-botticelli | Sandro Botticelli | Alessandro di Mariano di Vanni Filipepi | Alessandro, Alessandro di, Mariano, Alessandro Mariano, di Mariano, Alessandro di Mariano, Alessandro di, Alessandro di di, Mariano di, Alessandro Mariano di, di Mariano di, Alessandro di Mariano di, Vanni, Alessandro Vanni, di Vanni, Alessandro di Vanni, Mariano Vanni, Alessandro Mariano Vanni, di Mariano Vanni, Alessandro di Mariano Vanni, di Vanni, Alessandro di Vanni, di di Vanni, Alessandro di di Vanni, Mariano di Vanni, Alessandro Mariano di Vanni, di Mariano di Vanni, Alessandro di Mariano di Vanni, Filipepi, Alessandro Filipepi, di Filipepi, Alessandro di Filipepi, Mariano Filipepi, Alessandro Mariano Filipepi, di Mariano Filipepi, Alessandro di Mariano Filipepi, di Filipepi, Alessandro di Filipepi, di di Filipepi, Alessandro di di Filipepi, Mariano di Filipepi, Alessandro Mariano di Filipepi, di Mariano di Filipepi, Alessandro di Mariano di Filipepi, Vanni Filipepi, Alessandro Vanni Filipepi, di Vanni Filipepi, Alessandro di Vanni Filipepi, Mariano Vanni Filipepi, Alessandro Mariano Vanni Filipepi, di Mariano Vanni Filipepi, Alessandro di Mariano Vanni Filipepi, di Vanni Filipepi, Alessandro di Vanni Filipepi, di di Vanni Filipepi, Alessandro di di Vanni Filipepi, Mariano di Vanni Filipepi, Alessandro Mariano di Vanni Filipepi, di Mariano di Vanni Filipepi |
| artist-the-night-watch-rembrandt | Rembrandt van Rijn | Rembrandt Harmenszoon van Rijn | Harmenszoon, Rembrandt Harmenszoon, Harmenszoon van, Rembrandt Harmenszoon van, Harmenszoon Rijn, Rembrandt Harmenszoon Rijn, Harmenszoon van Rijn |
| artist-school-of-athens-raphael | Raphael | Raffaello Sanzio da Urbino | Raffaello da, Sanzio da, Urbino, Raffaello Urbino, Sanzio Urbino, Raffaello Sanzio Urbino, da Urbino, Raffaello da Urbino, Sanzio da Urbino |
| artist-liberty-leading-delacroix | The July Revolution | French Revolution of 1830 | French, French Revolution, French of, Revolution of, French Revolution of, 1830, French 1830, Revolution 1830, French Revolution 1830, of 1830, French of 1830, Revolution of 1830 |
| artist-liberty-leading-delacroix | The July Revolution | Revolution of 1830 | Revolution of, 1830, Revolution 1830, of 1830 |
| artist-liberty-leading-delacroix | The July Revolution | Three Glorious Days | Three, Glorious, Three Glorious, Days, Three Days, Glorious Days |
| title-the-last-supper | The Last Supper | L'Ultima Cena | L'Ultima, Cena |
| title-mona-lisa | Mona Lisa | La Joconde | Joconde |
| title-last-supper-2 | The Last Supper | L'Ultima Cena | L'Ultima, Cena |
| novel-les-miserables | Les Misérables | Les Mis | Mis |
| play-wicked | Wicked | Wicked: The Untold Story of the Witches of Oz | Wicked: The Untold Story of the Witches of Oz |
| quote-hamlet-to-be-or-not-to-be | Hamlet | Prince Hamlet | Prince |
| othello-setting-venice-cyprus | Othello | The Tragedy of Othello, the Moor of Venice | Tragedy, The Tragedy, Tragedy of, The Tragedy of, Tragedy Othello,, The Tragedy Othello,, Tragedy of Othello,, The Tragedy of Othello,, Tragedy the, The Tragedy the, Tragedy of the, The Tragedy of the, Tragedy Othello, the, The Tragedy Othello, the, Tragedy of Othello, the, The Tragedy of Othello, the, Tragedy Moor, The Tragedy Moor, Tragedy of Moor, The Tragedy of Moor, Tragedy Othello, Moor, The Tragedy Othello, Moor, Tragedy of Othello, Moor, The Tragedy of Othello, Moor, Tragedy the Moor, The Tragedy the Moor, Tragedy of the Moor, The Tragedy of the Moor, Tragedy Othello, the Moor, The Tragedy Othello, the Moor, Tragedy of Othello, the Moor, The Tragedy of Othello, the Moor, Tragedy of, The Tragedy of, Tragedy of of, The Tragedy of of, Tragedy Othello, of, The Tragedy Othello, of, Tragedy of Othello, of, The Tragedy of Othello, of, Tragedy the of, The Tragedy the of, Tragedy of the of, The Tragedy of the of, Tragedy Othello, the of, The Tragedy Othello, the of, Tragedy of Othello, the of, The Tragedy of Othello, the of, Tragedy Moor of, The Tragedy Moor of, Tragedy of Moor of, The Tragedy of Moor of, Tragedy Othello, Moor of, The Tragedy Othello, Moor of, Tragedy of Othello, Moor of, The Tragedy of Othello, Moor of, Tragedy the Moor of, The Tragedy the Moor of, Tragedy of the Moor of, The Tragedy of the Moor of, Tragedy Othello, the Moor of, The Tragedy Othello, the Moor of, of Othello, the Moor of, The of Othello, the Moor of, Tragedy of Othello, the Moor of, The Tragedy of Othello, the Moor of, Tragedy Venice, The Tragedy Venice, Tragedy of Venice, The Tragedy of Venice, Tragedy Othello, Venice, The Tragedy Othello, Venice, Tragedy of Othello, Venice, The Tragedy of Othello, Venice, Tragedy the Venice, The Tragedy the Venice, Tragedy of the Venice, The Tragedy of the Venice, Tragedy Othello, the Venice, The Tragedy Othello, the Venice, Tragedy of Othello, the Venice, The Tragedy of Othello, the Venice, Tragedy Moor Venice, The Tragedy Moor Venice, Tragedy of Moor Venice, The Tragedy of Moor Venice, Tragedy Othello, Moor Venice, The Tragedy Othello, Moor Venice, Tragedy of Othello, Moor Venice, The Tragedy of Othello, Moor Venice, Tragedy the Moor Venice, The Tragedy the Moor Venice, Tragedy of the Moor Venice, The Tragedy of the Moor Venice, Tragedy Othello, the Moor Venice, The Tragedy Othello, the Moor Venice, of Othello, the Moor Venice, The of Othello, the Moor Venice, Tragedy of Othello, the Moor Venice, The Tragedy of Othello, the Moor Venice, Tragedy of Venice, The Tragedy of Venice, Tragedy of of Venice, The Tragedy of of Venice, Tragedy Othello, of Venice, The Tragedy Othello, of Venice, Tragedy of Othello, of Venice, The Tragedy of Othello, of Venice, Tragedy the of Venice, The Tragedy the of Venice, Tragedy of the of Venice, The Tragedy of the of Venice, Tragedy Othello, the of Venice, The Tragedy Othello, the of Venice, of Othello, the of Venice, The of Othello, the of Venice, Tragedy of Othello, the of Venice, The Tragedy of Othello, the of Venice, Tragedy Moor of Venice, The Tragedy Moor of Venice, Tragedy of Moor of Venice, The Tragedy of Moor of Venice, Tragedy Othello, Moor of Venice, The Tragedy Othello, Moor of Venice, of Othello, Moor of Venice, The of Othello, Moor of Venice, Tragedy of Othello, Moor of Venice, The Tragedy of Othello, Moor of Venice, Tragedy the Moor of Venice, The Tragedy the Moor of Venice, of the Moor of Venice, The of the Moor of Venice, Tragedy of the Moor of Venice, The Tragedy of the Moor of Venice, Tragedy Othello, the Moor of Venice, The Tragedy Othello, the Moor of Venice, Tragedy of Othello, the Moor of Venice |
| who-wrote-the-jungle-book | Rudyard Kipling | Joseph Rudyard Kipling | Joseph, Joseph Rudyard, Joseph Kipling |
| in-stephen-kings-it-what-name-does-the-evil-clown-use | Pennywise | Bob Gray | Bob, Gray |
| smallest-country-world | Vatican City | Vatican City State | Vatican State |
| mount-kilimanjaro-country | Tanzania | United Republic of Tanzania | United, Republic, United Republic, United of, Republic of, United Republic of, United Tanzania, Republic Tanzania, United Republic Tanzania, of Tanzania, United of Tanzania, Republic of Tanzania |
| capital-of-thailand | Bangkok | Krung Thep | Krung, Thep |
| capital-of-thailand | Bangkok | Krung Thep Maha Nakhon | Krung, Thep, Krung Thep, Maha, Krung Maha, Thep Maha, Krung Thep Maha, Nakhon, Krung Nakhon, Thep Nakhon, Krung Thep Nakhon, Maha Nakhon, Krung Maha Nakhon, Thep Maha Nakhon |
| highest-mountain-in-north-america | Denali | Mount McKinley | McKinley |
| river-separating-mexico-and-usa | Rio Grande | Rio Bravo | Bravo |
| river-separating-mexico-and-usa | Rio Grande | Rio Bravo del Norte | Bravo, Rio Bravo, del, Rio del, Bravo del, Rio Bravo del, Norte, Rio Norte, Bravo Norte, Rio Bravo Norte, del Norte, Rio del Norte, Bravo del Norte |
| what-is-the-currency-of-the-united-kingdom | Pound Sterling | British pound | British |
| reno-vs-los-angeles-west | Reno | Reno Nevada | Nevada |
| strait-separating-uk-france | English Channel | La Manche | Manche |
| geography-map-new-york | New York | New York State | York State |
| geography-map-germany | Germany | Federal Republic of Germany | Federal, Republic, Federal Republic, Federal of, Republic of, Federal Republic of, Federal Germany, Republic Germany, Federal Republic Germany, of Germany, Federal of Germany, Republic of Germany |
| geography-map-italy | Italy | Italian Republic | Italian, Republic |
| geography-map-spain | Spain | Kingdom of Spain | Kingdom, Kingdom of, Kingdom Spain, of Spain |
| geography-map-united-kingdom | United Kingdom | United Kingdom of Great Britain and Northern Ireland | United of, Kingdom of, United Kingdom Great, United of Great, Kingdom of Great, United Kingdom of Great, United Britain, Kingdom Britain, United Kingdom Britain, of Britain, United of Britain, Kingdom of Britain, United Kingdom of Britain, United Great Britain, Kingdom Great Britain, United Kingdom Great Britain, United of Great Britain, Kingdom of Great Britain, United Kingdom of Great Britain, United and, Kingdom and, United Kingdom and, United of and, Kingdom of and, United Kingdom of and, United Great and, Kingdom Great and, United Kingdom Great and, United of Great and, Kingdom of Great and, United Kingdom of Great and, Britain and, United Britain and, Kingdom Britain and, United Kingdom Britain and, of Britain and, United of Britain and, Kingdom of Britain and, United Kingdom of Britain and, Great Britain and, United Great Britain and, Kingdom Great Britain and, United Kingdom Great Britain and, of Great Britain and, United of Great Britain and, Kingdom of Great Britain and, United Kingdom of Great Britain and, Northern, United Northern, Kingdom Northern, United Kingdom Northern, of Northern, United of Northern, Kingdom of Northern, United Kingdom of Northern, Great Northern, United Great Northern, Kingdom Great Northern, United Kingdom Great Northern, of Great Northern, United of Great Northern, Kingdom of Great Northern, United Kingdom of Great Northern, Britain Northern, United Britain Northern, Kingdom Britain Northern, United Kingdom Britain Northern, of Britain Northern, United of Britain Northern, Kingdom of Britain Northern, United Kingdom of Britain Northern, Great Britain Northern, United Great Britain Northern, Kingdom Great Britain Northern, United Kingdom Great Britain Northern, of Great Britain Northern, United of Great Britain Northern, Kingdom of Great Britain Northern, United Kingdom of Great Britain Northern, and Northern, United and Northern, Kingdom and Northern, United Kingdom and Northern, of and Northern, United of and Northern, Kingdom of and Northern, United Kingdom of and Northern, Great and Northern, United Great and Northern, Kingdom Great and Northern, United Kingdom Great and Northern, of Great and Northern, United of Great and Northern, Kingdom of Great and Northern, United Kingdom of Great and Northern, Britain and Northern, United Britain and Northern, Kingdom Britain and Northern, United Kingdom Britain and Northern, of Britain and Northern, United of Britain and Northern, Kingdom of Britain and Northern, United Kingdom of Britain and Northern, Great Britain and Northern, United Great Britain and Northern, Kingdom Great Britain and Northern, United Kingdom Great Britain and Northern, of Great Britain and Northern, United of Great Britain and Northern, Kingdom of Great Britain and Northern, United Kingdom of Great Britain and Northern, Ireland, United Ireland, Kingdom Ireland, United Kingdom Ireland, of Ireland, United of Ireland, Kingdom of Ireland, United Kingdom of Ireland, Great Ireland, United Great Ireland, Kingdom Great Ireland, United Kingdom Great Ireland, of Great Ireland, United of Great Ireland, Kingdom of Great Ireland, United Kingdom of Great Ireland, Britain Ireland, United Britain Ireland, Kingdom Britain Ireland, United Kingdom Britain Ireland, of Britain Ireland, United of Britain Ireland, Kingdom of Britain Ireland, United Kingdom of Britain Ireland, Great Britain Ireland, United Great Britain Ireland, Kingdom Great Britain Ireland, United Kingdom Great Britain Ireland, of Great Britain Ireland, United of Great Britain Ireland, Kingdom of Great Britain Ireland, United Kingdom of Great Britain Ireland, and Ireland, United and Ireland, Kingdom and Ireland, United Kingdom and Ireland, of and Ireland, United of and Ireland, Kingdom of and Ireland, United Kingdom of and Ireland, Great and Ireland, United Great and Ireland, Kingdom Great and Ireland, United Kingdom Great and Ireland, of Great and Ireland, United of Great and Ireland, Kingdom of Great and Ireland, United Kingdom of Great and Ireland, Britain and Ireland, United Britain and Ireland, Kingdom Britain and Ireland, United Kingdom Britain and Ireland, of Britain and Ireland, United of Britain and Ireland, Kingdom of Britain and Ireland, United Kingdom of Britain and Ireland, Great Britain and Ireland, United Great Britain and Ireland, Kingdom Great Britain and Ireland, United Kingdom Great Britain and Ireland, of Great Britain and Ireland, United of Great Britain and Ireland, Kingdom of Great Britain and Ireland, United Kingdom of Great Britain and Ireland, Northern Ireland, United Northern Ireland, Kingdom Northern Ireland, United Kingdom Northern Ireland, of Northern Ireland, United of Northern Ireland, Kingdom of Northern Ireland, United Kingdom of Northern Ireland, Great Northern Ireland, United Great Northern Ireland, Kingdom Great Northern Ireland, United Kingdom Great Northern Ireland, of Great Northern Ireland, United of Great Northern Ireland, Kingdom of Great Northern Ireland, United Kingdom of Great Northern Ireland, Britain Northern Ireland, United Britain Northern Ireland, Kingdom Britain Northern Ireland, United Kingdom Britain Northern Ireland, of Britain Northern Ireland, United of Britain Northern Ireland, Kingdom of Britain Northern Ireland, United Kingdom of Britain Northern Ireland, Great Britain Northern Ireland, United Great Britain Northern Ireland, Kingdom Great Britain Northern Ireland, United Kingdom Great Britain Northern Ireland, of Great Britain Northern Ireland, United of Great Britain Northern Ireland, Kingdom of Great Britain Northern Ireland, United Kingdom of Great Britain Northern Ireland, and Northern Ireland, United and Northern Ireland, Kingdom and Northern Ireland, United Kingdom and Northern Ireland, of and Northern Ireland, United of and Northern Ireland, Kingdom of and Northern Ireland, United Kingdom of and Northern Ireland, Great and Northern Ireland, United Great and Northern Ireland, Kingdom Great and Northern Ireland, United Kingdom Great and Northern Ireland, of Great and Northern Ireland, United of Great and Northern Ireland, Kingdom of Great and Northern Ireland, United Kingdom of Great and Northern Ireland, Britain and Northern Ireland, United Britain and Northern Ireland, Kingdom Britain and Northern Ireland, United Kingdom Britain and Northern Ireland, of Britain and Northern Ireland, United of Britain and Northern Ireland, Kingdom of Britain and Northern Ireland, United Kingdom of Britain and Northern Ireland, Great Britain and Northern Ireland, United Great Britain and Northern Ireland, Kingdom Great Britain and Northern Ireland, United Kingdom Great Britain and Northern Ireland, of Great Britain and Northern Ireland, United of Great Britain and Northern Ireland, Kingdom of Great Britain and Northern Ireland |
| geography-map-india | India | Republic of India | Republic, Republic of, Republic India, of India |
| geography-map-argentina | Argentina | Argentine Republic | Republic |
| geography-map-south-africa | South Africa | Republic of South Africa | Republic, Republic of, Republic South, Republic of South, Republic Africa, of Africa, Republic of Africa, Republic South Africa |
| geography-map-egypt | Egypt | Arab Republic of Egypt | Arab, Republic, Arab Republic, Arab of, Republic of, Arab Republic of, Arab Egypt, Republic Egypt, Arab Republic Egypt, of Egypt, Arab of Egypt, Republic of Egypt |
| geography-map-nigeria | Nigeria | Federal Republic of Nigeria | Federal, Republic, Federal Republic, Federal of, Republic of, Federal Republic of, Federal Nigeria, Republic Nigeria, Federal Republic Nigeria, of Nigeria, Federal of Nigeria, Republic of Nigeria |
| geography-map-tanzania | Tanzania | United Republic of Tanzania | United, Republic, United Republic, United of, Republic of, United Republic of, United Tanzania, Republic Tanzania, United Republic Tanzania, of Tanzania, United of Tanzania, Republic of Tanzania |
| geography-map-iran | Iran | Islamic Republic of Iran | Islamic, Republic, Islamic Republic, Islamic of, Republic of, Islamic Republic of, Islamic Iran, Republic Iran, Islamic Republic Iran, of Iran, Islamic of Iran, Republic of Iran |
| geography-map-jordan | Jordan | Hashemite Kingdom of Jordan | Hashemite, Kingdom, Hashemite Kingdom, Hashemite of, Kingdom of, Hashemite Kingdom of, Hashemite Jordan, Kingdom Jordan, Hashemite Kingdom Jordan, of Jordan, Hashemite of Jordan, Kingdom of Jordan |
| geography-map-laos | Laos | Lao PDR | PDR |
| geography-map-laos | Laos | Lao People's Democratic Republic | People's, Lao People's, Democratic, Lao Democratic, People's Democratic, Lao People's Democratic, Republic, Lao Republic, People's Republic, Lao People's Republic, Democratic Republic, Lao Democratic Republic, People's Democratic Republic |
| geography-map-saudi-arabia | Saudi Arabia | Kingdom of Saudi Arabia | Kingdom, Kingdom of, Kingdom Saudi, of Saudi, Kingdom of Saudi, Kingdom Arabia, of Arabia, Kingdom of Arabia, Kingdom Saudi Arabia |
| geography-map-syria | Syria | Syrian Arab Republic | Arab, Syrian Arab, Republic, Syrian Republic, Arab Republic |
| landmark-effiel-tower | Eiffel Tower | Tour Eiffel | Tour |
| landmark-colosseum | Colosseum | Flavian Amphitheatre | Flavian, Amphitheatre |
| landmark-statue-of-liberty | Statue of Liberty | Liberty Enlightening the World | Enlightening, Liberty Enlightening, Liberty the, Enlightening the, Liberty Enlightening the, World, Liberty World, Enlightening World, Liberty Enlightening World, the World, Liberty the World, Enlightening the World |
| landmark-christ-the-redeemer | Christ the Redeemer | Cristo Redentor | Cristo, Redentor |
| landmark-burj-khalifa | Burj Khalifa | Burj Dubai | Dubai |
| landmark-acropolis-of-athens | Acropolis of Athens | Athenian Acropolis | Athenian |
| landmark-mount-rushmore | Mount Rushmore | Mount Rushmore National Memorial | National, Mount National, Rushmore National, Mount Rushmore National, Memorial, Mount Memorial, Rushmore Memorial, Mount Rushmore Memorial, National Memorial, Mount National Memorial, Rushmore National Memorial |
| landmark-st-basils-cathedral | St. Basil's Cathedral | Cathedral of Vasily the Blessed | Cathedral of, Vasily, Cathedral Vasily, of Vasily, Cathedral of Vasily, Cathedral the, Cathedral of the, Vasily the, Cathedral Vasily the, of Vasily the, Cathedral of Vasily the, Blessed, Cathedral Blessed, of Blessed, Cathedral of Blessed, Vasily Blessed, Cathedral Vasily Blessed, of Vasily Blessed, Cathedral of Vasily Blessed, the Blessed, Cathedral the Blessed, of the Blessed, Cathedral of the Blessed, Vasily the Blessed, Cathedral Vasily the Blessed, of Vasily the Blessed |
| landmark-brandenburg-gate | Brandenburg Gate | Brandenburger Tor | Tor |
| landmark-mesa-verde | Mesa Verde | Mesa Verde National Park | National, Mesa National, Verde National, Mesa Verde National, Park, Mesa Park, Verde Park, Mesa Verde Park, National Park, Mesa National Park, Verde National Park |
| landmark-forbidden-city | Forbidden City | Zijin Cheng | Zijin, Cheng |
| landmark-st-peters-basilica | St. Peter's Basilica | Basilica di San Pietro | Basilica di, San, Basilica San, di San, Basilica di San, Pietro, Basilica Pietro, di Pietro, Basilica di Pietro, San Pietro, Basilica San Pietro, di San Pietro |
| landmark-leaning-tower-of-pisa | Leaning Tower of Pisa | Torre di Pisa | Torre, Torre di, Torre Pisa, di Pisa |
| landmark-leaning-tower-of-pisa | Leaning Tower of Pisa | Torre Pendente di Pisa | Torre, Pendente, Torre Pendente, Torre di, Pendente di, Torre Pendente di, Torre Pisa, Pendente Pisa, Torre Pendente Pisa, di Pisa, Torre di Pisa, Pendente di Pisa |
| landmark-versailles | Palace of Versailles | Chateau de Versailles | Chateau, Chateau de, Chateau Versailles, de Versailles |
| landmark-cn-tower | CN Tower | Canadian National Tower | Canadian, National, Canadian National, Canadian Tower, National Tower |
| landmark-louvre | Louvre Museum | Musee du Louvre | Musee, Musee du, Musee Louvre, du Louvre |
| landmark-mount-fuji | Mount Fuji | Mount Fujiyama | Fujiyama |
| landmark-terracotta-army | Terracotta Army | Terracotta Warriors | Warriors |
| landmark-terracotta-army | Terracotta Army | Terracotta Warriors and Horses | Warriors, Terracotta Warriors, Warriors and, Terracotta Warriors and, Horses, Terracotta Horses, Warriors Horses, Terracotta Warriors Horses, and Horses, Terracotta and Horses, Warriors and Horses |
| landmark-big-ben | Big Ben | Elizabeth Tower | Elizabeth, Tower |
| landmark-the-western-wall | Western Wall | Wailing Wall | Wailing |
| landmark-hagia-sophia-blue-mosque | Blue Mosque | Sultan Ahmed Mosque | Sultan, Ahmed, Sultan Ahmed, Sultan Mosque, Ahmed Mosque |
| landmark-hagia-sophia-blue-mosque | Blue Mosque | Sultanahmet Mosque | Sultanahmet |
| landmark-arc-de-triomphe | Arc de Triomphe | Arc de Triomphe de l'Étoile | Arc de de, Arc Triomphe de, de Triomphe de, l'Étoile, Arc l'Étoile, de l'Étoile, Arc de l'Étoile, Triomphe l'Étoile, Arc Triomphe l'Étoile, de Triomphe l'Étoile, Arc de Triomphe l'Étoile, de l'Étoile, Arc de l'Étoile, de de l'Étoile, Arc de de l'Étoile, Triomphe de l'Étoile, Arc Triomphe de l'Étoile, de Triomphe de l'Étoile |
| landmark-karnak-temple | Karnak Temple | Karnak Temple Complex | Complex, Karnak Complex, Temple Complex |
| landmark-easy-mount-rushmore-rebound | Mount Rushmore | Mount Rushmore National Memorial | National, Mount National, Rushmore National, Mount Rushmore National, Memorial, Mount Memorial, Rushmore Memorial, Mount Rushmore Memorial, National Memorial, Mount National Memorial, Rushmore National Memorial |
| landmark-easy-versailles-rebound | Palace of Versailles | Château de Versailles | Château, Château de, Château Versailles, de Versailles |
| landmark-easy-vatican-city | Vatican City | Vatican City State | Vatican State |
| landmark-easy-space-needle-rebound | Space Needle | Seattle Space Needle | Seattle, Seattle Space, Seattle Needle |
| landmark-easy-st-peters-rebound | St. Peter's Basilica | Basilica di San Pietro | Basilica di, San, Basilica San, di San, Basilica di San, Pietro, Basilica Pietro, di Pietro, Basilica di Pietro, San Pietro, Basilica San Pietro, di San Pietro |
| landmark-easy-london-eye | London Eye | Millennium Wheel | Millennium, Wheel |
| landmark-easy-rio-statue | Christ the Redeemer | Cristo Redentor | Cristo, Redentor |
| landmark-easy-colosseum-rebound | Colosseum | Flavian Amphitheatre | Flavian, Amphitheatre |
| landmark-easy-big-ben-rebound | Big Ben | Elizabeth Tower | Elizabeth, Tower |
| landmark-easy-notre-dame | Notre-Dame Cathedral | Notre-Dame de Paris | Notre-Dame de, Paris, Notre-Dame Paris, de Paris |
| landmark-easy-alcatraz | Alcatraz | The Rock | Rock |
| landmark-easy-alcatraz | Alcatraz | Alcatraz Federal Penitentiary | Federal, Alcatraz Federal, Penitentiary, Alcatraz Penitentiary, Federal Penitentiary |
| landmark-easy-alcatraz | Alcatraz | Alcatraz Prison | Prison |
| landmark-easy-louvre-rebound | Louvre Museum | Musée du Louvre | Musée, Musée du, Musée Louvre, du Louvre |
| landmark-easy-arc-de-triomphe-rebound | Arc de Triomphe | Arc de Triomphe de l'Étoile | Arc de de, Arc Triomphe de, de Triomphe de, l'Étoile, Arc l'Étoile, de l'Étoile, Arc de l'Étoile, Triomphe l'Étoile, Arc Triomphe l'Étoile, de Triomphe l'Étoile, Arc de Triomphe l'Étoile, de l'Étoile, Arc de l'Étoile, de de l'Étoile, Arc de de l'Étoile, Triomphe de l'Étoile, Arc Triomphe de l'Étoile, de Triomphe de l'Étoile |
| landmark-easy-the-alamo | The Alamo | Mission San Antonio de Valero | Mission, San, Mission San, Antonio, Mission Antonio, San Antonio, Mission San Antonio, Mission de, San de, Mission San de, Antonio de, Mission Antonio de, San Antonio de, Mission San Antonio de, Valero, Mission Valero, San Valero, Mission San Valero, Antonio Valero, Mission Antonio Valero, San Antonio Valero, Mission San Antonio Valero, de Valero, Mission de Valero, San de Valero, Mission San de Valero, Antonio de Valero, Mission Antonio de Valero, San Antonio de Valero |
| landmark-easy-the-alamo | The Alamo | Alamo Mission | Mission |
| landmark-easy-panama-canal-locks | Kennedy Space Center | John F. Kennedy Space Center | John, John F., John Kennedy, F. Kennedy, John F. Kennedy, John Space, F. Space, John F. Space, John Kennedy Space, F. Kennedy Space, John F. Kennedy Space, John Center, F. Center, John F. Center, John Kennedy Center, F. Kennedy Center, John F. Kennedy Center, John Space Center, F. Space Center, John F. Space Center, John Kennedy Space Center |
| landmark-easy-wailing-wall-rebound | Western Wall | Wailing Wall | Wailing |
| landmark-easy-trevi-fountain-coins | Trevi Fountain | Fontana di Trevi | Fontana, Fontana di, Fontana Trevi, di Trevi |
| landmark-easy-vatican-sistine | Sistine Chapel | Cappella Sistina | Cappella |
| landmark-photo-colosseum | Colosseum | Flavian Amphitheatre | Flavian, Amphitheatre |
| landmark-old-faithful | Old Faithful | Old Faithful Geyser | Geyser, Old Geyser, Faithful Geyser |
| landmark-amalfi-coast | Amalfi Coast | Costiera Amalfitana | Costiera, Amalfitana |
| what-is-the-currency-of-japan | Yen | Japanese yen | Japanese |
| us-states-motto-excelsior | New York | New York State | York State |
| us-states-erie-canal | New York | New York State | York State |
| us-states-seneca-falls | New York | New York State | York State |
| what-is-the-currency-used-in-japan | Yen | Japanese yen | Japanese |
| what-is-the-largest-island-in-the-world-by-land-area-excluding-continents | Greenland | Kalaallit Nunaat | Kalaallit, Nunaat |
| which-is-the-smallest-independent-state-in-the-world-by-land-area | Vatican City | Vatican City State | Vatican State |
| first-emperor-of-rome | Augustus | Caesar Augustus | Caesar |
| first-emperor-of-rome | Augustus | Augustus Caesar | Caesar |
| first-emperor-of-rome | Augustus | Gaius Octavius | Gaius |
| viking-explorer-america | Leif Erikson | Leif the Lucky | Leif the, Lucky, Leif Lucky, the Lucky |
| manhattan-project-leader | J. Robert Oppenheimer | Julius Robert Oppenheimer | Julius, Julius Robert, Julius Oppenheimer |
| fall-of-the-bastille-date | July 14 | July fourteenth | fourteenth |
| fall-of-the-bastille-date | July 14 | Fourteenth of July | Fourteenth, Fourteenth of, Fourteenth July, of July |
| apartheid-country | South Africa | Republic of South Africa | Republic, Republic of, Republic South, Republic of South, Republic Africa, of Africa, Republic of Africa, Republic South Africa |
| last-egyptian-pharaoh | Cleopatra VII | Cleopatra VII Philopator | Philopator, Cleopatra Philopator, VII Philopator |
| discovery-of-penicillin | Alexander Fleming | Sir Alexander Fleming | Sir Alexander, Sir Fleming |
| apartheid-end-south-africa | Nelson Mandela | Nelson Rolihlahla Mandela | Rolihlahla, Nelson Rolihlahla, Rolihlahla Mandela |
| world-war-one-trigger | Franz Ferdinand | Archduke Franz Ferdinand | Archduke, Archduke Franz, Archduke Ferdinand |
| world-war-one-trigger | Franz Ferdinand | Franz Ferdinand of Austria | Franz of, Ferdinand of, Austria, Franz Austria, Ferdinand Austria, Franz Ferdinand Austria, of Austria, Franz of Austria, Ferdinand of Austria |
| women-suffrage-us-amendment | 19th | Nineteenth Amendment | Amendment |
| women-suffrage-us-amendment | 19th | 19th Amendment | Amendment |
| soviet-union-first-leader | Vladimir Lenin | Vladimir Ilyich Lenin | Ilyich, Vladimir Ilyich, Ilyich Lenin |
| conquest-of-england-duke | William the Conqueror | William of Normandy | Normandy, William Normandy, of Normandy |
| conquest-of-england-duke | William the Conqueror | William the Bastard | Bastard, William Bastard, the Bastard |
| bolshevik-revolution-leader | Vladimir Lenin | Vladimir Ilyich Lenin | Ilyich, Vladimir Ilyich, Ilyich Lenin |
| war-of-1812-belligerents | Great Britain | United Kingdom of Great Britain and Ireland | United of, Kingdom of, United Kingdom Great, United of Great, Kingdom of Great, United Kingdom of Great, United Britain, Kingdom Britain, United Kingdom Britain, United of Britain, Kingdom of Britain, United Kingdom of Britain, United Great Britain, Kingdom Great Britain, United Kingdom Great Britain, United of Great Britain, Kingdom of Great Britain, United Kingdom of Great Britain, United and, Kingdom and, United Kingdom and, United of and, Kingdom of and, United Kingdom of and, United Great and, Kingdom Great and, United Kingdom Great and, United of Great and, Kingdom of Great and, United Kingdom of Great and, Britain and, United Britain and, Kingdom Britain and, United Kingdom Britain and, of Britain and, United of Britain and, Kingdom of Britain and, United Kingdom of Britain and, Great Britain and, United Great Britain and, Kingdom Great Britain and, United Kingdom Great Britain and, of Great Britain and, United of Great Britain and, Kingdom of Great Britain and, United Kingdom of Great Britain and, Ireland, United Ireland, Kingdom Ireland, United Kingdom Ireland, of Ireland, United of Ireland, Kingdom of Ireland, United Kingdom of Ireland, Great Ireland, United Great Ireland, Kingdom Great Ireland, United Kingdom Great Ireland, of Great Ireland, United of Great Ireland, Kingdom of Great Ireland, United Kingdom of Great Ireland, Britain Ireland, United Britain Ireland, Kingdom Britain Ireland, United Kingdom Britain Ireland, of Britain Ireland, United of Britain Ireland, Kingdom of Britain Ireland, United Kingdom of Britain Ireland, Great Britain Ireland, United Great Britain Ireland, Kingdom Great Britain Ireland, United Kingdom Great Britain Ireland, of Great Britain Ireland, United of Great Britain Ireland, Kingdom of Great Britain Ireland, United Kingdom of Great Britain Ireland, and Ireland, United and Ireland, Kingdom and Ireland, United Kingdom and Ireland, of and Ireland, United of and Ireland, Kingdom of and Ireland, United Kingdom of and Ireland, Great and Ireland, United Great and Ireland, Kingdom Great and Ireland, United Kingdom Great and Ireland, of Great and Ireland, United of Great and Ireland, Kingdom of Great and Ireland, United Kingdom of Great and Ireland, Britain and Ireland, United Britain and Ireland, Kingdom Britain and Ireland, United Kingdom Britain and Ireland, of Britain and Ireland, United of Britain and Ireland, Kingdom of Britain and Ireland, United Kingdom of Britain and Ireland, Great Britain and Ireland, United Great Britain and Ireland, Kingdom Great Britain and Ireland, United Kingdom Great Britain and Ireland, of Great Britain and Ireland, United of Great Britain and Ireland, Kingdom of Great Britain and Ireland |
| viet-minh-leader | Ho Chi Minh | Uncle Ho | Uncle |
| mongol-empire-founder | Genghis Khan | Chinggis Khan | Chinggis |
| first-man-in-space | Yuri Gagarin | Yuri Alekseyevich Gagarin | Alekseyevich, Yuri Alekseyevich, Alekseyevich Gagarin |
| spanish-armada-defeat | Elizabeth I | Queen Elizabeth I | Queen, Queen Elizabeth, Queen I |
| spanish-armada-defeat | Elizabeth I | Elizabeth the First | Elizabeth the, First, Elizabeth First, the First |
| fall-of-berlin-wall-leader | Mikhail Gorbachev | Mikhail Sergeyevich Gorbachev | Sergeyevich, Mikhail Sergeyevich, Sergeyevich Gorbachev |
| who-developed-the-first-successful-polio-vaccine | Jonas Salk | Jonas Edward Salk | Edward, Jonas Edward, Edward Salk |
| quote-marilyn-monroe-imperfect | Marilyn Monroe | Norma Jeane Mortenson | Norma, Jeane, Norma Jeane, Mortenson, Norma Mortenson, Jeane Mortenson |
| quote-marilyn-monroe-imperfect | Marilyn Monroe | Norma Jeane Baker | Norma, Jeane, Norma Jeane, Baker, Norma Baker, Jeane Baker |
| first-circumnavigation-leader | Ferdinand Magellan | Fernão de Magalhães | Fernão, Fernão de, Magalhães, Fernão Magalhães, de Magalhães |
| first-circumnavigation-leader | Ferdinand Magellan | Fernando de Magallanes | Fernando, Fernando de, Magallanes, Fernando Magallanes, de Magallanes |
| rossetta-stone-discovery | Hieroglyphics | Egyptian hieroglyphs | Egyptian |
| rossetta-stone-discovery | Hieroglyphics | Egyptian hieroglyphics | Egyptian |
| boxing-rebellion-location | China | Qing China | Qing |
| boxing-rebellion-location | China | Qing Empire | Qing, Empire |
| first-woman-nobel-prize | Marie Curie | Marie Skłodowska Curie | Skłodowska, Marie Skłodowska, Skłodowska Curie |
| first-woman-nobel-prize | Marie Curie | Maria Skłodowska Curie | Skłodowska, Maria Skłodowska, Skłodowska Curie |
| first-artificial-satellite | Sputnik | Sputnik 1 | 1 |
| first-person-on-moon | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| second-person-on-moon | Buzz Aldrin | Edwin Aldrin | Edwin |
| second-person-on-moon | Buzz Aldrin | Edwin Eugene Aldrin | Edwin, Eugene, Edwin Eugene, Edwin Aldrin, Eugene Aldrin |
| first-woman-to-win-nobel-prize | Marie Curie | Marie Skłodowska Curie | Skłodowska, Marie Skłodowska, Skłodowska Curie |
| first-woman-to-win-nobel-prize | Marie Curie | Madame Curie | Madame |
| first-man-on-moon | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| longest-reigning-british-monarch | Queen Elizabeth II | Elizabeth the Second | Elizabeth the, Second, Elizabeth Second, the Second |
| longest-reigning-british-monarch | Queen Elizabeth II | Queen Elizabeth the Second | Queen the, Elizabeth the, Second, Queen Second, Elizabeth Second, Queen Elizabeth Second, the Second, Queen the Second, Elizabeth the Second |
| first-emperor-of-roman-empire | Augustus | Caesar Augustus | Caesar |
| first-emperor-of-roman-empire | Augustus | Augustus Caesar | Caesar |
| first-emperor-of-roman-empire | Augustus | Gaius Octavius | Gaius |
| first-african-american-us-president | Barack Obama | Barack Hussein Obama II | Hussein, Barack Hussein, Hussein Obama, Barack Hussein Obama, Barack II, Hussein II, Barack Hussein II, Obama II, Hussein Obama II |
| first-person-to-win-two-nobel-prizes | Marie Curie | Marie Skłodowska Curie | Skłodowska, Marie Skłodowska, Skłodowska Curie |
| first-person-to-win-two-nobel-prizes | Marie Curie | Madame Curie | Madame |
| first-man-to-fly-across-atlantic | Charles Lindbergh | Charles Augustus Lindbergh | Augustus, Charles Augustus, Augustus Lindbergh |
| first-person-to-climb-mt-everest | Edmund Hillary | Sir Edmund Hillary | Sir Edmund, Sir Hillary |
| first-us-president-resign | Richard Nixon | Richard Milhous Nixon | Milhous, Richard Milhous, Milhous Nixon |
| gulf-war-operation-name | Desert Storm | Operation Desert Storm | Operation, Operation Desert, Operation Storm |
| russian-revolution-leader | Vladimir Lenin | Vladimir Ilyich Lenin | Ilyich, Vladimir Ilyich, Ilyich Lenin |
| russian-revolution-leader | Vladimir Lenin | Vladimir Ilyich Ulyanov | Ilyich, Vladimir Ilyich, Ulyanov, Vladimir Ulyanov, Ilyich Ulyanov |
| watergate-president | Richard Nixon | Richard Milhous Nixon | Milhous, Richard Milhous, Milhous Nixon |
| indian-independence-leader | Mahatma Gandhi | Mohandas Gandhi | Mohandas |
| indian-independence-leader | Mahatma Gandhi | Mohandas Karamchand Gandhi | Mohandas, Karamchand, Mohandas Karamchand, Mohandas Gandhi, Karamchand Gandhi |
| south-africa-apartheid-leader | Nelson Mandela | Nelson Rolihlahla Mandela | Rolihlahla, Nelson Rolihlahla, Rolihlahla Mandela |
| chinese-revolution-leader | Mao Zedong | Mao Tse-tung | Tse-tung |
| chinese-revolution-leader | Mao Zedong | Chairman Mao | Chairman |
| first-woman-vice-president | Kamala Harris | Kamala Devi Harris | Devi, Kamala Devi, Devi Harris |
| silk-road-trade-network | Silk Road | Silk Route | Route |
| feudalism-medieval-europe | Feudalism | Feudal system | Feudal, system |
| roman-amphitheater-gladiators | Colosseum | Flavian Amphitheatre | Flavian, Amphitheatre |
| portugal-spice-trade | Portugal | Portuguese Empire | Portuguese, Empire |
| berlin-conference-africa | Berlin Conference | Congo Conference | Congo |
| berlin-conference-africa | Berlin Conference | West Africa Conference | Africa, West Africa, West Conference, Africa Conference |
| first-us-president-born-outside-continental-us | Barack Obama | Barack Hussein Obama | Hussein, Barack Hussein, Hussein Obama |
| first-us-president-to-serve-non-consecutive-terms | Grover Cleveland | Stephen Grover Cleveland | Stephen, Stephen Grover, Stephen Cleveland |
| first-person-to-discover-penicillin | Alexander Fleming | Sir Alexander Fleming | Sir Alexander, Sir Fleming |
| pearl-harbor-attack | Pearl Harbor | Attack on Pearl Harbor | Attack, Attack on, Attack Pearl, on Pearl, Attack on Pearl, Attack Harbor, on Harbor, Attack on Harbor, Attack Pearl Harbor |
| brown-v-board | Brown v. Board of Education | Brown v. Board of Education of Topeka | Brown v. Board of of, Brown v. Board Education of, Brown v. of Education of, Brown Board of Education of, v. Board of Education of, Topeka, Brown Topeka, v. Topeka, Brown v. Topeka, Board Topeka, Brown Board Topeka, v. Board Topeka, Brown v. Board Topeka, of Topeka, Brown of Topeka, v. of Topeka, Brown v. of Topeka, Board of Topeka, Brown Board of Topeka, v. Board of Topeka, Brown v. Board of Topeka, Education Topeka, Brown Education Topeka, v. Education Topeka, Brown v. Education Topeka, Board Education Topeka, Brown Board Education Topeka, v. Board Education Topeka, Brown v. Board Education Topeka, of Education Topeka, Brown of Education Topeka, v. of Education Topeka, Brown v. of Education Topeka, Board of Education Topeka, Brown Board of Education Topeka, v. Board of Education Topeka, Brown v. Board of Education Topeka, of Topeka, Brown of Topeka, v. of Topeka, Brown v. of Topeka, Board of Topeka, Brown Board of Topeka, v. Board of Topeka, Brown v. Board of Topeka, of of Topeka, Brown of of Topeka, v. of of Topeka, Brown v. of of Topeka, Board of of Topeka, Brown Board of of Topeka, v. Board of of Topeka, Brown v. Board of of Topeka, Education of Topeka, Brown Education of Topeka, v. Education of Topeka, Brown v. Education of Topeka, Board Education of Topeka, Brown Board Education of Topeka, v. Board Education of Topeka, Brown v. Board Education of Topeka, of Education of Topeka, Brown of Education of Topeka, v. of Education of Topeka, Brown v. of Education of Topeka, Board of Education of Topeka, Brown Board of Education of Topeka, v. Board of Education of Topeka |
| alexander-the-great-persian-empire | Alexander the Great | Alexander III of Macedon | Alexander of, III of, Macedon, Alexander Macedon, III Macedon, Alexander III Macedon, of Macedon, Alexander of Macedon, III of Macedon |
| alexander-the-great-persian-empire | Alexander the Great | Alexander of Macedon | Alexander of, Macedon, Alexander Macedon, of Macedon |
| east-india-company | East India Company | English East India Company | English, English East, English India, English East India, English Company, English East Company, English India Company |
| east-india-company | East India Company | Honourable East India Company | Honourable, Honourable East, Honourable India, Honourable East India, Honourable Company, Honourable East Company, Honourable India Company |
| jamestown-first-settlement | Jamestown | Jamestown, Virginia | Virginia |
| common-sense-pamphlet-author | Thomas Paine | Tom Paine | Tom |
| web-du-bois-naacp | W.E.B. Du Bois | William Edward Burghardt Du Bois | William, Edward, William Edward, Burghardt, William Burghardt, Edward Burghardt, William Edward Burghardt, William Du, Edward Du, William Edward Du, Burghardt Du, William Burghardt Du, Edward Burghardt Du, William Edward Burghardt Du, William Bois, Edward Bois, William Edward Bois, Burghardt Bois, William Burghardt Bois, Edward Burghardt Bois, William Edward Burghardt Bois, William Du Bois, Edward Du Bois, William Edward Du Bois, Burghardt Du Bois, William Burghardt Du Bois, Edward Burghardt Du Bois |
| stock-market-crash-1929 | Stock Market Crash | Wall Street Crash | Wall, Street, Wall Street, Wall Crash, Street Crash |
| stock-market-crash-1929 | Stock Market Crash | Crash of 1929 | Crash of, 1929, Crash 1929, of 1929 |
| stock-market-crash-1929 | Stock Market Crash | Stock Market Crash of 1929 | Stock of, Market of, Stock Market of, Crash of, Stock Crash of, 1929, Stock 1929, Market 1929, Stock Market 1929, Crash 1929, Stock Crash 1929, Market Crash 1929, Stock Market Crash 1929, of 1929, Stock of 1929, Market of 1929, Stock Market of 1929, Crash of 1929, Stock Crash of 1929, Market Crash of 1929 |
| warsaw-pact | Warsaw Pact | Warsaw Treaty | Treaty |
| warsaw-pact | Warsaw Pact | Warsaw Treaty Organization | Treaty, Warsaw Treaty, Organization, Warsaw Organization, Treaty Organization |
| whiskey-rebellion | Whiskey Rebellion | Whiskey Insurrection | Insurrection |
| transcontinental-railroad | Transcontinental Railroad | First Transcontinental Railroad | First, First Transcontinental, First Railroad |
| transcontinental-railroad | Transcontinental Railroad | Pacific Railroad | Pacific |
| d-day-normandy | D-Day | Operation Neptune | Neptune |
| marshall-plan | Marshall Plan | European Recovery Program | European, Recovery, European Recovery, Program, European Program, Recovery Program |
| who-was-the-first-person-to-step-on-the-moon | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| who-is-credited-with-inventing-the-world-wide-web | Tim Berners-Lee | Sir Tim Berners-Lee | Sir Tim |
| who-is-credited-with-inventing-the-world-wide-web | Tim Berners-Lee | Timothy Berners-Lee | Timothy |
| peter-the-great-russia | Peter the Great | Peter I of Russia | Peter I of, Russia, Peter Russia, I Russia, Peter I Russia, of Russia, Peter of Russia, I of Russia |
| peter-the-great-russia | Peter the Great | Peter the First | First, Peter First, the First |
| quote-nelson-mandela-impossible | Nelson Mandela | Nelson Rolihlahla Mandela | Rolihlahla, Nelson Rolihlahla, Rolihlahla Mandela |
| quote-rosa-parks-tired | Rosa Parks | Rosa Louise Parks | Louise, Rosa Louise, Louise Parks |
| quote-marie-curie-fear | Marie Curie | Marie Skłodowska Curie | Skłodowska, Marie Skłodowska, Skłodowska Curie |
| quote-marie-curie-fear | Marie Curie | Maria Skłodowska Curie | Skłodowska, Maria Skłodowska, Skłodowska Curie |
| quote-eleanor-roosevelt-consent | Eleanor Roosevelt | Anna Eleanor Roosevelt | Anna, Anna Eleanor, Anna Roosevelt |
| quote-amelia-earhart-decision | Amelia Earhart | Amelia Mary Earhart | Mary, Amelia Mary, Mary Earhart |
| quote-princess-diana-marriage | Princess Diana | Diana Spencer | Spencer |
| quote-princess-diana-marriage | Princess Diana | Diana, Princess of Wales | Diana, Princess, Diana, of, Princess of, Diana, Princess of, Wales, Diana, Wales, Princess Wales, Diana, Princess Wales, of Wales, Diana, of Wales, Princess of Wales |
| quote-princess-diana-marriage | Princess Diana | Lady Diana | Lady |
| quote-princess-diana-marriage | Princess Diana | Lady Di | Lady |
| quote-mother-teresa-love | Mother Teresa | Teresa of Calcutta | Teresa of, Calcutta, Teresa Calcutta, of Calcutta |
| quote-mother-teresa-love | Mother Teresa | Saint Teresa of Calcutta | Saint Teresa, Teresa of, Saint Teresa of, Calcutta, Saint Calcutta, Teresa Calcutta, Saint Teresa Calcutta, of Calcutta, Saint of Calcutta, Teresa of Calcutta |
| quote-mother-teresa-love | Mother Teresa | Agnes Gonxha Bojaxhiu | Agnes, Gonxha, Agnes Gonxha, Bojaxhiu, Agnes Bojaxhiu, Gonxha Bojaxhiu |
| quote-margaret-thatcher-turning | Margaret Thatcher | Margaret Hilda Thatcher | Hilda, Margaret Hilda, Hilda Thatcher |
| quote-thomas-edison-genius | Thomas Edison | Thomas Alva Edison | Alva, Thomas Alva, Alva Edison |
| quote-winston-churchill-blood | Winston Churchill | Winston Leonard Spencer Churchill | Leonard, Winston Leonard, Spencer, Winston Spencer, Leonard Spencer, Winston Leonard Spencer, Leonard Churchill, Winston Leonard Churchill, Spencer Churchill, Winston Spencer Churchill, Leonard Spencer Churchill |
| quote-gandhi-change | Mahatma Gandhi | Mohandas Gandhi | Mohandas |
| quote-gandhi-change | Mahatma Gandhi | Mohandas Karamchand Gandhi | Mohandas, Karamchand, Mohandas Karamchand, Mohandas Gandhi, Karamchand Gandhi |
| quote-neil-armstrong-step | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| ottoman-empire-sick-man-of-europe | Ottoman Empire | Turkish Empire | Turkish, Empire |
| articles-of-confederation | Articles of Confederation | Articles of Confederation and Perpetual Union | Articles and, Articles of and, Confederation and, Articles Confederation and, of Confederation and, Articles of Confederation and, Perpetual, Articles Perpetual, of Perpetual, Articles of Perpetual, Confederation Perpetual, Articles Confederation Perpetual, of Confederation Perpetual, Articles of Confederation Perpetual, and Perpetual, Articles and Perpetual, of and Perpetual, Articles of and Perpetual, Confederation and Perpetual, Articles Confederation and Perpetual, of Confederation and Perpetual, Articles of Confederation and Perpetual, Union, Articles Union, of Union, Articles of Union, Confederation Union, Articles Confederation Union, of Confederation Union, Articles of Confederation Union, and Union, Articles and Union, of and Union, Articles of and Union, Confederation and Union, Articles Confederation and Union, of Confederation and Union, Articles of Confederation and Union, Perpetual Union, Articles Perpetual Union, of Perpetual Union, Articles of Perpetual Union, Confederation Perpetual Union, Articles Confederation Perpetual Union, of Confederation Perpetual Union, Articles of Confederation Perpetual Union, and Perpetual Union, Articles and Perpetual Union, of and Perpetual Union, Articles of and Perpetual Union, Confederation and Perpetual Union, Articles Confederation and Perpetual Union, of Confederation and Perpetual Union |
| republican-party-founding | Republican Party | Grand Old Party | Grand, Grand Old, Grand Party |
| homestead-strike | Homestead Strike | Homestead Steel Strike | Steel, Homestead Steel, Steel Strike |
| harlem-renaissance | Harlem Renaissance | New Negro Movement | Negro, New Negro, Movement, New Movement, Negro Movement |
| harlem-renaissance | Harlem Renaissance | Negro Renaissance | Negro |
| history-cleopatra-pyramids-iphone | The iPhone | Apple iPhone | Apple |
| which-french-general-rose-to-prominence-during-the-french-revolution-and-later-crowned-himself-emperor-of-the-french | Napoleon Bonaparte | Emperor Napoleon | Emperor |
| what-significant-event-occurred-on-july-4-1776-in-the-united-states | Declaration of Independence | United States Declaration of Independence | United, States, United States, United Declaration, States Declaration, United States Declaration, United of, States of, United States of, United Declaration of, States Declaration of, United States Declaration of, United Independence, States Independence, United States Independence, United Declaration Independence, States Declaration Independence, United States Declaration Independence, United of Independence, States of Independence, United States of Independence, United Declaration of Independence, States Declaration of Independence |
| what-significant-event-occurred-on-july-4-1776-in-the-united-states | Declaration of Independence | American Declaration of Independence | American, American Declaration, American of, American Declaration of, American Independence, American Declaration Independence, American of Independence |
| sputnik-1-first-country | Soviet Union | Union of Soviet Socialist Republics | Union, Union of, Soviet, Union Soviet, of Soviet, Union of Soviet, Socialist, Union Socialist, of Socialist, Union of Socialist, Soviet Socialist, Union Soviet Socialist, of Soviet Socialist, Union of Soviet Socialist, Republics, Union Republics, of Republics, Union of Republics, Soviet Republics, Union Soviet Republics, of Soviet Republics, Union of Soviet Republics, Socialist Republics, Union Socialist Republics, of Socialist Republics, Union of Socialist Republics, Soviet Socialist Republics, Union Soviet Socialist Republics, of Soviet Socialist Republics |
| which-egyptian-queen-was-known-for-her-relationships-with-julius-caesar-and-mark-antony | Cleopatra VII | Cleopatra the Seventh | Cleopatra the, Seventh, Cleopatra Seventh, the Seventh |
| which-egyptian-queen-was-known-for-her-relationships-with-julius-caesar-and-mark-antony | Cleopatra VII | Cleopatra VII Philopator | Philopator, Cleopatra Philopator, VII Philopator |
| assassination-franz-ferdinand-war | Franz Ferdinand | Archduke Franz Ferdinand of Austria | Archduke of, Franz of, Archduke Franz of, Ferdinand of, Archduke Ferdinand of, Austria, Archduke Austria, Franz Austria, Archduke Franz Austria, Ferdinand Austria, Archduke Ferdinand Austria, Franz Ferdinand Austria, Archduke Franz Ferdinand Austria, of Austria, Archduke of Austria, Franz of Austria, Archduke Franz of Austria, Ferdinand of Austria, Archduke Ferdinand of Austria, Franz Ferdinand of Austria |
| julius-caesar-assassination | Julius Caesar | Gaius Julius Caesar | Gaius, Gaius Julius, Gaius Caesar |
| winston-churchill-wwii-pm | Winston Churchill | Sir Winston Churchill | Sir Winston, Sir Churchill |
| joan-of-arc-orleans | Joan of Arc | Jeanne d'Arc | Jeanne, d'Arc |
| joan-of-arc-orleans | Joan of Arc | Saint Joan of Arc | Saint Joan, Saint Joan of, Saint Arc, Saint Joan Arc, Saint of Arc |
| joan-of-arc-orleans | Joan of Arc | Maid of Orléans | Maid, Maid of, Orléans, Maid Orléans, of Orléans |
| catherine-the-great-russia | Catherine the Great | Catherine II of Russia | Russia, Catherine Russia, II Russia, Catherine II Russia, of Russia, Catherine of Russia, II of Russia |
| catherine-the-great-russia | Catherine the Great | Catherine the Second | Second, Catherine Second, the Second |
| captain-james-cook-australia | James Cook | Captain James Cook | Captain James |
| donner-party-tragedy | Donner Party | Donner-Reed Party | Donner-Reed |
| saladin-crusades-jerusalem | Saladin | Salah ad-Din | Salah, ad-Din |
| saladin-crusades-jerusalem | Saladin | Salah ad-Din Yusuf ibn Ayyub | Salah, ad-Din, Salah ad-Din, Yusuf, Salah Yusuf, ad-Din Yusuf, Salah ad-Din Yusuf, ibn, Salah ibn, ad-Din ibn, Salah ad-Din ibn, Yusuf ibn, Salah Yusuf ibn, ad-Din Yusuf ibn, Salah ad-Din Yusuf ibn, Ayyub, Salah Ayyub, ad-Din Ayyub, Salah ad-Din Ayyub, Yusuf Ayyub, Salah Yusuf Ayyub, ad-Din Yusuf Ayyub, Salah ad-Din Yusuf Ayyub, ibn Ayyub, Salah ibn Ayyub, ad-Din ibn Ayyub, Salah ad-Din ibn Ayyub, Yusuf ibn Ayyub, Salah Yusuf ibn Ayyub, ad-Din Yusuf ibn Ayyub |
| mary-i-bloody-mary | Mary I | Mary the First | Mary the, First, Mary First, the First |
| mary-i-bloody-mary | Mary I | Queen Mary I | Queen, Queen Mary, Queen I |
| irish-potato-famine | Irish Potato Famine | Great Hunger | Hunger |
| irish-potato-famine | Irish Potato Famine | An Gorta Mór | Gorta, An Gorta, Mór, An Mór, Gorta Mór |
| battle-of-little-bighorn | Little Bighorn | Battle of the Greasy Grass | Battle the, Battle of the, Greasy, Battle Greasy, of Greasy, Battle of Greasy, the Greasy, Battle the Greasy, of the Greasy, Battle of the Greasy, Grass, Battle Grass, of Grass, Battle of Grass, the Grass, Battle the Grass, of the Grass, Battle of the Grass, Greasy Grass, Battle Greasy Grass, of Greasy Grass, Battle of Greasy Grass, the Greasy Grass, Battle the Greasy Grass, of the Greasy Grass |
| thomas-edison-light-bulb | Thomas Edison | Thomas Alva Edison | Alva, Thomas Alva, Alva Edison |
| lewis-and-clark-expedition | Lewis and Clark | Meriwether Lewis and William Clark | Meriwether, Meriwether Lewis, Meriwether and, Meriwether Lewis and, William, Meriwether William, Lewis William, Meriwether Lewis William, and William, Meriwether and William, Lewis and William, Meriwether Lewis and William, Meriwether Clark, Meriwether Lewis Clark, Meriwether and Clark, Meriwether Lewis and Clark, William Clark, Meriwether William Clark, Lewis William Clark, Meriwether Lewis William Clark, and William Clark, Meriwether and William Clark, Lewis and William Clark |
| statue-of-liberty-gift | Statue of Liberty | Liberty Enlightening the World | Enlightening, Liberty Enlightening, Liberty the, Enlightening the, Liberty Enlightening the, World, Liberty World, Enlightening World, Liberty Enlightening World, the World, Liberty the World, Enlightening the World |
| mount-rushmore-sculpture | Mount Rushmore | Mount Rushmore National Memorial | National, Mount National, Rushmore National, Mount Rushmore National, Memorial, Mount Memorial, Rushmore Memorial, Mount Rushmore Memorial, National Memorial, Mount National Memorial, Rushmore National Memorial |
| battle-of-yorktown-1781 | Yorktown | Siege of Yorktown | Siege, Siege of, Siege Yorktown |
| house-of-representatives-lower-chamber | House of Representatives | United States House of Representatives | United of, States of, United States of, United House of, States House of, United Representatives, States Representatives, United States Representatives, United House Representatives, States House Representatives, United States House Representatives, United of Representatives, States of Representatives, United States of Representatives, United House of Representatives, States House of Representatives |
| house-of-representatives-lower-chamber | House of Representatives | US House of Representatives | US of, US Representatives, US House Representatives, US of Representatives |
| vice-president-senate-president | Vice President | Vice President of the United States | Vice of, President of, Vice the, President the, Vice President the, Vice of the, President of the, Vice President of the, United, Vice United, President United, Vice President United, of United, Vice of United, President of United, Vice President of United, the United, Vice the United, President the United, Vice President the United, of the United, Vice of the United, President of the United, Vice President of the United, States, Vice States, President States, Vice President States, of States, Vice of States, President of States, Vice President of States, the States, Vice the States, President the States, Vice President the States, of the States, Vice of the States, President of the States, Vice President of the States, United States, Vice United States, President United States, Vice President United States, of United States, Vice of United States, President of United States, Vice President of United States, the United States, Vice the United States, President the United States, Vice President the United States, of the United States, Vice of the United States, President of the United States |
| vice-president-senate-president | Vice President | US Vice President | US, US Vice, US President |
| speaker-of-the-house-succession | Speaker of the House | Speaker of the House of Representatives | Speaker of the of, Speaker of House of, Speaker the House of, Representatives, Speaker Representatives, of Representatives, Speaker of Representatives, the Representatives, Speaker the Representatives, of the Representatives, Speaker of the Representatives, House Representatives, Speaker House Representatives, of House Representatives, Speaker of House Representatives, the House Representatives, Speaker the House Representatives, of the House Representatives, Speaker of the House Representatives, of Representatives, Speaker of Representatives, of of Representatives, Speaker of of Representatives, the of Representatives, Speaker the of Representatives, of the of Representatives, Speaker of the of Representatives, House of Representatives, Speaker House of Representatives, of House of Representatives, Speaker of House of Representatives, the House of Representatives, Speaker the House of Representatives, of the House of Representatives |
| speaker-of-the-house-succession | Speaker of the House | Speaker of the United States House of Representatives | United, Speaker United, of United, Speaker of United, the United, Speaker the United, of the United, Speaker of the United, States, Speaker States, of States, Speaker of States, the States, Speaker the States, of the States, Speaker of the States, United States, Speaker United States, of United States, Speaker of United States, the United States, Speaker the United States, of the United States, Speaker of the United States, United House, Speaker United House, of United House, Speaker of United House, the United House, Speaker the United House, of the United House, Speaker of the United House, States House, Speaker States House, of States House, Speaker of States House, the States House, Speaker the States House, of the States House, Speaker of the States House, United States House, Speaker United States House, of United States House, Speaker of United States House, the United States House, Speaker the United States House, of the United States House, Speaker of the United States House, Speaker of the of, United of, Speaker United of, of United of, Speaker of United of, the United of, Speaker the United of, of the United of, Speaker of the United of, States of, Speaker States of, of States of, Speaker of States of, the States of, Speaker the States of, of the States of, Speaker of the States of, United States of, Speaker United States of, of United States of, Speaker of United States of, the United States of, Speaker the United States of, of the United States of, Speaker of the United States of, Speaker of House of, Speaker the House of, United House of, Speaker United House of, of United House of, Speaker of United House of, the United House of, Speaker the United House of, of the United House of, Speaker of the United House of, States House of, Speaker States House of, of States House of, Speaker of States House of, the States House of, Speaker the States House of, of the States House of, Speaker of the States House of, United States House of, Speaker United States House of, of United States House of, Speaker of United States House of, the United States House of, Speaker the United States House of, of the United States House of, Speaker of the United States House of, Representatives, Speaker Representatives, of Representatives, Speaker of Representatives, the Representatives, Speaker the Representatives, of the Representatives, Speaker of the Representatives, United Representatives, Speaker United Representatives, of United Representatives, Speaker of United Representatives, the United Representatives, Speaker the United Representatives, of the United Representatives, Speaker of the United Representatives, States Representatives, Speaker States Representatives, of States Representatives, Speaker of States Representatives, the States Representatives, Speaker the States Representatives, of the States Representatives, Speaker of the States Representatives, United States Representatives, Speaker United States Representatives, of United States Representatives, Speaker of United States Representatives, the United States Representatives, Speaker the United States Representatives, of the United States Representatives, Speaker of the United States Representatives, House Representatives, Speaker House Representatives, of House Representatives, Speaker of House Representatives, the House Representatives, Speaker the House Representatives, of the House Representatives, Speaker of the House Representatives, United House Representatives, Speaker United House Representatives, of United House Representatives, Speaker of United House Representatives, the United House Representatives, Speaker the United House Representatives, of the United House Representatives, Speaker of the United House Representatives, States House Representatives, Speaker States House Representatives, of States House Representatives, Speaker of States House Representatives, the States House Representatives, Speaker the States House Representatives, of the States House Representatives, Speaker of the States House Representatives, United States House Representatives, Speaker United States House Representatives, of United States House Representatives, Speaker of United States House Representatives, the United States House Representatives, Speaker the United States House Representatives, of the United States House Representatives, Speaker of the United States House Representatives, of Representatives, Speaker of Representatives, of of Representatives, Speaker of of Representatives, the of Representatives, Speaker the of Representatives, of the of Representatives, Speaker of the of Representatives, United of Representatives, Speaker United of Representatives, of United of Representatives, Speaker of United of Representatives, the United of Representatives, Speaker the United of Representatives, of the United of Representatives, Speaker of the United of Representatives, States of Representatives, Speaker States of Representatives, of States of Representatives, Speaker of States of Representatives, the States of Representatives, Speaker the States of Representatives, of the States of Representatives, Speaker of the States of Representatives, United States of Representatives, Speaker United States of Representatives, of United States of Representatives, Speaker of United States of Representatives, the United States of Representatives, Speaker the United States of Representatives, of the United States of Representatives, Speaker of the United States of Representatives, House of Representatives, Speaker House of Representatives, of House of Representatives, Speaker of House of Representatives, the House of Representatives, Speaker the House of Representatives, of the House of Representatives, Speaker of the House of Representatives, United House of Representatives, Speaker United House of Representatives, of United House of Representatives, Speaker of United House of Representatives, the United House of Representatives, Speaker the United House of Representatives, of the United House of Representatives, Speaker of the United House of Representatives, States House of Representatives, Speaker States House of Representatives, of States House of Representatives, Speaker of States House of Representatives, the States House of Representatives, Speaker the States House of Representatives, of the States House of Representatives, Speaker of the States House of Representatives, United States House of Representatives, Speaker United States House of Representatives, of United States House of Representatives, Speaker of United States House of Representatives, the United States House of Representatives, Speaker the United States House of Representatives, of the United States House of Representatives |
| march-on-washington-1963 | March on Washington | March on Washington for Jobs and Freedom | March for, March on for, Washington for, March Washington for, on Washington for, March on Washington for, Jobs, March Jobs, on Jobs, March on Jobs, Washington Jobs, March Washington Jobs, on Washington Jobs, March on Washington Jobs, for Jobs, March for Jobs, on for Jobs, March on for Jobs, Washington for Jobs, March Washington for Jobs, on Washington for Jobs, March on Washington for Jobs, March and, March on and, Washington and, March Washington and, on Washington and, March on Washington and, March for and, March on for and, Washington for and, March Washington for and, on Washington for and, March on Washington for and, Jobs and, March Jobs and, on Jobs and, March on Jobs and, Washington Jobs and, March Washington Jobs and, on Washington Jobs and, March on Washington Jobs and, for Jobs and, March for Jobs and, on for Jobs and, March on for Jobs and, Washington for Jobs and, March Washington for Jobs and, on Washington for Jobs and, March on Washington for Jobs and, Freedom, March Freedom, on Freedom, March on Freedom, Washington Freedom, March Washington Freedom, on Washington Freedom, March on Washington Freedom, for Freedom, March for Freedom, on for Freedom, March on for Freedom, Washington for Freedom, March Washington for Freedom, on Washington for Freedom, March on Washington for Freedom, Jobs Freedom, March Jobs Freedom, on Jobs Freedom, March on Jobs Freedom, Washington Jobs Freedom, March Washington Jobs Freedom, on Washington Jobs Freedom, March on Washington Jobs Freedom, for Jobs Freedom, March for Jobs Freedom, on for Jobs Freedom, March on for Jobs Freedom, Washington for Jobs Freedom, March Washington for Jobs Freedom, on Washington for Jobs Freedom, March on Washington for Jobs Freedom, and Freedom, March and Freedom, on and Freedom, March on and Freedom, Washington and Freedom, March Washington and Freedom, on Washington and Freedom, March on Washington and Freedom, for and Freedom, March for and Freedom, on for and Freedom, March on for and Freedom, Washington for and Freedom, March Washington for and Freedom, on Washington for and Freedom, March on Washington for and Freedom, Jobs and Freedom, March Jobs and Freedom, on Jobs and Freedom, March on Jobs and Freedom, Washington Jobs and Freedom, March Washington Jobs and Freedom, on Washington Jobs and Freedom, March on Washington Jobs and Freedom, for Jobs and Freedom, March for Jobs and Freedom, on for Jobs and Freedom, March on for Jobs and Freedom, Washington for Jobs and Freedom, March Washington for Jobs and Freedom, on Washington for Jobs and Freedom |
| apollo-program-moon | Apollo | Project Apollo | Project |
| harriet-tubman-railroad | Harriet Tubman | Araminta Ross | Araminta, Ross |
| sojourner-truth-speech | Sojourner Truth | Isabella Baumfree | Isabella, Baumfree |
| dred-scott-decision | Dred Scott | Dred Scott decision | decision, Dred decision, Scott decision |
| roaring-twenties-decade | Roaring Twenties | Jazz Age | Jazz, Age |
| us-capitol-building | Capitol | United States Capitol Building | United Building, States Building, United States Building, United Capitol Building, States Capitol Building |
| camp-david-retreat | Camp David | Naval Support Facility Thurmont | Naval, Support, Naval Support, Facility, Naval Facility, Support Facility, Naval Support Facility, Thurmont, Naval Thurmont, Support Thurmont, Naval Support Thurmont, Facility Thurmont, Naval Facility Thurmont, Support Facility Thurmont |
| federalism-government-system | Federalism | Federal system | Federal, system |
| eisenhower-interstate-highway | Dwight D. Eisenhower | Dwight David Eisenhower | David, Dwight David, David Eisenhower |
| johnson-civil-rights-act | Lyndon B. Johnson | Lyndon Baines Johnson | Baines, Lyndon Baines, Baines Johnson |
| nixon-environmental-protection-agency | Richard Nixon | Richard Milhous Nixon | Milhous, Richard Milhous, Milhous Nixon |
| wilson-national-park-service | Woodrow Wilson | Thomas Woodrow Wilson | Thomas, Thomas Woodrow, Thomas Wilson |
| declaration-independence-purpose | Great Britain | Kingdom of Great Britain | Kingdom of, Kingdom of Great, Kingdom Britain, Kingdom of Britain, Kingdom Great Britain |
| supreme-court-highest-court | Supreme Court | Supreme Court of the United States | Supreme of, Court of, Supreme the, Court the, Supreme Court the, Supreme of the, Court of the, Supreme Court of the, of United, Supreme of United, Court of United, Supreme Court of United, Supreme the United, Court the United, Supreme Court the United, of the United, Supreme of the United, Court of the United, Supreme Court of the United, of States, Supreme of States, Court of States, Supreme Court of States, Supreme the States, Court the States, Supreme Court the States, of the States, Supreme of the States, Court of the States, Supreme Court of the States, Supreme Court United States, of United States, Supreme of United States, Court of United States, Supreme Court of United States, Supreme the United States, Court the United States, Supreme Court the United States, of the United States, Supreme of the United States, Court of the United States |
| two-major-political-parties | Democratic and Republican | Democratic Party and Republican Party | Democratic Party, Democratic Party and, Party Republican, Democratic Party Republican, Party and Republican, Democratic Party and Republican, Democratic Party, Democratic Party Party, Democratic and Party, Democratic Party and Party, Republican Party, Democratic Republican Party, Party Republican Party, Democratic Party Republican Party, and Republican Party, Democratic and Republican Party, Party and Republican Party |
| war-north-and-south-name | Civil War | American Civil War | American, American Civil, American War |
| war-north-and-south-name | Civil War | War Between the States | Between, War Between, War the, Between the, War Between the, States, War States, Between States, War Between States, the States, War the States, Between the States |
| president-world-war-i | Woodrow Wilson | Thomas Woodrow Wilson | Thomas, Thomas Woodrow, Thomas Wilson |
| wwii-axis-powers-japan-attack-pearl-harbor | Japan | Empire of Japan | Empire, Empire of, Empire Japan, of Japan |
| us-capital-washington-dc | Washington, D.C. | Washington, District of Columbia | District, Washington, District, District of, Washington, District of, Columbia, Washington, Columbia, District Columbia, Washington, District Columbia, of Columbia, Washington, of Columbia, District of Columbia |
| katherine-of-aragon-married-henry-viii | Henry VIII | Henry the Eighth | Henry the, Eighth, Henry Eighth, the Eighth |
| katherine-of-aragon-married-henry-viii | Henry VIII | Henry 8 | 8 |
| thomas-blood-crown-jewels-theft-attempt | The Crown Jewels of England | English Crown Jewels | English, English Crown, English Jewels |
| the-term-iron-curtain-symbolizing-the-ideological-division-of-europe-during-the-cold-war-was-popularized-by-which-leader | Winston Churchill | Sir Winston Churchill | Sir Winston, Sir Churchill |
| what-significant-event-occurred-on-december-7-1941-leading-to-the-united-states-entry-into-world-war-ii | Attack on Pearl Harbor | Bombing of Pearl Harbor | Bombing, Bombing of, Bombing Pearl, of Pearl, Bombing of Pearl, Bombing Harbor, of Harbor, Bombing of Harbor, Bombing Pearl Harbor, of Pearl Harbor |
| who-led-the-soviet-union-during-the-majority-of-world-war-ii | Joseph Stalin | Iosif Stalin | Iosif |
| who-was-the-first-emperor-of-the-roman-empire-effectively-ending-the-roman-republic | Augustus | Caesar Augustus | Caesar |
| who-was-the-first-emperor-of-the-roman-empire-effectively-ending-the-roman-republic | Augustus | Augustus Caesar | Caesar |
| who-was-the-first-emperor-of-the-roman-empire-effectively-ending-the-roman-republic | Augustus | Gaius Octavius | Gaius |
| which-document-ratified-in-1781-served-as-the-first-constitution-of-the-united-states | Articles of Confederation | Articles of Confederation and Perpetual Union | Articles and, Articles of and, Confederation and, Articles Confederation and, of Confederation and, Articles of Confederation and, Perpetual, Articles Perpetual, of Perpetual, Articles of Perpetual, Confederation Perpetual, Articles Confederation Perpetual, of Confederation Perpetual, Articles of Confederation Perpetual, and Perpetual, Articles and Perpetual, of and Perpetual, Articles of and Perpetual, Confederation and Perpetual, Articles Confederation and Perpetual, of Confederation and Perpetual, Articles of Confederation and Perpetual, Union, Articles Union, of Union, Articles of Union, Confederation Union, Articles Confederation Union, of Confederation Union, Articles of Confederation Union, and Union, Articles and Union, of and Union, Articles of and Union, Confederation and Union, Articles Confederation and Union, of Confederation and Union, Articles of Confederation and Union, Perpetual Union, Articles Perpetual Union, of Perpetual Union, Articles of Perpetual Union, Confederation Perpetual Union, Articles Confederation Perpetual Union, of Confederation Perpetual Union, Articles of Confederation Perpetual Union, and Perpetual Union, Articles and Perpetual Union, of and Perpetual Union, Articles of and Perpetual Union, Confederation and Perpetual Union, Articles Confederation and Perpetual Union, of Confederation and Perpetual Union |
| which-document-formally-declared-the-american-colonies-independent-from-british-rule | Declaration of Independence | United States Declaration of Independence | United, States, United States, United Declaration, States Declaration, United States Declaration, United of, States of, United States of, United Declaration of, States Declaration of, United States Declaration of, United Independence, States Independence, United States Independence, United Declaration Independence, States Declaration Independence, United States Declaration Independence, United of Independence, States of Independence, United States of Independence, United Declaration of Independence, States Declaration of Independence |
| who-is-credited-with-the-first-european-discovery-of-the-americas-in-1492 | Christopher Columbus | Cristoforo Colombo | Cristoforo, Colombo |
| who-is-credited-with-the-first-european-discovery-of-the-americas-in-1492 | Christopher Columbus | Cristóbal Colón | Cristóbal, Colón |
| which-iconic-fashion-designer-is-credited-with-creating-the-little-black-dress | Coco Chanel | Gabrielle Bonheur Chanel | Bonheur, Gabrielle Bonheur, Bonheur Chanel |
| which-us-president-urged-mr-gorbachev-tear-down-this-wall-in-berlin-in-1987 | Ronald Reagan | Ronald Wilson Reagan | Wilson, Ronald Wilson, Wilson Reagan |
| which-presidential-candidate-used-yes-we-can-as-a-campaign-slogan-in-2008 | Barack Obama | Barack Hussein Obama | Hussein, Barack Hussein, Hussein Obama |
| which-iraqi-dictator-was-overthrown-during-the-us-led-invasion-in-2003 | Saddam Hussein | Saddam Hussein Abd al-Majid al-Tikriti | Abd, Saddam Abd, Hussein Abd, Saddam Hussein Abd, al-Majid, Saddam al-Majid, Hussein al-Majid, Saddam Hussein al-Majid, Abd al-Majid, Saddam Abd al-Majid, Hussein Abd al-Majid, Saddam Hussein Abd al-Majid, al-Tikriti, Saddam al-Tikriti, Hussein al-Tikriti, Saddam Hussein al-Tikriti, Abd al-Tikriti, Saddam Abd al-Tikriti, Hussein Abd al-Tikriti, Saddam Hussein Abd al-Tikriti, al-Majid al-Tikriti, Saddam al-Majid al-Tikriti, Hussein al-Majid al-Tikriti, Saddam Hussein al-Majid al-Tikriti, Abd al-Majid al-Tikriti, Saddam Abd al-Majid al-Tikriti, Hussein Abd al-Majid al-Tikriti |
| who-commanded-the-union-armies-in-the-civil-war-before-becoming-president-in-1869 | Ulysses Grant | Hiram Ulysses Grant | Hiram, Hiram Ulysses, Hiram Grant |
| english-nobles-forced-king-john-to-seal-what-charter-in-1215-limiting-the-kings-power | Magna Carta | Great Charter | Charter |
| titanic-jack-dawson-actor | Leonardo DiCaprio | Leo DiCaprio | Leo |
| action-movie-gladiator-crowe | Maximus | Maximus Decimus Meridius | Decimus, Maximus Decimus, Meridius, Maximus Meridius, Decimus Meridius |
| action-movie-rambo-first-blood | John Rambo | John James Rambo | James, John James, James Rambo |
| action-movie-bourne-identity | Jason | Jason Bourne | Bourne |
| action-movie-lethal-weapon-gibson | Riggs | Martin Riggs | Martin |
| action-movie-robocop-detroit | Detroit | Detroit Michigan | Michigan |
| action-movie-bad-boys-smith | Miami | Miami Florida | Florida |
| action-movie-mission-impossible-cruise | Ethan | Ethan Hunt | Hunt |
| action-movie-avengers-thor | Thor | Thor Odinson | Odinson |
| action-movie-skyfall-craig | 007 | Double Oh Seven | Double, Double Oh, Double Seven, Oh Seven |
| action-movie-skyfall-craig | 007 | Double Zero Seven | Double, Zero, Double Zero, Zero Seven |
| action-movie-skyfall-craig | 007 | Zero Zero Seven | Zero, Zero, Zero Zero, Zero Seven, Zero Seven |
| action-movie-spider-man-maguire | Peter Parker | Peter Benjamin Parker | Benjamin, Peter Benjamin, Benjamin Parker |
| fight-club-rules | You do not talk about Fight Club. | No talking about Fight Club | talking, No talking, No about, talking about, No talking about, No Fight, talking Fight, No talking Fight, No about Fight, talking about Fight, No talking about Fight, No Club, talking Club, No talking Club, No about Club, talking about Club, No talking about Club, No Fight Club, talking Fight Club, No talking Fight Club, No about Fight Club, talking about Fight Club |
| back-to-future-scientist | Doc Brown | Doctor Emmett Brown | Doctor Emmett |
| back-to-future-scientist | Doc Brown | Emmett Lathrop Brown | Lathrop, Emmett Lathrop, Lathrop Brown |
| terminator-connor-mother | Sarah Connor | Sarah Jeanette Connor | Jeanette, Sarah Jeanette, Jeanette Connor |
| alien-chestburster-victim | Kane | Thomas Gilbert Kane | Thomas, Thomas Gilbert, Thomas Kane |
| whiplash-fletcher-actor | J.K. Simmons | Jonathan Kimble Simmons | Jonathan, Kimble, Jonathan Kimble, Jonathan Simmons, Kimble Simmons |
| joker-2-subtitle | Folie à Deux | Joker: Folie à Deux | Joker:, Joker: Folie, Joker: à, Joker: Folie à, Joker: Deux, Joker: Folie Deux, Joker: à Deux |
| jeremy-allen-white-bruce-springsteen | Bruce Springsteen | The Boss | Boss |
| wolf-of-wall-street-jordan-belfort-actor | Leonardo DiCaprio | Leo DiCaprio | Leo |
| the-aviator-leonardo-dicaprio | Howard Hughes | Howard Robard Hughes Jr. | Robard, Howard Robard, Howard Robard Hughes, Howard Jr., Robard Jr., Howard Robard Jr., Hughes Jr., Robard Hughes Jr. |
| a-beautiful-mind-russell-crowe | John Nash | John Forbes Nash Jr. | Forbes, John Forbes, Forbes Nash, John Forbes Nash, John Jr., Forbes Jr., John Forbes Jr., Nash Jr., John Nash Jr., Forbes Nash Jr. |
| the-pursuit-of-happyness-will-smith-true-story | Chris Gardner | Christopher Gardner | Christopher |
| ray-jamie-foxx | Ray Charles | Ray Charles Robinson | Robinson, Ray Robinson, Charles Robinson |
| the-theory-of-everything-eddie-redmayne-true-story | Stephen Hawking | Stephen William Hawking | William, Stephen William, William Hawking |
| the-imitation-game-benedict-cumberbatch-true-story | Alan Turing | Alan Mathison Turing | Mathison, Alan Mathison, Mathison Turing |
| moneyball-brad-pitt-true-story | Billy Beane | William Beane | William |
| the-fighter-mark-wahlberg-true-story | Micky Ward | Irish Micky Ward | Irish, Irish Micky, Irish Ward |
| hidden-figures-taraji-p-henson | Katherine Johnson | Katherine Goble Johnson | Goble, Katherine Goble, Goble Johnson |
| darkest-hour-gary-oldman | Winston Churchill | Sir Winston Churchill | Sir Winston, Sir Churchill |
| selena-jennifer-lopez | Selena Quintanilla | Selena Quintanilla-Pérez | Quintanilla-Pérez |
| straight-outta-compton-jason-mitchell | Eazy-E | Eric Wright | Eric, Wright |
| straight-outta-compton-jason-mitchell | Eazy-E | Eric Lynn Wright | Eric, Lynn, Eric Lynn, Wright, Eric Wright, Lynn Wright |
| gandhi-ben-kingsley | Mahatma Gandhi | Mohandas Gandhi | Mohandas |
| gandhi-ben-kingsley | Mahatma Gandhi | Mohandas Karamchand Gandhi | Mohandas, Karamchand, Mohandas Karamchand, Mohandas Gandhi, Karamchand Gandhi |
| the-queen-helen-mirren | Queen Elizabeth II | Queen Elizabeth the Second | Queen the, Elizabeth the, Second, Queen Second, Elizabeth Second, Queen Elizabeth Second, the Second, Queen the Second, Elizabeth the Second |
| the-queen-helen-mirren | Queen Elizabeth II | Elizabeth the Second | Elizabeth the, Second, Elizabeth Second, the Second |
| spencer-kristen-stewart | Princess Diana | Diana Spencer | Spencer |
| spencer-kristen-stewart | Princess Diana | Diana, Princess of Wales | Diana, Princess, Diana, of, Princess of, Diana, Princess of, Wales, Diana, Wales, Princess Wales, Diana, Princess Wales, of Wales, Diana, of Wales, Princess of Wales |
| spencer-kristen-stewart | Princess Diana | Lady Diana | Lady |
| malcolm-x-denzel-washington | Malcolm X | El-Hajj Malik El-Shabazz | El-Hajj, El-Shabazz, El-Hajj El-Shabazz, Malik El-Shabazz |
| the-last-king-of-scotland-forest-whitaker | Idi Amin | Idi Amin Dada | Dada, Idi Dada, Amin Dada |
| jackie-natalie-portman | Jacqueline Kennedy | Jacqueline Kennedy Onassis | Onassis, Jacqueline Onassis, Kennedy Onassis |
| jackie-natalie-portman | Jacqueline Kennedy | Jackie Onassis | Onassis |
| jackie-natalie-portman | Jacqueline Kennedy | Jacqueline Bouvier Kennedy | Bouvier, Jacqueline Bouvier, Bouvier Kennedy |
| the-right-stuff-ed-harris | John Glenn | John Herschel Glenn Jr. | Herschel, John Herschel, Herschel Glenn, John Herschel Glenn, John Jr., Herschel Jr., John Herschel Jr., Glenn Jr., John Glenn Jr., Herschel Glenn Jr. |
| patton-george-c-scott | George Patton | George Smith Patton Jr. | Smith, George Smith, Smith Patton, George Smith Patton, George Jr., Smith Jr., George Smith Jr., Patton Jr., Smith Patton Jr. |
| w-josh-brolin | George W. Bush | George Walker Bush | Walker, George Walker, Walker Bush |
| j-edgar-leonardo-dicaprio | Hoover | J. Edgar Hoover | Edgar, J. Edgar, Edgar Hoover |
| j-edgar-leonardo-dicaprio | Hoover | John Edgar Hoover | John, Edgar, John Edgar, John Hoover, Edgar Hoover |
| vice-christian-bale | Dick Cheney | Richard Bruce Cheney | Richard, Bruce, Richard Bruce, Richard Cheney, Bruce Cheney |
| vice-christian-bale | Dick Cheney | Richard Cheney | Richard |
| bohemian-rhapsody-rami-malek | Freddie Mercury | Farrokh Bulsara | Farrokh, Bulsara |
| first-man-ryan-gosling | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| the-irishman-robert-de-niro-true-story | Jimmy Hoffa | James Riddle Hoffa | James, Riddle, James Riddle, James Hoffa, Riddle Hoffa |
| the-irishman-robert-de-niro-true-story | Jimmy Hoffa | James Hoffa | James |
| amadeus-tom-hulce | Mozart | Wolfgang Amadeus Mozart | Wolfgang, Amadeus, Wolfgang Amadeus, Wolfgang Mozart, Amadeus Mozart |
| la-vie-en-rose-marion-cotillard | Édith Piaf | Édith Giovanna Gassion | Giovanna, Édith Giovanna, Gassion, Édith Gassion, Giovanna Gassion |
| rocketman-taron-egerton | Elton John | Reginald Dwight | Reginald, Dwight |
| rocketman-taron-egerton | Elton John | Reginald Kenneth Dwight | Reginald, Kenneth, Reginald Kenneth, Dwight, Reginald Dwight, Kenneth Dwight |
| rocketman-taron-egerton | Elton John | Sir Elton John | Sir Elton, Sir John |
| elvis-austin-butler | Elvis Presley | Elvis Aaron Presley | Aaron, Elvis Aaron, Aaron Presley |
| priscilla-cailee-spaeny | Priscilla Presley | Priscilla Beaulieu | Beaulieu |
| priscilla-cailee-spaeny | Priscilla Presley | Priscilla Ann Presley | Ann, Priscilla Ann, Ann Presley |
| im-not-there-cate-blanchett | Bob Dylan | Robert Zimmerman | Robert, Zimmerman |
| im-not-there-cate-blanchett | Bob Dylan | Robert Allen Zimmerman | Robert, Allen, Robert Allen, Zimmerman, Robert Zimmerman, Allen Zimmerman |
| mr-turner-timothy-spall | J.M.W. Turner | Joseph Mallord William Turner | Joseph, Mallord, Joseph Mallord, William, Joseph William, Mallord William, Joseph Mallord William, Joseph Turner, Mallord Turner, Joseph Mallord Turner, William Turner, Joseph William Turner, Mallord William Turner |
| the-messenger-the-story-of-joan-of-arc-milla-jovovich | Joan of Arc | Jeanne d'Arc | Jeanne, d'Arc |
| the-messenger-the-story-of-joan-of-arc-milla-jovovich | Joan of Arc | Saint Joan of Arc | Saint Joan, Saint Joan of, Saint Arc, Saint Joan Arc, Saint of Arc |
| raging-bull-robert-de-niro | Jake LaMotta | Giacobbe LaMotta | Giacobbe |
| ali-will-smith | Muhammad Ali | Cassius Clay | Cassius, Clay |
| ali-will-smith | Muhammad Ali | Cassius Marcellus Clay Jr. | Cassius, Marcellus, Cassius Marcellus, Clay, Cassius Clay, Marcellus Clay, Cassius Marcellus Clay, Cassius Jr., Marcellus Jr., Cassius Marcellus Jr., Clay Jr., Cassius Clay Jr., Marcellus Clay Jr. |
| the-hurricane-denzel-washington | Rubin Carter | Hurricane Carter | Hurricane |
| the-hurricane-denzel-washington | Rubin Carter | Rubin Hurricane Carter | Hurricane, Rubin Hurricane, Hurricane Carter |
| cinderella-man-russell-crowe | James Braddock | James Walter Braddock | Walter, James Walter, Walter Braddock |
| 42-chadwick-boseman | Jackie Robinson | Jack Roosevelt Robinson | Jack, Roosevelt, Jack Roosevelt, Roosevelt Robinson |
| the-iron-claw-zac-efron | Kevin Von Erich | Kevin Adkisson | Adkisson |
| black-mass-johnny-depp | Whitey Bulger | James Bulger | James |
| black-mass-johnny-depp | Whitey Bulger | James Joseph Bulger Jr. | James, Joseph, James Joseph, James Bulger, Joseph Bulger, James Joseph Bulger, James Jr., Joseph Jr., James Joseph Jr., Bulger Jr., James Bulger Jr., Joseph Bulger Jr. |
| black-mass-johnny-depp | Whitey Bulger | James Whitey Bulger | James, James Whitey, James Bulger |
| all-the-presidents-men-robert-redford | Bob Woodward | Robert Woodward | Robert |
| all-the-presidents-men-robert-redford | Bob Woodward | Robert Upshur Woodward | Robert, Upshur, Robert Upshur, Robert Woodward, Upshur Woodward |
| oppenheimer-cillian-murphy | J. Robert Oppenheimer | Julius Robert Oppenheimer | Julius, Julius Robert, Julius Oppenheimer |
| airplane-leslie-nielsen | Airplane! | Flying High! | Flying, High! |
| scarlett-johansson-avenger | The Avengers | Avengers Assemble | Assemble |
| scarlett-johansson-avenger | The Avengers | Marvel's The Avengers | Marvel's, Marvel's The, Marvel's Avengers |
| animal-house-john-belushi | Animal House | National Lampoon's Animal House | National, Lampoon's, National Lampoon's, National Animal, Lampoon's Animal, National Lampoon's Animal, National House, Lampoon's House, National Lampoon's House, National Animal House, Lampoon's Animal House |
| anchorman-will-ferrell | Anchorman | Anchorman: The Legend of Ron Burgundy | Anchorman: The, Legend, Anchorman: Legend, The Legend, Anchorman: The Legend, Anchorman: of, Anchorman: The of, Legend of, Anchorman: Legend of, The Legend of, Anchorman: The Legend of, Ron, Anchorman: Ron, The Ron, Anchorman: The Ron, Legend Ron, Anchorman: Legend Ron, The Legend Ron, Anchorman: The Legend Ron, of Ron, Anchorman: of Ron, The of Ron, Anchorman: The of Ron, Legend of Ron, Anchorman: Legend of Ron, The Legend of Ron, Anchorman: The Legend of Ron, Burgundy, Anchorman: Burgundy, The Burgundy, Anchorman: The Burgundy, Legend Burgundy, Anchorman: Legend Burgundy, The Legend Burgundy, Anchorman: The Legend Burgundy, of Burgundy, Anchorman: of Burgundy, The of Burgundy, Anchorman: The of Burgundy, Legend of Burgundy, Anchorman: Legend of Burgundy, The Legend of Burgundy, Anchorman: The Legend of Burgundy, Ron Burgundy, Anchorman: Ron Burgundy, The Ron Burgundy, Anchorman: The Ron Burgundy, Legend Ron Burgundy, Anchorman: Legend Ron Burgundy, The Legend Ron Burgundy, Anchorman: The Legend Ron Burgundy, of Ron Burgundy, Anchorman: of Ron Burgundy, The of Ron Burgundy, Anchorman: The of Ron Burgundy, Legend of Ron Burgundy, Anchorman: Legend of Ron Burgundy, The Legend of Ron Burgundy |
| talladega-nights-will-ferrell | Talladega Nights | Talladega Nights: The Ballad of Ricky Bobby | Talladega The, Nights: The, Talladega Nights: The, Ballad, Talladega Ballad, Nights: Ballad, Talladega Nights: Ballad, The Ballad, Talladega The Ballad, Nights: The Ballad, Talladega Nights: The Ballad, Talladega of, Nights: of, Talladega The of, Nights: The of, Talladega Nights: The of, Ballad of, Talladega Ballad of, Nights: Ballad of, Talladega Nights: Ballad of, The Ballad of, Talladega The Ballad of, Nights: The Ballad of, Talladega Nights: The Ballad of, Ricky, Talladega Ricky, Nights: Ricky, Talladega Nights: Ricky, The Ricky, Talladega The Ricky, Nights: The Ricky, Talladega Nights: The Ricky, Ballad Ricky, Talladega Ballad Ricky, Nights: Ballad Ricky, Talladega Nights: Ballad Ricky, The Ballad Ricky, Talladega The Ballad Ricky, Nights: The Ballad Ricky, Talladega Nights: The Ballad Ricky, of Ricky, Talladega of Ricky, Nights: of Ricky, Talladega Nights: of Ricky, The of Ricky, Talladega The of Ricky, Nights: The of Ricky, Talladega Nights: The of Ricky, Ballad of Ricky, Talladega Ballad of Ricky, Nights: Ballad of Ricky, Talladega Nights: Ballad of Ricky, The Ballad of Ricky, Talladega The Ballad of Ricky, Nights: The Ballad of Ricky, Talladega Nights: The Ballad of Ricky, Bobby, Talladega Bobby, Nights: Bobby, Talladega Nights: Bobby, The Bobby, Talladega The Bobby, Nights: The Bobby, Talladega Nights: The Bobby, Ballad Bobby, Talladega Ballad Bobby, Nights: Ballad Bobby, Talladega Nights: Ballad Bobby, The Ballad Bobby, Talladega The Ballad Bobby, Nights: The Ballad Bobby, Talladega Nights: The Ballad Bobby, of Bobby, Talladega of Bobby, Nights: of Bobby, Talladega Nights: of Bobby, The of Bobby, Talladega The of Bobby, Nights: The of Bobby, Talladega Nights: The of Bobby, Ballad of Bobby, Talladega Ballad of Bobby, Nights: Ballad of Bobby, Talladega Nights: Ballad of Bobby, The Ballad of Bobby, Talladega The Ballad of Bobby, Nights: The Ballad of Bobby, Talladega Nights: The Ballad of Bobby, Ricky Bobby, Talladega Ricky Bobby, Nights: Ricky Bobby, Talladega Nights: Ricky Bobby, The Ricky Bobby, Talladega The Ricky Bobby, Nights: The Ricky Bobby, Talladega Nights: The Ricky Bobby, Ballad Ricky Bobby, Talladega Ballad Ricky Bobby, Nights: Ballad Ricky Bobby, Talladega Nights: Ballad Ricky Bobby, The Ballad Ricky Bobby, Talladega The Ballad Ricky Bobby, Nights: The Ballad Ricky Bobby, Talladega Nights: The Ballad Ricky Bobby, of Ricky Bobby, Talladega of Ricky Bobby, Nights: of Ricky Bobby, Talladega Nights: of Ricky Bobby, The of Ricky Bobby, Talladega The of Ricky Bobby, Nights: The of Ricky Bobby, Talladega Nights: The of Ricky Bobby, Ballad of Ricky Bobby, Talladega Ballad of Ricky Bobby, Nights: Ballad of Ricky Bobby, Talladega Nights: Ballad of Ricky Bobby, The Ballad of Ricky Bobby, Talladega The Ballad of Ricky Bobby, Nights: The Ballad of Ricky Bobby |
| evil-dead-2-bruce-campbell | Evil Dead II | Evil Dead II: Dead by Dawn | Evil Dead Dead, Evil II: Dead, Dead II: Dead, Evil Dead II: Dead, Evil by, Dead by, Evil II: by, Dead II: by, Dead by, Dead Dead by, Evil Dead Dead by, II: Dead by, Evil II: Dead by, Dead II: Dead by, Evil Dead II: Dead by, Dawn, Evil Dawn, Dead Dawn, Evil Dead Dawn, II: Dawn, Evil II: Dawn, Dead II: Dawn, Evil Dead II: Dawn, Dead Dawn, Evil Dead Dawn, Dead Dead Dawn, Evil Dead Dead Dawn, II: Dead Dawn, Evil II: Dead Dawn, Dead II: Dead Dawn, Evil Dead II: Dead Dawn, by Dawn, Evil by Dawn, Dead by Dawn, Evil Dead by Dawn, II: by Dawn, Evil II: by Dawn, Dead II: by Dawn, Evil Dead II: by Dawn, Dead by Dawn, Evil Dead by Dawn, Dead Dead by Dawn, Evil Dead Dead by Dawn, II: Dead by Dawn, Evil II: Dead by Dawn, Dead II: Dead by Dawn |
| hoosiers-gene-hackman | Hoosiers | Best Shot | Best, Shot |
| dodgeball-vince-vaughn | DodgeBall | Dodgeball: A True Underdog Story | True, Dodgeball: True, A True, Dodgeball: A True, Underdog, Dodgeball: Underdog, A Underdog, Dodgeball: A Underdog, True Underdog, Dodgeball: True Underdog, A True Underdog, Dodgeball: A True Underdog, Story, Dodgeball: Story, A Story, Dodgeball: A Story, True Story, Dodgeball: True Story, A True Story, Dodgeball: A True Story, Underdog Story, Dodgeball: Underdog Story, A Underdog Story, Dodgeball: A Underdog Story, True Underdog Story, Dodgeball: True Underdog Story, A True Underdog Story |
| star-wars-opening | Star Wars | A New Hope | Hope, A Hope, New Hope |
| star-wars-opening | Star Wars | Star Wars: Episode IV – A New Hope | Episode, Star Episode, Wars: Episode, Star Wars: Episode, Star IV, Wars: IV, Star Wars: IV, Episode IV, Star Episode IV, Wars: Episode IV, Star Wars: Episode IV, Episode –, Star Episode –, Wars: Episode –, Star Wars: Episode –, Star IV –, Wars: IV –, Star Wars: IV –, Episode IV –, Star Episode IV –, Wars: Episode IV –, Star Wars: Episode IV –, Star A, Wars: A, Episode A, Star Episode A, Wars: Episode A, Star Wars: Episode A, Star IV A, Wars: IV A, Star Wars: IV A, Episode IV A, Star Episode IV A, Wars: Episode IV A, Star Wars: Episode IV A, Star – A, Wars: – A, Episode – A, Star Episode – A, Wars: Episode – A, Star Wars: Episode – A, Star IV – A, Wars: IV – A, Star Wars: IV – A, Episode IV – A, Star Episode IV – A, Wars: Episode IV – A, Star Wars: Episode IV – A, Star New, Wars: New, Star Wars: New, Episode New, Star Episode New, Wars: Episode New, Star Wars: Episode New, Star IV New, Wars: IV New, Star Wars: IV New, Episode IV New, Star Episode IV New, Wars: Episode IV New, Star Wars: Episode IV New, Star – New, Wars: – New, Star Wars: – New, Episode – New, Star Episode – New, Wars: Episode – New, Star Wars: Episode – New, Star IV – New, Wars: IV – New, Star Wars: IV – New, Episode IV – New, Star Episode IV – New, Wars: Episode IV – New, Star Wars: Episode IV – New, Star A New, Wars: A New, Star Wars: A New, Episode A New, Star Episode A New, Wars: Episode A New, Star Wars: Episode A New, Star IV A New, Wars: IV A New, Star Wars: IV A New, Episode IV A New, Star Episode IV A New, Wars: Episode IV A New, Star Wars: Episode IV A New, Star – A New, Wars: – A New, Star Wars: – A New, Episode – A New, Star Episode – A New, Wars: Episode – A New, Star Wars: Episode – A New, Star IV – A New, Wars: IV – A New, Star Wars: IV – A New, Episode IV – A New, Star Episode IV – A New, Wars: Episode IV – A New, Star Wars: Episode IV – A New, Hope, Star Hope, Wars: Hope, Star Wars: Hope, Episode Hope, Star Episode Hope, Wars: Episode Hope, Star Wars: Episode Hope, IV Hope, Star IV Hope, Wars: IV Hope, Star Wars: IV Hope, Episode IV Hope, Star Episode IV Hope, Wars: Episode IV Hope, Star Wars: Episode IV Hope, – Hope, Star – Hope, Wars: – Hope, Star Wars: – Hope, Episode – Hope, Star Episode – Hope, Wars: Episode – Hope, Star Wars: Episode – Hope, IV – Hope, Star IV – Hope, Wars: IV – Hope, Star Wars: IV – Hope, Episode IV – Hope, Star Episode IV – Hope, Wars: Episode IV – Hope, Star Wars: Episode IV – Hope, A Hope, Star A Hope, Wars: A Hope, Star Wars: A Hope, Episode A Hope, Star Episode A Hope, Wars: Episode A Hope, Star Wars: Episode A Hope, IV A Hope, Star IV A Hope, Wars: IV A Hope, Star Wars: IV A Hope, Episode IV A Hope, Star Episode IV A Hope, Wars: Episode IV A Hope, Star Wars: Episode IV A Hope, – A Hope, Star – A Hope, Wars: – A Hope, Star Wars: – A Hope, Episode – A Hope, Star Episode – A Hope, Wars: Episode – A Hope, Star Wars: Episode – A Hope, IV – A Hope, Star IV – A Hope, Wars: IV – A Hope, Star Wars: IV – A Hope, Episode IV – A Hope, Star Episode IV – A Hope, Wars: Episode IV – A Hope, Star Wars: Episode IV – A Hope, New Hope, Star New Hope, Wars: New Hope, Star Wars: New Hope, Episode New Hope, Star Episode New Hope, Wars: Episode New Hope, Star Wars: Episode New Hope, IV New Hope, Star IV New Hope, Wars: IV New Hope, Star Wars: IV New Hope, Episode IV New Hope, Star Episode IV New Hope, Wars: Episode IV New Hope, Star Wars: Episode IV New Hope, – New Hope, Star – New Hope, Wars: – New Hope, Star Wars: – New Hope, Episode – New Hope, Star Episode – New Hope, Wars: Episode – New Hope, Star Wars: Episode – New Hope, IV – New Hope, Star IV – New Hope, Wars: IV – New Hope, Star Wars: IV – New Hope, Episode IV – New Hope, Star Episode IV – New Hope, Wars: Episode IV – New Hope, Star Wars: Episode IV – New Hope, A New Hope, Star A New Hope, Wars: A New Hope, Star Wars: A New Hope, Episode A New Hope, Star Episode A New Hope, Wars: Episode A New Hope, Star Wars: Episode A New Hope, IV A New Hope, Star IV A New Hope, Wars: IV A New Hope, Star Wars: IV A New Hope, Episode IV A New Hope, Star Episode IV A New Hope, Wars: Episode IV A New Hope, Star Wars: Episode IV A New Hope, – A New Hope, Star – A New Hope, Wars: – A New Hope, Star Wars: – A New Hope, Episode – A New Hope, Star Episode – A New Hope, Wars: Episode – A New Hope, Star Wars: Episode – A New Hope, IV – A New Hope, Star IV – A New Hope, Wars: IV – A New Hope, Star Wars: IV – A New Hope, Episode IV – A New Hope, Star Episode IV – A New Hope, Wars: Episode IV – A New Hope |
| dr-strangelove-opening | Dr. Strangelove | Doctor Strangelove | Doctor |
| patton-opening | Patton | Patton: Lust for Glory | Lust, Patton: Lust, Patton: for, Lust for, Patton: Lust for, Glory, Patton: Glory, Lust Glory, Patton: Lust Glory, for Glory, Patton: for Glory, Lust for Glory |
| what-pirate-captain-is-pursued-by-a-ticking-crocodile-in-disneys-1953-peter-pan | Captain Hook | Captain James Hook | Captain James |
| which-animated-movie-studio-is-known-for-films-like-toy-story-finding-nemo-and-coco | Pixar | Pixar Animation Studios | Animation, Pixar Animation, Studios, Pixar Studios, Animation Studios |
| what-is-the-name-of-the-wizarding-school-attended-by-harry-potter | Hogwarts | Hogwarts School of Witchcraft and Wizardry | School, Hogwarts School, Hogwarts of, School of, Hogwarts School of, Witchcraft, Hogwarts Witchcraft, School Witchcraft, Hogwarts School Witchcraft, of Witchcraft, Hogwarts of Witchcraft, School of Witchcraft, Hogwarts School of Witchcraft, Hogwarts and, School and, Hogwarts School and, Hogwarts of and, School of and, Hogwarts School of and, Witchcraft and, Hogwarts Witchcraft and, School Witchcraft and, Hogwarts School Witchcraft and, of Witchcraft and, Hogwarts of Witchcraft and, School of Witchcraft and, Hogwarts School of Witchcraft and, Wizardry, Hogwarts Wizardry, School Wizardry, Hogwarts School Wizardry, of Wizardry, Hogwarts of Wizardry, School of Wizardry, Hogwarts School of Wizardry, Witchcraft Wizardry, Hogwarts Witchcraft Wizardry, School Witchcraft Wizardry, Hogwarts School Witchcraft Wizardry, of Witchcraft Wizardry, Hogwarts of Witchcraft Wizardry, School of Witchcraft Wizardry, Hogwarts School of Witchcraft Wizardry, and Wizardry, Hogwarts and Wizardry, School and Wizardry, Hogwarts School and Wizardry, of and Wizardry, Hogwarts of and Wizardry, School of and Wizardry, Hogwarts School of and Wizardry, Witchcraft and Wizardry, Hogwarts Witchcraft and Wizardry, School Witchcraft and Wizardry, Hogwarts School Witchcraft and Wizardry, of Witchcraft and Wizardry, Hogwarts of Witchcraft and Wizardry, School of Witchcraft and Wizardry |
| bob-dylan-real-name | Robert Zimmerman | Robert Allen Zimmerman | Allen, Robert Allen, Allen Zimmerman |
| amy-winehouse-27-club | Jimi Hendrix | James Marshall Hendrix | James, Marshall, James Marshall, James Hendrix, Marshall Hendrix |
| guitar-low-e-string-frequency | E | Low E | Low |
| lady-gaga-birth-name | Stefani Germanotta | Stefani Joanne Angelina Germanotta | Joanne, Stefani Joanne, Angelina, Stefani Angelina, Joanne Angelina, Stefani Joanne Angelina, Joanne Germanotta, Stefani Joanne Germanotta, Angelina Germanotta, Stefani Angelina Germanotta, Joanne Angelina Germanotta |
| led-zeppelin-drummer | John Bonham | John Henry Bonham | Henry, John Henry, Henry Bonham |
| pink-floyd-comfortably-numb-solo | David Gilmour | David Jon Gilmour | Jon, David Jon, Jon Gilmour |
| elton-john-real-name | Reginald Dwight | Reginald Kenneth Dwight | Kenneth, Reginald Kenneth, Kenneth Dwight |
| music-easy-beatles | The Beatles | Fab Four | Fab, Four |
| music-easy-king-of-pop | Michael Jackson | Michael Joseph Jackson | Joseph, Michael Joseph, Joseph Jackson |
| queen-lead-singer | Freddie Mercury | Farrokh Bulsara | Farrokh, Bulsara |
| ziggy-stardust-alter-ego | David Bowie | David Robert Jones | Robert, David Robert, Jones, David Jones, Robert Jones |
| led-zeppelin-stairway-to-heaven-album | Led Zeppelin IV | Four Symbols | Four, Symbols |
| beethoven-symphony-ode-to-joy | Symphony No. 9 | Ninth Symphony | Ninth |
| beethoven-symphony-ode-to-joy | Symphony No. 9 | Beethoven's Ninth | Beethoven's, Ninth |
| beethoven-symphony-ode-to-joy | Symphony No. 9 | Symphony Number Nine | Number, Symphony Number, Number Nine |
| highest-selling-female-artist-all-time | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| billie-eilish-ocean-eyes-producer | Finneas | Finneas O'Connell | O'Connell |
| classical-era-composer-deafness | Beethoven | Ludwig van Beethoven | Ludwig, van, Ludwig van, Ludwig Beethoven, van Beethoven |
| first-rap-grammy-winner | DJ Jazzy Jeff & The Fresh Prince | Jazzy Jeff and the Fresh Prince | Jazzy and, Jeff and, Jazzy Jeff and, Jazzy and the, Jeff and the, Jazzy Jeff and the, and Fresh, Jazzy and Fresh, Jeff and Fresh, Jazzy Jeff and Fresh, and the Fresh, Jazzy and the Fresh, Jeff and the Fresh, Jazzy Jeff and the Fresh, and Prince, Jazzy and Prince, Jeff and Prince, Jazzy Jeff and Prince, and the Prince, Jazzy and the Prince, Jeff and the Prince, Jazzy Jeff and the Prince, and Fresh Prince, Jazzy and Fresh Prince, Jeff and Fresh Prince, Jazzy Jeff and Fresh Prince, and the Fresh Prince, Jazzy and the Fresh Prince, Jeff and the Fresh Prince |
| david-bowie-real-name | David Jones | David Robert Jones | Robert, David Robert, Robert Jones |
| metallica-original-bassist | Cliff Burton | Clifford Lee Burton | Clifford, Lee, Clifford Lee, Lee Burton |
| music-easy-elvis | Elvis Presley | King of Rock and Roll | King, King of, Rock, King Rock, of Rock, King of Rock, King and, King of and, Rock and, King Rock and, of Rock and, King of Rock and, Roll, King Roll, of Roll, King of Roll, Rock Roll, King Rock Roll, of Rock Roll, King of Rock Roll, and Roll, King and Roll, of and Roll, King of and Roll, Rock and Roll, King Rock and Roll, of Rock and Roll |
| music-easy-beyonce | Beyoncé | Beyoncé Knowles | Knowles |
| music-easy-beyonce | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| music-easy-beyonce | Beyoncé | Queen Bey | Queen, Bey |
| music-easy-bob-marley | Bob Marley | Robert Nesta Marley | Robert, Nesta, Robert Nesta, Robert Marley, Nesta Marley |
| music-easy-elton-john | Elton John | Reginald Dwight | Reginald, Dwight |
| music-easy-elton-john | Elton John | Reginald Kenneth Dwight | Reginald, Kenneth, Reginald Kenneth, Dwight, Reginald Dwight, Kenneth Dwight |
| music-easy-eminem | Eminem | Slim Shady | Slim, Shady |
| music-easy-eminem | Eminem | Marshall Mathers | Marshall, Mathers |
| music-easy-eminem | Eminem | Marshall Bruce Mathers III | Marshall, Bruce, Marshall Bruce, Mathers, Marshall Mathers, Bruce Mathers, Marshall Bruce Mathers, III, Marshall III, Bruce III, Marshall Bruce III, Mathers III, Marshall Mathers III, Bruce Mathers III |
| music-easy-madonna | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| music-easy-drake | Drake | Aubrey Drake Graham | Aubrey, Aubrey Drake, Graham, Aubrey Graham, Drake Graham |
| music-easy-drake | Drake | Champagne Papi | Champagne, Papi |
| music-easy-adele | Adele | Adele Adkins | Adkins |
| music-easy-adele | Adele | Adele Laurie Blue Adkins | Laurie, Adele Laurie, Blue, Adele Blue, Laurie Blue, Adele Laurie Blue, Adkins, Adele Adkins, Laurie Adkins, Adele Laurie Adkins, Blue Adkins, Adele Blue Adkins, Laurie Blue Adkins |
| music-easy-woodstock | Woodstock | Woodstock Festival | Festival |
| music-easy-woodstock | Woodstock | Woodstock Music and Art Fair | Music, Woodstock Music, Woodstock and, Music and, Woodstock Music and, Art, Woodstock Art, Music Art, Woodstock Music Art, and Art, Woodstock and Art, Music and Art, Woodstock Music and Art, Fair, Woodstock Fair, Music Fair, Woodstock Music Fair, and Fair, Woodstock and Fair, Music and Fair, Woodstock Music and Fair, Art Fair, Woodstock Art Fair, Music Art Fair, Woodstock Music Art Fair, and Art Fair, Woodstock and Art Fair, Music and Art Fair |
| music-easy-johnny-cash | Johnny Cash | The Man in Black | Man, The Man, Man in, The Man in, Black, The Black, Man Black, The Man Black, in Black, The in Black, Man in Black |
| music-easy-rihanna | Rihanna | Robyn Rihanna Fenty | Robyn, Robyn Rihanna, Fenty, Robyn Fenty, Rihanna Fenty |
| music-easy-led-zeppelin | Led Zeppelin | Led Zep | Zep |
| nwa-members | N.W.A | Niggaz Wit Attitudes | Niggaz, Wit, Niggaz Wit, Attitudes, Niggaz Attitudes, Wit Attitudes |
| the-beatles-members | The Beatles | Fab Four | Fab, Four |
| led-zeppelin-members | Led Zeppelin | Led Zep | Zep |
| tenacious-d-members | Tenacious D | The D | D |
| blink-182-members | Blink-182 | Blink one eighty two | one, Blink one, Blink one eighty, Blink one two, one eighty two |
| blink-182-members | Blink-182 | Blink one hundred eighty two | hundred, Blink hundred, one hundred, Blink one hundred, Blink hundred eighty, Blink one hundred eighty, Blink hundred two, Blink one hundred two, hundred eighty two, Blink hundred eighty two, one hundred eighty two |
| the-supremes-members | The Supremes | Diana Ross and the Supremes | Diana, Ross, Diana Ross, Diana and, Ross and, Diana Ross and, Diana the, Ross the, Diana Ross the, Diana and the, Ross and the, Diana Ross and the, Diana Supremes, Ross Supremes, Diana Ross Supremes, and Supremes, Diana and Supremes, Ross and Supremes, Diana Ross and Supremes, Diana the Supremes, Ross the Supremes, Diana Ross the Supremes, and the Supremes, Diana and the Supremes, Ross and the Supremes |
| hall-and-oates-members | Hall and Oates | Daryl Hall and John Oates | Daryl, Daryl Hall, Daryl and, Daryl Hall and, John, Daryl John, Hall John, Daryl Hall John, and John, Daryl and John, Hall and John, Daryl Hall and John, Daryl Oates, Daryl Hall Oates, Daryl Hall and Oates, John Oates, Daryl John Oates, Hall John Oates, Daryl Hall John Oates, and John Oates, Daryl and John Oates, Hall and John Oates |
| the-1975-members | The 1975 | The Nineteen Seventy Five | Nineteen, The Nineteen, Nineteen Seventy, The Nineteen Seventy, Nineteen Five, The Nineteen Five, Nineteen Seventy Five |
| my-chemical-romance-members-2 | My Chemical Romance | My Chem | Chem |
| d12-members | D12 | Dirty Dozen | Dirty, Dozen |
| which-artist-is-known-as-the-queen-of-pop | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| which-artist-is-known-as-the-queen-of-pop | Madonna | Madonna Ciccone | Ciccone |
| which-pop-icon-is-known-for-her-songs-like-a-virgin-and-vogue | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| which-pop-icon-is-known-for-her-songs-like-a-virgin-and-vogue | Madonna | Madonna Ciccone | Ciccone |
| dynamite-bts | Funk | Funk and soul | Funk and, soul, Funk soul, and soul |
| which-pop-superstar-is-known-for-hits-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele Adkins | Adkins |
| which-pop-superstar-is-known-for-hits-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele Laurie Blue Adkins | Laurie, Adele Laurie, Blue, Adele Blue, Laurie Blue, Adele Laurie Blue, Adkins, Adele Adkins, Laurie Adkins, Adele Laurie Adkins, Blue Adkins, Adele Blue Adkins, Laurie Blue Adkins |
| which-artist-released-the-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| which-artist-released-the-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Queen Bey | Queen |
| which-singer-is-known-for-her-elaborate-stage-performances-and-hit-songs-like-poker-face-and-bad-romance | Lady Gaga | Stefani Germanotta | Stefani, Germanotta |
| which-iconic-music-festival-took-place-in-upstate-new-york-in-august-1969-known-for-its-counterculture-significance | Woodstock | Woodstock Music and Art Fair | Music, Woodstock Music, Woodstock and, Music and, Woodstock Music and, Art, Woodstock Art, Music Art, Woodstock Music Art, and Art, Woodstock and Art, Music and Art, Woodstock Music and Art, Fair, Woodstock Fair, Music Fair, Woodstock Music Fair, and Fair, Woodstock and Fair, Music and Fair, Woodstock Music and Fair, Art Fair, Woodstock Art Fair, Music Art Fair, Woodstock Music Art Fair, and Art Fair, Woodstock and Art Fair, Music and Art Fair |
| which-k-pop-group-broke-records-in-2020-with-their-english-language-hit-single-dynamite | BTS | Bangtan Sonyeondan | Sonyeondan |
| which-k-pop-group-broke-records-in-2020-with-their-english-language-hit-single-dynamite | BTS | Beyond the Scene | Beyond, Beyond the, Scene, Beyond Scene, the Scene |
| which-pop-star-famously-broke-a-vevo-record-with-her-music-video-hello-in-2015 | Adele | Adele Laurie Blue Adkins | Laurie, Adele Laurie, Blue, Adele Blue, Laurie Blue, Adele Laurie Blue, Laurie Adkins, Adele Laurie Adkins, Blue Adkins, Adele Blue Adkins, Laurie Blue Adkins |
| which-singer-is-known-for-her-lemonade-album-and-hits-like-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles | Knowles |
| which-singer-is-known-for-her-lemonade-album-and-hits-like-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| olivia-rodrigo-deja-vu-hit | Good 4 U | Good for You | You, for You |
| which-pop-star-released-the-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| which-pop-superstar-is-known-for-her-album-21-and-hits-like-rolling-in-the-deep | Adele | Adele Adkins | Adkins |
| which-artist-released-the-groundbreaking-album-lemonade-in-2016 | Beyoncé | Beyoncé Knowles | Knowles |
| which-artist-released-the-groundbreaking-album-lemonade-in-2016 | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| which-famous-classical-composer-wrote-the-moonlight-sonata | Ludwig van Beethoven | L. van Beethoven | L. van |
| what-is-the-common-time-signature-for-a-waltz | 3/4 | Three-quarter time | Three-quarter |
| what-is-the-smallest-interval-in-western-tonal-music-equivalent-to-a-half-step | Semitone | Half tone | tone |
| british-invasion-bands-1960s | The Beatles | Fab Four | Fab, Four |
| apple-ipod-launch-year-music | iPod | Apple iPod | Apple |
| sony-walkman-launch-year | Walkman | Sony Walkman | Sony |
| what-award-is-given-annually-by-the-recording-academy-to-recognize-outstanding-achievements-in-the-music-industry | Grammy | Grammy Award | Award |
| the-album-sgt-peppers-lonely-hearts-club-band-is-famously-associated-with-which-band | The Beatles | Fab Four | Fab, Four |
| what-is-the-smallest-interval-in-western-tonal-music | Semitone | Half tone | tone |
| which-artist-is-known-for-her-powerful-vocals-and-hit-songs-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele Laurie Blue Adkins | Laurie, Adele Laurie, Blue, Adele Blue, Laurie Blue, Adele Laurie Blue, Adkins, Adele Adkins, Laurie Adkins, Adele Laurie Adkins, Blue Adkins, Adele Blue Adkins, Laurie Blue Adkins |
| which-artist-is-known-for-her-powerful-vocals-and-hit-songs-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele Adkins | Adkins |
| kendrick-lamar-drake-beef-2024 | Drake | Aubrey Graham | Aubrey, Graham |
| kendrick-lamar-drake-beef-2024 | Drake | Aubrey Drake Graham | Aubrey, Aubrey Drake, Graham, Aubrey Graham, Drake Graham |
| which-legendary-guitarist-famously-played-a-white-fender-stratocaster-at-woodstock | Jimi Hendrix | James Marshall Hendrix | James, Marshall, James Marshall, James Hendrix, Marshall Hendrix |
| which-legendary-guitarist-is-known-for-his-performance-at-woodstock-including-his-rendition-of-the-star-spangled-banner | Jimi Hendrix | James Marshall Hendrix | James, Marshall, James Marshall, James Hendrix, Marshall Hendrix |
| which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles | Knowles |
| which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| which-pop-star-is-known-for-hits-like-like-a-prayer-and-vogue | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| which-singer-is-famously-known-as-the-queen-of-pop | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| which-singer-is-known-for-hits-like-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles | Knowles |
| which-singer-is-known-for-hits-like-single-ladies-put-a-ring-on-it | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| who-was-the-charismatic-lead-singer-of-the-british-rock-band-queen | Freddie Mercury | Farrokh Bulsara | Farrokh, Bulsara |
| which-artist-achieved-massive-internet-fame-with-hits-like-old-town-road-blending-country-and-hip-hop-genres | Lil Nas X | Montero Lamar Hill | Montero, Lamar, Montero Lamar, Hill, Montero Hill, Lamar Hill |
| which-artist-achieved-massive-internet-fame-with-hits-like-old-town-road-blending-country-and-hip-hop-genres | Lil Nas X | Montero Hill | Montero, Hill |
| which-singer-is-known-for-hits-like-bad-guy-and-therefore-i-am | Billie Eilish | Billie Eilish Pirate Baird O'Connell | Pirate, Billie Pirate, Eilish Pirate, Billie Eilish Pirate, Baird, Billie Baird, Eilish Baird, Billie Eilish Baird, Pirate Baird, Billie Pirate Baird, Eilish Pirate Baird, Billie Eilish Pirate Baird, O'Connell, Billie O'Connell, Eilish O'Connell, Billie Eilish O'Connell, Pirate O'Connell, Billie Pirate O'Connell, Eilish Pirate O'Connell, Billie Eilish Pirate O'Connell, Baird O'Connell, Billie Baird O'Connell, Eilish Baird O'Connell, Billie Eilish Baird O'Connell, Pirate Baird O'Connell, Billie Pirate Baird O'Connell, Eilish Pirate Baird O'Connell |
| which-singer-is-widely-known-by-the-nickname-queen-of-pop | Madonna | Madonna Louise Ciccone | Louise, Madonna Louise, Ciccone, Madonna Ciccone, Louise Ciccone |
| who-is-the-lead-singer-of-the-rock-band-u2 | Bono | Paul Hewson | Paul, Hewson |
| who-is-the-lead-singer-of-the-rock-band-u2 | Bono | Paul David Hewson | Paul, David, Paul David, Hewson, Paul Hewson, David Hewson |
| who-is-the-lead-singer-of-the-rock-band-u2 | Bono | Bono Vox | Vox |
| which-artist-broke-through-with-the-hit-song-bad-guy-and-is-known-for-her-whispery-vocals-and-dark-electronic-pop-sound | Billie Eilish | Billie Eilish Pirate Baird O'Connell | Pirate, Billie Pirate, Eilish Pirate, Billie Eilish Pirate, Baird, Billie Baird, Eilish Baird, Billie Eilish Baird, Pirate Baird, Billie Pirate Baird, Eilish Pirate Baird, Billie Eilish Pirate Baird, O'Connell, Billie O'Connell, Eilish O'Connell, Billie Eilish O'Connell, Pirate O'Connell, Billie Pirate O'Connell, Eilish Pirate O'Connell, Billie Eilish Pirate O'Connell, Baird O'Connell, Billie Baird O'Connell, Eilish Baird O'Connell, Billie Eilish Baird O'Connell, Pirate Baird O'Connell, Billie Pirate Baird O'Connell, Eilish Pirate Baird O'Connell |
| which-instrument-is-paul-mccartney-famously-known-for-playing-in-the-beatles | Bass Guitar | Electric bass | Electric |
| which-iconic-guitarist-is-known-for-his-influential-song-purple-haze | Jimi Hendrix | James Marshall Hendrix | James, Marshall, James Marshall, James Hendrix, Marshall Hendrix |
| which-legendary-rb-artist-is-known-for-songs-like-superstition-and-i-wish | Stevie Wonder | Stevland Hardaway Judkins | Judkins, Stevland Judkins, Hardaway Judkins |
| which-legendary-reggae-musician-sang-three-little-birds-and-one-love | Bob Marley | Robert Nesta Marley | Robert, Nesta, Robert Nesta, Robert Marley, Nesta Marley |
| which-rapper-is-known-for-the-hit-song-99-problems | Jay-Z | Shawn Corey Carter | Corey, Shawn Corey, Corey Carter |
| which-artist-is-widely-known-as-the-king-of-pop | Michael Jackson | Michael Joseph Jackson | Joseph, Michael Joseph, Joseph Jackson |
| what-k-pop-group-is-known-for-hits-like-dynamite-and-butter | BTS | Bangtan Boys | Bangtan, Boys |
| what-k-pop-group-is-known-for-hits-like-dynamite-and-butter | BTS | Bangtan Sonyeondan | Bangtan, Sonyeondan |
| what-k-pop-group-is-known-for-hits-like-dynamite-and-butter | BTS | Beyond the Scene | Beyond, Beyond the, Scene, Beyond Scene, the Scene |
| which-musician-famously-bit-the-head-off-a-bat-during-a-live-performance-in-1982 | Ozzy Osbourne | John Osbourne | John |
| which-musician-famously-bit-the-head-off-a-bat-during-a-live-performance-in-1982 | Ozzy Osbourne | John Michael Osbourne | John, Michael, John Michael, John Osbourne, Michael Osbourne |
| which-pop-superstar-released-the-visual-album-lemonade | Beyoncé | Beyoncé Knowles | Knowles |
| which-pop-superstar-released-the-visual-album-lemonade | Beyoncé | Beyoncé Knowles-Carter | Knowles-Carter |
| lynyrd-skynyrd-plane-crash-year | Plane Crash | Airplane crash | Airplane |
| lynyrd-skynyrd-plane-crash-year | Plane Crash | Air crash | Air |
| black-sabbath-original-singer | Ozzy Osbourne | John Michael Osbourne | Michael, John Michael, Michael Osbourne |
| what-music-festival-marked-its-25th-anniversary-in-1994-with-a-famously-muddy-sequel | Woodstock | Woodstock Music and Art Fair | Music, Woodstock Music, Woodstock and, Music and, Woodstock Music and, Art, Woodstock Art, Music Art, Woodstock Music Art, and Art, Woodstock and Art, Music and Art, Woodstock Music and Art, Fair, Woodstock Fair, Music Fair, Woodstock Music Fair, and Fair, Woodstock and Fair, Music and Fair, Woodstock Music and Fair, Art Fair, Woodstock Art Fair, Music Art Fair, Woodstock Music Art Fair, and Art Fair, Woodstock and Art Fair, Music and Art Fair |
| rem-lead-singer-michael-stipe | Michael Stipe | John Michael Stipe | John, John Michael, John Stipe |
| beatles-rock-n-roll-hall-crosby-stills-nash-twice | The Beatles | Fab Four | Fab, Four |
| rock-and-roll-hall-of-fame-eric-clapton-3-times | Eric Clapton | Eric Patrick Clapton | Patrick, Eric Patrick, Patrick Clapton |
| who-invented-the-light-bulb | Thomas Edison | Thomas Alva Edison | Alva, Thomas Alva, Alva Edison |
| gravity-discovery-scientist | Isaac Newton | Sir Isaac Newton | Sir Isaac, Sir Newton |
| blood-type-universal-donor | O negative | O neg | neg |
| absolute-zero-kelvin | 0 K | zero kelvin | kelvin |
| galaxy-earth-location | Milky Way | Milky Way Galaxy | Galaxy, Milky Galaxy, Way Galaxy |
| sun-energy-process | Nuclear Fusion | Thermonuclear fusion | Thermonuclear |
| human-stomach-acid | Hydrochloric Acid | Muriatic acid | Muriatic |
| electron-cloud-atom-center | Nucleus | Atomic nucleus | Atomic |
| first-man-moon | Neil Armstrong | Neil Alden Armstrong | Alden, Neil Alden, Alden Armstrong |
| north-star-name | Polaris | Alpha Ursae Minoris | Alpha, Ursae, Alpha Ursae, Minoris, Alpha Minoris, Ursae Minoris |
| closest-major-galaxy | Andromeda | Messier 31 | Messier, 31 |
| closest-major-galaxy | Andromeda | NGC 224 | NGC, 224 |
| speed-of-light-constant | Speed of light | Speed of light in a vacuum | Speed in, Speed of in, light in, Speed light in, of light in, Speed a, Speed of a, light a, Speed light a, of light a, Speed in a, Speed of in a, light in a, Speed light in a, of light in a, Speed of light in a, vacuum, Speed vacuum, of vacuum, Speed of vacuum, light vacuum, Speed light vacuum, of light vacuum, Speed of light vacuum, in vacuum, Speed in vacuum, of in vacuum, Speed of in vacuum, light in vacuum, Speed light in vacuum, of light in vacuum, Speed of light in vacuum, a vacuum, Speed a vacuum, of a vacuum, Speed of a vacuum, light a vacuum, Speed light a vacuum, of light a vacuum, Speed of light a vacuum, in a vacuum, Speed in a vacuum, of in a vacuum, Speed of in a vacuum, light in a vacuum, Speed light in a vacuum, of light in a vacuum |
| hottest-layer-sun | Corona | Solar corona | Solar |
| brightest-star-night-sky | Sirius | Dog Star | Dog, Star |
| outer-icy-region | Kuiper belt | Edgeworth-Kuiper belt | Edgeworth-Kuiper |
| evolution-theory-pioneer | Charles Darwin | Charles Robert Darwin | Robert, Charles Robert, Robert Darwin |
| study-of-plants | Botany | Plant biology | Plant, biology |
| study-of-plants | Botany | Plant science | Plant, science |
| gas-rusting-metal | Oxygen | Molecular oxygen | Molecular |
| outermost-layer-earth | The crust | Earth's crust | Earth's |
| stomach-acid-type | Hydrochloric acid | Muriatic acid | Muriatic |
| salk-vaccine-polio | Polio | Infantile paralysis | Infantile, paralysis |
| diabetes-insulin-disease | Diabetes | Diabetes mellitus | mellitus |
| triceps-elbow-extension | Triceps | Triceps brachii | brachii |
| what-does-the-ph-scale-measure | Acid-base balance | Hydrogen ion concentration | Hydrogen, ion, Hydrogen ion, concentration, Hydrogen concentration, ion concentration |
| what-does-the-ph-scale-measure | Acid-base balance | Hydrogen ion activity | Hydrogen, ion, Hydrogen ion, Hydrogen activity, ion activity |
| tooth-hardest-substance | Enamel | Tooth enamel | Tooth |
| tooth-hardest-substance | Enamel | Dental enamel | Dental |
| metabolism-regulating-gland | Thyroid | Thyroid gland | gland |
| longest-bone-human-body | Femur | Thigh bone | Thigh, bone |
| what-scientific-unit-measures-the-frequency-of-a-wave | Hertz | Cycles per second | Cycles, per, Cycles per, second, Cycles second, per second |
| world-wide-web-inventor | Tim Berners-Lee | Timothy Berners-Lee | Timothy |
| bluetooth-namesake | Harald Bluetooth | Harald I of Denmark | Harald I, Harald of, Harald I of, Denmark, Harald Denmark, I Denmark, Harald I Denmark, of Denmark, Harald of Denmark, I of Denmark |
| pacemaker-function | Pacemaker | Cardiac pacemaker | Cardiac |
| binary-system-base | Binary | Binary number system | number, Binary number, system, Binary system, number system |
| first-programmer-name | Ada Lovelace | Augusta Ada Lovelace | Augusta, Augusta Ada, Augusta Lovelace |
| milky-way-type-of-galaxy | Spiral | Barred spiral galaxy | Barred galaxy |
| first-space-shuttle-name | Columbia | Space Shuttle Columbia | Space, Shuttle, Space Shuttle, Space Columbia, Shuttle Columbia |
| who-co-founded-apple-with-steve-jobs-and-designed-the-apple-ii-computer | Steve Wozniak | Stephen Gary Wozniak | Gary, Stephen Gary, Gary Wozniak |
| nba-all-time-scoring-leader | LeBron James | King James | King |
| nba-all-time-scoring-leader | LeBron James | LeBron Raymone James | Raymone, LeBron Raymone, Raymone James |
| nhl-most-career-points | Wayne Gretzky | The Great One | One, The One, Great One |
| masters-most-green-jackets | Jack Nicklaus | The Golden Bear | Golden, The Golden, Bear, The Bear, Golden Bear |
| nfl-perfect-season-team | 1972 Dolphins | Miami Dolphins | Miami |
| nfl-perfect-season-team | 1972 Dolphins | 1972 Miami Dolphins | 1972 Miami |
| tennis-golden-slam-winner | Steffi Graf | Stefanie Graf | Stefanie |
| ufc-first-two-division-champ | Conor McGregor | The Notorious | Notorious |
| nba-team-most-wins-season | 2016 Golden State Warriors | Golden State Warriors | Golden, Golden State, Golden Warriors, State Warriors |
| nba-team-most-wins-season | 2016 Golden State Warriors | 2015-16 Golden State Warriors | 2015-16, 2015-16 Golden, 2015-16 State, 2015-16 Golden State, 2015-16 Warriors, 2015-16 Golden Warriors, 2015-16 State Warriors |
| nba-most-rebounds-game | Wilt Chamberlain | Wilt the Stilt | Wilt the, Stilt, Wilt Stilt, the Stilt |
| nhl-most-goals-season | Wayne Gretzky | The Great One | One, The One, Great One |
| boxing-heavyweight-undefeated-retired | Rocky Marciano | Rocco Marchegiano | Rocco, Marchegiano |
| boxing-thrilla-in-manila-winner | Muhammad Ali | Cassius Clay | Cassius, Clay |
| nba-most-points-single-game | Wilt Chamberlain | Wilt the Stilt | Wilt the, Stilt, Wilt Stilt, the Stilt |
| soccer-ucl-most-titles-club | Real Madrid | Real Madrid CF | Real CF, Madrid CF |
| soccer-ucl-most-titles-club | Real Madrid | Los Blancos | Los, Blancos |
| golf-youngest-masters-winner | Tiger Woods | Eldrick Woods | Eldrick |
| boxing-youngest-heavyweight-champ | Mike Tyson | Iron Mike | Iron |
| derek-jeter-5-world-series | New York Yankees | Bronx Bombers | Bronx, Bombers |
| cristiano-ronaldo-1-ucl-title | Manchester United | Man United | Man |
| cristiano-ronaldo-1-ucl-title | Manchester United | Man U | Man |
| boxing-heavyweight-champion | Muhammad Ali | Cassius Clay | Cassius, Clay |
| first-woman-to-win-us-open-golf | Patty Berg | Patricia Berg | Patricia |
| first-nfl-player-to-rush-2000-yards | O.J. Simpson | Orenthal James Simpson | Orenthal, James, Orenthal James, Orenthal Simpson, James Simpson |
| first-nfl-player-to-rush-2000-yards | O.J. Simpson | Orenthal Simpson | Orenthal |
| first-nfl-player-to-rush-2000-yards | O.J. Simpson | The Juice | Juice |
| jets-original-name | Titans | New York Titans | York, New York, New Titans, York Titans |
| nba-boston | Celtics | Boston Celtics | Boston |
| nfl-green-bay | Packers | Green Bay Packers | Green, Green Bay, Green Packers, Bay Packers |
| mlb-new-york | Yankees | New York Yankees | York, New York, York Yankees |
| nhl-detroit | Red Wings | Detroit Red Wings | Detroit, Detroit Red, Detroit Wings |
| nba-chicago | Bulls | Chicago Bulls | Chicago |
| nfl-dallas | Cowboys | Dallas Cowboys | Dallas |
| mlb-los-angeles | Dodgers | Los Angeles Dodgers | Los, Angeles, Los Angeles, Angeles Dodgers |
| nhl-boston | Bruins | Boston Bruins | Boston |
| nba-los-angeles | Clippers | Los Angeles Clippers | Los, Angeles, Los Angeles, Angeles Clippers |
| nfl-pittsburgh | Steelers | Pittsburgh Steelers | Pittsburgh |
| mlb-st-louis | Cardinals | St. Louis Cardinals | Louis, St. Louis, St. Cardinals, Louis Cardinals |
| mlb-st-louis | Cardinals | Saint Louis Cardinals | Louis, Saint Louis, Saint Cardinals, Louis Cardinals |
| nhl-chicago | Blackhawks | Chicago Blackhawks | Chicago |
| mlb-toronto | Blue Jays | Toronto Blue Jays | Toronto, Toronto Blue, Toronto Jays |
| nhl-ottawa | Senators | Ottawa Senators | Ottawa |
| nba-minnesota | Timberwolves | Minnesota Timberwolves | Minnesota |
| nfl-arizona | Cardinals | Arizona Cardinals | Arizona |
| mlb-philadelphia | Phillies | Philadelphia Phillies | Philadelphia |
| nhl-calgary | Flames | Calgary Flames | Calgary |
| nba-portland | Trail Blazers | Portland Trail Blazers | Portland, Portland Trail, Portland Blazers |
| nfl-tampa-bay | Buccaneers | Tampa Bay Buccaneers | Tampa, Tampa Bay, Tampa Buccaneers, Bay Buccaneers |
| nfl-kansas-city | Chiefs | Kansas City Chiefs | Kansas, Kansas City, Kansas Chiefs, City Chiefs |
| mlb-san-francisco | Giants | San Francisco Giants | San, Francisco, San Francisco, Francisco Giants |
| nhl-montreal | Canadiens | Montreal Canadiens | Montreal |
| nba-philadelphia | 76ers | Philadelphia 76ers | Philadelphia |
| nba-philadelphia | 76ers | Philadelphia Sixers | Philadelphia |
| nfl-seattle | Seahawks | Seattle Seahawks | Seattle |
| mlb-atlanta | Braves | Atlanta Braves | Atlanta |
| nhl-toronto | Maple Leafs | Toronto Maple Leafs | Toronto, Toronto Maple, Toronto Leafs |
| nba-miami | Heat | Miami Heat | Miami |
| nfl-denver | Broncos | Denver Broncos | Denver |
| mlb-baltimore | Orioles | Baltimore Orioles | Baltimore |
| nhl-edmonton | Oilers | Edmonton Oilers | Edmonton |
| nba-houston | Rockets | Houston Rockets | Houston |
| nfl-new-orleans | Saints | New Orleans Saints | Orleans, New Orleans, New Saints, Orleans Saints |
| mlb-cleveland | Guardians | Cleveland Guardians | Cleveland |
| nhl-vancouver | Canucks | Vancouver Canucks | Vancouver |
| nba-san-antonio | Spurs | San Antonio Spurs | San, Antonio, San Antonio, San Spurs, Antonio Spurs |
| nfl-las-vegas | Raiders | Las Vegas Raiders | Las, Vegas, Las Vegas, Las Raiders, Vegas Raiders |
| nfl-las-vegas | Raiders | Vegas Raiders | Vegas |
| nba-milwaukee | Bucks | Milwaukee Bucks | Milwaukee |
| nfl-buffalo | Bills | Buffalo Bills | Buffalo |
| mlb-chicago-nl | Cubs | Chicago Cubs | Chicago |
| nhl-colorado | Avalanche | Colorado Avalanche | Colorado |
| nba-phoenix | Suns | Phoenix Suns | Phoenix |
| nfl-cincinnati | Bengals | Cincinnati Bengals | Cincinnati |
| mlb-new-york-nl | Mets | New York Mets | York, New York, New Mets, York Mets |
| nhl-tampa-bay | Lightning | Tampa Bay Lightning | Tampa, Tampa Bay, Tampa Lightning, Bay Lightning |
| nba-indiana | Pacers | Indiana Pacers | Indiana |
| nfl-tennessee | Titans | Tennessee Titans | Tennessee |
| mlb-washington-dc | Nationals | Washington Nationals | Washington |
| nhl-nashville | Predators | Nashville Predators | Nashville |
| nba-utah | Jazz | Utah Jazz | Utah |
| nfl-jacksonville | Jaguars | Jacksonville Jaguars | Jacksonville |
| mlb-houston | Astros | Houston Astros | Houston |
| nhl-washington | Capitals | Washington Capitals | Washington |
| quote-muhammad-ali-butterfly | Muhammad Ali | Cassius Clay | Cassius, Clay |
| quote-muhammad-ali-butterfly | Muhammad Ali | Cassius Marcellus Clay Jr. | Cassius, Marcellus, Cassius Marcellus, Clay, Cassius Clay, Marcellus Clay, Cassius Marcellus Clay, Cassius Jr., Marcellus Jr., Cassius Marcellus Jr., Clay Jr., Cassius Clay Jr., Marcellus Clay Jr. |
| nba-denver | Nuggets | Denver Nuggets | Denver |
| nfl-carolina | Panthers | Carolina Panthers | Carolina |
| mlb-oakland | Athletics | Oakland Athletics | Oakland |
| mlb-oakland | Athletics | Oakland A's | Oakland |
| nhl-florida | Panthers | Florida Panthers | Florida |
| nba-orlando | Magic | Orlando Magic | Orlando |
| nfl-atlanta | Falcons | Atlanta Falcons | Atlanta |
| houston-astros-original-name | Houston Colt .45s | Houston Colt Forty-Fives | Forty-Fives, Houston Forty-Fives, Colt Forty-Fives |
| houston-astros-original-name | Houston Colt .45s | Colt Forty-Fives | Forty-Fives |
| detroit-lions-original-city | Spartans | Portsmouth Spartans | Portsmouth |
| pittsburgh-pirates-original-name | Pirates | Pittsburgh Pirates | Pittsburgh |
| which-former-professional-baseball-player-is-famously-known-for-breaking-the-color-barrier-in-major-league-baseball | Jackie Robinson | Jack Roosevelt Robinson | Jack, Roosevelt, Jack Roosevelt, Roosevelt Robinson |
| who-was-the-first-boxer-to-defeat-mike-tyson-professionally | Buster Douglas | James Buster Douglas | James Buster |
| michael-jordan-ncaa-championship | University of North Carolina | University of North Carolina at Chapel Hill | University at, University of at, University North at, University of North at, Carolina at, University Carolina at, of Carolina at, University of Carolina at, University North Carolina at, of North Carolina at, Chapel, University Chapel, of Chapel, University of Chapel, North Chapel, University North Chapel, of North Chapel, University of North Chapel, Carolina Chapel, University Carolina Chapel, of Carolina Chapel, University of Carolina Chapel, North Carolina Chapel, University North Carolina Chapel, of North Carolina Chapel, University of North Carolina Chapel, at Chapel, University at Chapel, of at Chapel, University of at Chapel, North at Chapel, University North at Chapel, of North at Chapel, University of North at Chapel, Carolina at Chapel, University Carolina at Chapel, of Carolina at Chapel, University of Carolina at Chapel, North Carolina at Chapel, University North Carolina at Chapel, of North Carolina at Chapel, University of North Carolina at Chapel, Hill, University Hill, of Hill, University of Hill, North Hill, University North Hill, of North Hill, University of North Hill, Carolina Hill, University Carolina Hill, of Carolina Hill, University of Carolina Hill, North Carolina Hill, University North Carolina Hill, of North Carolina Hill, University of North Carolina Hill, at Hill, University at Hill, of at Hill, University of at Hill, North at Hill, University North at Hill, of North at Hill, University of North at Hill, Carolina at Hill, University Carolina at Hill, of Carolina at Hill, University of Carolina at Hill, North Carolina at Hill, University North Carolina at Hill, of North Carolina at Hill, University of North Carolina at Hill, Chapel Hill, University Chapel Hill, of Chapel Hill, University of Chapel Hill, North Chapel Hill, University North Chapel Hill, of North Chapel Hill, University of North Chapel Hill, Carolina Chapel Hill, University Carolina Chapel Hill, of Carolina Chapel Hill, University of Carolina Chapel Hill, North Carolina Chapel Hill, University North Carolina Chapel Hill, of North Carolina Chapel Hill, University of North Carolina Chapel Hill, at Chapel Hill, University at Chapel Hill, of at Chapel Hill, University of at Chapel Hill, North at Chapel Hill, University North at Chapel Hill, of North at Chapel Hill, University of North at Chapel Hill, Carolina at Chapel Hill, University Carolina at Chapel Hill, of Carolina at Chapel Hill, University of Carolina at Chapel Hill, North Carolina at Chapel Hill, University North Carolina at Chapel Hill, of North Carolina at Chapel Hill |
| michael-jordan-ncaa-championship | University of North Carolina | UNC Chapel Hill | Chapel, UNC Chapel, Hill, UNC Hill, Chapel Hill |
| tiger-woods-masters-first-win-age-2 | Tiger Woods | Eldrick Woods | Eldrick |
| tiger-woods-masters-first-win-age-2 | Tiger Woods | Eldrick Tont Woods | Eldrick, Tont, Eldrick Tont, Eldrick Woods, Tont Woods |
| magic-johnson-hiv-retirement | HIV | Human immunodeficiency virus | Human, immunodeficiency, Human immunodeficiency, virus, Human virus, immunodeficiency virus |
| billie-jean-king-battle-of-sexes | Bobby Riggs | Robert Larimore Riggs | Robert, Larimore, Robert Larimore, Robert Riggs, Larimore Riggs |
| wilt-chamberlain-100-point-game | Wilt Chamberlain | Wilt the Stilt | Wilt the, Stilt, Wilt Stilt, the Stilt |
| hulk-hogan-wrestlemania-main-event | WrestleMania III | Andre the Giant | Andre, Andre the, Giant, Andre Giant, the Giant |
| danica-patrick-indy-500-start-finish-pole | NASCAR | Motor racing | Motor |
| danica-patrick-indy-500-start-finish-pole | NASCAR | Car racing | Car |
| nfl-safety-scoring-play | 2 | 2 points | points |
| rugby-try-scoring-points | 5 | 5 points | points |
| nba-shot-clock-seconds | 24 | 24 seconds | seconds |
| ncaa-basketball-shot-clock-difference | 30 | 30 seconds | seconds |
| nfl-two-point-conversion-value | 2 Point Conversion | Go for two | Go for, Go two, for two |
| nfl-two-point-conversion-value | 2 Point Conversion | Two-point attempt | attempt |
| soccer-yellow-red-card-meaning | 2 | 2 yellow cards | yellow, 2 yellow, cards, 2 cards, yellow cards |
| nfl-downs-system-basics | 4 | 4 downs | downs |
| in-which-sport-would-you-find-terms-like-scrum-lineout-and-try | Rugby | Rugby football | football |
| which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA | Fédération Internationale de Football Association | Fédération, Internationale, Fédération Internationale, Fédération de, Internationale de, Fédération Internationale de, Football, Fédération Football, Internationale Football, Fédération Internationale Football, de Football, Fédération de Football, Internationale de Football, Fédération Internationale de Football, Association, Fédération Association, Internationale Association, Fédération Internationale Association, de Association, Fédération de Association, Internationale de Association, Fédération Internationale de Association, Football Association, Fédération Football Association, Internationale Football Association, Fédération Internationale Football Association, de Football Association, Fédération de Football Association, Internationale de Football Association |
| which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA | International Federation of Association Football | International, Federation, International Federation, International of, Federation of, International Federation of, Association, International Association, Federation Association, International Federation Association, of Association, International of Association, Federation of Association, International Federation of Association, Football, International Football, Federation Football, International Federation Football, of Football, International of Football, Federation of Football, International Federation of Football, Association Football, International Association Football, Federation Association Football, International Federation Association Football, of Association Football, International of Association Football, Federation of Association Football |
| yards-for-first-down-american-football | 10 | 10 yards | yards |
| who-was-the-first-person-to-break-the-4-minute-mile-barrier | Roger Bannister | Sir Roger Bannister | Sir Roger, Sir Bannister |
| which-country-did-the-us-hockey-team-defeat-in-the-1980-miracle-on-ice | Soviet Union | Union of Soviet Socialist Republics | Union, Union of, Union Soviet, of Soviet, Union of Soviet, Socialist, Union Socialist, of Socialist, Union of Socialist, Soviet Socialist, Union Soviet Socialist, of Soviet Socialist, Union of Soviet Socialist, Republics, Union Republics, of Republics, Union of Republics, Soviet Republics, Union Soviet Republics, of Soviet Republics, Union of Soviet Republics, Socialist Republics, Union Socialist Republics, of Socialist Republics, Union of Socialist Republics, Soviet Socialist Republics, Union Soviet Socialist Republics, of Soviet Socialist Republics |
| first-nba-game-winner | New York Knicks | New York Knickerbockers | Knickerbockers, New Knickerbockers, York Knickerbockers |
| which-tennis-star-known-for-arguing-with-umpires-shouted-you-cannot-be-serious-at | John McEnroe | Johnny Mac | Johnny, Mac |
| the-bear-restaurant-name | The Beef | The Original Beef of Chicagoland | Original, The Original, Original Beef, The Original Beef, Original of, The Original of, Beef of, The Beef of, Original Beef of, The Original Beef of, Chicagoland, The Chicagoland, Original Chicagoland, The Original Chicagoland, Beef Chicagoland, The Beef Chicagoland, Original Beef Chicagoland, The Original Beef Chicagoland, of Chicagoland, The of Chicagoland, Original of Chicagoland, The Original of Chicagoland, Beef of Chicagoland, The Beef of Chicagoland, Original Beef of Chicagoland |
| pedro-pascal-last-of-us-role | Joel | Joel Miller | Miller |
| bambino-nickname | Babe Ruth | George Herman Babe Ruth | George Babe, Herman Babe, George Herman Babe, George Babe Ruth, Herman Babe Ruth |
| dwayne-johnson-college-football-team | Miami Hurricanes | The U | U |
| parks-and-rec-tom-haverford-entertainment-company | Entertainment 720 | Entertainment Seven Twenty | Seven, Entertainment Seven, Seven Twenty |
| parks-and-rec-tom-haverford-entertainment-company | Entertainment 720 | Entertainment Seven Hundred Twenty | Seven, Entertainment Seven, Seven Hundred, Entertainment Seven Hundred, Seven Twenty, Entertainment Seven Twenty, Seven Hundred Twenty |
| parks-and-rec-ron-swanson-bacon | Ron Swanson | Ronald Ulysses Swanson | Ronald, Ulysses, Ronald Ulysses, Ronald Swanson, Ulysses Swanson |
| better-call-saul-kim-wexler-hometown-state | Nebraska | University of Nebraska | University, University of, University Nebraska, of Nebraska |
| man-seeking-woman-josh-sister | Liz | Liz Greenberg | Greenberg |
| 3rd-rock-sun-oldest-alien-youngest-body | Tommy | Tommy Solomon | Solomon |
| spongebob-best-friend-starfish | Patrick | Patrick Star | Star |
| south-park-muffled-voice-hoodie | Kenny | Kenny McCormick | McCormick |
| family-guy-talking-baby | Stewie | Stewie Griffin | Griffin |
| rick-and-morty-dimension-designation | C-137 | Dimension C-137 | Dimension |
| garfield-owner-first-name | Jon | Jon Arbuckle | Arbuckle |
| jetsons-robotic-maid | Rosie | Rosie the Robot | Rosie the, Robot, Rosie Robot, the Robot |
| the-wire-barksdale-enforcer | Stringer Bell | Russell "Stringer" Bell | Russell "Stringer" |
| schitts-creek-motel | Rosebud Motel | Schitt's Creek Motel | Schitt's, Creek, Schitt's Creek, Schitt's Motel, Creek Motel |
| the-crown-queen-elizabeth-premiere | Prince Philip | Philip Mountbatten | Mountbatten |
| new-girl-schmidt-first-name-reveal | Winston | Winston Bishop | Bishop |
| new-girl-nick-miller-zombie-novel | The Pepperwood Chronicles | Z Is for Zombie | Zombie, Z Zombie, Is Zombie, Z Is Zombie, for Zombie, Z for Zombie, Is for Zombie |
| new-girl-coach-real-name-ernie | Ernie | Ernie Tagliaboo | Tagliaboo |
| happy-endings-max-blum-college-fraternity | University of Illinois | University of Illinois Urbana-Champaign | Urbana-Champaign, University Urbana-Champaign, of Urbana-Champaign, University of Urbana-Champaign, Illinois Urbana-Champaign, University Illinois Urbana-Champaign, of Illinois Urbana-Champaign |
| new-girl-the-douchebag-jar-fine | The Douchebag Jar | Douche jar | Douche |
| looney-tunes-wile-e-coyote-company-acronym | ACME | ACME Corporation | Corporation |
| hey-arnold-helga-pataki-secret-shrine | Chewed bubblegum | Chewing gum | Chewing |
| modern-family-manny-delgado-biological-father | Javier | Javier Delgado | Delgado |
| the-simpsons-springfield-founder-statue | Jebediah Springfield | Hans Sprungfeld | Hans |
| family-guy-peter-griffin-quahog-brewery | Pawtucket Brewery | Pawtucket Patriot Brewery | Patriot, Pawtucket Patriot, Patriot Brewery |
| arrested-development-lucille-bluth-private-investigator | Uncle Jack | Jack Dorso | Dorso |
| arrested-development-lucille-bluth-private-investigator | Uncle Jack | Uncle Jack Dorso | Dorso, Uncle Dorso, Jack Dorso |
| always-sunny-mac-real-first-name | Ronald | Ronald McDonald | McDonald |
| simpsons-springfield-nuclear-owner | Mr. Burns | C. Montgomery Burns | C. Montgomery |
| american-dad-alien-attic | Roger | Roger Smith | Smith |
| better-call-saul-cinnabon-city | Omaha | Omaha, Nebraska | Nebraska |
| sopranos-bobby-bacala-toy-obsession | Model trains | Model railway | railway |
| sopranos-bobby-bacala-toy-obsession | Model trains | Train set | set |
| its-always-sunny-mac-exercise-bike-name | The Ass Pounder 4000 | Ass Pounder Four Thousand | Four, Ass Four, Pounder Four, Thousand, Ass Thousand, Pounder Thousand, Ass Pounder Thousand, Four Thousand, Ass Four Thousand, Pounder Four Thousand |
| arrested-development-george-michael-cousin-crush | Cousins | First cousins | First |
| its-always-sunny-rick-cricket-former-profession | Priest | Roman Catholic priest | Roman, Roman Catholic, Roman priest |
| snl-norm-macdonald-oj-simpson-update-firing | O.J. Simpson | Orenthal James Simpson | Orenthal, James, Orenthal James, Orenthal Simpson, James Simpson |
| snl-darrell-hammond-bill-clinton-impression | Bill Clinton | William Jefferson Clinton | William, Jefferson, William Jefferson, William Clinton, Jefferson Clinton |
| snl-lana-del-rey-criticized-debut-2012 | Lana Del Rey | Elizabeth Grant | Elizabeth, Grant |
| snl-lana-del-rey-criticized-debut-2012 | Lana Del Rey | Lizzy Grant | Lizzy, Grant |
| the-boys-hughie-girlfriend-death-a-train | A-Train | Reginald Franklin | Reginald |
| poker-face-natasha-lyonne-charlie-human-lie-detector | Detecting lies | Lie detection | detection |
| poker-face-natasha-lyonne-charlie-human-lie-detector | Detecting lies | Telling when someone is lying | Telling, Telling when, someone, Telling someone, when someone, Telling when someone, Telling is, when is, Telling when is, someone is, Telling someone is, when someone is, Telling when someone is, lying, Telling lying, when lying, Telling when lying, someone lying, Telling someone lying, when someone lying, Telling when someone lying, is lying, Telling is lying, when is lying, Telling when is lying, someone is lying, Telling someone is lying, when someone is lying |
| poker-face-natasha-lyonne-charlie-human-lie-detector | Detecting lies | Detecting deception | deception |
| flavor-of-love-host | Flavor Flav | William Drayton | William, Drayton |
| flavor-of-love-host | Flavor Flav | William Jonathan Drayton Jr. | William, Jonathan, William Jonathan, Drayton, William Drayton, Jonathan Drayton, William Jonathan Drayton, William Jr., Jonathan Jr., William Jonathan Jr., Drayton Jr., William Drayton Jr., Jonathan Drayton Jr. |
| squid-game-reality-show-prize | $4.56 million | Four million five hundred sixty thousand dollars | Four five, Four million five, Four hundred, Four million hundred, Four five hundred, Four million five hundred, Four sixty, Four million sixty, Four five sixty, Four million five sixty, Four hundred sixty, Four million hundred sixty, Four five hundred sixty, Four million five hundred sixty, thousand, Four thousand, million thousand, Four million thousand, Four five thousand, Four million five thousand, Four hundred thousand, Four million hundred thousand, Four five hundred thousand, Four million five hundred thousand, Four sixty thousand, Four million sixty thousand, Four five sixty thousand, Four million five sixty thousand, Four hundred sixty thousand, Four million hundred sixty thousand, Four five hundred sixty thousand, Four million five hundred sixty thousand, dollars, Four dollars, million dollars, Four million dollars, Four five dollars, Four million five dollars, Four hundred dollars, Four million hundred dollars, Four five hundred dollars, Four million five hundred dollars, Four sixty dollars, Four million sixty dollars, Four five sixty dollars, Four million five sixty dollars, Four hundred sixty dollars, Four million hundred sixty dollars, Four five hundred sixty dollars, Four million five hundred sixty dollars, thousand dollars, Four thousand dollars, million thousand dollars, Four million thousand dollars, Four five thousand dollars, Four million five thousand dollars, Four hundred thousand dollars, Four million hundred thousand dollars, Four five hundred thousand dollars, Four million five hundred thousand dollars, Four sixty thousand dollars, Four million sixty thousand dollars, Four five sixty thousand dollars, Four million five sixty thousand dollars, Four hundred sixty thousand dollars, Four million hundred sixty thousand dollars, Four five hundred sixty thousand dollars |
| making-the-band-sean-combs | Sean Combs | Sean John Combs | John, Sean John, John Combs |
| real-housewives-orange-county-original | Orange County | Orange County, California | California, Orange California, County, California |
| swanson-tv-dinner-year | Swanson | C. A. Swanson & Sons | C. Swanson, C. A. Swanson, C. Swanson &, C. A. Swanson &, Sons, C. Sons, A. Sons, C. A. Sons, Swanson Sons, C. Swanson Sons, A. Swanson Sons, C. A. Swanson Sons, & Sons, C. & Sons, A. & Sons, C. A. & Sons, Swanson & Sons, C. Swanson & Sons, A. Swanson & Sons |
| tv-kennedy-nixon-debate-nixon | Richard Nixon | Richard Milhous Nixon | Milhous, Richard Milhous, Milhous Nixon |
| what-starship-does-captain-kirk-command-in-the-original-star-trek | Enterprise | Starship Enterprise | Starship |
| what-starship-does-captain-kirk-command-in-the-original-star-trek | Enterprise | USS Enterprise NCC-1701 | USS NCC-1701, Enterprise NCC-1701 |
| howdy-doody-first-kids-tv-show | Howdy Doody | Puppet Playhouse | Puppet, Playhouse |
| first-tv-network-news-special | San Francisco | San Fran | Fran |
| cnn-launch-year-network-first-24-hour-news | CNN | Cable News Network | Cable, News, Cable News, Network, Cable Network, News Network |
| star-trek-interracial-kiss-first-show-name | Star Trek | Star Trek: The Original Series | Star The, Trek: The, Star Trek: The, Original, Star Original, Trek: Original, Star Trek: Original, The Original, Star The Original, Trek: The Original, Star Trek: The Original, Series, Star Series, Trek: Series, Star Trek: Series, The Series, Star The Series, Trek: The Series, Star Trek: The Series, Original Series, Star Original Series, Trek: Original Series, Star Trek: Original Series, The Original Series, Star The Original Series, Trek: The Original Series |
| year-first-super-bowl-aired | 1 | Super Bowl I | Super, Bowl, Super Bowl, Super I, Bowl I |
| year-first-super-bowl-aired | 1 | Super Bowl One | Super, Bowl, Super Bowl, Super One, Bowl One |
| dukakis-bush-interactive-poll-first-michael-dukakis | George H.W. Bush | George Herbert Walker Bush | Herbert, George Herbert, Walker, George Walker, Herbert Walker, George Herbert Walker, Herbert Bush, George Herbert Bush, Walker Bush, George Walker Bush, Herbert Walker Bush |
| dukakis-bush-interactive-poll-first-michael-dukakis | George H.W. Bush | George Bush Sr. | George Sr., Bush Sr. |
| dukakis-bush-interactive-poll-first-michael-dukakis | George H.W. Bush | Bush 41 | 41 |
| vatican-first-pope-on-tv | Pope Pius XI | Pius 11 | 11 |
| vatican-first-pope-on-tv | Pope Pius XI | Pius the Eleventh | Pius the, Eleventh, Pius Eleventh, the Eleventh |
| first-tv-pilot-episode-concept | Pilot | Television pilot | Television |
| first-tv-pilot-episode-concept | Pilot | TV pilot | TV |
| first-tv-network-aimed-at-women | Oxygen | Oxygen Media | Media |
| first-tv-series-canceled-and-brought-back | Star Trek | Star Trek TOS | Star TOS, Trek TOS |
| first-tv-broadcast-color-compatible | NBC | National Broadcasting Company | National, Broadcasting, National Broadcasting, Company, National Company, Broadcasting Company |
| in-2011-what-royal-brides-wedding-to-prince-william-became-a-worldwide-television-event | Kate Middleton | Catherine, Princess of Wales | Princess, Catherine, Princess, Catherine, of, Princess of, Catherine, Princess of, Wales, Catherine, Wales, Princess Wales, Catherine, Princess Wales, of Wales, Catherine, of Wales, Princess of Wales |
| in-2011-what-royal-brides-wedding-to-prince-william-became-a-worldwide-television-event | Kate Middleton | Catherine, Duchess of Cambridge | Duchess, Catherine, Duchess, Catherine, of, Duchess of, Catherine, Duchess of, Cambridge, Catherine, Cambridge, Duchess Cambridge, Catherine, Duchess Cambridge, of Cambridge, Catherine, of Cambridge, Duchess of Cambridge |
| world-war-one-trigger | Franz Ferdinand | Archduke Franz Ferdinand | Archduke, Archduke Franz, Archduke Ferdinand |
| mongol-empire-founder | Genghis Khan | Chinggis Khan | Chinggis |
| what-significant-event-occurred-on-december-7-1941-leading-to-the-united-states-entry-into-world-war-ii | Attack on Pearl Harbor | Bombing of Pearl Harbor | Bombing, Bombing of, Bombing Pearl, of Pearl, Bombing of Pearl, Bombing Harbor, of Harbor, Bombing of Harbor, Bombing Pearl Harbor, of Pearl Harbor |
| what-significant-event-occurred-on-december-7-1941-leading-to-the-united-states-entry-into-world-war-ii | Attack on Pearl Harbor | Japanese Attack on Pearl Harbor | Japanese, Japanese Attack, Japanese on, Japanese Attack on, Japanese Pearl, Japanese Attack Pearl, Japanese on Pearl, Japanese Attack on Pearl, Japanese Harbor, Japanese Attack Harbor, Japanese on Harbor, Japanese Attack on Harbor, Japanese Pearl Harbor, Japanese Attack Pearl Harbor, Japanese on Pearl Harbor |
| titanic-jack-dawson-actor | Leonardo DiCaprio | Leo DiCaprio | Leo |
| music-easy-beethoven | Ludwig van Beethoven | L. van Beethoven | L. van, L. Beethoven |
| music-easy-madonna | Madonna | The Queen of Pop | Queen, The Queen, Queen of, The Queen of, Pop, The Pop, Queen Pop, The Queen Pop, of Pop, The of Pop, Queen of Pop |
| which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyonce Knowles | Knowles |
| which-pop-superstar-is-known-for-her-album-21-and-hits-like-rolling-in-the-deep | Adele | Adele Adkins | Adkins |
| which-pop-superstar-is-known-for-hits-like-rolling-in-the-deep-and-someone-like-you | Adele | Adele Adkins | Adkins |
| which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Beyonce Knowles | Knowles |
| which-singer-is-known-for-hits-like-single-ladies-put-a-ring-on-it | Beyoncé | Queen Bey | Queen, Bey |
| blood-type-universal-donor | O negative | Type O negative | Type, Type O, Type negative |
| blood-type-universal-donor | O negative | O neg | neg |
| galaxy-earth-location | Milky Way | Milky Way Galaxy | Galaxy, Milky Galaxy, Way Galaxy |
| largest-planet-solar-system | Jupiter | Great Red Spot | Red, Great Red, Spot, Great Spot, Red Spot |
| largest-planet-solar-system | Jupiter | The Great Red Spot | Red, The Red, Great Red, The Great Red, Spot, The Spot, Great Spot, The Great Spot, Red Spot, The Red Spot, Great Red Spot |
| what-is-the-chemical-formula-for-table-salt | NaCl | Sodium chloride | Sodium, chloride |
| longest-bone-human-body | Femur | Thigh bone | Thigh, bone |
| metabolism-regulating-gland | Thyroid | Thyroid gland | gland |
| nfl-perfect-season-team | 1972 Dolphins | 1972 Miami Dolphins | 1972 Miami |
| nfl-perfect-season-team | 1972 Dolphins | Miami Dolphins | Miami |
| what-is-the-only-nfl-team-to-complete-a-perfect-undefeated-season-including-the-super-bowl | 1972 Miami Dolphins | 72 Dolphins | 72 |
| boxing-heavyweight-champion | Muhammad Ali | Cassius Clay | Cassius, Clay |
| nfl-arizona | Cardinals | Arizona Cardinals | Arizona |
| nfl-arizona | Cardinals | Phoenix Cardinals | Phoenix |
| nfl-arizona | Cardinals | St. Louis Cardinals | Louis, St. Louis, St. Cardinals, Louis Cardinals |
| nfl-arizona | Cardinals | Chicago Cardinals | Chicago |
| which-nfl-team-completed-the-only-perfect-undefeated-season-in-history-including-the-super-bowl | Miami Dolphins | 1972 Miami Dolphins | 1972, 1972 Miami, 1972 Dolphins |
| what-term-is-used-in-golf-for-a-score-of-two-strokes-under-par-on-a-single-hole | Eagle | Double Eagle | Double |
| which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA | International Federation of Association Football | International, Federation, International Federation, International of, Federation of, International Federation of, Association, International Association, Federation Association, International Federation Association, of Association, International of Association, Federation of Association, International Federation of Association, Football, International Football, Federation Football, International Federation Football, of Football, International of Football, Federation of Football, International Federation of Football, Association Football, International Association Football, Federation Association Football, International Federation Association Football, of Association Football, International of Association Football, Federation of Association Football |
| which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA | Fédération Internationale de Football Association | Fédération, Internationale, Fédération Internationale, Fédération de, Internationale de, Fédération Internationale de, Football, Fédération Football, Internationale Football, Fédération Internationale Football, de Football, Fédération de Football, Internationale de Football, Fédération Internationale de Football, Association, Fédération Association, Internationale Association, Fédération Internationale Association, de Association, Fédération de Association, Internationale de Association, Fédération Internationale de Association, Football Association, Fédération Football Association, Internationale Football Association, Fédération Internationale Football Association, de Football Association, Fédération de Football Association, Internationale de Football Association |
| nfl-yards-before-first-down | 10 | 10 yards | yards |
| nfl-yards-before-first-down | 10 | ten yards | yards |
| how-many-yards-must-an-american-football-team-advance-to-get-a-first-down | 10 | 10 yards | yards |
| how-many-yards-must-an-american-football-team-advance-to-get-a-first-down | 10 | ten yards | yards |
| yards-for-first-down-american-football | 10 | 10 yards | yards |
| yards-for-first-down-american-football | 10 | ten yards | yards |
| olympic-rings-count | Five | Inhabited continents | Inhabited, continents |
| olympic-rings-count | Five | The continents | continents |
| olympic-rings-count | Five | Five continents | continents |

## Added to the key (509)

Appended to `acceptableAnswers` in `data/live-trivia/categories/`. Undo: revert this commit's JSON changes.

| Question | Official answer | Added | From |
|---|---|---|---|
| language-malapropism | Malapropism | Dogberryism | ai |
| language-rhyme | Rhyme | Rhyming | ai |
| villain-darkseid | Darkseid | Uxas | ai |
| hero-captain-america | Captain America | Cap | ai |
| spiderman-peter-parker-job | Photographer | Photojournalist | ai |
| to-kill-a-mockingbird-classic | To Kill a Mockingbird | TKAM | ai |
| lord-of-the-flies-classic | Lord of the Flies | LOTF | ai |
| history-action-comics-1 | Superman | Kal-El | ai |
| history-marvel-age-start | Fantastic Four | FF | ai |
| novel-series-of-unfortunate-events | A Series of Unfortunate Events | ASOUE | ai |
| longest-river-world | Nile | Nile River | ai |
| highest-mountain-above-sea-level | Mount Everest | Sagarmatha | ai |
| highest-mountain-above-sea-level | Mount Everest | Chomolungma | ai |
| largest-ocean-on-earth | Pacific | Pacific Ocean | ai |
| largest-hot-desert-world | Sahara | Sahara Desert | ai |
| panama-canal-oceans | Pacific | Pacific Ocean | ai |
| smallest-ocean-world | Arctic | Arctic Ocean | ai |
| river-running-through-egypt | Nile | Nile River | ai |
| river-running-through-egypt | Nile | River Nile | ai |
| smallest-state-in-the-us | Rhode Island | RI | ai |
| capital-of-egypt | Cairo | Al-Qahira | ai |
| river-running-through-paris | Seine | Seine River | ai |
| river-running-through-paris | Seine | River Seine | ai |
| river-running-through-baghdad | Tigris | Tigris River | ai |
| river-running-through-baghdad | Tigris | River Tigris | ai |
| highest-mountain-in-north-america | Denali | Mount Denali | ai |
| great-dismal-swamp-states | North Carolina | NC | ai |
| what-is-the-name-of-the-largest-ocean-on-earth | Pacific | Pacific Ocean | ai |
| what-is-the-currency-of-the-united-kingdom | Pound Sterling | GBP | ai |
| capital-of-austria | Vienna | Wien | ai |
| state-borders-most | Tennessee and Missouri | Missouri and Tennessee | ai |
| highest-mountain-in-japan | Mount Fuji | Mt. Fuji | ai |
| highest-mountain-in-japan | Mount Fuji | Fujiyama | ai |
| highest-mountain-in-japan | Mount Fuji | Fuji-san | ai |
| us-state-with-most-coastline | Alaska | AK | ai |
| most-eastern-us-state-geographically | Alaska | AK | ai |
| triple-landlocked-us-state | Nebraska | NE | ai |
| geography-map-texas | Texas | TX | ai |
| geography-map-florida | Florida | FL | ai |
| geography-map-california | California | CA | ai |
| geography-map-alaska | Alaska | AK | ai |
| geography-map-new-york | New York | NY | ai |
| geography-map-ohio | Ohio | OH | ai |
| geography-map-michigan | Michigan | MI | ai |
| geography-map-illinois | Illinois | IL | ai |
| geography-map-pennsylvania | Pennsylvania | PA | ai |
| geography-map-colorado | Colorado | CO | ai |
| geography-map-washington | Washington | WA | ai |
| geography-map-arizona | Arizona | AZ | ai |
| geography-map-georgia | Georgia | GA | ai |
| geography-map-north-carolina | North Carolina | NC | ai |
| geography-map-tennessee | Tennessee | TN | ai |
| geography-map-minnesota | Minnesota | MN | ai |
| geography-map-nevada | Nevada | NV | ai |
| geography-map-south-africa | South Africa | RSA | ai |
| geography-map-south-korea | South Korea | ROK | ai |
| geography-map-turkey | Turkey | Türkiye | ai |
| geography-map-new-zealand | New Zealand | NZ | ai |
| geography-map-new-zealand | New Zealand | Aotearoa | ai |
| geography-map-alabama | Alabama | AL | ai |
| geography-map-arkansas | Arkansas | AR | ai |
| geography-map-connecticut | Connecticut | CT | ai |
| geography-map-delaware | Delaware | DE | ai |
| geography-map-hawaii | Hawaii | HI | ai |
| geography-map-idaho | Idaho | ID | ai |
| geography-map-indiana | Indiana | IN | ai |
| geography-map-iowa | Iowa | IA | ai |
| geography-map-kansas | Kansas | KS | ai |
| geography-map-kentucky | Kentucky | KY | ai |
| geography-map-louisiana | Louisiana | LA | ai |
| geography-map-maine | Maine | ME | ai |
| geography-map-maryland | Maryland | MD | ai |
| geography-map-massachusetts | Massachusetts | MA | ai |
| geography-map-massachusetts | Massachusetts | Mass | ai |
| geography-map-mississippi | Mississippi | MS | ai |
| geography-map-mississippi | Mississippi | Miss | ai |
| geography-map-missouri | Missouri | MO | ai |
| geography-map-montana | Montana | MT | ai |
| geography-map-montana | Montana | Mont | ai |
| geography-map-nebraska | Nebraska | NE | ai |
| geography-map-nebraska | Nebraska | Nebr | ai |
| geography-map-new-hampshire | New Hampshire | NH | ai |
| geography-map-new-jersey | New Jersey | NJ | ai |
| geography-map-new-mexico | New Mexico | NM | ai |
| geography-map-north-dakota | North Dakota | ND | ai |
| geography-map-oklahoma | Oklahoma | OK | ai |
| geography-map-oklahoma | Oklahoma | Okla | ai |
| geography-map-oregon | Oregon | OR | ai |
| geography-map-rhode-island | Rhode Island | RI | ai |
| geography-map-south-carolina | South Carolina | SC | ai |
| geography-map-south-dakota | South Dakota | SD | ai |
| geography-map-utah | Utah | UT | ai |
| geography-map-vermont | Vermont | VT | ai |
| geography-map-virginia | Virginia | VA | ai |
| geography-map-west-virginia | West Virginia | WV | ai |
| geography-map-wisconsin | Wisconsin | WI | ai |
| geography-map-wyoming | Wyoming | WY | ai |
| geography-map-bosnia-and-herzegovina | Bosnia and Herzegovina | BiH | ai |
| geography-map-dominican-republic | Dominican Republic | DR | ai |
| geography-map-dem-rep-of-the-congo | Democratic Republic of the Congo | DR Congo | ai |
| geography-map-dem-rep-of-the-congo | Democratic Republic of the Congo | Congo-Kinshasa | ai |
| geography-map-saudi-arabia | Saudi Arabia | KSA | ai |
| geography-map-taiwan | Taiwan | ROC | ai |
| landmark-mount-rushmore | Mount Rushmore | Mt. Rushmore | ai |
| landmark-hagia-sophia | Hagia Sophia | Ayasofya | ai |
| landmark-hagia-sophia | Hagia Sophia | Saint Sophia | ai |
| landmark-timbuktu | Timbuktu | Tombouctou | ai |
| landmark-mount-fuji | Mount Fuji | Fuji-san | ai |
| landmark-empire-state-building | Empire State Building | ESB | ai |
| landmark-the-western-wall | Western Wall | Kotel | ai |
| landmark-the-western-wall | Western Wall | HaKotel | ai |
| landmark-easy-mount-everest | Mount Everest | Sagarmatha | ai |
| landmark-easy-mount-everest | Mount Everest | Chomolungma | ai |
| landmark-easy-mount-everest | Mount Everest | Qomolangma | ai |
| landmark-easy-mount-rushmore-rebound | Mount Rushmore | Mt. Rushmore | ai |
| landmark-easy-fuji-rebound-two | Mount Fuji | Mt. Fuji | ai |
| landmark-easy-fuji-rebound-two | Mount Fuji | Fuji-san | ai |
| landmark-easy-fuji-rebound-two | Mount Fuji | Fujiyama | ai |
| landmark-easy-mount-vesuvius | Mount Vesuvius | Mt. Vesuvius | ai |
| landmark-easy-mount-fuji-rebound | Mount Fuji | Mt. Fuji | ai |
| landmark-easy-mount-fuji-rebound | Mount Fuji | Fujisan | ai |
| landmark-easy-mount-fuji-rebound | Mount Fuji | Fujiyama | ai |
| landmark-easy-empire-state | Empire State Building | ESB | ai |
| landmark-easy-canals-of-venice | Grand Canal | Canal Grande | ai |
| landmark-easy-panama-canal-locks | Kennedy Space Center | KSC | ai |
| landmark-easy-matterhorn-disney | Mount Etna | Mt. Etna | ai |
| landmark-easy-wailing-wall-rebound | Western Wall | Kotel | ai |
| landmark-easy-wailing-wall-rebound | Western Wall | HaKotel | ai |
| landmark-mount-olympus | Mount Olympus | Mt. Olympus | ai |
| landmark-arches-national-park | Arches National Park | Arches NP | ai |
| landmark-zion-national-park | Zion National Park | Zion NP | ai |
| what-is-the-currency-of-japan | Yen | JPY | ai |
| us-states-grand-canyon | Arizona | AZ | ai |
| us-states-everglades | Florida | FL | ai |
| us-states-denali | Alaska | AK | ai |
| us-states-mauna-kea | Hawaii | HI | ai |
| us-states-alamo | Texas | TX | ai |
| us-states-crater-lake | Oregon | OR | ai |
| us-states-badlands | South Dakota | SD | ai |
| us-states-mammoth-cave | Kentucky | KY | ai |
| us-states-okefenokee | Georgia | GA | ai |
| us-states-acadia | Maine | ME | ai |
| us-states-isle-au-haut | Maine | ME | ai |
| us-states-lake-pontchartrain | Louisiana | LA | ai |
| us-states-great-serpent-mound | Ohio | OH | ai |
| us-states-copper-harbor | Michigan | MI | ai |
| us-states-okafuni-swamp | Georgia | GA | ai |
| us-states-dripping-springs | New Mexico | NM | ai |
| us-states-bacon-ridge | Maryland | MD | ai |
| us-states-tallgrass-prairie | Kansas | KS | ai |
| us-states-mount-mitchell | North Carolina | NC | ai |
| us-states-door-county | Wisconsin | WI | ai |
| us-states-barr-trail | Colorado | CO | ai |
| us-states-block-island | Rhode Island | RI | ai |
| us-states-coeur-d-alene | Idaho | ID | ai |
| us-states-lake-champlain | Vermont | VT | ai |
| us-states-ouachita-mountains | Arkansas | AR | ai |
| us-states-delaware-water-gap | Pennsylvania | PA | ai |
| us-states-chimney-rock | Nebraska | NE | ai |
| us-states-theo-roosevelt-park | North Dakota | ND | ai |
| us-states-battle-of-antietam | Maryland | MD | ai |
| us-states-constitutional-convention | Pennsylvania | PA | ai |
| us-states-hoover-dam | Nevada | NV | ai |
| us-states-space-needle | Washington | WA | ai |
| us-states-space-needle | Washington | Washington State | ai |
| us-states-mormon-temple | Utah | UT | ai |
| us-states-gateway-arch | Missouri | MO | ai |
| us-states-french-quarter | Louisiana | LA | ai |
| us-states-isle-royale | Michigan | MI | ai |
| us-states-independence-hall | Pennsylvania | PA | ai |
| us-states-mount-rushmore | South Dakota | SD | ai |
| us-states-martha-vineyard | Massachusetts | MA | ai |
| us-states-martha-vineyard | Massachusetts | Mass | ai |
| us-states-outer-banks | North Carolina | NC | ai |
| us-states-yosemite | California | CA | ai |
| us-states-yosemite | California | Calif | ai |
| us-states-walmart-hq | Arkansas | AR | ai |
| us-states-yellowstone | Wyoming | WY | ai |
| us-states-indy-500 | Indiana | IN | ai |
| us-states-green-mountains | Vermont | VT | ai |
| us-states-mammoth-hot-springs | Wyoming | WY | ai |
| us-states-lake-itasca | Minnesota | MN | ai |
| us-states-garlock-fault | California | CA | ai |
| us-states-garlock-fault | California | Calif | ai |
| us-states-fort-sumter | South Carolina | SC | ai |
| us-states-tupelo | Mississippi | MS | ai |
| us-states-ben-jerry-factory | Vermont | VT | ai |
| us-states-idaho-potato-museum | Idaho | ID | ai |
| us-states-spam-museum | Minnesota | MN | ai |
| us-states-tabasco-source | Louisiana | LA | ai |
| us-states-peeps-factory | Pennsylvania | PA | ai |
| us-states-tillamook-cheese | Oregon | OR | ai |
| us-states-john-deere-hq | Illinois | IL | ai |
| us-states-nike-world-hq | Oregon | OR | ai |
| us-states-boeing-everett | Washington | WA | ai |
| us-states-boeing-everett | Washington | Washington State | ai |
| us-states-corvette-factory | Kentucky | KY | ai |
| us-states-kellogg-hq | Michigan | MI | ai |
| us-states-malls-of-america | Minnesota | MN | ai |
| us-states-motto-forward | Wisconsin | WI | ai |
| us-states-motto-eureka | California | CA | ai |
| us-states-motto-eureka | California | Calif | ai |
| us-states-motto-show-me | Missouri | MO | ai |
| us-states-motto-live-free-or-die | New Hampshire | NH | ai |
| us-states-motto-friendship | Texas | TX | ai |
| us-states-motto-aloha | Hawaii | HI | ai |
| us-states-motto-excelsior | New York | NY | ai |
| us-states-motto-to-be-rather-than-to-seem | North Carolina | NC | ai |
| us-states-comstock-lode | Nevada | NV | ai |
| us-states-bleeding-kansas | Kansas | KS | ai |
| us-states-king-philip-war | Rhode Island | RI | ai |
| us-states-haymarket-affair | Illinois | IL | ai |
| us-states-shays-rebellion | Massachusetts | MA | ai |
| us-states-shays-rebellion | Massachusetts | Mass | ai |
| us-states-john-brown-raid | West Virginia | WV | ai |
| us-states-john-brown-raid | West Virginia | W Va | ai |
| us-states-roanoke-colony | North Carolina | NC | ai |
| us-states-erie-canal | New York | NY | ai |
| us-states-seneca-falls | New York | NY | ai |
| us-states-black-hawk-war | Wisconsin | WI | ai |
| us-states-whiskey-rebellion | Pennsylvania | PA | ai |
| us-states-whiskey-rebellion | Pennsylvania | Penn | ai |
| us-states-pullman-strike | Illinois | IL | ai |
| us-states-bacon-rebellion | Virginia | VA | ai |
| us-states-homestead-strike | Pennsylvania | PA | ai |
| us-states-homestead-strike | Pennsylvania | Penn | ai |
| us-states-little-rock-nine | Arkansas | AR | ai |
| us-states-wovoka-ghost-dance | Nevada | NV | ai |
| us-states-johnstown-flood | Pennsylvania | PA | ai |
| us-states-johnstown-flood | Pennsylvania | Penn | ai |
| us-states-gadsden-purchase | Arizona | AZ | ai |
| us-states-gadsden-purchase | Arizona | Ariz | ai |
| us-states-battle-of-tippecanoe | Indiana | IN | ai |
| us-states-williamsburg-capital | Virginia | VA | ai |
| only-country-named-after-woman | Saint Lucia | St. Lucia | ai |
| more-people-germany-vs-turkey | Turkey | Türkiye | ai |
| more-people-spain-vs-south-korea | South Korea | ROK | ai |
| us-states-weird-london-bridge | Arizona | AZ | ai |
| us-states-weird-island-ratio | Minnesota | MN | ai |
| us-states-weird-soil-motto | Iowa | IA | ai |
| us-states-weird-foot-measurement | California | CA | ai |
| us-states-weird-frog-jumping | California | CA | ai |
| us-states-weird-time-zone-split | Indiana | IN | ai |
| us-states-weird-underground-fire | Pennsylvania | PA | ai |
| us-states-weird-dinosaur-tracks | Connecticut | CT | ai |
| us-states-weird-whale-blubber | Massachusetts | MA | ai |
| us-states-weird-car-henge | Nebraska | NE | ai |
| us-states-weird-fake-town | New York | NY | ai |
| us-states-weird-tomato-court | New York | NY | ai |
| us-states-weird-ostrich-race | Arizona | AZ | ai |
| us-states-weird-potato-drop | Idaho | ID | ai |
| which-of-the-following-rivers-flows-through-baghdad | Tigris | Tigris River | ai |
| what-is-the-currency-used-in-japan | Yen | JPY | ai |
| highest-plastic-surgeons-per-capita-state | Utah | UT | ai |
| lowest-population-state | Wyoming | WY | ai |
| smallest-state-by-area | Rhode Island | RI | ai |
| the-golden-gate-bridge-is-a-famous-landmark-in-which-us-city | San Francisco | SF | ai |
| what-city-home-to-wrigley-field-and-deep-dish-pizza-is-nicknamed-the-windy-city | Chicago | Chi-Town | ai |
| what-river-runs-through-vienna-and-budapest-and-lends-its-name-to-a-famous-blue-waltz | Danube | Donau | ai |
| first-emperor-of-rome | Augustus | Octavian | ai |
| magellan-strait-discovery | Pacific | Pacific Ocean | ai |
| apartheid-country | South Africa | RSA | ai |
| apartheid-end-south-africa | Nelson Mandela | Madiba | ai |
| women-suffrage-us-amendment | 19th | Nineteenth | ai |
| women-suffrage-us-amendment | 19th | 19 | ai |
| mali-empire-richest-man | Mansa Musa | Musa I | ai |
| battle-of-waterloo-loser | Napoleon Bonaparte | Napoleon I | ai |
| renaissance-birthplace | Florence | Firenze | ai |
| conquest-of-england-duke | William the Conqueror | William I | ai |
| mongol-empire-founder | Genghis Khan | Temujin | ai |
| youngest-us-president | Theodore Roosevelt | TR | ai |
| first-emperor-of-roman-empire | Augustus | Octavian | ai |
| first-country-to-grant-women-vote | New Zealand | NZ | ai |
| french-revolution-leader | Napoleon Bonaparte | Napoleon I | ai |
| south-africa-apartheid-leader | Nelson Mandela | Madiba | ai |
| black-death-pandemic | Black Death | Black Plague | ai |
| peloponnesian-war-rival | Sparta | Lacedaemon | ai |
| feudal-japan-warrior-class | Samurai | Bushi | ai |
| aztec-capital-tenochtitlan | Aztecs | Mexica | ai |
| east-india-company | East India Company | EIC | ai |
| marshall-plan | Marshall Plan | ERP | ai |
| quote-nelson-mandela-impossible | Nelson Mandela | Madiba | ai |
| quote-theodore-roosevelt-stick | Theodore Roosevelt | TR | ai |
| quote-mlk-dream | MLK | Dr King | ai |
| saladin-crusades-jerusalem | Saladin | Salahuddin | ai |
| sun-tzu-art-of-war | Sun Tzu | Sun Wu | ai |
| mount-rushmore-sculpture | Mount Rushmore | Mt. Rushmore | ai |
| wright-brothers-flight | Wright Brothers | Wilbur and Orville Wright | ai |
| vice-president-senate-president | Vice President | VPOTUS | ai |
| twenty-first-amendment-prohibition | 21st Amendment | 21 | ai |
| twenty-second-amendment-term-limit | 22nd Amendment | 22 | ai |
| twenty-sixth-amendment-voting-age | 26th Amendment | 26 | ai |
| article-one-legislative | Article I | I | ai |
| article-two-executive | Article II | II | ai |
| eisenhower-interstate-highway | Dwight D. Eisenhower | Ike | ai |
| economic-system-capitalism | Capitalism | Capitalist economy | ai |
| president-commander-in-chief | The President | POTUS | ai |
| president-signs-bills | The President | POTUS | ai |
| two-major-political-parties | Democratic and Republican | Republican and Democratic | ai |
| who-was-the-first-emperor-of-the-roman-empire-effectively-ending-the-roman-republic | Augustus | Octavian | ai |
| the-teddy-bear-was-named-in-honor-of-which-us-president | Theodore Roosevelt | TR | ai |
| edmund-hillary-and-tenzing-norgay-became-the-first-confirmed-climbers-to-summit-what | Mount Everest | Sagarmatha | ai |
| edmund-hillary-and-tenzing-norgay-became-the-first-confirmed-climbers-to-summit-what | Mount Everest | Chomolungma | ai |
| delorean-time-machine-movie | Back to the Future | BTTF | ai |
| action-movie-the-rock-prison | Alcatraz | Alcatraz Island | ai |
| there-will-be-blood-daniel-plainview-actor | Daniel Day-Lewis | DDL | ai |
| the-master-lancaster-dodd-actor | Philip Seymour Hoffman | PSH | ai |
| malcolm-x-denzel-washington | Malcolm X | Malcolm Little | ai |
| w-josh-brolin | George W. Bush | Dubya | ai |
| amadeus-tom-hulce | Mozart | W. A. Mozart | ai |
| johnny-depp-pirate | Pirates of the Caribbean | POTC | ai |
| will-smith-j | Men in Black | MIB | ai |
| tommy-lee-jones-k | Men in Black | MIB | ai |
| chris-pratt-guardians | Guardians of the Galaxy | GOTG | ai |
| avengers-doomsday-dr-doom-actor | Robert Downey Jr. | RDJ | ai |
| which-film-won-the-academy-award-for-best-picture-in-2020-becoming-the-first-non-english-language-film-to-do-so | Parasite | Gisaengchung | ai |
| king-of-pop-nickname | Michael Jackson | MJ | ai |
| guitar-low-e-string-frequency | E | E2 | ai |
| stevie-wonder-album-songs-in-the-key-of-life | 1970s | Seventies | ai |
| stevie-wonder-album-songs-in-the-key-of-life | 1970s | 70s | ai |
| led-zeppelin-drummer | John Bonham | Bonzo | ai |
| u2-sunday-bloody-sunday-event | Derry | Londonderry | ai |
| music-easy-king-of-pop | Michael Jackson | MJ | ai |
| pink-floyd-prism-album | The Dark Side of the Moon | DSOTM | ai |
| led-zeppelin-stairway-to-heaven-album | Led Zeppelin IV | Zoso | ai |
| prince-paisley-park-location | Minnesota | MN | ai |
| backstreet-boys-members | Backstreet Boys | BSB | ai |
| one-direction-members | One Direction | 1D | ai |
| linkin-park-members | Linkin Park | LP | ai |
| system-of-a-down-members | System of a Down | SOAD | ai |
| pearl-jam-members | Pearl Jam | PJ | ai |
| alice-in-chains-members | Alice in Chains | AIC | ai |
| red-hot-chili-peppers-members | Red Hot Chili Peppers | RHCP | ai |
| earth-wind-and-fire-members | Earth, Wind & Fire | EWF | ai |
| stone-temple-pilots-members | Stone Temple Pilots | STP | ai |
| rage-against-the-machine-members | Rage Against the Machine | RATM | ai |
| fall-out-boy-members | Fall Out Boy | FOB | ai |
| my-chemical-romance-members | My Chemical Romance | MCR | ai |
| twenty-one-pilots-members | Twenty One Pilots | TOP | ai |
| less-than-jake-members | Less Than Jake | LTJ | ai |
| my-chemical-romance-members-2 | My Chemical Romance | MCR | ai |
| all-time-low-members | All Time Low | ATL | ai |
| new-found-glory-members | New Found Glory | NFG | ai |
| the-all-american-rejects-members | The All-American Rejects | AAR | ai |
| good-charlotte-members | Good Charlotte | GC | ai |
| which-artist-is-known-as-the-queen-of-pop | Madonna | Madge | ai |
| kendrick-lamar-super-bowl-2025 | Kendrick Lamar | K-Dot | ai |
| jimi-hendrix-cause-of-death | Asphyxia | Asphyxiation | ai |
| which-artist-released-the-groundbreaking-album-lemonade-in-2016 | Beyoncé | Bey | ai |
| which-jazz-legend-is-famous-for-his-trumpet-playing-and-distinctive-gravelly-voice-with-hits-like-what-a-wonderful-world | Louis Armstrong | Satchmo | ai |
| which-pop-icon-is-widely-credited-with-popularizing-the-moonwalk-dance-move | Michael Jackson | MJ | ai |
| nick-joe-and-kevin-make-up-what-sibling-trio-that-released-the-album-in-2023 | Jonas Brothers | JoBros | ai |
| the-beatles-abbey-road-medley | Side Two | B | ai |
| crosby-stills-nash-beatles-rock-n-roll-hall | Crosby, Stills and Nash | CSN | ai |
| what-gas-do-plants-absorb-from-the-atmosphere | Carbon Dioxide | CO2 | ai |
| gas-plants-absorb | Carbon Dioxide | CO2 | ai |
| blood-type-universal-donor | O negative | O- | ai |
| most-abundant-gas-atmosphere | Nitrogen | N2 | ai |
| mercury-state-at-room-temperature | Mercury | Quicksilver | ai |
| ocean-tides-cause | The Moon | Luna | ai |
| blood-clotting-cells | Platelets | Thrombocytes | ai |
| photosynthesis-byproduct | Oxygen | O2 | ai |
| human-stomach-acid | Hydrochloric Acid | HCl | ai |
| earth-most-abundant-gas | Nitrogen | N2 | ai |
| dry-ice-composition | Carbon Dioxide | CO2 | ai |
| which-chemical-element-has-the-highest-melting-point | Tungsten | Wolfram | ai |
| blood-red-color-protein | Hemoglobin | Hb | ai |
| distance-light-travels | Light-year | ly | ai |
| motion-energy-term | Kinetic energy | KE | ai |
| solid-to-liquid-phase | Melting | Fusion | ai |
| which-gas-is-responsible-for-the-characteristic-smell-of-rotten-eggs | Hydrogen Sulfide | H2S | ai |
| which-element-has-the-atomic-number-1 | Hydrogen | H | ai |
| wire-transition-metal | Copper | Cu | ai |
| precious-metal-gold | Gold | Au | ai |
| precious-metal-silver | Silver | Ag | ai |
| inner-skin-layer | Dermis | Corium | ai |
| foot-specialist-medical-term | Podiatrist | Chiropodist | ai |
| mercury-syphilis-treatment | Mercury | Hg | ai |
| only-eradicated-human-disease | Smallpox | Variola | ai |
| hemoglobin-oxygen-pigment | Hemoglobin | Hb | ai |
| blood-sugar-chemical-name | Glucose | Dextrose | ai |
| which-celestial-body-is-at-the-center-of-our-solar-system | Sun | Sol | ai |
| hormone-growth-regulation | Pituitary gland | Hypophysis | ai |
| oxygen-carrying-protein | Hemoglobin | Hb | ai |
| pulse-oximeter-measurement | Pulse oximeter | Pulse ox | ai |
| defibrillator-function | Defibrillator | Defib | ai |
| radiation-measurement-unit | Roentgen | R | ai |
| java-script-original-name | JavaScript | JS | ai |
| earth-satellite-name | Moon | Luna | ai |
| first-space-shuttle-name | Columbia | OV-102 | ai |
| in-physics-what-is-the-unit-of-electrical-resistance | Ohm | Ω | ai |
| what-is-the-standard-unit-of-force-in-the-international-system-of-units-si | Newton | N | ai |
| super-bowl-li-winner | New England Patriots | Pats | ai |
| nba-all-time-scoring-leader | LeBron James | LBJ | ai |
| world-series-most-titles | New York Yankees | NY Yankees | ai |
| stanley-cup-most-wins-team | Montreal Canadiens | Habs | ai |
| stanley-cup-most-wins-team | Montreal Canadiens | Montreal Habs | ai |
| nba-logo-silhouette-player | Jerry West | West | ai |
| mlb-most-grand-slams-career | Alex Rodriguez | A-Rod | ai |
| tom-brady-6-super-bowls | New England Patriots | Pats | ai |
| kobe-bryant-5-championships | Los Angeles Lakers | LA Lakers | ai |
| shaquille-oneal-4-championships | Los Angeles Lakers | LA Lakers | ai |
| derek-jeter-5-world-series | New York Yankees | Yanks | ai |
| magic-johnson-5-championships | Los Angeles Lakers | LA Lakers | ai |
| mariano-rivera-5-world-series | New York Yankees | NY Yankees | ai |
| lionel-messi-3-ucl-titles | Barcelona | FC Barcelona | ai |
| lionel-messi-3-ucl-titles | Barcelona | Barça | ai |
| cristiano-ronaldo-1-ucl-title | Manchester United | MUFC | ai |
| mlb-team-with-most-world-series | New York Yankees | NY Yankees | ai |
| nfl-team-with-most-super-bowls | New England Patriots | Pats | ai |
| first-team-to-win-5-super-bowls | San Francisco 49ers | Niners | ai |
| first-team-to-win-5-super-bowls | San Francisco 49ers | SF 49ers | ai |
| mlb-new-york | Yankees | NY Yankees | ai |
| mlb-new-york | Yankees | Yanks | ai |
| mlb-los-angeles | Dodgers | LA Dodgers | ai |
| nba-los-angeles | Clippers | LA Clippers | ai |
| mlb-st-louis | Cardinals | Cards | ai |
| nhl-chicago | Blackhawks | Hawks | ai |
| nba-golden-state | Golden State Warriors | Dubs | ai |
| nhl-ottawa | Senators | Sens | ai |
| nba-minnesota | Timberwolves | Wolves | ai |
| nfl-arizona | Cardinals | Cards | ai |
| mlb-philadelphia | Phillies | Phils | ai |
| nfl-tampa-bay | Buccaneers | Bucs | ai |
| oakland-athletics-original-city | Philadelphia | Philly | ai |
| minnesota-twins-original-city | Washington | DC | ai |
| baltimore-orioles-original-city | St. Louis | Saint Louis | ai |
| nfl-kansas-city | Chiefs | KC Chiefs | ai |
| mlb-san-francisco | Giants | SF Giants | ai |
| nhl-montreal | Canadiens | Habs | ai |
| mlb-baltimore | Orioles | O's | ai |
| mlb-chicago-nl | Cubs | Cubbies | ai |
| nhl-colorado | Avalanche | Avs | ai |
| nhl-tampa-bay | Lightning | Bolts | ai |
| nhl-nashville | Predators | Preds | ai |
| nfl-jacksonville | Jaguars | Jags | ai |
| nhl-washington | Capitals | Caps | ai |
| mlb-oakland | Athletics | A's | ai |
| dallas-stars-original-state | Minnesota | MN | ai |
| new-jersey-devils-original-state | Colorado | CO | ai |
| detroit-pistons-original-state | Indiana | IN | ai |
| utah-jazz-original-city | New Orleans | NOLA | ai |
| los-angeles-rams-midwest-city | St. Louis | STL | ai |
| brooklyn-nets-former-state | New Jersey | NJ | ai |
| golden-state-warriors-original-city | Philadelphia | Philly | ai |
| in-tennis-what-score-is-represented-by-the-term-love | 0 | Nought | ai |
| in-tennis-what-score-is-represented-by-the-term-love | 0 | Nil | ai |
| nfl-tom-brady-rookie-draft-pick | 6th | 6 | ai |
| nfl-tom-brady-rookie-draft-pick | 6th | Round six | ai |
| what-is-the-object-called-that-is-hit-back-and-forth-over-the-net-in-badminton | Shuttlecock | Shuttle | ai |
| what-is-the-object-called-that-is-hit-back-and-forth-over-the-net-in-badminton | Shuttlecock | Bird | ai |
| youngest-10000-points-nba | LeBron James | LBJ | ai |
| most-stolen-base-baseball | Second base | 2 | ai |
| chargers-helmet-logo | Los Angeles Chargers | Bolts | ai |
| most-grand-slam-singles-female | Margaret Court | Margaret Smith Court | ai |
| seinfeld-puddy-favorite-nj-sports-team | New Jersey Devils | NJ Devils | ai |
| seinfeld-newman-usps-profession | United States Postal Service | USPS | ai |
| vanderpump-rules-hiatus | Vanderpump Rules | VPR | ai |
| abbott-elementary-philadelphia-setting | Philadelphia | Philly | ai |
| superstore-cloud-nine-store-number | St. Louis | Saint Louis | ai |
| seinfeld-festivus-holiday-date | December 23 | Twenty-third | ai |
| seinfeld-festivus-holiday-date | December 23 | December twenty-third | ai |
| friends-smelly-cat-singer | Phoebe | Phoebe Buffay | ai |
| friends-smelly-cat-singer | Phoebe | Buffay | ai |
| fleabag-hot-priest-drink | Marks & Spencer | M&S | ai |
| simpsons-homer-favorite-snack | Donuts | Doughnut | ai |
| bobs-burgers-louise-hat-animal | Rabbit | Bunny | ai |
| fairly-oddparents-timmy-fairy-godparents | Cosmo | Cosmo Cosma | ai |
| tmnt-michelangelo-signature-weapon | Nunchucks | Nunchaku | ai |
| squid-game-country-of-origin | South Korea | ROK | ai |
| mad-men-advertising-agency | SC&P | SC | ai |
| the-west-wing-president-hometown | New Hampshire | NH | ai |
| happy-endings-max-blum-college-fraternity | University of Illinois | UIUC | ai |
| hey-arnold-helga-pataki-secret-shrine | Chewed bubblegum | Gum | ai |
| scooby-doo-velma-dinkley-lost-item | Her glasses | Eyeglasses | ai |
| scooby-doo-velma-dinkley-lost-item | Her glasses | Spectacles | ai |
| ed-edd-n-eddy-currency-obsession | Jawbreakers | Gobstoppers | ai |
| the-office-dwight-schrute-farm-crop | Beet | Beetroot | ai |
| simpsons-lisa-simpson-jazz-mentor-musician | Saxophone | Sax | ai |
| squid-game-reality-show-prize | $4.56 million | 4.56m | ai |
| duck-dynasty-robertson-family-location | Louisiana | LA | ai |
| the-fantasy-novel-series-a-song-of-ice-and-fire-by-george-rr-martin-was-adapted-into-which-hbo-phenomenon | Game of Thrones | GoT | ai |
| first-tv-network-news-special | San Francisco | SF | ai |
| eisenhower-first-televised-press-conference | Dwight D. Eisenhower | Ike | ai |
| first-tv-series-canceled-and-brought-back | Star Trek | TOS | ai |
| resistance-measurement-unit | Ohm | Ω | twin |
| music-easy-madonna | Madonna | Madge | twin |
| music-easy-abba | ABBA | A.B.B.A. | twin |
| which-pop-and-rb-icon-released-the-2008-hit-song-single-ladies-put-a-ring-on-it | Beyoncé | Bey | twin |
| which-city-is-famously-associated-with-the-formation-and-early-career-of-the-beatles | Liverpool | L'pool | twin |
| what-is-the-smallest-interval-in-western-music-also-known-as-a-semitone | Half step | Semitone | twin |
| periodic-table-first-element | Hydrogen | H | twin |
| main-gas-in-the-sun | Hydrogen | H | twin |
| lightest-element | Hydrogen | H | twin |
| most-abundant-element-universe | Hydrogen | H | twin |
| which-international-organization-governs-the-sport-of-football-soccer-worldwide | FIFA | F.I.F.A. | twin |
| which-nfl-team-holds-the-record-for-the-most-super-bowl-victories | New England Patriots | NE Patriots | twin |
| super-bowl-most-wins-team | New England Patriots | NE Patriots | twin |
| which-european-country-is-known-for-its-distinctive-boot-like-shape | Italy | Italia | twin |
| which-major-river-flows-through-the-city-of-cairo-egypt | Nile River | River Nile | twin |
| which-of-the-following-rivers-flows-through-baghdad | Tigris | River Tigris | twin |
| triple-landlocked-state | Nebraska | NE | twin |
| which-singer-is-famously-known-as-the-queen-of-pop | Madonna | Madge | twin |
| which-singer-is-widely-known-by-the-nickname-queen-of-pop | Madonna | Madge | twin |
| what-is-the-smallest-interval-in-western-tonal-music | Semitone | Half-step | twin |
| derek-jeter-5-world-series | New York Yankees | NY Yankees | twin |
| mariano-rivera-5-world-series | New York Yankees | Yanks | twin |
| oldest-nfl-franchise | Arizona Cardinals | Cards | twin |
| nfl-team-most-super-bowls-6-wins | New England Patriots | NE Patriots | twin |
