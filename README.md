# Kosaraju-Sharir Dojo (KS Dojo)

An in-browser practice board for COMP 220. Students find the strongly
connected components of a directed graph by **carrying out the
Kosaraju-Sharir algorithm by hand**: they push vertices onto a call stack,
finish them onto a Finished stack; once every vertex is finished, that
stack read from the top is the order for the second pass, which they run
into component buckets. The page simulates the search alongside them and refuses
illegal moves, so any valid DFS order is accepted. **Submit** produces one
link that records the graph and every step (including refused moves and edge
direction switches) with timing; opening it plays the work back.

Design brief and decisions: profjeff `notes/kosaraju-sharir-dojo-spec.md`.
Link, seal and grading conventions follow the SCC explorer
(`Professor-Jeff/scc-explorer`), not the Sorting Dojo's `?session=` base64.

**Live:** https://professor-jeff.github.io/ks-dojo/ · grader: `grade.html`, kept locally (not published); open the file in a browser

## The board

- **Graph** (left). A **⇄ Reverse edges** button redraws every edge the
  other way round. No text on the page tells students to use it: remembering
  that the two passes run on opposite graphs is part of what is being tested.
  It is never blocked; a student who never reverses watches the second pass
  swallow several components into one.
- **Call stack** (middle), drawn top first. Click a vertex (or drag it onto
  the stack) to push it. The **finish *v* →** button rides on the top row and
  names the top vertex; press it (or drag the top to Finished) when its call
  returns.
- **Finished | Components** (right). Finished is a second stack, newest on
  top, lined up with the call stack, so a finish visibly moves the top of one
  stack onto the top of the other (Sedgewick's `reversePost` stack). There is
  no separate "reverse" step: finishing the last vertex ends pass 1, and
  Finished, read from the top, is the pass-2 order in place (placed vertices
  fade, the next start is ringed). The board refuses a pass-2 search that
  does not start at the topmost unplaced vertex, which is where knowing the
  order is tested. In pass 2, click (or drag) vertices into the open
  component and **Close component** when its search is over.
- Every move is judged against the edge direction **on screen**:
  - push `u`: unvisited, and the top of the stack has an edge to `u` (or the
    stack is empty: any unvisited vertex starts a new search, or `st` if given);
  - finish: the top has no unvisited out-neighbour;
  - add `u` to a component: unvisited in pass 2 and an edge leads to it from
    the open component (reachability rule), or, when none is open, `u` is the
    first unplaced vertex in the order;
  - close: nothing more reachable.
  Refused moves bounce with a one-line reason and are **logged**.
- Practice only: reversing the edges part-way through a pass (after its first
  move, before its last) is still allowed and logged, but shows a warning
  that a pass has to run on one direction. It does not say which direction
  either pass should use. Exam links and Test me stay silent.
- Undo and Start over are allowed and logged.
- Keyboard / single pointer: the row of vertex buttons under the graph and
  the finish and Close component buttons make every move; they log exactly like
  drags. Edge direction is shown by arrowheads, the reversed view by a text
  label, pressed button and frame (not colour alone).

## Condensed graph (an answer view)

A **Condensed graph** button (practice seeds, instructor, practice-link
playback; never on a student's exam link) opens a card under the board that
shows why the algorithm works:

- one box per true component, laid out left to right, with arrows drawn the
  way pass 2 follows them (or as currently shown, before pass 2 starts);
- each box numbered by where its component's **first vertex** (its leader)
  appears in the student's pass-2 order; the order strip underneath is
  coloured by true component with the leaders ringed and numbered;
- when pass 1 and pass 2 used opposite edge directions, **every arrow points
  to a lower number**: each search starts in a component whose arrows lead
  only to components already found, so it cannot leak (pass 2 peels them off
  from the right). With the same direction in both passes, arrows point to
  higher numbers and are drawn red and dashed: those are the leaks that merge
  components;
- only the leaders follow the condensed graph; the rest of each component can
  sit anywhere in the order, and a different valid order changes the numbers
  but not the rule;
- during pass 2 (and while scrubbing playback) finished components grey out
  and the open search is dashed.

Box colours follow the numbers, so in a correct run they match the board's
component buckets. The rule is checked in `ks-core.js` `condensation()`;
on 800 random runs, opposite directions never leaked and the same direction
always did.

## Demo links

`#demo=1&s=<seed>&n=<n>` (or `&g=…&st=…`), optionally `&m=mirror`, plays a
**correct run** that the page computes itself (lowest-numbered neighbour
first, new roots in increasing order), so the link is short and carries no
steps. It autoplays at about 1.4 s per step (Slow / Normal / Fast), and each
step is shown in two beats: a pointer moves to the button or vertex being
clicked and rings it, then the board updates. A narration line explains every
step (why this push, why this call returns, why pass 2 switches direction,
where each component starts). The step list and summary are hidden; the
condensed graph opens when the run finishes. *Keep working from this step*
turns the demo into a practice board at that point.

Get a demo link from the **Demo link…** button (practice graphs, or with the
instructor key on any non-exam graph): it gives a Sedgewick and a mirror link.
Demo links reveal the answer, so they carry their own seal (`dz`) and are
refused, falling back to the plain exercise, when edited, when they carry
`lock`/`per`, or when a non-practice graph has no valid seal. As with `z`, the
key is in the page: honest-people-honest.

The press highlight and Slow / Normal / Fast speed also apply to ordinary
playback of submitted links.

## Test me (self-test)

Practice pages have a **Test me** button: a fresh random graph with
`test=1`. Until every vertex is in a component or the student presses **End
test**, the page behaves like an exam: no Check, Show answer, condensed
graph, demo links or 💡 hints, and refused moves get only the plain message.
Then a **test report** shows the exam-style score (components exactly right;
0 if the test ended early), the edge direction each pass used (so the
same-direction mistake is named), refused moves per pass, undos and time;
the answer views and hints come back for a review run. End test is logged
(`e`) and cannot be undone.

Exam protection does not depend on hiding this: answers are offered only for
practice seeds (six lowercase letters/digits) or with the key, and exam
seeds like `F26-KS-1` never qualify. **Never use a six-character lowercase
seed for an exam**: deleting `lock=1` would turn it into a practice graph.
A Test me link submitted as an exam answer is flagged red in the grader
(*not exam*, *self-test*). `test=1` is sealed with its own key, so adding or
removing it by hand breaks the seal, and older links keep their seals.

## Links

All state lives in the URL hash.

| Purpose | Link |
| --- | --- |
| Practice (random graph; Check and Show answer available) | `…/ks-dojo/` |
| Exam, same graph for everyone | `…/#s=F26-KS-1&n=8&lock=1` |
| Exam, a different graph per student (random code `r` assigned on first open) | `…/#s=F26-KS-1&n=8&lock=1&per=1` |
| Instructor-written graph (e.g. the brief's worked example), first search at 0 | `…/#g=0-1.1-2.2-0.3-4.4-5.5-3.2-3&st=0&lock=1&s=F26-KS-EX` |

Parameters: `v` format version (1), `s` seed, `n` vertices (4–14; picker
offers 5–12), `g` explicit edges (`u-v` means u → v, joined by `.`), `st`
start vertex, `test=1` self-test, `lock=1` exam mode, `per=1` per-student graph, `r` that
student's code, `t0` start time, `name`, `a` step log, `p=1` playback, `at`
submit time, `z` seal.

**Step log** (`a`): `<seconds since previous>[x]<op><vertex>` joined by `_`.
Ops: `t` switch edge direction, `p` push, `f` finish top (the last one
starts pass 2), `c` add to component, `k` close component, `r` start over,
`u` undo, `e` end self-test. A leading `x` marks a refused move (`xp4`, `xf`). The orientation
of each move is rebuilt by replaying the `t` steps. A finished 8-vertex run is
roughly 250–350 characters.

**Seal (`z`)** is a keyed checksum over every field; hand-edited links show a
red warning in playback and are refused by the editing page. Honest-people-
honest only (the key is in `ks-core.js`). Steps the board would never have
allowed are also flagged as "impossible moves".

**Saved work** (exam links) is kept in localStorage (`ks_work|…`) so a
reloaded Canvas iframe restores it, with "Not you? Start fresh".

**Instructor key**: the same key and localStorage slot (`scc_key`) as the SCC
explorer; both live on the professor-jeff.github.io origin, so unlocking one
unlocks the other. Check / Show answer / grading are offered only for practice
seeds unless the key is entered (footer "instructor" link).

## Playback summary

Opening a submitted link shows a summary above the step list:

- result (components exactly right; needs the key except on practice seeds);
- **edge direction**: *sedgewick* (pass 1 reversed, pass 2 original),
  *mirror* (pass 1 original, pass 2 reversed; also correct), *same* (the
  classic mistake), or *mixed* (switched mid-pass, counted);
- when the direction was first switched, and whether before the first push;
- total time and time per pass;
- refused moves per pass, undos, start-overs;
- average pause before a push vs. before a finish (backtracking is where
  understanding shows).

## Files

- `index.html`: the exercise and playback.
- `ks-core.js`: graph generator (same planted-component generator as the SCC
  explorer, different salt), move rules, replay, step-log encoding, seal,
  `analyze()` for playback and grading.
- `dojo-core.js`: plumbing copied from the SCC explorer (seeded randomness,
  hash links, seal maker, times, instructor key). Each dojo keeps its own copy
  so changing it can never break links already submitted elsewhere.
- `grade.html` (local only, not in this repository): batch grader (key required), ported from the SCC explorer.
  Student Analysis CSV or pasted links → score, mistakes, direction, first
  switch, refused moves per pass, time, flags (edited, impossible moves, not
  exam, code/variant/name mismatch, duplicate link/graph/steps, switched
  mid-pass, fast, no slips, late) and CSV. Scores go to Canvas through its own
  **KS → Canvas** bookmarklet (same mechanism as the SCC one).
- Integrity checks (the page is client-side, so a determined student can
  forge a link; these catch the careless ways, they don't prove anything):
  - **Canvas clock** (red): the CSV's `submitted` time is Canvas's own; a
    link whose submit time is more than 5 min later was made after the quiz
    was turned in. The bookmarklet's Review also checks each link's start and
    submit times against that attempt's `started_at`/`finished_at` from the
    Quiz Submissions API (±5 min for device clocks) and does not post rows
    outside it. Re-drag the bookmarklet after updating the grader.
  - **same as built-in run**: the surviving moves equal `demoRun` for the
    direction used (lowest-numbered neighbour first). Careful students can
    match too.
  - **even timing**: the pauses between surviving moves have sd/mean < 0.35
    (15+ moves). People pause longer before hard steps; a steady beat suggests
    copying a list or a script. A script with random delays gets past it.

## Deploying

Edit locally in `~/Documents/Projects/ks_dojo`, commit, and push to `main`;
GitHub Pages redeploys within about a minute. Changing `ks-core.js` or
`dojo-core.js` can change how already-submitted links replay or seal: keep
the move rules, encoding and seal stable, or bump `v`.

## Not done yet

- "Exam mode" that forces the lowest-numbered neighbour first (single
  gradable order). Not needed: any valid order is accepted.
- Canvas quiz questions / bank.
