# fel-content

Social content for [Fantasy EG](https://fantasyeg.com): the weekly plan, the rendered media,
and the publisher. Separate from `FEL_WEBSITE` so that no image, video or ledger entry ever
lands in the product's Docker image or its git history.

> **Instagram was retired on 2026-12-15. Facebook is the page's only home.** The calendar authors
> no `ig-*` posts, `due.mjs` no longer fires them (so any left in gw11/gw12 are inert and raise no
> watchdog alarm), and `route.mjs` refuses them by name. The Instagram notes below are history.

This repo is public for two reasons, both structural:

- **Instagram can only fetch media from a public HTTPS URL**, and TikTok's `PULL_FROM_URL`
  needs a domain we own and have verified. GitHub Pages serves this repo at
  `media.fantasyeg.com` with a free certificate, which satisfies both.
- **Public repos get unmetered GitHub Actions**, so every manifest and caption is validated
  on every pull request at no cost.

Nothing secret lives here. Meta credentials come from a Composio connector attached to the
publishing routine; TikTok tokens never leave the author's machine.

## Layout

| path | what |
|---|---|
| `manifests/gwNN.json` | the week's plan, reviewed as a diff before anything publishes |
| `gwNN/` | rendered media, served by Pages, content-addressed by sha256 |
| `.github/workflows/author.yml` | **the routine that writes the week** — author, render, push, schedule |
| `.github/workflows/publish.yml` | the routine that publishes what is due, on a clock it does not own |
| `.github/workflows/watchdog.yml` | **the alarm** — half-hourly, opens an issue when something owed has not gone out |
| `live/watch.mjs` | **posts goals, red cards, missed penalties, half time, line-ups and final scores** while matches are played |
| `publish/author-tick.mjs` | starts `author.yml` when GitHub has skipped it for two hours |
| `build/author-cli.mjs` | **writes the manifest** from the live API and the calendar |
| `build/current-gw-cli.mjs` | which gameweeks to author, worked out from public `/fixtures` |
| `build/author/calendar.json` | which card goes out at which slot on which day |
| `build/author/caption-templates.json` | every caption; none is left for a human |
| `build/author/copy.json` | the fixed words a card carries: ordinals, day names, clock phrases |
| `build/copy-rules.json` | voice, forbidden claims and the platform shape rules — check it against real posts before blaming a template |
| `build/lint-copy.mjs` | caption linter |
| `build/author/sources.mjs` | everything the author reads — and the retry that keeps a dropped socket from costing a pass |
| `build/manifest-schema.mjs` | manifest validator, including the Cairo slot and aspect-ratio guards |
| `build/render-manifest.mjs` | renders the cards and stamps `media` back into the manifest |
| `build/swap-card.mjs` | **the meme maker** — swaps a borrowed video's game UI for ours |
| `build/swap-plan.mjs` | its argument grammar and filter graph, kept pure so they are tested |
| `memes/` | the GW1 swap, from before these carried a manifest entry |
| `publish/publish.mjs` | the publisher, run by the external clock and by GitHub's own crons |
| `publish/schedule-facebook.mjs` | hands the Facebook posts to Meta's own scheduler, run by `author.yml` |
| `publish/wait-media.mjs` | blocks until Pages actually serves the media Meta is about to fetch |
| `publish/tiktok-auth-cli.mjs` | one-time TikTok authorization, run by hand |
| `publish/tiktok-draft.mjs` | sends a video to the TikTok drafts inbox, run by hand |
| `publish/watchdog-plan.mjs` | is anything owed that has not gone out — pure, so it is tested |
| `publish/watchdog.mjs` | the alarm's CLI; publishes nothing, needs no credential |
| `publish/notify.mjs` | **the tap on the shoulder** — one Telegram bot, spoken to on a transition, never on a tick |
| `publish/ledger.jsonl` | append-only record of what actually went out |

## Commands

```bash
npm test                                    # about 700 unit tests, no network, no accounts
node build/current-gw-cli.mjs               # which gameweeks are worth authoring right now
node build/author-cli.mjs --gameweek 4      # write manifests/gw04.json from the live API
npm run render -- manifests/gw04.json       # render the cards, stamp media, re-validate
node build/validate-cli.mjs                 # validate every manifest
node build/lint-copy-cli.mjs instagram "…"  # lint one caption
node publish/schedule-facebook.mjs --manifest manifests/gw04.json --dry-run
node publish/publish.mjs --manifest fixtures/gw03.json --dry-run --now 2026-09-03T08:00:00Z
node publish/watchdog.mjs                   # is anything owed that has not gone out?
node publish/tiktok-draft.mjs --file ../FEL_VIDEO/out/ad-full.mp4 --dry-run
node build/swap-card.mjs --video <tiktok-url> --probe        # find the card box
```

## The authoring pass

A gameweek goes out in four moves. Only the third touches an account.

```
author  ->  render  ->  push  ->  Pages  ->  schedule (Facebook)  ->  the routine (Instagram)
└──────────────── author.yml, every two hours ─────────────────┘   └── publish.yml, 8×/day ──┘
```

**Nobody runs any of this.** `author.yml` performs the first five moves and `publish.yml` the
last. The order inside the first workflow is fixed and load-bearing: Meta schedules a Facebook
post by **URL**, so the media has to be committed *and* served by Pages before Meta is told about
it — `wait-media.mjs` is that barrier, and it verifies the sha256 rather than settling for a 200,
which also catches Pages still serving the previous build.

The commands below are how you drive it by hand when you want to look before it does.

**`build/author-cli.mjs` writes the plan.** It reads the public API — no token, no account,
nothing written — works out the gameweek's content window from its fixtures, fills each card's
slots with real data and picks a caption. It leaves `media: null`, which is exactly what
`render-manifest.mjs` fills and exactly what `validateManifest` rejects until it has, so an
un-rendered manifest cannot publish by construction.

```bash
node build/author-cli.mjs --gameweek 4 --snapshot /tmp/gw04.json --dry-run   # look first
node build/author-cli.mjs --gameweek 4                                       # write it
npm run render -- manifests/gw04.json
```

**Running it twice is the normal loop, not a mistake.** Everything that needs no match results is
authored days ahead; the results cards land one at a time as the scores come in. A re-run merges —
a post that already exists keeps its stamped media and its written caption — and reports any post
whose data has changed underneath it rather than quietly replacing it. `--refresh` replaces those.

**`--data` authors from a saved snapshot** instead of the network, which makes a manifest
reproducible and lets the whole thing be re-run without touching prod.

**Every caption is templated, the settle-day four included.** The winner, the player of the round,
the team of the week and the top-players post came back `null` with a brief until 2026-09-02, on
the reasoning that a post naming a real person is taste. **The naming was never needed.**
`content-design-kit.md` §2 rule 2 forbids a caption restating what the card carries, and the card
already carries every name, club and score — so the caption carries the *stake* instead, and a
caption that names nobody is one a template can write. That is what lets a settled round publish
with nobody awake.

`--captions <file>` still overrides a generated caption for a week that deserves better words, and
an override is linted exactly like a template. `due.mjs` and `schedule-plan.mjs` both hold a post
carrying no caption at all rather than send a bare image.

**A manager's team name goes onto the card verbatim** — including `My FEL Team`, which the style
guide would reject in our own copy. `review.mjs` prints a warning so a surprising name is visible
in the log, and gates nothing: the rule governs what *we* write, not what a manager called their
team, and holding back a winner's podium over it would be worse than printing it.

**Cards it cannot fill are skipped by name, with the reason.** A results card for a day that has
not been played, a winner for a round that has not settled: both are answers, not failures.

**The player cards need `GET /gameweeks/:gw/top-players`**, which is deployed on prod and public —
verified 2026-09-02, GW2 returns 200 to an anonymous caller. What it refuses is an *unsettled*
round, with `GAMEWEEK_NOT_SETTLED`, because bonus points are entered by hand and a pre-settlement
total would be provisional. So the author says `topPlayers: GAMEWEEK_NOT_SETTLED` and skips those
cards mid-round, then picks them up on the re-run after the round settles. That is the loop
working, not a deployment gap.

**Every read retries the network, and only the network.** `author.yml` failed five consecutive
scheduled runs on 4 Sep and twice more on 5 Sep, every one of them `fetch failed` reaching the
live API — one dropped socket costing a whole authoring pass. The retry lives in `apiReader` in
`build/author/sources.mjs` rather than in any one caller, because that is the choke point every
read passes through, and `fetchGameweekData` opens ten requests at once: the pass was only ever
as reliable as its unluckiest one. A GET is idempotent, so re-sending costs nothing.

An ANSWER is never repeated. `GAMEWEEK_NOT_SETTLED` is how the API says "not yet" and `optional`
depends on it arriving promptly, so retrying it would stall every settle-day card behind four
pointless round trips. That falls out of `isTransient` in `publish/retry.mjs` for free: the errors
thrown there are plain Errors carrying a code, never the TypeError a dead socket produces.

## Scheduling the Facebook half

`due.mjs` skips `fb-scheduled` and `fb-text` because Meta schedules those natively "during the
authoring pass" — and until now nothing performed that pass but a curl typed by hand.
`publish/schedule-facebook.mjs` does, with the same ledger discipline the routine uses, so the two
can never post the same thing twice.

```bash
node publish/schedule-facebook.mjs --manifest manifests/gw04.json --dry-run
printf '%s' "$FB_PAGE_TOKEN" | node publish/schedule-facebook.mjs --manifest manifests/gw04.json
```

It writes `published=false` with a `scheduled_publish_time`, so posts land in the Page's Planner
and stay editable until they go out. Read a dry run first: it prints the Cairo reading, the UTC
instant and the epoch for every post, which is where a timezone mistake becomes visible.

**`author.yml` runs it now**, which it did not before 2026-09-02. The old reasoning was that Meta
holds the queue once it is handed over, so there is nothing for a cron to keep doing — true of a
*finished* manifest, and false of this one: a gameweek's manifest keeps growing as results land
and the round settles, so there is always a next batch nobody has handed over. Running it every
pass is safe because the ledger records a `scheduled` state per post, and `schedule-plan.mjs`
skips anything already carrying one.

## The clock is not GitHub's

**GitHub drops most scheduled workflow runs, and this pipeline cannot absorb that.** `publish.yml`
asks for about thirty-six runs a day across seven cron entries; on 2-4 Sep 2026 it got six to ten.
On 4 Sep nothing ran between 01:21Z and 13:22Z — twelve hours straight through the Cairo noon
block — and the four Instagram posts for the 12:00, 13:00, 14:00 and 16:00 slots published
together in twenty-nine seconds at 16:23 Cairo.

**Lateness here is not cosmetic.** `due.mjs` writes any post more than six hours late as
`skipped`, which is terminal: the post is never sent. That morning's winner post went out 4h23
late. It missed being deleted by 1h37.

**Facebook is immune and Instagram is not.** `fb-feed` and `fb-text` were handed to Meta's own
scheduler during the authoring pass, and Meta holds them. The Graph API has no scheduled publish
for Instagram, so `ig-feed`, `ig-story`, `ig-reel` and `fb-story` — the four in `ROUTINE_FIRED` —
go out only when this workflow actually runs.

**Adding cron entries does not work, and the file already proves it.** Commit `2eacdb0` tried
exactly that; `*/15 16-23 * * *` is a fifteen-minute poll and it is dropped alongside the rest.
GitHub is rationing the workflow, not the entries.

So the clock lives outside GitHub, on the VPS that already has real cron:

```
FEL_INFRA scripts/publish-tick.sh   — every 5 min, 08:00-23:59 UTC, via /etc/cron.d/fel-clock
  └── POST /repos/ahme1d1/FEL_CONTENT/actions/workflows/publish.yml/dispatches
      {"ref":"main","inputs":{"dry_run":"false"}}
```

Worst-case lateness goes from 4h23 to five minutes. See FEL_INFRA `docs/RUNBOOK.md` §5b.

**`dry_run` must be on the wire, spelled `"false"`.** The input declares `default: true`, so a
dispatch that omits it runs the whole job, exits 0, goes green in the Actions list — and
publishes nothing. That is the single easiest way to build a clock that looks like it works.

**A 204 means accepted, not published.** The proof is a `published` record in the ledger, never
the status code.

**The same tick starts the authoring pass** (since 2026-12-24). `author.yml` asks for an hourly run and gets
about eight a day, and a card that may be drawn only within four hours of its slot is lost when the morning
is skipped: on 20 Dec nothing ran between 7:56 AM and 1:46 PM, and the noon post was never made.
`publish/author-tick.mjs` starts a pass when none has worked in the last two hours (a failed one is retried after
55 minutes), except while a match is on, because the two workflows share one queue and a crashed watcher must be able to restart.

**The GitHub crons stay** as a free backstop for the VPS being down. Do not remove them, and do
not add more.

A dense cadence is safe because both workflows share `concurrency: {group: content,
cancel-in-progress: false}`: ticks queue behind a run in flight rather than racing it, surplus
pending runs collapse to the newest, and a tick with nothing due writes nothing and commits
nothing.

## Live match posts

`live/watch.mjs` posts while matches are played: every goal, red card and missed penalty, half time, the
line-ups of Ahly, Zamalek and Pyramids, and every final score. `live/detect.mjs` decides goals and
results; `live/incidents.mjs` decides the rest.

```bash
npm run live:dry     # watch tonight's matches for real, draw the cards into live-cards/, post nothing
```

- **Switch:** the repository variable `LIVE_POSTS`. `on` posts, `dry` posts nothing, anything else is off.
  `gh variable set LIVE_POSTS --body on`. A change takes effect within five minutes, and stops a
  watcher that is already running in the other mode.
- **Clock:** `publish.yml`'s five-minute tick (`live/tick.mjs`) starts `live.yml` when a match is within
  15 minutes or in play and no watcher is running. That also replaces a watcher that crashed. It is 90
  minutes for a match whose line-up gets a card (`LINEUP_CLUBS` in `live/schedule.mjs`).
- **Handing over:** GitHub ends a job at six hours, and an early line-up can join the 5:00 PM and 8:00 PM
  matches into one longer watch. After two hours a watcher leaves at the first quiet moment, and the next
  tick starts a fresh one.
- **Goals:** FilGoal's public match pages (`live/filgoal.mjs`), read about once a minute per match. Our
  own API learns a match about two hours after kickoff, too late for this. It is a website and can
  change without notice: an unreadable page raises a Telegram alert after five minutes, a score with
  scorers missing after four, and neither becomes a wrong post.
- **Assists:** Yallakora's match pages (`live/yallakora.mjs`), because FilGoal lists none. A goal waits up
  to two minutes for its assist, then goes out without it. Yallakora never decides whether a goal is posted.
- **Red cards, half time and line-ups:** the same FilGoal page. A red card costs 3 points, a second yellow
  the same 3. One listed after the result card still goes out, up to ten minutes after it was shown; goals and
  missed penalties do not. A line-up is posted only when all eleven are listed and they fit the formation, never after
  kickoff. The log says how long before kickoff each line-up was first listed.
- **Missed penalties:** Yallakora only. FilGoal listed neither of GW11's two. Neither site names the keeper,
  so no card says a penalty was saved. One is recognised by its taker or its minute, and a page that lists
  no events at all says nothing, so it never takes a posted one back.
- **A goal is posted** when two reads agree on the scorer and the goals add up to the score. It is
  recognised by who scored and when, so an event that is re-entered, reordered or given back after a VAR
  check is not a second post.
- **A goal, red card or missed penalty taken back after posting** gets its caption changed, once the change
  has stood a minute, and a Telegram message. So does a goal given to another man. Facebook cannot replace
  the picture.
- **One id is one post.** `live/actions.mjs` refuses to put up anything already in the ledger, whatever was
  decided.
- **Ledger:** the `live-ledger` branch, saved as `claimed` before every post. main gets a copy
  (`publish/live-ledger.jsonl`) once per finished match, because each push to main rebuilds Pages.
- **The evening results post** goes out on every day with more than one match, live cards or not. A day with a
  single match skips it on Facebook when that match already has its own card.
- **A new club in the league** needs its FilGoal and Yallakora team ids in `live/teams.json`, and its badge and
  shirt in `build/cards-v2/assets/` (copies of `FEL_API/public/assets`). Every card with a pitch shows shirts.

## Nothing here is watched by a person

Two failures are silent, and they need different mechanisms.

**A run that went red.** `author.yml` failed five consecutive scheduled runs on 4 Sep — 08:35,
13:14, 17:25, 18:41, 20:26, every one of them `fetch failed` reaching the live API — and nothing
said so. Both workflows now end with an `if: failure()` step that opens, or comments on, one
issue labelled `workflow-failure`.

**A run that never happened.** No failure step can fire for a run that did not occur, so
`watchdog.yml` runs half-hourly and asks `publish/watchdog.mjs`:

| it shouts about | meaning |
|---|---|
| `backlog` | something is due and more than 90 minutes late — the clock has stopped, with ~4.5h left before `due.mjs` deletes it |
| `lost` | a post passed the six-hour budget. Already gone. |
| `stuck` | a `claimed` record never closed out — reconcile against the platform, never re-post |

**It asks `selectDue`, not the ledger's age.** The obvious watchdog — "the newest ledger entry is
older than N hours" — cries wolf every morning, because on a day with nothing scheduled the
ledger legitimately does not move. Asking `selectDue` means there is one definition of "late" in
this repo and the alarm cannot drift from what the publisher does.

**The alarm lives on GitHub and the clock does not, deliberately.** The clock has to fire on
time; the alarm only has to fire eventually, so an unreliable half-hourly cron is fine against a
ninety-minute threshold. Splitting them across two hosts means neither host's death takes the
other's alarm with it — and the alarm is what catches a clock that is quietly dispatching with
`dry_run: true`, which the failure step would report as success.

**Both kinds of alarm stand down by themselves, so an open issue always means a live problem.**
The watchdog closes its own when the backlog clears. `workflow-failure` had no equivalent until
2026-09-05 and it showed: issue #3, opened by a transient `fetch failed`, sat open through two
green runs and had to be closed by hand — a stale alarm indistinguishable from a live one. Both
workflows now end with a `Stand down if this run succeeded` step. It sits AFTER the failure step
on purpose: `success()` is false when any earlier step failed, so it can only fire on a run that
was clean throughout, ledger push included.

**The issue is the record; Telegram is the tap on the shoulder.** Both mechanisms above end in a
GitHub issue, and an issue you do not go and read is the same as no alarm — which is how five red
`author.yml` runs went unnoticed. `publish/notify.mjs` sends the same body to one Telegram bot.

**It fires on a TRANSITION, never on a tick.** The watchdog runs half-hourly, so a five-hour
outage must be two messages — raised, then stood down — not ten. That is why the call sits inside
the `gh issue create` branch and never beside `gh issue comment`, and why the stand-down step
sends from inside its `if`: a recovery message only makes sense if something was actually wrong.

`TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are repo secrets, passed through `env:` rather than
interpolated into a `run:` block — this repo is public and `${{ }}` there is string substitution,
not an argument. **Missing credentials are deliberately not an error**: the notifier logs and
returns, because a workflow going red for want of a bot is worse than the silence it replaces.
Prove the whole path without an outage:

```bash
node publish/notify.mjs --test
gh workflow run watchdog.yml -f now=2026-09-05T09:00:00Z   # reads only, writes no ledger record
```

## The calendar

**The day starts at noon** (owner call, 2026-09-02). `SLOTS_CAIRO` is `12:00 13:00 14:00 16:00
20:00 22:30`, and six of `publish.yml`'s seven crons fire on exactly those times — **change the
two together**, or a slot has no routine behind it and its posts wait for the next one. The
seventh, `*/15 16-23`, is not a slot: it polls the evening for the ANCHORED results post, whose
instant is deliberately not one of the six.

Those crons are now a backstop rather than the clock. See «The clock is not GitHub's» below.

| day role | slots |
|---|---|
| build-up | 20:00 build-up |
| quiet day 1 | 12:00 prices · 16:00 best picks · 18:00 quiz · 21:00 join the app · 22:30 quiz answer |
| quiet day 2 | 12:00 Ahly scorers · 13:00 most selected · 14:00 assists · 16:00 difficulty · 18:00 Zamalek scorers · 20:00 comparison · 21:00 leaderboard |
| quiet day 3 | 12:00 predict · 13:00 differentials · 14:00 Ahly's next matches · 16:00 golden match · 18:00 Zamalek's next matches |
| deadline eve | 12:00 prices · 14:00 bought and sold · 20:00 captain · 21:00 predict, and whatever a short break had no day for |
| deadline day | 12:00 matchday · 14:00 deadline, and the deadline story · 16:00 match preview · results |
| match day | 12:00 matchday · 14:00 Ahly form, 15:00 Zamalek form (each only when it plays) · 16:00 match preview · results |
| settle day | 12:00 player of the round · 14:00 the round in numbers · 16:00 team of the week · 20:00 top players · 12:30 winner and 13:00 podium **only as a backup** |

**The round's own posts go out at night, from the after-match job** (`live/round-night.mjs`, since 2026-12-27),
not from this calendar. On a match night that is not the round's last: the ranking, 2h50 after the last
kickoff, once every match has its bonus. On the last night: the winner from 3h16 after the last kickoff, once the round is settled,
the last look at the stats (3h10) is over and the results card is out, and the top three 15 minutes later. Nothing goes out from 2:00 AM to noon.

The best man of a big club's match, from either side (`live/club-star.mjs`), follows its bonus card by about ten minutes, one a match. One
question a day (`news/question.mjs`) comes out of an Ahly or Zamalek story already on the page.

Nothing can jump the gun: `/gameweeks/:gw/top-players` answers 404 `GAMEWEEK_NOT_SETTLED` until the round is
settled, and the winner and the podium both ask it first. `/gameweeks/:gw/standings` is NOT that signal, it
answers from live ranks mid-round, which is right for the ranking and wrong for a winner.

The noon backup is authored within three hours of its slot and never on the night itself, because Facebook
would hold it and post a second winner. It is skipped when the live ledger says the post is up, or may be.

## Who can play

`availability/` reads FilGoal and Yallakora every half hour from 10:00 AM and keeps the app's player news, and
with it the managers' alerts, up to date. A club's or the league's own statement counts at once; a site's own
report needs the other site to agree; when they disagree nothing changes and Telegram says so. A free model
reads each story, `claims.mjs` keeps only what the story itself holds, and every decision is read once more
before it is sent. Bans end with their matches, injuries when the man plays. What people type in the admin
board is respected and followed the same way.

`AVAILABILITY` is the switch: `on` changes the app, `dry` only tells Telegram what it would do. Its memory is
the `availability-ledger` branch. Rehearse: `gh workflow run availability.yml -f dry_run=true`.

## Captions

Two registers, split by what a post is FOR. **Engagement** posts close on a question — matchday,
matchdayFinal, question, podium, playerOfRound, teamOfWeek, topPlayers. **Informational** posts
state and point forward — buildUp, deadline, priceChanges, leagueTable, results, resultsFinal,
winner. `captions.mjs` holds the list and lifts the linter's trailing-question ban for the first
group only, because that ban is a property of the post's kind, not the platform.

**The house voice is read off the page, not out of a style guide.** Two caption sets were written
from `content-design-kit.md` §6 and both were rejected as not sounding like anyone. The fix was to
pull the page's own published captions:

```
COMPOSIO_MULTI_EXECUTE_TOOL -> FACEBOOK_GET_PAGE_POSTS
  { page_id: "1236455056218105", limit: 40, fields: "id,message,created_time,permalink_url" }
```

One or two lines, **one** emoji at the end of a line, plain and conversational. A linter rule was
fighting exactly that: `facebook.minEmoji` was 2, so a caption the page writes as one line had a
second line invented to carry a second emoji. **Check copy-rules.json against real posts before
blaming the templates.** The archive also settles rules by evidence — 👇 and ownership percentages
are all over the August posts and appear in none from 30 Aug on, so both stay retired.

Captions interpolate real values, because a line that would read the same in any gameweek is the
failure this replaced: `{matches}` `{these}` `{remaining}` `{rounds}` `{deadline}` `{gw}`
`{winner}` `{untilDeadline}`. Arabic counts one and two in the noun, so these are pluralised in
`plan.mjs` and never with a bare numeral. `{untilDeadline}` is computed per post — «الديدلاين كمان
ساعتين» is true at 14:00 against a 16:00 deadline and six hours wrong in GW18, whose deadline is
20:30.

The prize post is the one caption that names a person: «مبروك يا مراد 🏆». Congratulating an
unnamed person is not a congratulation.

## TikTok

**TikTok is vertical.** Every kind it posts takes a 1080 × 1920 story card — see `STORY_BUILDERS`
in `plan.mjs`. It was being handed the same 4:5 feed image as Facebook until 2026-09-02.

That was blocked on the card tool: the base matchday story card holds **eight** fixture rows and a
matchday never has more than four, and an unset slot does not go blank — it publishes the design's
own sample fixture with a crest off a rotating guess list. `ROW_VARIANTS` in `build-cards.py` now
derives short variants of both story cards, so the tool ships **48 cards, not 43**.

Regenerating it needs the Claude Design source, which **cannot be fetched through DesignSync** —
`get_file` caps at 256 KiB and `FEL Social Cards.dc.html` is 305,559 bytes, so it truncates
silently into a card-less build. The owner exports it by hand. **Verify any rebuild by first
building with the unchanged config and confirming the same card keys come back** — that is what
proves it is the right file.

A story builder returns `null` where no layout of that shape exists (a single-fixture day has
none) and the caller falls back to the feed image rather than inventing one.

Composio has no managed auth for TikTok, so the OAuth lives here. Authorize once:

```bash
export TIKTOK_CLIENT_KEY=aw1a…
export TIKTOK_CLIENT_SECRET=…
npm run tiktok:auth
```

There is no local callback server because there cannot be one — TikTok only registers
redirect URIs that are absolute HTTPS, so `http://localhost` is rejected outright. The
browser lands on `https://fantasyeg.com/tiktok/callback`, which does not need to exist; a
404 still carries `?code=` in the address bar, and you paste that address back.

**The refresh token rotates on nearly every use and retires the one you sent.** Losing the
new one cannot be repaired, only reauthorized, so `publish/.tiktok-token.json` is written
atomically — temp file, fsync, rename, fsync the directory — and the access token is never
handed to a caller until that write has succeeded. It is gitignored and mode 0600.

Two consequences of Direct Post being off, both deliberate:

- Everything goes to the **drafts inbox**, so the only scopes needed are `user.info.basic`
  and `video.upload` and the app faces no audit. A draft's terminal state is
  `SEND_TO_USER_INBOX`, not `PUBLISH_COMPLETE` — the latter arrives only if a human opens
  the notification and posts it.
- **The caption does not travel.** The inbox endpoint accepts the file and nothing else, so
  `tiktok-draft.mjs` prints the manifest's caption at the end for you to paste.

### The app must be a Sandbox until it passes review

This is the part that costs a day if you do not know it. A **production app in Draft cannot
authorize a user at all**, and the error page does not say so - it says:

> If you're a developer, correct the following and try again: **client_key**

The key is fine. That message means *the TikTok account signing in is not allowed to use an
unreviewed app*. It is what defeated the earlier attempt to route this through Composio, which
was misread at the time as a Composio workspace problem.

The fix is TikTok's **Sandbox**, which exists for exactly this:

1. App page -> **Sandbox** tab -> **Create Sandbox**, cloning the production config.
2. Re-add the redirect URI - **cloning does not carry it over.**
3. **Sandbox settings -> Target Users -> Add account**, signing in as the account the drafts
   should land in. Up to 10. Only a listed account can approve.
4. Use the **sandbox** credentials (`sbaw...`), not production's (`aw1a...`).

Two things worth knowing, both verified rather than assumed:

- **The sandbox uses the same hosts as production** - `www.tiktok.com/v2/auth/authorize/` and
  `open.tiktokapis.com`. There is no separate base URL, whatever you may read elsewhere.
- **Sandbox blocks the Content Posting API for *public* videos, but not for drafts.** The path
  in this repo is the one sandbox still allows, which is why it can be proven before review.

Production credentials are kept in `.env.tiktok` alongside the sandbox pair, for the day the app
is approved; switching environments is a two-line edit and no code change.

**Status: submitted for review on 2026-09-01**, with a demo video recorded from this sandbox.
Until it is approved, only accounts listed as Target Users can authorise the app.

One limit worth knowing before testing: TikTok counts an upload as *pending* until the creator
actually **posts** it. Discarding a draft does not clear the counter, so a run of test uploads
eventually returns `spam_risk_too_many_pending_share`. Post one, or wait.

Uploads use `FILE_UPLOAD` rather than `PULL_FROM_URL`. The latter needs both a valid
certificate on `media.fantasyeg.com` and the domain verified in TikTok's portal; sending the
bytes from this machine needs neither, and matches where the token already lives.

## The meme swap

Three attempts at designing our own short were rejected before the owner named the format: take a
viral fantasy TikTok and replace **only its game UI**, leaving the clip, the audio and the timing
untouched. The humour and the reach live in the borrowed footage, which we cannot manufacture. The
part that has to be ours is what sits on top, and that part is data we already have.

```bash
node build/swap-card.mjs --video <url> --probe                # the card box and the dimensions
node build/swap-card.mjs --file src.mp4 --dry-run \
  --player 9 --gameweek 3 --captain --card 88,958,230,297 \
  --player 14 --gameweek 3 --card 762,479,216,275 --out out.mp4
```

`swap-plan.mjs` holds the grammar and the ffmpeg filter graph, and is where their tests are.
`swap-card.mjs` downloads, reads the API, drives Remotion and runs ffmpeg.

A finished swap lands in `gwNN/` like every other asset, because `mediaBase` is per-gameweek and
Instagram is handed `mediaBase/file` — it cannot be served out of `memes/`. Its manifest entry is
written by hand: `kind: "meme"`, `source: null`, and an `ig-reel`, `fb-video` or `tiktok-draft`
strategy. `mergePosts` keeps any post the planner did not generate, so a hand-added one survives
the next authoring pass rather than being swept away by it.

**Every number is read live and none is copied from the source.** Bruno's card said 46 and
ممدوح's said 24, because his GW2 was 12 and captaining doubles it. Nothing on a card is
typed in: a field that can be typed into is a field that will eventually carry a score
nobody scored.

**`--player` is sticky.** It opens a pick, and `--gameweek`, `--captain`, `--no-star`,
`--card` and `--panel` all describe the pick they follow. Six cards in a frame is six
`--player … --card …` groups in one pass, which is the shape a "my gameweek was a disaster" video
actually has. A single-player call written the old way still parses to one pick.

The overlays are Remotion compositions in `../FEL_VIDEO/src/shorts/`, each rendered on a
transparent background at 3× its target box and scaled down — a 1× render of a 207px card puts
Cairo at about 14px and it turns to mush. `CardOnly`, `PanelOnly`, `PointsPanel`, `LogoTile`
and `TextLine`.

**Only the green card is auto-detected**, by its saturation. The dark stat panel is near-black and
so are most living-room shadows; the chip tile is violet and no more distinctive. Measure those off
a frame. `--probe` against a **green screen** answers with a box the width of the video — read that
as "measure it by hand", not as a card.

**A tile can only cover what is never moving behind it.** These overlays are static for the whole
clip, so a badge in the footage that a presenter walks in front of cannot be covered without the
tile landing on his face. Park `--logo` in a region that is clear in *every* frame instead, and
check it against the whole clip rather than one.

**yt-dlp cannot download TikTok** right now — it fails on "universal data for rehydration" and
browser cookies return 403 — so the tool uses tikwm's public endpoint.

## Decisions, 2026-09-04

One long session's worth of owner calls, written down so the next person does not have to
re-litigate them. Each says what changed and why, because the why is the part that rots first.

**The settle-day cards read from the API, not from a leaderboard.** Two public endpoints were
added to FEL_API for them:

| endpoint | what it answers |
|---|---|
| `GET /gameweeks/:gw/shirt-winner` | the weekly shirt's winner — his team name, his points, and his eleven with theirs |
| `GET /gameweeks/:gw/team-of-week[?formations=…]` | the best legal XI, already picked |

Both refuse an unsettled round with `GAMEWEEK_NOT_SETTLED`, which this repo already treats as
"not yet" rather than "broken". Both are public because the pipeline holds no credentials by
design — see `publish/route.mjs` for the same reasoning about TikTok.

**`shirt-winner`, not `winner`.** `GET /gameweeks/:gw/winner` exists too and answers rank 1 —
whoever scored most, chips and all. The shirt's rule is the API's alone (`FEL_API`'s
`src/modules/scoring/shirt-rule.ts`) and only `shirt-winner` applies it: GW1-7 went to the highest
scorer who played **no** chip, and **from GW8 the shirt is the top of the board, chips included**
(owner's call, 2026-10-24). This repo never re-derives either — it names whoever `shirt-winner`
names. The prize card read rank 1 until 2026-09-11, and on GW4 it congratulated a Bench Boost
manager on 93 points, on Facebook and Instagram, for a shirt that belonged to the chip-free manager
at rank 4; both posts had to be deleted by hand. From GW8 the two routes still differ when rank 1
belongs to an account the boards no longer list, which is why the regression test that this repo
never requests `/winner` stays. `shirt-winner` answers a body of `null` on a GW1-7 round where
everybody chipped — a real outcome, and one that publishes no card rather than naming somebody who
did not win it. There is deliberately **no**
fallback to `/gameweeks/:gw/standings` when the read comes back empty: that board is rank 1 again,
and provisional before settlement besides.

**Team of the week is picked in the API, not here.** It used to be assembled from
`top-players?limit=50`, which breaks on exactly the rounds the card is most wanted for: GW3
ended 0-1, 0-1, 2-1, 0-1, 0-0, 0-0, 0-1, 2-0, 0-2, 1-0, clean sheets carried the scoring, and the
top fifty held ONE forward. No shape could be filled and the 16:00 slot went empty. The pool a
picker needs is per-position, not a leaderboard, and that should not be the caller's problem.

**`?formations=` is not optional politeness.** The API picks across all eight shapes the rules
engine admits; this repo can only DRAW the ones with a card template. Pass the drawable set or the
API will hand back a formation that cannot be rendered.

**The winner card is `P_WINNER_THEIR_TEAM_NO_CLUB_SET`.** Its 29-slot twin was the wrong card and
is now deleted: this one has 31 slots — a points badge for all eleven rather than ten, plus a
captain marker. The captain LEADS the eleven, because the template pins that marker to the first
cell. Pitch order buys nothing in exchange: the card draws a fixed 3-3-4-1 whatever the real shape
is, so ordering by position was costing a correct armband for a decoration.

**CLOSED, 2026-09-05 — the winner's pitch draws the shape he played.** It used to draw a fixed
3 / 3 / 4 / 1 whoever won, so Mohamed Sadek's 4-4-2 went out on 4 Sep with a midfielder standing in
his forward line. There is now a `P_WINNER_THEIR_TEAM_NO_CLUB_SET_<shape>` for all eight shapes the
rules engine admits, and `winnerTeamCard` derives the shape from the XI's own `pos` — the API
needed nothing, exactly as predicted. The old fixed card is kept as the fallback, because a settle
day is the wrong moment to meet a shape nobody drew.

**Pitch order became load-bearing, and that cost the captain trick.** The old card pinned its one
marker to cell one, so the filler promoted the captain to the front and threw the API's order away.
That was a fair trade while the card drew one fixed shape and a bug the moment it draws the real
one. Every cell carries a marker now and the filler blanks ten of them — and blanking is not free:
slot filling is raw text substitution, so a marker written as `''` keeps its white disc.
`.cap:empty{display:none!important}` in the card tool hides it, `!important` because the marker
carries `display:flex` inline and an inline style beats a stylesheet rule. The first render had ten
bare discs on the ten men who are not captain.

**Team of the week got its missing five in the same pass**, so `DRAWABLE_FORMATIONS` is now all
eight and `?formations=` no longer narrows what the API may pick. Keep sending it: it is the
contract that let this repo catch up without a deploy on the API side.

**Full names on both shirt cards** (owner call, 2026-09-05). The same man printed two ways from one
round — `أحمد سامى` on the winner card and `سامى` on team of the week — which was a slip, not a
decision. One budget cannot serve a pitch card, though: the name box is `min(900/N − 16, 300)` px,
so it runs 300 / 300 / 284 / 209 / 164 as a line goes from one man to five. `SHIRT_NAME_MAX_BY_LINE`
is keyed by how many share the line, and the numbers came off a render — measuring the box with a
repeated glyph said 17 for a one-wide line, and the render puts a twenty-two character name there
comfortably.

**The player of the round carries his photo.** `G_PLAYER_SPOTLIGHT` and `G_NO_PHOTO_FALLBACK` have
identical texts and assets and differ only by a 520x520 hero, so the fallback was never a lesser
card — it was the only one we ever got, because the settle-day author reads `top-players`, which
carries no `photoUrl`, and never asked `/players/:id`, which does. The photos were public all
along. The lookup is never fatal: a 404 costs the photo and nothing else.

**Full names on the wide cards.** See `content-design-kit.md` rule 9, now scoped: the 284px box it
measures is the one under a shirt. Shirt cards keep shortening.

**The build-up goes out on the DEADLINE DAY.** It used to have its own day, the morning after the
previous round's last match, which put «الجولة الرابعة قربت» in front of people three days before
the deadline it was announcing. A reminder three days early is noise. Its old day is kept in the
calendar and left empty on purpose — `day.index` is part of every post id and `mergePosts` keys on
that id, so removing the day renumbers every later one and mints a duplicate of every post in the
week. Six tests caught that.

**A scheduled post can be pulled back.** `schedule-plan.mjs` is one-way by design, because that
guard is the only thing between a re-run and a duplicate on a live brand account. Two escapes now
exist, and the difference between them is the whole point:

- `--unschedule <ids>` deletes at Meta and writes a NON-terminal state, so the same run re-sends
  the new render. This is for replacing a card.
- `--drop <ids>` deletes and writes `skipped`, which is terminal. This is for retiring a post.
  Using `--unschedule` to retire something means the next authoring pass re-sends what was just
  deleted.

`author.yml`'s `unschedule_drifted` (with `refresh`) pulls back every Facebook post the refresh
replaced, without naming them. The FEL_API Mac sync dispatches exactly that after it fixes a moved
kick-off on its own (since 2026-10-20), because it cannot know which post ids showed the old time.
A Facebook post whose `scheduledFor` has passed still reads `scheduled` in the ledger — Facebook
publishes it and writes nothing back — so `planUnschedule` treats it as live and never deletes it.

Replacing is delete-then-resend because Meta binds the image at creation and offers no edit for a
scheduled photo post. Instagram is different again: it is never handed to Meta in advance, so
retiring one is a ledger write with no API call at all — and forgetting that is how a post you
"deleted" still goes out at its slot.

**Read the token once.** `readToken()` drains stdin. A second call returns an empty string, and
the run that learned this deleted two posts at Facebook and then died before re-sending them.
They survived only because the ledger's entry and the commit that carries it landed first.

**Show the cards before they are scheduled.** Renders and captions go to the owner for review;
nothing reaches an account on the strength of a passing test.

### How the repositories land work

Neither FEL_API nor FEL_WEBSITE uses pull requests.

- `develop` is linear. Feature work is squashed to one commit and fast-forwarded in — a merge
  commit would be the odd one out in either history.
- `main` is not a merge of `develop`. Every commit is re-landed by cherry-pick as a `release:`
  commit with the same title.
- **On FEL_API, pushing `main` IS the production deploy.** `ci-deploy.yml` fires on push to
  `[main, develop]` and its own header says nothing approves a production release. Dev is
  `api-dev.fantasyeg.com`; prod is `api.fantasyeg.com`.
- **FEL_WEBSITE's default branch is `main`, and that is what `author.yml` checks out** for the card
  tool. A card committed only to `develop` is a card CI cannot render with.

## Two things that are easy to get wrong

**Times are absolute.** `publishAt` is a UTC instant, converted once from the Cairo wall clock
at authoring time. Cairo drops from UTC+3 to UTC+2 on **2026-10-29**, around GW9. The publisher
does no timezone arithmetic, so that change shows up as a reviewed diff rather than as every
post silently moving by an hour.

**A duplicate is worse than a miss.** The publisher writes a `claimed` record and flushes it
before the first platform call. If it then dies, the next run reports the post as needing
reconciliation and refuses to re-post it.
