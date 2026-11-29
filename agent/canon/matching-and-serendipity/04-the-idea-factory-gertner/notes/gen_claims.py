import json, os

BASE = '/Users/andrewyakovlev/dev/tertius/mindprints/tertius/material/canon/matching-and-serendipity/04-the-idea-factory-gertner/source/clean/chapters/'
OUT = '/Users/andrewyakovlev/dev/tertius/mindprints/tertius/knowledge/claims/04-the-idea-factory-gertner.yaml'

A = 'Author-Explicit'
C1 = 'C1-profile-interview'
C2 = 'C2-whole-room-shortlist'
C3 = 'C3-match-decide-and-timing'
C4 = 'C4-rescue-and-recomposition'
C5 = 'C5-consigliere-introduction'
C6 = 'C6-feedback-and-overload-adaptation'

# Each tuple:
# (statement, quote, ch_file, line, knowledge_kind, canon_relation, evidence_mode, transfer_mark, confidence, consumers, scope, related_indices)
claims = [
    # Q1: Space, architecture, proximity
    ("Murray Hill was intentionally designed as one connected building rather than separate university-style buildings to eliminate geographical boundaries between departments and encourage free interchange.",
     "all buildings have been connected so as to avoid fixed geographical delineation between departments and to encourage free interchange and close contact among them.",
     "14-five-solid-state.md", 13, "domain", A, "case",
     "[market->small-room: clean] [vintage]", "high", [C2, C5],
     "Bell Labs Murray Hill campus design (Oliver Buckley to Frank Jewett); institutional architecture.", [2, 3, 7]),

    ("Murray Hill separated offices from laboratories across different corridors so that staff had to walk between them, engineering routine chance encounters.",
     "By intention, everyone would be in one another’s way. Members of the technical staff would often have both laboratories and small offices—but these might be in different corridors, therefore making it necessary to walk between the two, and all but assuring a chance encounter or two with a colleague during the commute.",
     "14-five-solid-state.md", 15, "method", A, "traceable author statement",
     "[market->small-room: clean] [vintage]", "high", [C2],
     "Murray Hill hallway architecture; Gertner's summary of spatial design.", [1, 4]),

    ("Murray Hill labs and offices were built in six-foot modular increments with movable steel partitions so spaces could expand or shrink rapidly around evolving projects.",
     "Every office and every lab was divided into six-foot increments so that spaces could be expanded or shrunk depending on needs, thanks to a system of soundproofed steel partition walls that could be moved on short notice.",
     "14-five-solid-state.md", 17, "domain", A, "case",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Physical lab construction at Murray Hill; does not transfer to a coffee-chat matcher.", [1]),

    ("Mervin Kelly held that physical proximity was essential and phone calls alone were insufficient, extending co-location even to branch laboratories inside Western Electric factories.",
     "Physical proximity, in Kelly’s view, was everything. People had to be near one another. Phone calls alone wouldn’t do.",
     "18-nine-formula.md", 17, "heuristic", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C2, C5],
     "Kelly's philosophy on face-to-face co-location vs. remote calls.", [1, 2, 7]),

    ("Eero Saarinen's 1960s Holmdel 'Black Box' moved corridors to the glass perimeter, trading Murray Hill's hallway chance encounters for unobstructed views of the countryside.",
     "Thanks to the floor-to-ceiling windows, the members of the technical staff would be liberated by unobstructed views of the countryside rather than chance encounters in the hallways.",
     "27-seventeen-apart.md", 7, "domain", A, "traceable author statement",
     "[market->small-room: clean] [vintage]", "medium", [C2],
     "Architectural contrast between Murray Hill and Holmdel; author judgment.", [1, 2]),

    ("Moving Bell Labs from Manhattan (West Street) to suburban Murray Hill sharpened internal work focus but stripped away urban cultural variety outside the cafeteria.",
     "At West Street when we went to lunch we went to the Village or a bookstore. At Murray Hill, we would go to the cafeteria and then get right back to work.",
     "17-eight-man-and-machine.md", 67, "domain", A, "case",
     "[market->small-room: clean] [vintage]", "medium", [C5],
     "Betty Shannon oral recollection; trade-off between insular campus focus and urban variety.", [1]),

    ("Accidental spatial crowding—not just deliberate architecture—catalyzed the transistor: when John Bardeen arrived with no office ready, he camped out in Brattain and Pearson's shared lab.",
     "Hadn’t Bardeen been out of luck in finding an office, for instance, and then just happened to camp out in Brattain’s laboratory?",
     "15-six-house-of-magic.md", 137, "domain", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C2],
     "Counterweight to Kelly's purely planned-research narrative; solid-state case (1945-47).", [1, 17]),

    ("A standing weekly Monday 5 p.m. colloquium institutionalized regular knowledge exchange between visiting academic scholars and internal Bell Labs technical staff.",
     "In the 1920s, a one-hour colloquium was set up at 5 p.m. on Mondays so that outside scholars like Robert Millikan and Enrico Fermi or inside scholars like Davisson, Darrow, and Shockley—though only twenty-seven years old at the time—could lecture members of the Bell Labs technical staff on recent scientific developments.",
     "12-three-system.md", 11, "method", A, "case",
     "[market->small-room: contested] [vintage]", "high", [C2],
     "Formal large-group seminar at West Street; group-lecture format differs from 1:1/trio chats.", [1]),

    # Q2: Connectors and catalysts
    ("Frank Jewett's strength was not solving technical problems himself but apprehending them quickly and brokering connections to outside experts like Robert Millikan who could.",
     "Jewett’s talents were as a manager and social sophisticate; he was quick to apprehend technical problems but not necessarily equipped to solve them. On the other hand, he knew someone who could help.",
     "10-one-oil-drops.md", 67, "heuristic", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C2, C5],
     "Early AT&T research leadership; broker model.", [10, 12]),

    ("Bell Labs created a dedicated intermediary role for physicist Karl Darrow to travel to Europe each summer and translate emerging quantum physics back to American staff.",
     "From then on his job involved traveling to Europe in the summers and effectively serving as an intermediary between scientific ideas there and in the United States.",
     "12-three-system.md", 7, "method", A, "case",
     "[market->small-room: contested] [vintage]", "high", [C2],
     "Full-time knowledge-broker role in a large lab; structural inspiration only for Tertius.", [9]),

    ("Clinton Davisson functioned as an in-house scientific oracle whom applied Western Electric tube-shop engineers approached whenever they faced a baffling device failure.",
     "If the Western Electric engineers in the tube shop confronted a baffling question, they would approach Davy, who would give a deep and thoughtful and ultimately convincing response—though it sometimes took him days to do so.",
     "11-two-west-to-east.md", 25, "domain", A, "case",
     "[market->small-room: clean]", "medium", [C2, C5],
     "Oral-history recollection of pure-to-applied consultation at West Street.", [19]),

    ("Mervin Kelly acted as an active connector on the floor: when metallurgist Russell Ohl demonstrated an anomalous silicon sample in Kelly's office, Kelly immediately pulled in physicist Walter Brattain.",
     "Indeed the effect was so striking, and so unexpected, that Ohl was asked to demonstrate it in Mervin Kelly’s office one afternoon. Kelly immediately called in Walter Brattain to take a look, but none of the men had a definitive explanation.",
     "14-five-solid-state.md", 43, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2, C3],
     "Single historical episode (1940 silicon p-n junction); illustrates live cross-discipline brokering.", [9, 13]),

    ("Kelly catalyzed long-term research by framing a clear system problem (replacing mechanical relays electronically) and focusing staff on what was not yet known, while leaving the technical path open.",
     "Whether it was a radar technology for the military or solid-state research for the phone company, Kelly did not want to begin a project by focusing on what was known. He would want to begin by focusing on what was not known.",
     "28-eighteen-afterlives.md", 21, "heuristic", A, "case",
     "[market->small-room: clean]", "high", [C1, C5],
     "Kelly's problem-framing method across radar and solid-state work.", [12]),

    ("An informal Bell Labs study of its most prolific patent holders found only one common thread: they often shared breakfast or lunch with Harry Nyquist, who drew people out by asking good questions.",
     "Workers with the most patents often shared lunch or breakfast with a Bell Labs electrical engineer named Harry Nyquist. It wasn’t the case that Nyquist gave them specific ideas. Rather, as one scientist recalled, “he drew people out, got them thinking.” More than anything, Nyquist asked good questions.",
     "16-seven-the-informationist.md", 109, "heuristic", A, "case",
     "[market->small-room: clean]", "medium", [C1, C2, C5],
     "Internal anecdote/oral recollection at Bell Labs; no primary statistical table shown.", [15, 16]),

    ("Research chief Ralph Bown held court informally in the large arcade connecting Murray Hill's two main buildings so staff could drop by to chat.",
     "At Murray Hill a large arcade connected the two main buildings. Bown would often hold court in that arcade, and people would come by to chat with him.",
     "15-six-house-of-magic.md", 27, "domain", A, "case",
     "[market->small-room: clean] [vintage]", "medium", [C2, C5],
     "Murray Hill informal leadership accessibility.", [14, 16]),

    ("Research chief Bill Baker sat down every day at lunch with the first person he spotted in the cafeteria, regardless of rank—from glassblowers to metallurgists—to gather ground-level intelligence and connect people.",
     "Every day at lunch he would sit down with the first person he spotted in the cafeteria, whether he was a glassblower from the vacuum tube shop or a metallurgist from the semiconductor lab",
     "24-fourteen-futures-real-and-imagined.md", 51, "method", A, "case",
     "[market->small-room: clean]", "high", [C2, C5],
     "Oral recollection of Baker's daily status-blind cafeteria routine.", [14, 15, 29]),

    ("John Pierce played a distinct catalyst role—an 'instigator' between Shannon (the solo genius) and Kelly (the manager)—whose talent was getting people interested in overlooked possibilities.",
     "Pierce’s real talent, according to Friis and Pierce himself, was in getting people interested in something that hadn’t really occurred to them before.",
     "22-twelve-an-instigator.md", 55, "heuristic", A, "case",
     "[market->small-room: clean]", "high", [C1, C5],
     "Oral recollection of Pierce's instigator role (satellites, computer music, transistor naming).", [18]),

    ("Pierce nudged colleagues into side explorations informally—such as telling Max Mathews at a concert to take a little time from his computer work to try making computer music.",
     "Pierce said, ‘You get sound out of a computer now, you get numbers out of sound, if you write a different program, maybe you can get computers to make music.’ He said, ‘Take a little time from your computer work and try that.’",
     "28-eighteen-afterlives.md", 99, "domain", A, "case",
     "[market->small-room: clean]", "medium", [C5],
     "Max Mathews oral recollection; informal prompt sparking a new field.", [17]),

    # Q3: Mixed-discipline teams, informal conversation vs. formal assignments
    ("Bell Labs' core organizational insight was not mere headcount of physicists, but forcing bidirectional social and professional exchange between fundamental researchers and applied engineers across disciplines.",
     "Part of what seemed to make the Labs “a living organism,” Kelly explained, were social and professional exchanges that moved back and forth, in all directions, between the pure researchers on one side and the applied engineers on the other.",
     "18-nine-formula.md", 15, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2, C5],
     "Kelly's stated design principle; echoed by Herwig Kogelnik (30-twenty-echoes.md:L33).", [11, 20]),

    ("Kelly's July 1945 reorganization deliberately assembled interdisciplinary groups combining chemists, physicists, metallurgists, engineers, theoreticians, and experimentalists around broad technological domains.",
     "Essentially Kelly was creating interdisciplinary groups—combining chemists, physicists, metallurgists, and engineers; combining theoreticians with experimentalists—to work on new electronic technologies.",
     "14-five-solid-state.md", 23, "method", A, "traceable author statement",
     "[market->small-room: contested]", "high", [C2],
     "Formal R&D team structure (Case 38139); team-staffing differs from 45-min coffee chats.", [19, 21]),

    ("Shockley articulated why mixed-discipline teams were necessary: solid-state problems required materials, chemistry, measurement, and theoretical physics skills rarely found in one person.",
     "An effective solid-state group, for example, required researchers with material processing skills, chemical skills, electrical measurement skills, theoretical physics skills, and so forth. It was exceedingly unlikely to find all those talents in a single person.",
     "16-seven-the-informationist.md", 105, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2],
     "Shockley's written rationale for complementary cross-disciplinary pairing.", [20]),

    ("In the solid-state group, Walter Brattain attributed breakthroughs to high rapport and spur-of-the-moment afternoon discussions where one person's remarks suggested an idea to another.",
     "We would meet together to discuss important steps almost on the spur of the moment of an afternoon. We would discuss things freely. I think many of us had ideas in these discussion groups, one person’s remarks suggesting an idea to another.",
     "14-five-solid-state.md", 69, "domain", A, "case",
     "[market->small-room: clean]", "medium", [C5],
     "Brattain oral recollection of solid-state team dynamics prior to the Shockley rift.", [20, 34]),

    ("Thornton Fry's mathematics department operated as an internal consultancy whose culture rewarded dropping formal work to engage with colleagues' interesting problems across the Labs.",
     "But they couldn’t turn a good problem down. If one came by you dropped what you were doing and had fun with it. Our job was to stick our nose into everybody’s business.",
     "16-seven-the-informationist.md", 43, "domain", A, "case",
     "[market->small-room: clean]", "medium", [C2, C5],
     "Oral recollection of Bell Labs math department culture.", [24, 25]),

    ("The silicon solar cell emerged without formal team assignment because Bell Labs policy allowed researchers to go directly to any colleague who could help without asking bosses for permission.",
     "because the Labs policy did not require us to get the permission of our bosses to cooperate—at the Laboratories one could go directly to the person who could help.",
     "19-ten-silicon.md", 43, "policy", A, "case",
     "[market->small-room: clean]", "high", [C2, C3],
     "Gerald Pearson recollection of how Fuller, Chapin, and Pearson collaborated across buildings.", [23, 25, 29]),

    ("New recruits at Murray Hill were encouraged to roam neighboring laboratories for days before settling into a project, letting curiosity and informal contact guide placement.",
     "As was typically the case with new recruits, Tanenbaum was encouraged by his supervisors to look around the Murray Hill complex—literally to drop in on neighboring laboratories for a few days—and see what kind of research interested him before he settled into a particular project.",
     "19-ten-silicon.md", 19, "method", A, "traceable author statement",
     "[market->small-room: clean]", "medium", [C1, C2],
     "Murray Hill onboarding norm (Morry Tanenbaum case).", [24]),

    ("Informal unscheduled lunches and drop-ins—such as Shannon dropping by David Hagelbarger's lab at lunchtime or Townes and Schawlow having lunch at Murray Hill—sparked major collaborations including the laser.",
     "One day in the fall of 1957, Townes and Schawlow had lunch together at Murray Hill and began talking about the maser, the device that had been used to amplify faint satellite signals in John Pierce’s Echo experiment.",
     "25-fifteen-mistakes.md", 21, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2, C5],
     "Laser origin anecdote; paralleled by Shannon-Hagelbarger drop-ins (17-eight-man-and-machine.md:L55).", [14, 24]),

    ("Informal knowledge sharing operated across non-PhD strata too: technical assistants formed a parallel subculture exchanging tacit experimental craft over lunch.",
     "The TAs, as they were known, formed a large subculture—a stratum parallel to the one formed by the Labs’ esteemed scientists—where they would exchange valuable information among themselves over lunch.",
     "18-nine-formula.md", 29, "domain", A, "case",
     "[market->small-room: clean]", "medium", [C2, C5],
     "John Rowell recollection; tacit knowledge is not confined to senior titles.", [16, 29]),

    ("Even elite researchers needed bounded direction rather than total freedom: Pierce found unbounded autonomy disorienting ('Too much freedom is horrible'), and Tanenbaum credited Bell Labs' 'circumscribed freedom'.",
     "He considered the experience equivalent to being cast adrift without a compass. “Too much freedom is horrible,” he would say in describing his first few months at the Labs.",
     "22-twelve-an-instigator.md", 31, "heuristic", A, "case",
     "[market->small-room: clean]", "high", [C1, C5],
     "Pierce oral recollection; echoed by Tanenbaum's 'circumscribed freedom' (30-twenty-echoes.md:L63).", [13, 41]),

    # Q4: Status, credit, rivalry, conflict
    ("Bell Labs enforced unwritten behavioral norms requiring open doors and rank-blind willingness to help any colleague regardless of rank or department.",
     "They were not to work with their doors closed. They were not to refuse help to a colleague, regardless of his rank or department, when it might be necessary.",
     "15-six-house-of-magic.md", 81, "policy", A, "traceable author statement",
     "[market->small-room: clean] [vintage]", "high", [C2, C5],
     "Unwritten norms for Members of Technical Staff at Murray Hill.", [16, 30, 31]),

    ("Hallway proximity and flat access norms meant a junior new hire saddled with a hard problem was routinely directed by a supervisor straight down the hall to world-leading experts like Tukey or Shannon.",
     "Saddled with a difficult problem, a new hire at Bell Labs, a stuttering nobody, was regularly directed by a supervisor toward one of these men.",
     "18-nine-formula.md", 15, "method", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C2, C5],
     "Active supervisor brokering bridging junior/senior status gaps.", [29, 31]),

    ("Bell Labs' core managerial taboo was never to compete with subordinates for credit; Phil Anderson recalled that Shockley was never forgiven for transgressing this rule.",
     "The management style was, and remained for many years, to use the lightest touch and absolutely never to compete with underlings,” recalls Phil Anderson, a physicist who joined Bell Labs soon after the transistor was developed. “This was the taboo that Shockley transgressed, and was never forgiven.",
     "15-six-house-of-magic.md", 81, "policy", A, "case",
     "[market->small-room: clean]", "high", [C5, C6],
     "Phil Anderson oral recollection; status and credit ethics.", [32, 33, 34]),

    ("Individual commercial patent ownership was extinguished on day one (sold to Bell Labs for one dollar), while priority and attribution were tracked via numbered, witnessed lab notebooks.",
     "At one point during the first few days the freshmen were asked to sell the rights to their future patents, whatever these might be; their research, wherever it took them, was to benefit Bell Labs and phone subscribers.",
     "11-two-west-to-east.md", 81, "policy", A, "case",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Corporate IP assignment at Bell Labs; does not transfer to a coffee-chat tool.", [31]),

    ("When Shockley's secret solo work on the junction transistor fractured the solid-state group, Kelly resolved the conflict pragmatically by insulating Brattain with autonomy outside Shockley's reporting line and later blocking Shockley's promotion.",
     "Brattain was no longer involved in the transistor work, but he no longer had to report to Shockley, whom he now considered intolerable as a manager.",
     "15-six-house-of-magic.md", 125, "case", A, "traceable author statement",
     "[market->small-room: contested]", "high", [C4, C6],
     "HR/reporting-line conflict resolution; Tertius is not a manager, though separating clashing personalities parallels opt-out/no-repeat.", [31, 34]),

    ("Shockley's secret solo work violated the solid-state group's open-exchange norms and destroyed team trust; outside Bell Labs' buffering hierarchy, his competitive rivalry with subordinates escalated into paranoia.",
     "The solid-state group that Shockley led had been built upon the principles of an open exchange of ideas, and Shockley had apparently ignored those principles.",
     "15-six-house-of-magic.md", 85, "domain", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C6],
     "Transistor team breakdown; contrasted with his later Shockley Semiconductor collapse (28-eighteen-afterlives.md:L27).", [22, 31, 33]),

    ("Bell Labs selectively bent its open-door and attendance norms for rare star talent like Claude Shannon, which kept him productive for a time but bred quiet peer envy and left Shannon feeling his freedom was a precarious personal favor.",
     "When he was in the office at Murray Hill he would often work with his door closed, something virtually unheard of at Bell Labs. And yet that breach, too, was permissible for Claude Shannon.",
     "16-seven-the-informationist.md", 95, "domain", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C6],
     "Exception-making for stars; paired with Shannon's 'special favor' letter to Bode (17-eight-man-and-machine.md:L69).", [29]),

    ("Both Kelly and Pierce enforced technical rigor through blunt, unsparing critique of ideas without regard to feelings—and John Mayo argued that managing ideas and managing people comfortably cannot be done the same way.",
     "Those who worked for Pierce, just as those who worked for Kelly, were often frightened of him—frightened of the way he raked through their ideas, ruthlessly and without regard to their feelings, in an attempt to separate the good from the bad.",
     "22-twelve-an-instigator.md", 43, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer]", "high", [C5],
     "R&D leadership critique style; ruthless idea-raking does not transfer to a voluntary peer coffee salon.", [17, 45]),

    ("High-status scientific exemplars like Shannon, Pierce, and Shockley set cultural aspirations across Bell Labs independently of formal management rank.",
     "They set the examples that permeated the whole place. They created the fame and were what other people aspired to be. They were the leaders, even if they weren’t high up in management.",
     "30-twenty-echoes.md", 91, "domain", A, "case",
     "[market->small-room: contested]", "medium", [C5],
     "Bob Lucky oral recollection; informal prestige hierarchy vs. Tertius's 'rank stays at the door'.", [29, 30]),

    # Q5: Conditions and transferability limits
    ("Bell Labs' multi-decade basic research horizon was funded by AT&T's government-sanctioned, antitrust-exempted telephone monopoly and captive downstream markets (subscribers and Western Electric).",
     "Thanks to the local phone companies, AT&T, and Western Electric, Bell Labs had ample and dedicated funding. Plans could thus be made for the near term as well as for the far future—five, ten, and even twenty years away.",
     "18-nine-formula.md", 31, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Structural funding condition of Bell Labs (1925-1984); non-transferable macro condition.", [39, 40, 41]),

    ("AT&T's regulated monopoly came with an implicit public-interest pact—and later the 1956 consent decree forcing royalty-free patent licensing—that drove Bell Labs' openness to sharing foundational inventions.",
     "For one thing, AT&T maintained its monopoly at the government’s pleasure, and with the understanding that its scientific work was in the public’s interest.",
     "15-six-house-of-magic.md", 67, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Regulatory basis of Bell Labs' open sharing; 1956 consent decree (20-eleven-empire.md:L37).", [38, 40]),

    ("Bell Labs' peak talent density ('critical mass') depended on ~15,000 employees (~1,200 PhDs), Depression-era hiring advantages, and wartime federal contracts that doubled headcount.",
     "At the peak of its reputation in the late 1960s, Bell Labs employed about fifteen thousand people, including some twelve hundred PhDs.",
     "08-introduction-wicked-problems.md", 7, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer] [vintage]", "high", [C2],
     "Scale boundary: 15,000-person lab vs. ~100-person voluntary coffee room.", [38]),

    ("Both Pierce and Tanenbaum emphasized that Bell Labs' unifying sixty-year mission—connecting the national telephone network—gave informal exchanges urgency and 'circumscribed freedom'; once divestiture ended that mission, inheriting buildings and staff could not preserve the lab.",
     "The mission was absolutely essential to the research done at the old Laboratories, and that mission is gone and has not been replaced.",
     "29-nineteen-inheritance.md", 19, "domain", A, "case",
     "[market->small-room: contested] [vintage]", "high", [C2],
     "Pierce's 1986 essay; shared mission may partially transfer to a single company's internal salon, though scale and stakes differ.", [28, 38]),

    ("Gertner argues that modern capital-market firms like Google or Apple cannot replicate Bell Labs' open basic-research spillover because shareholder accountability differs fundamentally from a regulated public trust.",
     "The expectation that, say, Google or Apple could behave like Bell Labs—that such companies could invest heavily in basic or applied research and then sprinkle the results freely around California—seems misplaced, if not naive.",
     "30-twenty-echoes.md", 75, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer]", "high", [],
     "Author's own explicit limit on transferring the Bell Labs institutional model to modern firms.", [38, 39, 41]),

    ("Even inside Bell Labs, Pierce argued that late-century political economy and utility-scale compensation could never be recreated in the modern economy.",
     "“Bell Labs functioned in a world not ours,” he noted. The links between government and business were different in that era; the monopoly was deemed acceptable as well as vital. And the compensation scale for its researchers and managers could never suffice in the modern economy.",
     "30-twenty-echoes.md", 51, "domain", A, "case",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Pierce's explicit transferability warning.", [42]),

    # Q6: Failures, friction, breakdowns
    ("Bell Labs suffered from personality clashes, institutional arrogance, and late-stage strategic missteps despite its elite talent and architecture.",
     "Bell Labs was admittedly imperfect. Like any elite organization, it suffered at times from personality clashes, institutional arrogance, and—especially in its later years—strategic missteps.",
     "08-introduction-wicked-problems.md", 17, "domain", A, "traceable author statement",
     "[market->small-room: clean]", "high", [C6],
     "Author's overarching caveat in the Introduction.", [45, 46, 47]),

    ("Hostility to dissent in senior leadership blinded Bell Labs to major breakthroughs: device chief Jack Morton's 'intense distaste for anyone opposing him' locked the lab out of the integrated circuit despite having all the underlying processes.",
     "What’s more, Morton, fiercely intelligent and widely feared, was largely unwilling to hear criticism or change course. As Bill Baker wrote in a wry note to Jim Fisk, Jack was someone with “an intense distaste for anyone opposing him.”",
     "25-fifteen-mistakes.md", 13, "domain", A, "case",
     "[market->small-room: clean]", "high", [C6],
     "Document-based Baker note; failure of open exchange under a dominant leader.", [36, 46]),

    ("Even Mervin Kelly opposed 'discontinuous' innovation that clashed with AT&T's incremental ten-year plan, vetoing Pierce's Echo satellite proposal until Kelly retired.",
     "But all of these concerns may have been magnified by Kelly’s opposition to the kind of innovation that might later be described as “discontinuous.”",
     "23-thirteen-on-crawford-hill.md", 33, "domain", A, "traceable author statement",
     "[market->small-room: clean]", "medium", [C2, C6],
     "Incumbent plan bias blocking unconventional proposals.", [45]),

    ("Internal groupthink and insulated market assumptions produced costly mistakes of judgment like the Picturephone, while sunk investment in the millimeter waveguide delayed recognizing Corning's optical fiber.",
     "According to Irwin Dorros, one of the Bell Labs executives involved in the launch, the team working on the Picturephone had never doubted its eventual success. “Groupthink,” as Dorros puts it, had infiltrated the endeavor.",
     "25-fifteen-mistakes.md", 71, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2, C6],
     "Oral recollection on Picturephone; paired with waveguide 'mistake of perception' (25-fifteen-mistakes.md:L59).", [44, 45]),

    ("Middle-management risk aversion and skepticism could block breakthroughs: important developments were buffered in middle management, and Gordon Teal had to bootleg single-crystal pulling in secret from 5 p.m. to 3 a.m.",
     "Teal’s bosses were skeptical, so he worked in secret on his process at Murray Hill, on borrowed equipment in a borrowed laboratory, from 5 p.m. in the afternoon until 3 a.m.",
     "15-six-house-of-magic.md", 117, "domain", A, "case",
     "[market->small-room: clean]", "high", [C2, C6],
     "Bootleg research anecdote; paired with middle-management buffering (15-six-house-of-magic.md:L23).", [45]),

    ("Monopoly protection bred conservative, slow deployment—Kelly warned as early as 1943 that Bell Labs was 'a conservative and non-competitive organization'—and after divestiture AT&T leaders lacked the skills to compete, starving basic research.",
     "The phone company was a regulated monopoly and not a private company; it had no competitors pushing it to move forward faster. What’s more, it was obliged to balance costs against service quality in the most cautious way possible.",
     "19-ten-silicon.md", 13, "domain", A, "traceable author statement",
     "[market->small-room: does-not-transfer] [vintage]", "high", [],
     "Monopoly sluggishness; echoed by Kelly's 1943 memo (13-four-war.md:L55) and Dorros on post-1984 AT&T (29-nineteen-inheritance.md:L21).", [38, 42]),

    ("Pre-war institutional anti-Semitism inside the AT&T establishment narrowed Bell Labs' talent pool until wartime necessity forced a shift—a reminder that 'open' elite labs still carried exclusionary blind spots.",
     "What’s more, for the first time, the Labs began to hire Jews, bucking a strain of anti-Semitism that ran deep within the AT&T establishment, though not, apparently, within Kelly.",
     "13-four-war.md", 21, "domain", A, "traceable author statement",
     "[market->small-room: clean] [vintage]", "high", [C2],
     "Historical exclusion documented by Gertner; warns against romanticizing Bell Labs' meritocracy.", [44]),
]

out = [
    '# Atomic claim records — matching-and-serendipity/04-the-idea-factory-gertner\n',
    '# Source: Jon Gertner, The Idea Factory: Bell Labs and the Great Age of American Innovation (2012).\n',
    '# Locators = chapter file in source/clean/chapters/ + exact line number. All quotes script-verified verbatim.\n',
    '# Controlled vocabularies per _MINDPRINTING.md: knowledge_kind (domain|causal|heuristic|method|policy|interface|live-state),\n',
    '# canon_relation (Author-Explicit|Author-Consistent|Author-Contested|Agent-Inferred|Agent-Original),\n',
    '# evidence_mode (Spec/standard|controlled test|field study|case|mechanism|traceable author statement|expert judgment).\n',
    '# Tertius implications are NOT claims here; they appear explicitly marked [Agent-Inferred] in prose outputs.\n',
    'version: "0.1"\n',
    'track: matching-and-serendipity\n',
    'source_slug: 04-the-idea-factory-gertner\n',
    'source_year: 2012\n',
    'claims:\n',
]

bad = []
for idx, c in enumerate(claims, 1):
    st, q, ch, ln, kind, rel, em, tm, conf, cons, scope, relns = c
    lines = open(BASE + ch, encoding='utf-8').read().split('\n')
    if ln < 1 or ln > len(lines) or q not in lines[ln - 1]:
        bad.append((idx, ch, ln, q[:60]))
    cid = f'CLM-GERTNER-{idx:03d}'
    rel_ids = [f'CLM-GERTNER-{r:03d}' for r in relns]
    out.append(
        f'  - claim_id: {cid}\n'
        f'    statement: {json.dumps(st, ensure_ascii=False)}\n'
        f'    knowledge_kind: {kind}\n'
        f'    source: 04-the-idea-factory-gertner\n'
        f'    locator: "{ch}:L{ln}"\n'
        f'    quote: {json.dumps(q, ensure_ascii=False)}\n'
        f'    canon_relation: {rel}\n'
        f'    evidence_mode: {em}\n'
        f'    transfer_mark: {json.dumps(tm)}\n'
        f'    verification: unreviewed_extraction\n'
        f'    scope: {json.dumps(scope, ensure_ascii=False)}\n'
        f'    standing: proposed\n'
        f'    confidence: {conf}\n'
        f'    relations: {{related_to: [{", ".join(rel_ids)}], conflicts_with: [], supersedes: []}}\n'
        f'    consumers: [{", ".join(cons)}]\n'
        f'    temporal: {{effective: "2012 (publication)", last_verified: null, review_after: "none; static book", supersession: "n/a"}}\n'
    )

open(OUT, 'w', encoding='utf-8').write(''.join(out))
print(f'{len(claims)} claims written; bad quotes: {len(bad)}')
for b in bad:
    print('BAD:', b)
