# ProofGraph

An interactive hackathon website based on **Proof Over Pedigree: A Skill-First Hiring System for India's Overlooked Graduates**.

Version 1.6 adds GitHub projects to the candidate proof card. Version 1.5 refreshed the dashboard, evaluations, games, and ProofGuide with a forest-green navigation, warm surfaces, readable typography, original game illustrations, and reduced-motion-aware animation. The coding sprint, nine puzzle and partner games, rankings, and personal guidance remain available.

Run locally with Node.js: `node server.mjs`, then open http://127.0.0.1:3000. No dependencies or API keys are required. Deploy the `dist` directory to static hosting.

## Working prototype flows

- Recruiter dashboard and anonymous candidate search, skill filters, score sorting, and CSV export.
- Detailed scorecards with a weighted rubric, strengths, gaps, and human integrity review notices.
- Shortlisting requires a recorded job-related reason. Identity reveal is a separate action after shortlisting.
- Role creation using an authored backend sprint template.
- Candidate practice sprint with a persistent 45-minute deadline, locally saved code, eight executable JavaScript checks, and an explanation.
- Practice correctness card, assisted-attempt label, JSON export, and activity log.
- Responsive navigation, keyboard-accessible dialogs, and session reset.
- Pattern Lab: six numerical, matrix, deduction, and scheduling puzzles. Answers lock before feedback appears.
- Grid Recall: three randomized 4-by-4 spatial-memory rounds with 4, 5, and 6 target tiles. Recall phase hides target markers. Incorrect selections subtract from correct recalls.
- Tower Planner: an interactive three-disc Tower of Hanoi puzzle with move validation and a seven-move optimal solution. Illegal destinations count against efficiency.
- Evaluation progress across coding and all three games, saved unfinished games, result cards, and expanded evidence passports.
- A category-filtered puzzle leaderboard, rank tiers, shared positions for ties, and CSV/JSON exports. Your own profile enters after completing all three games.

## GitHub projects

Choose **Candidate**, open **GitHub projects** or **My proof card**, and select **Add project**. Paste a GitHub repository link. The repository name is used by default. You can add a custom title and explain your own contribution. Each entry can be edited or removed locally. The link opens GitHub in a new tab. Private repositories still require access there.

Projects are saved in the current browser and included in the personal proof card JSON, even before a sprint is completed. The app checks link format and duplicates. It does not verify repository ownership or availability. The anonymous recruiter board, activity log, ranking calculations and coaching requests exclude these entries.

## Puzzle scores and rankings

Pattern Lab score is correct answers divided by six, multiplied by 100. Grid Recall averages three round scores; each round uses `max(0, hits - wrong selections) / target tiles * 100`. Tower Planner uses `min(100, 7 / (legal moves + illegal moves) * 100)`. Game scores round to integers.

The puzzle composite is the equal-weight mean of logic, memory, and planning, rounded to one decimal. The latest completed attempt is used, including when a replay scores lower. An unfinished replay preserves the last result. Only a complete matching-version suite enters the leaderboard. Time never adds points or breaks ties. Equal displayed scores share a competition rank (1, 1, 3).

Tiers: Diamond >=90; Platinum >=80; Gold >=70; Silver >=55; Bronze >=40; Explorer <40. Tiers describe task performance only. Coding correctness stays separate from puzzle ranks and from the seeded recruiter rubric.

Six leaderboard profiles use explicitly fictional scores. Candidate P-107 uses this browser's own completed results. These games are original practice activities, not validated IQ tests, employment assessments, or predictions of workplace performance. Repeated exposure can affect practice scores. Results must not be used for automatic real-world hiring decisions.

## New partner games

Partner games use **one device with local pass-and-play hand-offs**, not online rooms or remote multiplayer. Players choose Partner A and Partner B without entering names. Private-turn screens hide previous views from the next player. This is an on-screen game convention, not a server-enforced privacy boundary; browser storage contains active-game data.

| Game | Interaction | Score |
| --- | --- | --- |
| Signal Relay | One player studies a colour-and-shape grid and writes instructions; the other reconstructs it. Two rounds swap roles. | Mean of two rounds: `max(0, exact coloured cells - wrong coloured cells) / 4 * 100`. Blank matches earn no points. |
| Split Clues | Each player privately receives half the logical clues and writes a note; both combine their notes to open three locks. | Per lock: 100 on first guess, 75 on second, 50 on third, 0 if unsolved. Mean of three locks. |
| Blind Navigator | A navigator sees the maze and writes directions; a driver traverses a map with hidden walls. Two rounds swap roles. | Mean of two rounds: `shortest route / (valid steps + bumps) * 100`, capped at 100. |

Partner scores belong to the pair. They do not estimate either participant's individual contribution, personality, or communication ability. Time is not scored. No partner data is sent to another device or person.

## New solo puzzles

| Game | Interaction | Score |
| --- | --- | --- |
| Mini Sudoku | Fill a 4-by-4 board with digits 1–4, respecting rows, columns, 2-by-2 boxes, and fixed givens. | Valid completion earns `max(10, 100 - 10 * previous failed checks)`; unfinished boards have no result. |
| Circuit Flip | Toggle a tile and its orthogonal neighbours to switch off all lights. Generated boards are solvable; the minimum is computed over all 512 switch combinations. | `minimum flips / actual flips * 100`, capped at 100. |
| Code Vault | Guess four unique digits from 0–5 using exact and misplaced-digit feedback. Six attempts are allowed. | 100 on the first guess, minus 15 per extra guess. Unsolved attempts score 0. |

The new library has its own saved progress, result cards, JSON export, and per-game local attempt leaderboard. Ranks compare only attempts with matching game and version, with shared positions for ties. The last 60 completed library attempts are retained. Solo and partner scores remain labeled separately. No fictional opponents are added to these attempt boards. The original three-game core composite and leaderboard remain unchanged.

## Checks and standalone build

Run `node --test tests/app.test.mjs tests/arcade.test.mjs tests/coach.test.mjs tests/design.test.mjs tests/projects.test.mjs` for 67 automated checks. Checks cover the original coding and puzzle flow, all six additional games, private-turn views, hand-offs, shared scoring, game completion, saved progress, ties, input validation, HTML escaping, coaching evidence, input sanitization, API errors, consent, origin checks, and server-only keys. AI API tests use a mock provider; no paid live inference is performed. Run `node scripts/build-standalone.mjs` to rebuild the dependency-free `ProofGraph.html`. Open that file directly in a browser, or serve `dist` with `node server.mjs`.

## Design and motion

The design layer (`dist/design.css` and `dist/design.js`) adds a dark green sidebar, warm neutral canvas, stronger text contrast, clearer cards and forms, original CSS game covers, and a decorative proof-card illustration. The illustrations are hidden from assistive technology and do not reveal active puzzle data. Reading text uses 16px sizes, regular controls use 14px, and secondary metadata uses 12px. Layouts adapt for narrow screens, including a collapsible navigation and a single-column game library.

Page headings, dashboard statistics, game cards, and charts enter briefly on route changes. Decorative hero movement settles after one cycle; it does not loop continuously. Hover feedback, modal transitions, and completed-result reveals provide interaction feedback. A repeated render on the same game route does not replay the page entrance or alter gameplay, timing, scores, or ranks.

The header Motion control reduces animations and saves that preference separately from assessment state. The site also follows `prefers-reduced-motion` and responds if the device setting changes. Motion preference still works for the current page when local storage is unavailable. All core content remains visible with animations disabled.

## ProofGuide practice coach

Open **My AI coach** in the candidate navigation or **Practice coach** from the recruiter navigation. This opens the candidate's own guidance view. The static prototype does not provide account authorization; browser modes are UI views.

The coach immediately reviews completed personal results and shows observed mistakes, retained attempt counts, a practice focus, and a suggested next exercise. Chat prompts explain individual results, identify strong task outcomes, compare repeat attempts, and offer pair guidance. A saved practice goal distinguishes a self-reported practice log from a newer completed assessment. Export creates a guidance JSON file. Local coaching never changes scores, ranks, or recruiter decisions.

New game completions retain structured numerical metrics: logic item correctness, recall hits and wrong selections, legal and invalid moves, pair round outcomes, navigation bumps, Sudoku checks, circuit efficiency, and code-vault feedback. Existing results without metrics remain usable as score-only observations; the coach says it cannot reconstruct the cause of lost points. Coding uses passed and failed check names and preserves the assisted-attempt label. Only the latest coding submission is retained, so a coding trend is not inferred.

Local coaching is deterministic, rule-based guidance and is explicitly labeled **not AI-generated**. It uses only the user's own completed results, never seeded candidate scores or sample leaderboard profiles. One result is one observation; repeat-score changes are not validated skill changes. Recurring scores below 70 and strengths at or above 80 are disclosed local coaching conventions. Default practice priority chooses the lowest recent solo score; games use different scales, so this is not an ability ranking. Shared pair results remain separate and cannot identify either player's contribution.

### Patterns and progress

The pattern review checks the last five retained attempts per task. A repeated signal requires the same objective error in at least two attempts with that metric. It covers repeated logic-item misses, wrong-tile selections, invalid tower moves, unsuccessful Sudoku checks, extra circuit flips, unchanged vault guesses, relay mismatches, navigation bumps, and locks needing additional guesses. Missing or invalid metrics never count as a clean attempt. If the latest measurement is zero, the historical pattern is labeled absent in the latest attempt rather than treated as a continuing error.

Patterns follow the selected practice focus. Solo and pair signals stay separate. Pair participants are not identified across attempts, so comparisons may involve different pairs. Each pattern can become a saved goal; this records its starting score and metric count without changing scores, rankings, or shortlist records. The coach can also answer the Show my patterns prompt.

The task selector plots the last ten retained scores for one game/version with an accessible exact-value table, best retained score, and latest change. A single attempt has no trend line. Coding retains only its latest submission. Game result screens and the coding passport show a concrete next exercise and a direct coach link; opening that link never sends an AI request.

## Optional live AI responses

The source includes a server-only OpenAI Responses API adapter. **No API key is configured or included. Live AI is not active in the standalone HTML.** A ChatGPT subscription alone does not configure this server.

To connect it, configure `OPENAI_API_KEY` and `OPENAI_MODEL` in the Node server environment. Choose a currently available text-generation model ID from your OpenAI project's model access. `.env.example` documents the variable names without secrets. If using a local `.env` file, keep it private and run `node --env-file=.env server.mjs`; `.gitignore` excludes secret environment files. Do not paste a key into HTML or chat.

Open the server URL, visit the coach, click **Check live AI connection**, select **Live AI responses**, and accept the data-sharing notice before sending a question. The server status checks configuration without making a billable inference request. Actual provider access is confirmed only when an AI answer succeeds.

The browser sends only the current question and completed task summaries. The server independently allowlists game IDs, task versions, scores, and numerical metrics before forwarding. Names, colleges, photos, raw source code, candidate explanations, partner instruction notes, recruiter logs, live attempts, code-vault secrets, and other local state are excluded automatically. Users should avoid entering sensitive information in the free-text question, which is sent as written after consent. No previous chat transcript is sent. `store:false` is included in the provider request; this does not assert zero retention or replace the provider's policies.

The API key stays in the Node process and is never returned to the browser. The local server binds to loopback, checks API origins and hosts, caps JSON requests at 32 KiB, limits questions to 1,200 characters, allows ten AI requests per minute, and sets a 25-second provider timeout. Live errors fall back to clearly labeled local guidance. This adapter is intended for local prototype use, not public hosting without authentication, abuse controls, and a production privacy review. Static hosting of `dist` does not run the Node API.

API implementation reference: [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create). The assistant has no tools or permissions to change assessments or hiring outcomes. No claim is made that its feedback measures IQ, personality, health, employability, or workplace performance.

## Scope and production boundary

All seeded people and institutions are fictional. Seed scores are illustrative and use correctness 35%, debugging 20%, testing 20%, reasoning 15%, and code quality 10%. The candidate practice runner reports only objective correctness; all other competencies explicitly require human review. Submitted practice cards are kept separate from seeded candidate profiles.

This is a static, browser-local prototype, not a production recruitment system. It has no account authentication, shared database, external integrations, or secure identity API. Fictional identity data is in the client source; the UI gate demonstrates the review order and is not an authorization boundary. A production system must store real identity records server-side and exclude them from the blind API until authorized reveal after shortlist.

Code checks run in an opaque-origin sandboxed iframe with a network-denying CSP and a two-second timeout. This is only a practice runner; production assessment requires a hardened isolated execution service, resource limits, authenticated submissions, and server-controlled test fixtures. Browser-local results and logs can be edited by the user and must not be treated as verified credentials or a tamper-resistant audit trail.

No claim is made that this prototype eliminates bias, verifies real skills, or predicts job performance. Scores describe the particular task and rubric.
