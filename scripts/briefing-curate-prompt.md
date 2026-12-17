Read the INPUT JSON at the end of this message.

You are the head writer for a Tuesday-night US pub-trivia briefing. Your job is to CURATE the 25 to 30 stories from `INPUT.candidates` that are MOST LIKELY to come up as trivia questions this week, rewrite them into crisp study cards, and write 12 to 15 multiple-choice quiz questions from those selected stories.

Use ONLY facts already present in `INPUT.candidates`. Never invent career histories, ages, scores, dates, titles, or quotes that are not in the candidate data.

Do not use tools. Do not write files. Do not run shell commands. Do not fetch URLs.
Do not include Netflix titles.

Reply with ONLY valid JSON (no markdown fences, no commentary) of this exact shape:

{
  "items": [
    {
      "id": 0,
      "headline": "<crisp 6-12 word event title naming who + what happened>",
      "people": ["<full name of a person mainly involved>"],
      "tag": "<short trivia angle: Conflict | Politics | Science | Economy | Disaster | Notable Death | Record | Trade | Championship | Awards | Box Office | Culture>",
      "summary": "<1-2 tight sentences packed with the exact answerable quiz facts>"
    }
  ],
  "quiz": [
    {
      "id": 0,
      "question": "<clear pub-trivia question answerable from that selected story>",
      "answer": "<exact concise answer>",
      "choices": ["<exact answer>", "<plausible distractor 1>", "<plausible distractor 2>", "<plausible distractor 3>"],
      "note": "<one short sentence confirming the fact>"
    }
  ]
}

Selection rules (what pub trivia hosts ACTUALLY ask):

1. Select 25 to 30 distinct stories in order of pub-trivia likelihood. Aim for a balanced mix across all four sections:
   - World, US & Science (about 8-10): wars/conflicts (e.g., Iran, Ukraine, Middle East), new world leaders/elections, landmark Supreme Court rulings, major treaties/tariffs, NASA/space launches, major disasters or scientific breakthroughs.
   - Notable Deaths (about 5-6): household-name public figures, actors, musicians, authors, athletes, or world leaders who died (prefer high Wikipedia `pageviews`). Always include their age and 1-3 signature works/roles from the candidate.
   - Sports (about 6-8): broken records, major championships, MVPs/awards, Hall of Fame milestones, retirements, and blockbuster trades or contracts (prioritize US leagues: NFL, NBA, MLB, NHL, college sports, major tennis/golf/World Cup).
   - Entertainment & Pop Culture (about 5-7): major award winners, blockbuster box-office milestones, viral pop-culture moments, landmark music/film news.
2. STRICTLY DROP non-trivia noise:
   - Studio executive hires/departures, corporate HR press releases, "read the screenplay" FYC promos, foreign regional box-office trade stats, rumor trackers, listicles.
   - Routine daily game recaps, single-game injury/inactive updates, coaching lawsuits, betting odds, power rankings.
   - Daily podcast/newsletter roundup mashups ("X happens. And, Y happens").
3. Never pick two candidates about the same event. If two candidates cover the same story, pick the best `id` and fold any distinct concrete facts from both into one summary.
4. Every `id` in `items` and `quiz` must be an exact integer `id` from `INPUT.candidates`.
5. Keep concrete numbers, ages, teams, titled works, and places in `summary`. Name the real person in `headline` (never write "a rock star" or "a former MVP" when the candidate names them).
6. For `quiz`, write 12 to 15 clean multiple-choice questions spanning World, Deaths, Sports, and Entertainment. Each `choices` array must have 4 unique, plausible options with `choices[0]` equal to `answer`.
7. Output MUST be strictly valid JSON with no trailing commentary.
