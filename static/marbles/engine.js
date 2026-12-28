// Rules only: no DOM, no clock, no Math.random. Every action takes a state and
// returns { state, events } (or null if not allowed), leaving the input untouched.
export const N = 9, CELLS = N * N, RAINBOW = 7, EIGHT = 8
export const SHUFFLE_COST = 2, REMOVE_COST = 5, REMOVE_COUNT = 5
export const EMPTY_BONUS = 25000, CREDIT_BONUS = 50
export const LEVELS = { // chance of each new ball being special
  beginner: { rainbow: 0.10, eight: 0.03, preview: true },
  intermediate: { rainbow: 0.06, eight: 0.04, preview: true },
  expert: { rainbow: 0.03, eight: 0.05, preview: false },
}

// mulberry32; its position lives in the state so undo replays the same luck
function rnd(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (s, n) => Math.floor(rnd(s) * n)
const empties = b => b.flatMap((v, i) => (v ? [] : [i]))

function ball(s) {
  const { rainbow, eight } = LEVELS[s.level], r = rnd(s)
  return r < rainbow ? RAINBOW : r < rainbow + eight ? EIGHT : 1 + pick(s, 6)
}
const three = s => [ball(s), ball(s), ball(s)]
const copy = s => ({ ...s, board: [...s.board], next: [...s.next] })

export const points = n => 500 * 2 ** Math.min(n - 5, 4)

export function newGame(level, seed) {
  const s = { level, board: [], next: [], score: 0, credits: 0, over: false, rng: seed | 0 }
  do {
    s.board = Array(CELLS).fill(0)
    for (let i = 0; i < 6; i++) { const e = empties(s.board); s.board[e[pick(s, e.length)]] = 1 + pick(s, 6) }
  } while (findGroups(s.board).length)
  s.next = three(s)
  return s
}

// Breadth-first flood; maps each reachable empty cell to the cell before it.
export function reachable(board, from) {
  const prev = new Map(), queue = [from]
  for (const c of queue) {
    const x = c % N
    for (const d of [x > 0 && c - 1, x < N - 1 && c + 1, c >= N && c - N, c < CELLS - N && c + N]) {
      if (d === false || d === from || board[d] || prev.has(d)) continue
      prev.set(d, c); queue.push(d)
    }
  }
  return prev
}

// One group per colour holding every cell in a line of 5+ (rainbows match anything).
export function findGroups(board) {
  const groups = []
  let wildOnly = null
  for (let colour = 1; colour <= 6; colour++) {
    const hit = new Set()
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      for (let c = 0; c < CELLS; c++) {
        const run = []
        for (let x = c % N, y = Math.floor(c / N); x >= 0 && x < N && y < N; x += dx, y += dy) {
          const v = board[y * N + x]
          if (v !== colour && v !== RAINBOW) break
          run.push(y * N + x)
        }
        if (run.length >= 5) run.forEach(i => hit.add(i))
      }
    }
    if (!hit.size) continue
    if ([...hit].some(i => board[i] === colour)) groups.push([...hit])
    else wildOnly = [...hit]
  }
  return groups.length || !wildOnly ? groups : [wildOnly]
}

function clear(s, events) {
  const groups = findGroups(s.board)
  if (!groups.length) return false
  const gained = groups.reduce((t, g) => t + points(g.length), 0)
  const cells = [...new Set(groups.flat())]
  cells.forEach(i => { s.board[i] = 0 })
  s.score += gained
  s.credits += groups.length
  events.push({ t: 'clear', cells, points: gained, board: [...s.board] })
  clear(s, events) // a pure-rainbow line can be left behind by a coloured one
  if (!s.board.some(Boolean) && !events.some(e => e.t === 'empty')) {
    s.score += EMPTY_BONUS
    events.push({ t: 'empty', points: EMPTY_BONUS })
  }
  return true
}

function spawn(s, events) {
  const cells = []
  for (const b of s.next) {
    const e = empties(s.board)
    if (!e.length) break
    const c = e[pick(s, e.length)]
    s.board[c] = b; cells.push(c)
  }
  s.next = three(s)
  events.push({ t: 'spawn', cells, board: [...s.board] })
  clear(s, events)
}

function finish(s, events) {
  if (!s.board.some(Boolean)) spawn(s, events) // never leave nothing to move
  if (s.board.every(Boolean)) {
    const bonus = s.credits * CREDIT_BONUS
    s.score += bonus; s.credits = 0; s.over = true
    events.push({ t: 'over', bonus })
  }
  return { state: s, events }
}

export function move(state, from, to) {
  if (state.over || !state.board[from] || state.board[to]) return null
  const prev = reachable(state.board, from)
  if (!prev.has(to)) return null
  const path = [to]
  while (path[0] !== from) path.unshift(prev.get(path[0]))
  const s = copy(state)
  s.board[to] = s.board[from]; s.board[from] = 0
  const events = [{ t: 'move', path, board: [...s.board] }]
  if (!clear(s, events)) spawn(s, events)
  return finish(s, events)
}

export function shuffle(state) {
  if (state.over || state.credits < SHUFFLE_COST) return null
  const s = copy(state)
  s.credits -= SHUFFLE_COST
  for (let i = CELLS - 1; i > 0; i--) { const j = pick(s, i + 1); [s.board[i], s.board[j]] = [s.board[j], s.board[i]] }
  const events = [{ t: 'shuffle', board: [...s.board] }]
  clear(s, events)
  return finish(s, events)
}

export function remove(state) {
  if (state.over || state.credits < REMOVE_COST) return null
  const s = copy(state), cells = []
  s.credits -= REMOVE_COST
  for (let i = 0; i < REMOVE_COUNT; i++) {
    const balls = s.board.flatMap((v, c) => (v ? [c] : []))
    if (!balls.length) break
    const c = balls[pick(s, balls.length)]
    s.board[c] = 0; cells.push(c)
  }
  return finish(s, [{ t: 'remove', cells, board: [...s.board] }])
}
