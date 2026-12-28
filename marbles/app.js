import * as E from './engine.js'
import { ball, defs, led } from './art.js'
import { LANGS, detect } from './i18n.js'
import { play } from './sound.js'

const $ = id => document.getElementById(id)
const KEY = 'marble-lines-v1'
const LEVELS = Object.keys(E.LEVELS)
let lang, T // current language code and its words
const sw = (() => { try { return navigator.serviceWorker } catch { /* sandboxed page */ } })()
const wait = ms => new Promise(r => setTimeout(r, ms))
const fmt = n => new Intl.NumberFormat(T.locale, { useGrouping: 'always' }).format(n)
const seed = () => (Math.random() * 2 ** 32) | 0

// ---- saved data -------------------------------------------------------
const validGame = g => g && E.LEVELS[g.level] && Array.isArray(g.board) && g.board.length === E.CELLS &&
  g.board.every(v => Number.isInteger(v) && v >= 0 && v <= 8) && g.next?.length === 3 &&
  [g.score, g.credits, g.rng].every(Number.isFinite) && (g.over || g.board.some(Boolean))

function load() {
  let d = {}
  try { d = JSON.parse(localStorage.getItem(KEY)) || {} } catch { /* unreadable: start fresh */ }
  const scores = {}
  for (const l of LEVELS) scores[l] = Array.isArray(d.scores?.[l]) ? d.scores[l].filter(s => Number.isFinite(s?.score)) : []
  return { game: validGame(d.game) ? d.game : null, undo: validGame(d.undo) ? d.undo : null, scores, sound: d.sound !== false, lang: Object.hasOwn(LANGS, d.lang) ? d.lang : null, seen: !!d.seen, hinted: !!d.hinted }
}
const data = load()
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* storage full or blocked: still playable */ } }

// ---- drawing ----------------------------------------------------------
$('defs').innerHTML = defs
const cells = Array.from({ length: E.CELLS }, (_, i) => {
  const b = document.createElement('button')
  b.className = 'cell'
  b.onclick = () => tap(i)
  $('board').append(b)
  return b
})
let shown = [], selected = -1, reach = null, busy = false
const sound = n => data.sound && play(n)

function drawBoard(board) {
  board.forEach((v, i) => {
    cells[i].className = 'cell'
    if (shown[i] === v) return
    cells[i].innerHTML = ball(v)
    cells[i].setAttribute('aria-label', T.cell(Math.floor(i / 9) + 1, i % 9 + 1, T.balls[v]))
  })
  shown = [...board]
}
const bestOf = l => Math.max(0, ...data.scores[l].map(s => s.score))

function drawStatus() {
  const g = data.game, best = bestOf(g.level)
  $('score').innerHTML = led(g.score, 6)
  $('best').innerHTML = led(Math.max(best, g.score), 6)
  $('best').className = 'led' + (g.score >= best && g.score ? '' : ' behind')
  $('credits').innerHTML = led(g.credits, 2)
  $('level').textContent = T.levels[g.level]
  $('next').innerHTML = E.LEVELS[g.level].preview ? g.next.map(ball).join('') : T.hidden
  $('next').setAttribute('aria-label', E.LEVELS[g.level].preview ? g.next.map(v => T.balls[v]).join(', ') : T.hidden)
  const tight = !g.over && g.board.filter(v => !v).length <= 9
  for (const [id, cost] of [['shuffle', E.SHUFFLE_COST], ['remove', E.REMOVE_COST]]) {
    const ok = !g.over && g.credits >= cost
    $(id).disabled = !ok
    $(id).className = 'key' + (ok ? ' ready' : '') + (ok && tight && id === 'remove' ? ' urge' : '')
  }
  $('undo').disabled = !data.undo
}

function select(i) {
  selected = i
  reach = i < 0 ? null : E.reachable(data.game.board, i)
  cells.forEach((c, k) => { c.className = 'cell' + (k === i ? ' sel' : reach?.has(k) ? ' go' : '') })
}
function floatText(text, at) {
  const r = at.map(i => cells[i].getBoundingClientRect()), el = document.createElement('div')
  el.className = 'float'; el.textContent = text
  const mid = k => r.reduce((t, q) => t + q[k], 0) / r.length + r[0].width / 2
  el.style.left = Math.min(innerWidth - 70, Math.max(70, mid('left'))) + 'px'; el.style.top = mid('top') + 'px'
  document.body.append(el); setTimeout(() => el.remove(), 1000)
}
const mark = (list, cls) => list.forEach(i => cells[i].classList.add(cls))

const SHOW = {
  async move({ path, board }) {
    const v = shown[path[0]], step = Math.min(45, 360 / path.length)
    for (let k = 1; k < path.length; k++) {
      cells[path[k - 1]].innerHTML = ''; cells[path[k - 1]].className = 'cell trail'
      cells[path[k]].innerHTML = ball(v)
      if (k % 2) sound('step')
      await wait(step)
    }
    shown[path[0]] = -1; shown[path.at(-1)] = -1 // force redraw of both ends
    path.forEach(i => { shown[i] = -1 })
    drawBoard(board)
  },
  async clear({ cells: hit, points, board }) {
    mark(hit, 'out'); sound(points > 500 ? 'bonus' : 'clear'); floatText('+' + fmt(points), hit)
    $('live').textContent = T.points(fmt(points))
    await wait(330); drawBoard(board)
  },
  async spawn({ cells: at, board }) { drawBoard(board); mark(at, 'in'); sound('spawn'); await wait(240) },
  async empty({ points }) { sound('bonus'); floatText(T.cleared(fmt(points)), [40]); await wait(900) },
  async shuffle({ board }) { sound('shuffle'); drawBoard(board); mark(board.flatMap((v, i) => (v ? [i] : [])), 'in'); await wait(320) },
  async remove({ cells: hit, board }) { mark(hit, 'out'); sound('remove'); await wait(330); drawBoard(board) },
  async over() { sound('over'); await wait(500) },
}

// The language chosen in the menu wins; otherwise follow the phone.
function setLang() {
  lang = data.lang || detect(); T = LANGS[lang]
  document.documentElement.lang = lang
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t] })
  $('board').setAttribute('aria-label', T.board)
  $('shuffle').querySelector('small').textContent = T.cost(E.SHUFFLE_COST)
  $('remove').querySelector('small').textContent = T.cost(E.REMOVE_COST)
  if (data.game) { shown = []; drawBoard(data.game.board); drawStatus() }
}

// ---- actions ----------------------------------------------------------
async function act(result) {
  if (!result) return false
  busy = true
  select(-1)
  const before = data.game
  data.game = result.state
  data.undo = result.state.over ? null : before
  if (result.state.over) record(result.state)
  save() // before animating, so closing the app mid-move loses nothing
  try { for (const e of result.events) await SHOW[e.t](e) } finally {
    drawBoard(data.game.board); drawStatus(); busy = false
  }
  if (result.state.over) gameOver(result.events.at(-1).bonus)
  return true
}
function record({ level, score }) {
  if (!score) return
  const list = data.scores[level]
  list.push({ score, date: Date.now() })
  list.sort((a, b) => b.score - a.score); list.splice(5)
}
function tap(i) {
  if (busy || data.game.over) return
  const v = data.game.board[i]
  if (v) { sound('pick'); return select(i === selected ? -1 : i) }
  if (selected < 0) return
  if (reach.has(i)) return act(E.move(data.game, selected, i))
  sound('no'); cells[selected].classList.remove('no'); cells[i].classList.add('no')
  setTimeout(() => cells[i].classList.remove('no'), 260)
}
function start(level) {
  if (data.game && !data.game.over) record(data.game) // an abandoned game still counts
  data.game = E.newGame(level, seed()); data.undo = null
  save(); select(-1); drawBoard(data.game.board); drawStatus()
}
$('shuffle').onclick = () => busy || act(E.shuffle(data.game))
$('remove').onclick = () => busy || act(E.remove(data.game))
$('undo').onclick = () => {
  if (busy || !data.undo) return
  data.game = data.undo; data.undo = null
  save(); select(-1); drawBoard(data.game.board); drawStatus(); sound('pick')
}

// ---- dialogs ----------------------------------------------------------
const dlg = $('dlg')
function dialog(html, actions) {
  dlg.innerHTML = html + actions.map(([t], i) => `<button class="key" data-i="${i}"><b>${t}</b></button>`).join('')
  dlg.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => { dlg.close(); actions[b.dataset.i][1]?.() } })
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
}
dlg.addEventListener('click', e => { if (e.target === dlg && !data.game.over) dlg.close() })

function gameOver(bonus) {
  const { score, level } = data.game, top = score > 0 && data.scores[level][0]?.score === score
  dialog(`<h2>${top ? T.newBest : T.full}</h2><p class="big">${fmt(score)}</p>${bonus ? `<p>${T.bonus(fmt(bonus))}</p>` : ''}`,
    [[T.playAgain, () => start(level)], [T.bestScores, scores], [T.changeLevel, levels]])
}
const back = () => (data.game.over ? gameOver(0) : menu())
function menu() {
  const other = Object.keys(LANGS).find(l => l !== lang)
  dialog(`<h2>${T.menu}</h2>`, [
    [T.keepPlaying], [T.newGame, () => confirmNew(data.game.level)], [T.changeLevel, levels], [T.bestScores, scores], [T.howTo, help],
    [T.sound(data.sound), () => { data.sound = !data.sound; save(); sound('pick'); menu() }],
    [LANGS[other].name, () => { data.lang = other; save(); setLang(); menu() }],
  ])
  const p = document.createElement('p')
  p.style.cssText = 'margin:14px 0 0;font-size:14px;text-align:center'; p.id = 'offline'
  p.textContent = sw?.controller ? T.offline : T.online
  dlg.append(p)
}
function confirmNew(level) {
  if (!data.undo && !data.game.score) return start(level)
  dialog(`<h2>${T.startTitle(T.levels[level])}</h2><p>${T.startText(fmt(data.game.score))}</p>`,
    [[T.startNew, () => start(level)], [T.keepPlaying]])
}
function levels() {
  const go = l => () => (data.game.over ? start(l) : confirmNew(l))
  dialog(`<h2>${T.changeLevel}</h2><p>${T.levelText}</p>`,
    [...LEVELS.map(l => [T.levels[l], go(l)]), [T.back, back]])
}
function scores() {
  const rows = [0, 1, 2, 3, 4].map(i => `<tr><td>${i + 1}</td>${LEVELS.map(l => `<td>${data.scores[l][i] ? fmt(data.scores[l][i].score) : '-'}</td>`).join('')}</tr>`).join('')
  dialog(`<h2>${T.bestScores}</h2><table><tr><th></th>${LEVELS.map(l => `<th>${T.short[l] || T.levels[l]}</th>`).join('')}</tr>${rows}</table>`, [[T.back, back]])
}
function help() {
  const h = T.help
  dialog(`<h2>${T.howTo}</h2><p>${h.goal}</p><ul>${h.rules.map(r => `<li>${r}</li>`).join('')}</ul>
<div class="row">${ball(7)}<span>${h.rainbow}</span></div><div class="row">${ball(8)}<span>${h.eight}</span></div>
<p>${h.credits}</p><p>${h.scoring}</p>`, [[data.seen ? T.back : T.play, data.seen ? back : null]])
  data.seen = true; save()
}
$('menu').onclick = () => busy || menu()

// ---- start-up ---------------------------------------------------------
setLang()
if (!data.game) start('beginner')

const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
if (data.game.over) gameOver(0)
else if (iOS && !installed && !data.hinted) {
  data.hinted = true; save()
  dialog(`<h2>${T.installTitle}</h2>${T.install}`, [[T.playHere, () => data.seen || help()]])
} else if (!data.seen) help()

navigator.storage?.persist?.()?.catch(() => {})
if (sw) {
  sw.addEventListener('controllerchange', () => { const p = $('offline'); if (p) p.textContent = T.offline })
  sw.register('sw.js').catch(() => {})
}
