/**
 * The portfolio's AI assistant. Takes the chat from the site, adds what it knows about Adyansh,
 * asks a model, and hands the answer back in the shape of a Gemini response (the site reads
 * candidates[0].content.parts[0].text). The models are a chain: when one fails, is over its quota
 * or takes too long, the next is asked, and only if none answers does the visitor see an error.
 *
 * What it knows is not written here. It is generated from the site's content/ folder by
 * scripts/assistant-knowledge.mjs and read from the published site, so the assistant learns about
 * a new project when the site is deployed. The copy bundled below is for when the site cannot be
 * reached, or has not published one yet.
 */
import BAKED, { contact } from './knowledge.js'
import RULES from './rules.js'

/** the first line of the generated knowledge: a fetched copy without it is not ours */
const HEADER = '# Adyansh Gupta: the facts on his portfolio'
const MAX_TURNS = 12
const MAX_CHARS = 2000
const REFRESH_MS = 10 * 60 * 1000
/** How long a model may take before the next is asked. Gemini's small models answer in a second or
 *  two, so a slow one is a stuck one; the open models on Workers AI need four or five. */
const patienceFor = (model) => (model.startsWith('@cf/') ? 15_000 : 6_000)

/** per isolate: the site's copy of the knowledge, looked for again at most every ten minutes */
const known = { at: 0, text: BAKED }

async function knowledge(url) {
  if (url && Date.now() - known.at > REFRESH_MS) {
    known.at = Date.now() // set before the attempt, so a site that is down is not asked on every question
    try {
      const reply = await fetch(url, { signal: AbortSignal.timeout(2000) })
      const text = reply.ok ? await reply.text() : ''
      if (text.startsWith(HEADER) && text.length > 2000 && text.length < 200_000) known.text = text
    } catch {
      // keep what we have
    }
  }
  return known.text
}

/** The last turns of the chat with nothing in them but a role and a bounded text, ending on a question. */
function clean(contents) {
  if (!Array.isArray(contents)) return null
  const turns = contents
    .slice(-MAX_TURNS)
    .map((turn) => ({ role: turn?.role === 'model' ? 'model' : 'user', parts: [{ text: String(turn?.parts?.[0]?.text ?? '').slice(0, MAX_CHARS) }] }))
    .filter((turn) => turn.parts[0].text.trim())
  // the site's greeting comes first and is the assistant's; a chat has to open with the visitor
  while (turns[0]?.role === 'model') turns.shift()
  return turns.length && turns.at(-1).role === 'user' ? turns : null
}

/**
 * The day's budget, counted in KV: so many questions from everyone together, and so many from one
 * visitor (kept under a hash of the address, never the address). Returns who is over, or null
 * after counting this question in.
 * ponytail: read, then write, so questions arriving in the same instant can slip past the cap by
 * a few; a Durable Object counter if it ever has to be exact.
 */
async function overBudget(env, visitor) {
  if (!env.LIMITS) return null
  const day = new Date().toISOString().slice(0, 10)
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day} ${visitor}`))
  const who = [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')
  const keys = [`${day} everyone`, `${day} ${who}`]
  const [everyone, one] = (await Promise.all(keys.map((key) => env.LIMITS.get(key)))).map((n) => Number(n) || 0)
  if (everyone >= Number(env.DAILY_LIMIT)) return 'everyone'
  if (one >= Number(env.VISITOR_DAILY_LIMIT)) return 'visitor'
  const twoDays = { expirationTtl: 2 * 24 * 60 * 60 }
  await Promise.all([env.LIMITS.put(keys[0], String(everyone + 1), twoDays), env.LIMITS.put(keys[1], String(one + 1), twoDays)])
  return null
}

/** An answer in the shape the site reads, whoever gave it: a model, or the Worker itself at a cap. */
const say = (text, headers, model) => json({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }], modelVersion: model }, 200, headers)

/**
 * One model's answer as text. An id starting with @cf/ runs on Cloudflare's own Workers AI, which
 * needs no key; anything else is a Gemini model. Throws when the model gives no answer.
 */
async function ask(model, system, contents, env) {
  if (model.startsWith('@cf/')) {
    const messages = [{ role: 'system', content: system }, ...contents.map((turn) => ({ role: turn.role === 'model' ? 'assistant' : 'user', content: turn.parts[0].text }))]
    const out = await env.AI.run(model, { messages, max_tokens: 1024, temperature: 0.4 })
    // the older models answer { response }, the OpenAI-style ones { choices: [{ message: { content } }] }
    return out?.response ?? out?.choices?.[0]?.message?.content ?? ''
  }
  const reply = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    signal: AbortSignal.timeout(patienceFor(model)),
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { maxOutputTokens: 1024, temperature: 0.4 } }),
  })
  if (!reply.ok) throw new Error(`HTTP ${reply.status} ${(await reply.text()).replace(/\s+/g, ' ').slice(0, 160)}`)
  return ((await reply.json()).candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join('')
}

/** The answer, unless it takes longer than the model is given. */
function inTime(answer, ms) {
  let timer
  const tooLong = new Promise((_, fail) => (timer = setTimeout(() => fail(new Error('took too long')), ms)))
  return Promise.race([answer, tooLong]).finally(() => clearTimeout(timer))
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

export default {
  async fetch(request, env) {
    // Only the portfolio (and a site under development on this machine) may use the assistant from
    // a browser. This is not a lock, a script can claim any origin; the limits below are the cap.
    const origin = request.headers.get('Origin') ?? ''
    const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } })
    }
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
    if (!allowed) return json({ error: 'This assistant only answers on its own site.' }, 403, cors)

    try {
      const visitor = request.headers.get('CF-Connecting-IP') ?? 'unknown'
      if (env.PER_VISITOR && !(await env.PER_VISITOR.limit({ key: visitor })).success) {
        return json({ error: 'Too many questions at once. Try again in a minute.' }, 429, cors)
      }

      const contents = clean((await request.json().catch(() => null))?.contents)
      if (!contents) return json({ error: 'Expected { contents: [{ role, parts: [{ text }] }] } ending with a user turn.' }, 400, cors)

      // a counter that cannot be read must not take the assistant down with it
      const over = await overBudget(env, visitor).catch((error) => (console.error('limits', error), null))
      if (over === 'visitor') return say(`That is as many questions as I can take from one visitor in a day. Adyansh will gladly answer the rest himself: ${contact}.`, cors)
      if (over === 'everyone') return say(`I have answered as many questions as I can for today. Adyansh will gladly answer yours himself: ${contact}.`, cors)

      const system = `${RULES}\n\n${await knowledge(env.KNOWLEDGE_URL)}`
      const failed = []
      for (const model of env.MODELS.split(',').map((id) => id.trim())) {
        try {
          const text = String((await inTime(ask(model, system, contents, env), patienceFor(model))) ?? '').trim()
          if (text) return say(text, cors, model)
          failed.push(`${model}: an empty answer`)
        } catch (error) {
          failed.push(`${model}: ${String(error?.message ?? error).slice(0, 200)}`)
        }
      }
      console.error('no model answered', failed)
      // 503 is one of the answers the site tries again on
      return json({ error: 'No model is answering right now.', tried: failed.map((line) => line.slice(0, 80)) }, 503, cors)
    } catch (error) {
      console.error(error)
      return json({ error: 'Something went wrong.' }, 500, cors)
    }
  },
}
