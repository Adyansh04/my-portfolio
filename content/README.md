# Adding a role or a project

Everything the site shows about your work comes from the files in this folder. Adding an entry is
the whole job: the 3D corridor and hall, the robot's route, the scroll length, the timeline and
the cards all size themselves from these lists.

After any edit, run:

```bash
npm run check:content && npm run check:traffic && npx tsc --noEmit
```

`check:content` makes sure nothing that was on the site before has been lost (adding is always
fine). `check:traffic` tells you if the corridor or the hall has become too full.

## A new role (`experience.ts`)

1. Copy an existing entry and put it where it belongs in time. **Newest first**: array order is
   the order of the cards, the timeline, and the placards the robot walks past.
2. Give it the next free `id`. Ids only need to be unique.
3. Fill in the fields:

   | field | what it is |
   | --- | --- |
   | `title`, `company`, `location`, `period` | shown on the card, the timeline and the placard; keep `period` in the same style as the others, e.g. `Sept 2026 - Present` |
   | `gist` | one sentence: what the role was |
   | `points` | two or three short claims |
   | `highlights` | exactly two `{ metric, label }` pairs, e.g. `{ "metric": "ROS", "label": "Robotics Stack" }` |
   | `badges` | skills, shown as chips |
   | `description` | the full paragraph; nothing on the site is lost if it lives here |
   | `icon` | one of the names in `IconName` in `types.ts` (`Bot`, `Cpu`, `Code`, `Rocket`, ...) |
   | `logo` (optional) | a file in `public/logos/`, e.g. `"wzl.png"`. Without one the placard shows the company's initials |
   | `logoOnDark` (optional) | `true` if the logo is white on transparent and needs a dark plate |

**Capacity:** the corridor holds 11 roles. At 12, `check:traffic` fails. Past that point the
corridor needs a second row or more length, not tighter spacing.

## A new project (`projects.ts`)

1. Copy an existing entry. Array order is the order of the cards and of the pedestals along the
   hall's tour, so put it with the others of its `group`.
2. Give it the next free `id`. `award` is required: a string like `"1st Place"`, or `null`.
   `group` is one of `stacks`, `perception`, `mobile`, `tooling` (the four families on the GitHub
   profile; their names are in `site.ts`).
3. Write it twice, once to scan and once to read. The card and the top of the sheet show the
   short fields; the long ones stay on the sheet for whoever wants the detail. Each short field
   is a handle for the long one next to it, in the same order:

   | short (scanned) | long (read) | where it shows |
   | --- | --- | --- |
   | `gist` | `description`, `details.fullDescription` | one line under the title; the full write-up closes the sheet |
   | `details.spine` | | the chips with arrows on the card: the pipeline in four to seven words |
   | `pointLeads[i]` | `points[i]` | the bold lead before each claim |
   | `details.steps[i]` | `details.approach[i]` | the title of each "How it works" tile |
   | `challenges[i].fix` | `challenges[i].solution` | the title of the fix, beside the problem |
   | `metrics` | | figures: `"88%"` or `"8 of 9"` draws a ring, `"180% → 15%"` a before and after, a number a numeral |

4. `details.mediaFolder` is the project's key. Make a folder with that name in
   `public/projects/` and put its images, diagrams and videos there. Files are sorted by name, so
   prefix them `00-`, `01-`, ...; the prefix is dropped and the rest is the caption
   (`02-moveit-from-chat.mp4` becomes "MoveIt from chat"; names like MoveIt, Nav2 and G1 get their
   capitals from the `CASED` list in `scripts/generate-media-manifest.mjs`). The list of files is
   rebuilt on `npm run build`. In development, run `node scripts/generate-media-manifest.mjs` to
   see new media. No folder at all is fine: the sheet simply has no gallery.

   **A video that is already in a GitHub README** does not need to be copied here. Add a text
   file named like the others but ending in `.github`, e.g. `00-live-on-the-real-g1.github`, with
   two lines: the repo, and the video's link exactly as the README's source has it.

   ```
   https://github.com/Adyansh04/grove-g1
   https://github.com/user-attachments/assets/ebe96eb2-2a23-461e-9b45-3257a3db3dda
   ```

   The gallery then streams it from GitHub. GitHub only gives out links to these videos that last
   five minutes, so the gallery asks for a fresh one each time a sheet opens. If GitHub does not
   answer (it allows a visitor's network 60 such requests an hour) or the video has left the
   README, that entry is skipped and the rest of the gallery shows as usual, so keep at least one
   file of the project's own in the folder. The repo must be public.

   Files you do add: videos as H.264 `.mp4` with the index at the front (`-movflags +faststart`),
   diagrams as `.svg`, photos as they are. The gallery strip loads every image of a project when
   its sheet opens, so a photo of several megabytes is worth saving as `.webp` at the same size.

That is enough for the project to appear everywhere. Its panel in the hall and its sheet show a
flowchart made from its tech stack, and its pedestal carries a generic orbiting-data stage. Two
optional extras make it look like its own project:

- **Flowchart** (the panel over the pedestal, and the diagram on the sheet): add an entry to
  `FLOWS` in `content/flows.ts` under the project's `mediaFolder`. It is a list of boxes on a
  12 x 7 grid and the arrows between them; the comment at the top of that file explains the kinds
  of box. Keep it basic: six to ten boxes, in the order the data travels. `/lab/flows` (under
  `npm run dev`) shows every flowchart side by side, and `/lab/flows?only=<mediaFolder>` shows one.
- **Stage** (what stands on the pedestal): add a design under the same key to `SLAB_DESIGNS` in
  `components/mission/world/holograms/data/projects.ts`, and pick a stage for it in `STAGE_FOR` in
  `components/mission/world/holograms/tall/stages.tsx`. The `patrol`, `rows` and `loop` stages also
  need an entry in `TRAFFIC` in the same data file; the others don't. `npm run check:holograms`
  validates it, and `/lab/tall` (under `npm run dev`) shows every console up close.

**Capacity:** the hall holds 24 projects. At 25, `check:traffic` fails.

## A new hackathon (`hackathons.ts`)

Copy an entry and put it where it ranks: the first is the tallest podium. The alcove grows a
podium for it, the robot gets a stop in front of it, and the cards tighten from four up. What it
projects over its podium is looked up by `id` in `TROPHY_FOR` in
`components/mission/world/zones/podiumTrophies.tsx`; without an entry there it shows the first
one's. The room has space for six.

If the number of hackathons changes, re-bake the world (below): the podiums are lit standing in
their places, and the bake makes one per hackathon.

## Not automatic

- **The AI assistant** is the one thing here that lives on another service: a Cloudflare Worker,
  whose code is in `worker/`. It needs nothing from you when the content changes. `npm run build`
  writes everything in this folder into `assistant.txt`, the site publishes it, and the Worker
  reads it from there, so the assistant knows a new project a few minutes after the site is
  deployed. See "The AI assistant" below for changing the Worker itself.
- **Static-mode posters** (`public/posters/zone-*.jpg`) are snapshots of the 3D world, used as the
  background on phones and for reduced-motion visitors. They show the placards and pedestals as
  they were when taken, blurred on phones. Re-take them with `npm run posters:bake` (while
  `npm run dev` is running; it needs Chrome) if the world changes a lot.
- **Credentials** still have a fixed number of places in the 3D world (three archive rows).
- **The building itself** is modelled and lit in Blender, not in the browser. Adding roles and
  projects never needs a re-bake: pedestals and screens are placed by the site. Changing the
  facility does (a wall, a door, a rack, a lamp, the number of podiums). Then:

  ```bash
  npm run world:bake
  ```

  That exports the plan from `lib/mission`, builds and path traces it in Blender (about a minute
  and a half on a recent NVIDIA GPU; it needs Blender 5 on the PATH) and writes `public/world/`.
  `npm run world:preview` renders the site's own camera shots without baking, for judging a
  lighting change first. `scripts/blender/world/` has the builder.

## The AI assistant (`worker/`)

The chat sends the conversation to the Worker `portfolio-chat`; the Worker adds its rules and what
it knows, asks Google's Gemini, and returns the answer. What it knows is generated from this
folder by `scripts/assistant-knowledge.mjs` (run it with `npm run assistant:knowledge` and read
`public/assistant.txt` to see exactly what the assistant is told).

| to change | where |
| --- | --- |
| how it answers (tone, length, what it refuses) | `worker/src/rules.js` |
| the models, in the order they are tried | `MODELS` in `worker/wrangler.jsonc` |
| the limits: questions a day in all, and per visitor | `DAILY_LIMIT`, `VISITOR_DAILY_LIMIT` in `worker/wrangler.jsonc` |
| which sites may use it | `ALLOWED_ORIGINS` in `worker/wrangler.jsonc` (a site on `localhost` always may) |
| the Gemini key | not in the repo: `npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.jsonc` |

**Models.** `MODELS` is a list. The first is asked; if it fails, is over its quota or takes too
long, the second is, and so on, and only when none answers does the chat show an error. An id
starting with `@cf/` runs on Cloudflare's own Workers AI, which needs no key and gives 10,000 free
units a day (an answer costs 250 to 450); anything else is a Gemini model on the key above. Before
adding a model, ask it a real question: of the candidates tried on 2026-12-01, one Gemini model
hung for a minute, two Workers AI models had been withdrawn a week earlier, one spent its whole
answer thinking, and one is not offered on the free plan.

After a change to the Worker (not needed for content):

```bash
npm run assistant:test       # the Worker's rules, checked here without Cloudflare or Gemini
npm run assistant:preview    # uploads a version that is not live and prints its own address
npm run assistant:deploy     # makes the current code the live assistant
```

`npx wrangler login` once per machine. A preview only has an address while `preview_urls` in
`worker/wrangler.jsonc` is `true` (apply that line with `npx wrangler triggers deploy --config
worker/wrangler.jsonc`, and set it back afterwards: every version ever uploaded is reachable while
it is on). To try a preview, send it what the site sends, with the site's `Origin` header (without
it the Worker answers 403). `npx wrangler rollback --config worker/wrangler.jsonc` puts the
previous version back.
