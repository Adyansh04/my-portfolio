// The Worker's rules, checked without Cloudflare or Gemini: `npm run assistant:test`.
// Gemini and the site are stood in for by a fake fetch that records what the Worker sends.
import assert from 'node:assert/strict'
import worker from './src/index.js'

const SITE = 'https://adyanshgupta.github.io'
const env = { MODELS: 'test-model', GEMINI_API_KEY: 'test-key', ALLOWED_ORIGINS: SITE, KNOWLEDGE_URL: 'https://site.test/assistant.txt' }
const turn = (role, text) => ({ role, parts: [{ text }] })
const ask = (contents, origin = SITE, extra = {}) =>
  worker.fetch(new Request('https://worker.test/', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents }) }), { ...env, ...extra })

let sent = []
let siteCopy = null // what the published site serves as assistant.txt; null = not there
let down = [] // Gemini models that are failing: { model: status }
globalThis.fetch = async (url, init) => {
  if (String(url).includes('assistant.txt')) return siteCopy ? new Response(siteCopy) : new Response('not found', { status: 404 })
  sent.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) })
  const model = /models\/(.+):generateContent/.exec(url)[1]
  if (model in down) return down[model] ? new Response('{"error":{"message":"overloaded"}}', { status: down[model] }) : new Response(JSON.stringify({ candidates: [] }))
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'an answer' }] } }] }))
}

// a browser on another site is refused, and gets no CORS header to read the refusal with
let r = await ask([turn('user', 'hi')], 'https://elsewhere.example')
assert.equal(r.status, 403)
assert.equal(r.headers.get('Access-Control-Allow-Origin'), null)
assert.equal(sent.length, 0)

// the portfolio is answered, in Gemini's shape, and the key travels in a header
r = await ask([turn('model', 'Hi! I am the assistant.'), turn('user', 'What is Grove-G1?')])
assert.equal(r.status, 200)
assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE)
assert.equal((await r.json()).candidates[0].content.parts[0].text, 'an answer')
assert.match(sent[0].url, /models\/test-model:generateContent$/)
assert.equal(sent[0].body.contents.length, 1)
assert.equal(sent[0].headers['x-goog-api-key'], 'test-key')
// the greeting is dropped, the question is kept
assert.deepEqual(sent[0].body.contents, [turn('user', 'What is Grove-G1?')])
// with no copy on the site, the bundled knowledge is what the model is given
const system = sent[0].body.systemInstruction.parts[0].text
assert.match(system, /^You are the assistant on Adyansh Gupta's portfolio/)
for (const known of ['Grove-G1', 'SightHound', 'canopy', 'NervROS', 'RWTH Aachen']) assert.ok(system.includes(known), `knowledge lacks ${known}`)

// a site under development on this machine may ask too
assert.equal((await ask([turn('user', 'hi')], 'http://localhost:3000')).status, 200)

// long chats are cut to the last turns, long messages to a bounded length
sent = []
await ask([...Array.from({ length: 40 }, (_, i) => turn(i % 2 ? 'model' : 'user', `turn ${i}`)), turn('user', 'x'.repeat(5000))])
assert.ok(sent[0].body.contents.length <= 12)
assert.equal(sent[0].body.contents[0].role, 'user')
assert.equal(sent[0].body.contents.at(-1).parts[0].text.length, 2000)

// nothing to answer is a 400, not a call to the model
sent = []
for (const bad of [undefined, 'text', [], [turn('model', 'only the assistant spoke')], [turn('user', '   ')]]) assert.equal((await ask(bad)).status, 400)
assert.equal(sent.length, 0)

// the rate limit answers 429 before the model is asked
assert.equal((await ask([turn('user', 'hi')], SITE, { PER_VISITOR: { limit: async () => ({ success: false }) } })).status, 429)
assert.equal(sent.length, 0)

// the day's budget: counted in KV, per visitor and for everyone, and told to the visitor as an answer
const kv = new Map()
const LIMITS = { get: async (key) => kv.get(key) ?? null, put: async (key, value) => void kv.set(key, value) }
const from = (ip, extra) => worker.fetch(new Request('https://worker.test/', { method: 'POST', headers: { Origin: SITE, 'CF-Connecting-IP': ip, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [turn('user', 'hi')] }) }), { ...env, LIMITS, DAILY_LIMIT: '5', VISITOR_DAILY_LIMIT: '2', ...extra })
const text = async (reply) => (await reply.json()).candidates[0].content.parts[0].text
sent = []
assert.equal(await text(await from('1.1.1.1')), 'an answer')
assert.equal(await text(await from('1.1.1.1')), 'an answer')
r = await from('1.1.1.1') // the third from one visitor
assert.equal(r.status, 200)
assert.match(await text(r), /from one visitor in a day.*gupta\.adyansh@gmail\.com/)
assert.equal(sent.length, 2)
for (const ip of ['2.2.2.2', '3.3.3.3', '4.4.4.4']) assert.equal(await text(await from(ip)), 'an answer')
assert.match(await text(await from('5.5.5.5')), /as many questions as I can for today/) // the sixth of the day
assert.equal(sent.length, 5)
assert.ok([...kv.keys()].every((key) => !/\d+\.\d+\.\d+\.\d+/.test(key)), 'an address was stored')
// a counter that fails does not stop the assistant
const complain = console.error
console.error = () => {}
assert.equal(await text(await from('9.9.9.9', { LIMITS: { get: async () => { throw new Error('KV is down') } } })), 'an answer')
console.error = complain

// the chain: a model that fails, or answers nothing, hands over to the next; Workers AI models included
const asked = []
const AI = { run: async (model, input) => (asked.push({ model, input }), model.includes('broken') ? Promise.reject(new Error('5028: deprecated')) : model.includes('oss') ? { choices: [{ message: { content: 'from an open model' } }] } : { response: 'from another open model' }) }
const chain = (MODELS) => ask([turn('model', 'Hi!'), turn('user', 'What is canopy?')], SITE, { MODELS, AI })
down = { 'gemini-a': 503, 'gemini-b': 0 } // one overloaded, one answering with nothing
sent = []
r = await chain('gemini-a, gemini-b, gemini-c, @cf/x/oss')
assert.equal(await text(r), 'an answer')
assert.equal((await chain('gemini-a,gemini-c').then((x) => x.json())).modelVersion, 'gemini-c')
assert.deepEqual(sent.slice(0, 3).map((s) => /models\/(.+):/.exec(s.url)[1]), ['gemini-a', 'gemini-b', 'gemini-c'])
r = await chain('gemini-a,@cf/x/broken,@cf/x/oss')
assert.equal(await text(r), 'from an open model')
assert.deepEqual(asked.at(-1).input.messages.map((m) => m.role), ['system', 'user'])
assert.match(asked.at(-1).input.messages[0].content, /Grove-G1/)
assert.equal(await text(await chain('gemini-a,@cf/x/mistral')), 'from another open model')
// and when none answers, an error the site retries on, saying what was tried
console.error = () => {}
r = await chain('gemini-a,@cf/x/broken')
console.error = complain
assert.equal(r.status, 503)
assert.deepEqual((await r.json()).tried.map((line) => line.split(':')[0]), ['gemini-a', '@cf/x/broken'])
down = {}

// preflight
r = await worker.fetch(new Request('https://worker.test/', { method: 'OPTIONS', headers: { Origin: SITE } }), env)
assert.equal(r.status, 204)
assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE)
assert.equal((await worker.fetch(new Request('https://worker.test/'), env)).status, 405)

// once the site publishes its own copy, that is what the model is given (looked for every ten minutes)
const realNow = Date.now
Date.now = () => realNow() + 11 * 60 * 1000
siteCopy = '# Adyansh Gupta: the facts on his portfolio\n\n' + 'A newer project called Zephyr. '.repeat(100)
sent = []
await ask([turn('user', 'What is new?')])
assert.ok(sent[0].body.systemInstruction.parts[0].text.includes('Zephyr'))
// and a page that is not ours is ignored
Date.now = () => realNow() + 22 * 60 * 1000
siteCopy = '<html>'.repeat(1000)
sent = []
await ask([turn('user', 'Still there?')])
assert.ok(sent[0].body.systemInstruction.parts[0].text.includes('Zephyr'))
Date.now = realNow

console.log('✓ assistant worker: origin, limits, history, knowledge and the reply shape hold')
