/* ks-core.js: the Kosaraju-Sharir Dojo's logic, shared by the exercise
   (index.html) and the batch grader (grade.html) so both build the same
   graph, judge the same moves and give the same grade. Exposes window.KS.
   Needs dojo-core.js (window.DOJO) loaded first.                           */
(function (root) {
'use strict';
var D = root.DOJO;

/* ================= graph generation =================
   Same planted-component generator as the SCC explorer (different salt, so
   a seed gives a different graph there and here). Components are laid out in
   a topological order; each multi-vertex one gets a cycle plus a few extra
   internal edges; edges between components only go forward, so the planted
   sets are exactly the SCCs and running both phases on the same edge
   direction always leaks across a component boundary.                     */
function generate(seedStr, n) {
  var rnd = D.mulberry32(D.hashStr('ks|' + seedStr + '|' + n));
  var sizes = [], left = n;
  while (left > 0) {
    var r = rnd(), s = r < .15 ? 1 : r < .37 ? 2 : r < .7 ? 3 : r < .9 ? 4 : 5;
    s = Math.min(s, left);
    if (s === 1 && sizes.filter(function (x) { return x === 1; }).length >= Math.max(1, Math.floor(n / 4))) s = Math.min(2, left);
    sizes.push(s); left -= s;
  }
  if (sizes.length < 2 && n >= 4) sizes = [Math.ceil(n / 2), Math.floor(n / 2)];   // need at least two components
  if (sizes.every(function (x) { return x === 1; }) && n >= 3) sizes = [3].concat(sizes.slice(3));
  var labels = D.shuffle(Array.from({ length: n }, function (_, i) { return i; }), rnd);
  var comps = [], k = 0;
  sizes.forEach(function (sz) { comps.push(labels.slice(k, k + sz)); k += sz; });
  D.shuffle(comps, rnd);                                  // topological order of components

  var edges = new Set();
  function add(u, v) { if (u !== v) edges.add(u + '>' + v); }
  comps.forEach(function (c) {
    if (c.length < 2) return;
    var cyc = D.shuffle(c.slice(), rnd);
    for (var i = 0; i < cyc.length; i++) add(cyc[i], cyc[(i + 1) % cyc.length]);
    if (c.length >= 3) c.forEach(function (u) { c.forEach(function (v) { if (u !== v && rnd() < .15) add(u, v); }); });
  });
  function pick(c) { return c[Math.floor(rnd() * c.length)]; }
  for (var j = 1; j < comps.length; j++) {               // keep it weakly connected
    var i0 = Math.floor(rnd() * j);
    if (rnd() < .5) add(pick(comps[i0]), pick(comps[j]));
    else add(pick(comps[j - 1]), pick(comps[j]));
  }
  var extra = Math.round(n * .3);                        // a few more forward edges
  for (var e = 0; e < extra * 3 && extra > 0; e++) {
    var a = Math.floor(rnd() * comps.length), b = Math.floor(rnd() * comps.length);
    if (a === b) continue;
    if (a > b) { var t = a; a = b; b = t; }
    var before = edges.size; add(pick(comps[a]), pick(comps[b]));
    if (edges.size > before) extra--;
  }
  return finish(n, Array.from(edges).map(function (s) { var p = s.split('>'); return [+p[0], +p[1]]; }), rnd);
}
/* An instructor-written graph: g=0-1.1-2.2-0.2-3 (edge u-v means u -> v; edges joined by dots). */
function parseGraph(g, nHint) {
  var list = [], n = 0;
  String(g).split('.').forEach(function (tok) {
    var m = /^(\d+)[->](\d+)$/.exec(tok.trim()); if (!m) return;
    var u = +m[1], v = +m[2]; if (u === v || u > 25 || v > 25) return;
    if (!list.some(function (e) { return e[0] === u && e[1] === v; })) list.push([u, v]);
    n = Math.max(n, u + 1, v + 1);
  });
  n = Math.max(n, Math.min(26, parseInt(nHint, 10) || 0));
  return finish(n, list, D.mulberry32(D.hashStr('ksg|' + g)));
}
function finish(n, list, rnd) {
  list.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; });
  var G = { n: n, edges: list, pos: layout(n, list, rnd) };
  G.out = [adj(n, list, false), adj(n, list, true)];   // out[0] original, out[1] reversed
  return G;
}
function adj(n, list, rev) {
  var a = Array.from({ length: n }, function () { return []; });
  list.forEach(function (e) { if (rev) a[e[1]].push(e[0]); else a[e[0]].push(e[1]); });
  a.forEach(function (x) { x.sort(num); });
  return a;
}
function num(a, b) { return a - b; }

function layout(n, edges, rnd) {
  var W = 600, H = 520, P = [];
  for (var i = 0; i < n; i++) { var a = 2 * Math.PI * i / n + rnd() * .3; P.push({ x: W / 2 + 180 * Math.cos(a), y: H / 2 + 170 * Math.sin(a) }); }
  D.shuffle(P, rnd);
  var kk = Math.sqrt(W * H / Math.max(1, n)) * .62, temp = 60;
  for (var it = 0; it < 400; it++) {
    var F = P.map(function () { return { x: 0, y: 0 }; });
    for (var u = 0; u < n; u++) for (var v = u + 1; v < n; v++) {
      var dx = P[u].x - P[v].x, dy = P[u].y - P[v].y, d = Math.max(1, Math.hypot(dx, dy)), f = kk * kk / d;
      F[u].x += dx / d * f; F[u].y += dy / d * f; F[v].x -= dx / d * f; F[v].y -= dy / d * f;
    }
    edges.forEach(function (e) {
      var u = e[0], v = e[1], dx = P[u].x - P[v].x, dy = P[u].y - P[v].y, d = Math.max(1, Math.hypot(dx, dy)), f = d * d / kk;
      F[u].x -= dx / d * f; F[u].y -= dy / d * f; F[v].x += dx / d * f; F[v].y += dy / d * f;
    });
    for (var w = 0; w < n; w++) {
      F[w].x += (W / 2 - P[w].x) * .02 * kk / 10; F[w].y += (H / 2 - P[w].y) * .02 * kk / 10;
      var dl = Math.max(1e-6, Math.hypot(F[w].x, F[w].y)), m = Math.min(dl, temp);
      P[w].x += F[w].x / dl * m; P[w].y += F[w].y / dl * m;
    }
    temp = Math.max(1.5, temp * .985);
  }
  var xs = P.map(function (p) { return p.x; }), ys = P.map(function (p) { return p.y; });
  var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  var M = 40, sx = (W - 2 * M) / Math.max(1, x1 - x0), sy = (H - 2 * M) / Math.max(1, y1 - y0);
  sx = Math.min(sx, sy * 1.6); sy = Math.min(sy, sx * 1.6);
  return P.map(function (p) { return { x: M + (p.x - x0) * sx + ((W - 2 * M) - (x1 - x0) * sx) / 2, y: M + (p.y - y0) * sy + ((H - 2 * M) - (y1 - y0) * sy) / 2 }; });
}

/* ================= true SCCs (Tarjan), for grading only ================= */
function sccs(G) {
  var a = G.out[0], idx = 0, st = [], on = [], ix = [], low = [], out = [];
  for (var i = 0; i < G.n; i++) ix[i] = -1;
  function dfs(u) {
    ix[u] = low[u] = idx++; st.push(u); on[u] = true;
    a[u].forEach(function (v) {
      if (ix[v] < 0) { dfs(v); low[u] = Math.min(low[u], low[v]); }
      else if (on[v]) low[u] = Math.min(low[u], ix[v]);
    });
    if (low[u] === ix[u]) { var c = [], w; do { w = st.pop(); on[w] = false; c.push(w); } while (w !== u); out.push(c.sort(num)); }
  }
  for (var s = 0; s < G.n; s++) if (ix[s] < 0) dfs(s);
  return out.sort(function (x, y) { return x[0] - y[0]; });
}
function reach(G) {
  return G.out[0].map(function (_, s) {
    var seen = new Array(G.n).fill(false), q = [s]; seen[s] = true;
    while (q.length) { var u = q.shift(); G.out[0][u].forEach(function (v) { if (!seen[v]) { seen[v] = true; q.push(v); } }); }
    return seen;
  });
}

/* ================= the board, and the moves on it =================
   The page simulates the search alongside the student; every move is judged
   against the edge direction currently on screen (orient 0 = original,
   1 = reversed), never against an answer key, so any valid order passes.

   Moves (op letter, payload):
     t        show the other edge direction (always legal)
     p v      phase 1: push v onto the call stack
     f        phase 1: finish the top of the stack (move it onto the tray,
              a stack). Finishing the last vertex ends phase 1 by itself:
              the tray read from the top is the order for phase 2
     c v      phase 2: put v in the open component, or start a new one
     k        phase 2: close the open component
     r        start over (keeps the edge direction on screen)
     e        end a self-test (test=1 links): the page shows the report; the
              board does not change and the step cannot be undone
     u        undo the previous move that changed the board
   A refused move is logged with an x in front (xp4, xf, ...) and changes
   nothing. Encoded as <seconds since previous>[x]<op><payload>, joined by _:
     3t_4p2_2p5_9xf_1f ...                                                  */
function emptyState(n) {
  return { orient: 0, phase: 1, stack: [], vis: new Array(n).fill(false), tray: [], order: null,
           comps: [], open: false, placed: new Array(n).fill(false), done: false };
}
function clone(s) {
  return { orient: s.orient, phase: s.phase, stack: s.stack.slice(), vis: s.vis.slice(), tray: s.tray.slice(),
           order: s.order ? s.order.slice() : null, comps: s.comps.map(function (c) { return c.slice(); }),
           open: s.open, placed: s.placed.slice(), done: s.done };
}
function nextRoot(s) { if (!s.order) return -1; for (var i = 0; i < s.order.length; i++) if (!s.placed[s.order[i]]) return s.order[i]; return -1; }
function unvisitedOut(G, s, v, seen) { var o = G.out[s.orient][v]; for (var i = 0; i < o.length; i++) if (!seen[o[i]]) return o[i]; return -1; }

/* Why a move is not allowed (a sentence for the student), or null if it is.
   start: an optional vertex the first search must begin at.                */
function whyNot(G, s, op, start) {
  var n = G.n, v = op.v;
  if (op.op === 't' || op.op === 'r' || op.op === 'e') return null;
  if (op.op === 'p' || op.op === 'f') {
    if (s.phase !== 1) return 'Every vertex is finished; this step belongs to the first pass.';
    if (op.op === 'p') {
      if (!(v >= 0 && v < n)) return 'No such vertex.';
      if (s.vis[v]) return v + ' has already been visited.';
      if (!s.stack.length) {
        var first = !s.vis.some(Boolean);
        if (first && start != null && start >= 0 && v !== start) return 'This search starts at ' + start + '.';
        return null;
      }
      var top = s.stack[s.stack.length - 1];
      if (G.out[s.orient][top].indexOf(v) < 0) return 'There is no edge ' + top + ' → ' + v + ' on the screen, so the search cannot go from ' + top + ' to ' + v + '.';
      return null;
    }
    if (op.op === 'f') {
      if (!s.stack.length) return 'The call stack is empty.';
      var t2 = s.stack[s.stack.length - 1];
      if (v != null && v !== t2) return 'Only the top of the stack (' + t2 + ') can finish.';   // dragged a lower vertex
      if (unvisitedOut(G, s, t2, s.vis) >= 0) return t2 + ' still has an unvisited neighbor, so its call is not finished.';
      return null;
    }
  }
  if (op.op === 'c' || op.op === 'k') {
    if (s.phase !== 2) return 'Finish every vertex first.';
    if (s.done) return 'Every vertex is already in a component.';
    if (op.op === 'c') {
      if (!(v >= 0 && v < n)) return 'No such vertex.';
      if (s.placed[v]) return v + ' is already in a component.';
      if (!s.open) { var nr = nextRoot(s); return v === nr ? null : 'The next search starts at ' + nr + ', the highest vertex on Finished that is not yet in a component.'; }
      var cur = s.comps[s.comps.length - 1];
      for (var i = 0; i < cur.length; i++) if (G.out[s.orient][cur[i]].indexOf(v) >= 0) return null;
      return 'No edge on the screen leads to ' + v + ' from this component.';
    }
    if (!s.open) return 'There is no open component to close.';
    var cc = s.comps[s.comps.length - 1];
    for (var j = 0; j < cc.length; j++) if (unvisitedOut(G, s, cc[j], s.placed) >= 0) return 'This search can still reach a vertex that is not in a component yet.';
    return null;
  }
  return 'Unknown move.';
}
function apply(G, s, op) {
  var t = clone(s);
  if (op.op === 't') t.orient = 1 - t.orient;
  else if (op.op === 'r') { var o = t.orient; t = emptyState(G.n); t.orient = o; }
  else if (op.op === 'p') { t.stack.push(op.v); t.vis[op.v] = true; }
  else if (op.op === 'f') {
    t.tray.push(t.stack.pop());
    if (t.tray.length === G.n) { t.order = t.tray.slice().reverse(); t.phase = 2; }   // pass 1 is over
  }
  else if (op.op === 'c') { if (!t.open) { t.comps.push([]); t.open = true; } t.comps[t.comps.length - 1].push(op.v); t.placed[op.v] = true; }
  else if (op.op === 'k') { t.open = false; t.done = t.placed.every(Boolean); }
  return t;
}
/* states[k] = board after the first k moves; why[k-1] = reason move k was
   refused (or null); undoable[k] = whether an undo is possible after move k */
function replay(G, ops, start) {
  var states = [emptyState(G.n)], why = [], undoable = [false], stack = [];
  ops.forEach(function (op) {
    var cur = states[states.length - 1], w = null;
    if (op.op === 'e' && !op.x) { states.push(cur); why.push(null); undoable.push(stack.length > 0); return; }
    if (op.op === 'u') { if (stack.length) states.push(stack.pop()); else { w = 'Nothing to undo.'; states.push(cur); } }
    else if (op.x) { w = whyNot(G, cur, op, start) || 'Refused.'; states.push(cur); }
    else {
      w = whyNot(G, cur, op, start);
      if (w) { op.forged = true; states.push(cur); }          // only a hand-edited link gets here
      else { stack.push(cur); states.push(apply(G, cur, op)); }
    }
    why.push(w); undoable.push(stack.length > 0);
  });
  return { states: states, why: why, undoable: undoable };
}
function encodeOps(ops) {
  return ops.map(function (o) { return o.dt + (o.x ? 'x' : '') + o.op + (o.v != null && o.v >= 0 ? o.v : ''); }).join('_');
}
function decodeOps(str) {
  if (!str) return [];
  return String(str).split('_').map(function (tok) {
    var m = /^(\d+)(x?)([tpfckrue])(\d*)$/.exec(tok); if (!m) return null;
    var o = { dt: +m[1], op: m[3] };
    if (m[2]) o.x = true;
    if (m[4] !== '') o.v = +m[4];
    return o;
  }).filter(Boolean);
}
function describe(o) {
  var s = o.op === 't' ? 'Switch edge direction'
    : o.op === 'p' ? 'Push ' + o.v
    : o.op === 'f' ? 'Finish top of stack'
    : o.op === 'c' ? 'Add ' + o.v + ' to a component'
    : o.op === 'k' ? 'Close component'
    : o.op === 'r' ? 'Start over' : o.op === 'e' ? 'End test' : 'Undo';
  return s;
}

/* The moves among the first k that are still in force: not undone, not
   refused, and after the last surviving start-over.                        */
function liveMoves(ops, k) {
  var live = [];
  ops.slice(0, k).forEach(function (o, i) { if (o.op === 'e') return; if (o.op === 'u') live.pop(); else if (!o.x && !o.forged) live.push(i); });
  for (var li = live.length - 1; li >= 0; li--) if (ops[live[li]].op === 'r') { live = live.slice(li + 1); break; }
  return live;
}
/* The edge direction(s) each pass has used so far (after the first k moves). */
function passOrients(ops, states, k) {
  var o1 = new Set(), o2 = new Set();
  liveMoves(ops, k).forEach(function (i) {
    var o = ops[i], s = states[i];
    if (o.op === 'p' || o.op === 'f') o1.add(s.orient);
    if (o.op === 'c' || o.op === 'k') o2.add(s.orient);
  });
  return { o1: o1, o2: o2 };
}

/* ================= the condensed graph and the order =================
   Why Kosaraju-Sharir works: number the true components 1, 2, ... by where
   their first vertex (the leader) appears in the pass-2 order. If pass 1 ran
   on the opposite edge direction to pass 2, every arrow of the condensed
   graph, drawn as pass 2 sees it, points to a LOWER number: each search
   starts in a component whose arrows lead only to components already found,
   so it cannot leak. If both passes used the same direction, arrows point to
   HIGHER numbers instead, and the search from component 1 follows them into
   components not found yet ("leaks").
   orient: the direction pass 2 uses (0 original, 1 reversed).
   order:  the pass-2 order (Finished read from the top), or null before
           every vertex is finished.                                       */
function condensation(G, TRUE, order, orient) {
  var comp = new Array(G.n);
  TRUE.forEach(function (c, ci) { c.forEach(function (v) { comp[v] = ci; }); });
  var seen = new Set(), edges = [];
  G.edges.forEach(function (e) {
    var a = comp[e[0]], b = comp[e[1]]; if (a === b) return;
    if (orient) { var t = a; a = b; b = t; }
    var k = a + '>' + b; if (!seen.has(k)) { seen.add(k); edges.push([a, b]); }
  });
  var rank = new Array(TRUE.length).fill(null), leader = new Array(TRUE.length).fill(null), r = 0;
  if (order) order.forEach(function (v) { if (rank[comp[v]] === null) { rank[comp[v]] = ++r; leader[comp[v]] = v; } });
  var leaks = order ? edges.filter(function (e) { return rank[e[1]] > rank[e[0]]; }) : [];
  // levels for a left-to-right layout: longest path from a source
  var level = new Array(TRUE.length).fill(0);
  for (var it = 0; it < TRUE.length; it++) edges.forEach(function (e) { level[e[1]] = Math.max(level[e[1]], level[e[0]] + 1); });
  return { comp: comp, edges: edges, rank: rank, leader: leader, leaks: leaks, level: level, orient: orient };
}

/* ================= demo: a correct run =================
   method 'sedgewick' (pass 1 on the reversed graph, pass 2 on the original)
   or 'mirror' (the other way round). Searches take the lowest-numbered
   unvisited neighbour first and new roots in increasing order (start first
   if given), so the run is one a student could make by hand.              */
function demoRun(G, method, start) {
  var o1 = method === 'mirror' ? 0 : 1, ops = [];
  function add(op) { op.dt = 2; ops.push(op); }
  if (o1) add({ op: 't' });
  var vis = new Array(G.n).fill(false), post = [];
  function dfs(u) {
    vis[u] = true; add({ op: 'p', v: u });
    G.out[o1][u].forEach(function (w) { if (!vis[w]) dfs(w); });
    add({ op: 'f' }); post.push(u);
  }
  var roots = Array.from({ length: G.n }, function (_, i) { return i; });
  if (start != null) roots.unshift(start);
  roots.forEach(function (r) { if (!vis[r]) dfs(r); });
  add({ op: 't' });                                  // pass 2 on the other direction
  var order = post.slice().reverse(), placed = new Array(G.n).fill(false);
  function dfs2(u) { placed[u] = true; add({ op: 'c', v: u }); G.out[1 - o1][u].forEach(function (w) { if (!placed[w]) dfs2(w); }); }
  order.forEach(function (r) { if (!placed[r]) { dfs2(r); add({ op: 'k' }); } });
  return ops;
}
/* Demo links (#demo=1&...) show a full correct run, so on anything but a
   practice seed they need this seal, which the page writes only for the
   instructor (or on practice graphs). Honest-people-honest, like z.        */
var DEMO_FIELDS = ['demo', 's', 'n', 'g', 'st', 'm'];
var DEMO_SEALER = D.makeSealer([88, 79, 70, 68, 95, 90, 67, 79, 92, 70, 89, 73, 72, 95, 70, 79, 88, 86, 74, 89].map(function (c) { return String.fromCharCode(c ^ 0x2b); }).join(''), DEMO_FIELDS);
function demoLink(base, q) {
  var d = { demo: '1', s: q.s, n: q.n, g: q.g, st: q.st, m: q.m === 'mirror' ? 'mirror' : undefined };
  var parts = []; DEMO_FIELDS.forEach(function (k) { if (d[k] !== undefined && d[k] !== null && d[k] !== '') parts.push(k + '=' + D.enc(d[k])); });
  return base + '#' + parts.join('&') + '&dz=' + DEMO_SEALER.seal(d);
}
function demoOk(q) {
  if (q.lock || q.per) return false;                           // never an exam graph
  if (!q.g && /^[a-z0-9]{6}$/.test(q.s || '')) return true;    // practice seed
  var d = {}; DEMO_FIELDS.forEach(function (k) { d[k] = q[k]; });
  return q.dz === DEMO_SEALER.seal(d);
}

/* ================= links =================
   #s=<seed>&n=<vertices>[&g=<edges>][&st=<start>][&lock=1][&per=1][&r=..]
    [&t0=..][&name=..][&p=1][&at=..][&a=<moves>][&z=<seal>]
   g      an instructor-written graph instead of a seeded one
   st     the first search must start at this vertex
   lock=1 exam mode: no new graph / size / check / answer
   per=1  each student's graph is seeded by seed + a random code r
   p=1    playback (a submitted answer)                                     */
/* test=1: a self-test on a practice graph (Test me): no Check, answers or
   hints until every vertex is in a component or the student presses End
   test. Not in SEAL_FIELDS (that would break every seal already issued); a
   test link is sealed with a second key instead, so adding or removing
   test=1 by hand breaks the seal.                                          */
var SEAL_FIELDS = ['v', 's', 'n', 'g', 'st', 'lock', 'per', 'r', 't0', 'name', 'p', 'at', 'a'];
var FIELDS = ['v', 's', 'n', 'g', 'st', 'test', 'lock', 'per', 'r', 't0', 'name', 'p', 'at', 'a'];   // order in the link
var SEAL_KEY = [75, 79, 82, 95, 64, 81, 75, 88, 92, 74, 72, 64, 89, 81, 93, 76, 74, 95, 69, 76].map(function (c) { return String.fromCharCode(c ^ 0x2b); }).join('');
var SEALER = D.makeSealer(SEAL_KEY, SEAL_FIELDS), TEST_SEALER = D.makeSealer(SEAL_KEY + '|test', SEAL_FIELDS);
function seal(q) { return (q.test === '1' ? TEST_SEALER : SEALER).seal(q); }
function sealOk(q) { return !q.a && !q.p ? true : q.z === seal(q); }
function clampN(n) { return Math.max(4, Math.min(14, parseInt(n, 10) || 8)); }
function graphOf(q) {
  if (q.g) return parseGraph(q.g, q.n);
  return generate(D.graphSeedOf(q), clampN(q.n));
}
function startOf(q, G) { var v = parseInt(q.st, 10); return v >= 0 && v < G.n ? v : null; }

/* ================= grading =================
   A component counts only when it equals a true SCC exactly. The method says
   which edge direction each pass ran on:
     sedgewick  pass 1 on the reversed graph, pass 2 on the original
     mirror     pass 1 on the original, pass 2 on the reversed (also correct)
     same       both passes on the same direction (components leak)
     mixed      the direction changed in the middle of a pass               */
function analyze(link) {
  var q = D.readHash(link), G = graphOf(q), start = startOf(q, G);
  var TRUE = sccs(G), ops = decodeOps(q.a), R = replay(G, ops, start), S = R.states, fin = S[S.length - 1];
  var times = [0]; ops.forEach(function (o, i) { times.push(times[i] + o.dt); });
  var o1 = new Set(), o2 = new Set(), bounce = [0, 0], firstToggle = null, toggledBeforeFirstPush = false, pushed = false;
  var testEndAt = null; ops.forEach(function (o, i) { if (o.op === 'e' && !o.x && testEndAt === null) testEndAt = times[i + 1]; });
  var midToggles = 0, p1End = null, forged = 0, undos = 0, restarts = 0, finishWaits = [], pushWaits = [];
  var live = liveMoves(ops, ops.length);
  ops.forEach(function (o, i) {
    var s = S[i], ph = s.phase - 1;
    if (o.forged) forged++;
    if (o.x) { bounce[ph]++; return; }
    if (o.op === 'u') { undos++; return; }
    if (o.op === 'r') { restarts++; return; }
    if (o.op === 't') {
      if (firstToggle === null) { firstToggle = times[i + 1]; toggledBeforeFirstPush = !pushed; }
      return;
    }
    if (o.forged) return;
    if (o.op === 'p' || o.op === 'f') { pushed = true; (o.op === 'f' ? finishWaits : pushWaits).push(o.dt); }
  });
  live.forEach(function (i) {
    var o = ops[i], s = S[i];
    if (o.op === 't') {
      var inP1 = s.phase === 1 && (s.stack.length || s.tray.length), inP2 = s.phase === 2 && s.comps.length && !s.done;
      if (inP1 || inP2) midToggles++;
    }
    if (o.op === 'p' || o.op === 'f') o1.add(s.orient);
    if (o.op === 'c' || o.op === 'k') o2.add(s.orient);
    if (o.op === 'f' && s.phase === 1 && S[i + 1].phase === 2) p1End = i + 1;   // the last finish
  });
  // the direction each pass used, judged from the board that survived (undos included)
  var method = 'incomplete';
  if (o1.size > 1 || o2.size > 1) method = 'mixed';
  else if (o1.size && o2.size) method = o1.has(o2.values().next().value) ? 'same' : (o1.has(1) ? 'sedgewick' : 'mirror');
  var key = function (a) { return a.slice().sort(num).join(','); }, trueKeys = new Set(TRUE.map(key));
  var comps = fin.comps.map(function (c) { return { m: c.slice().sort(num), ok: trueKeys.has(key(c)), open: false }; });
  if (fin.open && comps.length) comps[comps.length - 1].open = true;
  var correct = comps.filter(function (c) { return c.ok && !c.open; }).length;
  var seconds = times[times.length - 1];
  var p1 = p1End !== null && fin.phase === 2 ? times[p1End] : (fin.phase === 1 ? seconds : null);
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  // integrity hints (worth a look, never proof):
  // matchesDemo: the surviving moves are exactly the page's own correct run
  // (lowest-numbered neighbour first) for the direction used; a careful
  // student who also goes lowest-first matches too.
  var sig = function (list) { return list.filter(function (o) { return o.op !== 't'; }).map(function (o) { return o.op + (o.v != null ? o.v : ''); }).join(' '); };
  var matchesDemo = fin.done && (method === 'sedgewick' || method === 'mirror') &&
    sig(live.map(function (i) { return ops[i]; })) === sig(demoRun(G, method, start));
  // timingCV: spread of the pauses between surviving moves (sd / mean). People
  // pause longer before hard steps; a script or someone copying a list keeps an
  // even beat. null when there are too few moves to say.
  var gaps = live.slice(1).map(function (i) { return ops[i].dt; }), gm = mean(gaps), timingCV = null;
  if (gaps.length >= 15) timingCV = gm > 0 ? Math.sqrt(mean(gaps.map(function (d) { return (d - gm) * (d - gm); }))) / gm : 0;
  return {
    matchesDemo: matchesDemo, timingCV: timingCV, timedMoves: gaps.length,
    q: q, G: G, start: start, TRUE: TRUE, ops: ops, R: R, final: fin, times: times,
    sealOk: sealOk(q), forged: forged, test: q.test === '1', testEndAt: testEndAt,
    comps: comps, correct: correct, total: TRUE.length, done: fin.done,
    perfect: fin.done && correct === TRUE.length && comps.length === TRUE.length,
    phase: fin.phase, order: fin.order, method: method, midToggles: midToggles,
    firstToggle: firstToggle, toggledBeforeFirstPush: toggledBeforeFirstPush,
    bounce1: bounce[0], bounce2: bounce[1], undos: undos, restarts: restarts,
    seconds: seconds, phase1Seconds: p1, phase2Seconds: p1 !== null && fin.phase === 2 ? seconds - p1 : null,
    meanPushWait: mean(pushWaits), meanFinishWait: mean(finishWaits),
    submitted: D.toDate(q.at), started: D.toDate(q.t0),
    total_s: q.t0 && q.at ? Math.max(0, Math.round((parseInt(q.at, 36) - parseInt(q.t0, 36)) / 1000)) : null
  };
}
var METHOD_TEXT = {
  sedgewick: 'pass 1 on the reversed graph, pass 2 on the original (Sedgewick)',
  mirror: 'pass 1 on the original graph, pass 2 on the reversed (mirror; also correct)',
  same: 'both passes on the same edge direction',
  mixed: 'edge direction changed in the middle of a pass',
  incomplete: 'not finished'
};

root.KS = { generate: generate, parseGraph: parseGraph, graphOf: graphOf, startOf: startOf, clampN: clampN, sccs: sccs, reach: reach,
  emptyState: emptyState, whyNot: whyNot, apply: apply, replay: replay, nextRoot: nextRoot,
  encodeOps: encodeOps, decodeOps: decodeOps, describe: describe,
  FIELDS: FIELDS, seal: seal, sealOk: sealOk, analyze: analyze, METHOD_TEXT: METHOD_TEXT,
  liveMoves: liveMoves, passOrients: passOrients, condensation: condensation,
  demoRun: demoRun, demoLink: demoLink, demoOk: demoOk };
})(typeof window !== 'undefined' ? window : global);
