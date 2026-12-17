import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'

const origin = process.env.WANDER_TEST_ORIGIN || 'http://localhost:18080'
const suffix = Date.now()
const trips = []
const ownerEmail = `mcp-owner-${suffix}@example.com`
const otherEmail = `mcp-guest-${suffix}@example.com`

async function send(path, { method = 'GET', token, body, form, expected = 200 } = {}) {
  const response = await fetch(origin + path, {
    method, redirect: 'manual',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(path === '/mcp' ? { Accept: 'application/json, text/event-stream' } : {}),
    },
    body: form ? new URLSearchParams(form) : body ? JSON.stringify(body) : undefined,
  })
  assert.equal(response.status, expected, `${method} ${path}`)
  const data = response.headers.get('content-type')?.includes('json') ? await response.json() : null
  return { response, data: data?.success === true ? data.data : data }
}

async function register(email) {
  return (await send('/api/auth/register', {
    method: 'POST', body: { email, password: randomBytes(16).toString('hex'), nickname: 'MCP test' },
  })).data.token
}

async function makeTrip(token, title, mode) {
  const { data } = await send('/api/trips', { method: 'POST', token, body: {
    title, destination: 'Seoul', startDate: '2027-01-01', endDate: '2027-01-02', status: 'PLANNING', budget: 10, mode,
  } })
  trips.push(data.id)
  assert.equal(data.mode, mode)
  return data.id
}

let id = 0
function rpc(method, params, token, expected = 200) {
  return send('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: ++id, method, params }, token, expected })
}
function call(name, args, token, expected) { return rpc('tools/call', { name, arguments: args }, token, expected) }

async function authorize(tripId, jwt) {
  const code_verifier = randomBytes(32).toString('base64url')
  const code_challenge = createHash('sha256').update(code_verifier).digest('base64url')
  const fields = {
    client_id: process.env.WANDER_TEST_CLIENT_ID || 'https://chatgpt.com/oauth/client.json',
    redirect_uri: 'https://chatgpt.com/connector_platform_oauth_redirect',
    response_type: 'code', resource: origin + '/mcp', scope: 'trip:read plan:read trip:comment',
    code_challenge, code_challenge_method: 'S256', state: 'abc&=+123',
  }
  const { response } = await send('/oauth/mcp/authorize?' + new URLSearchParams(fields), { expected: 302 })
  assert.equal(new URL(response.headers.get('location')).searchParams.get('state'), fields.state)
  await send('/api/mcp/authorize', { method: 'POST', token: guest, body: { ...fields, tripId }, expected: 404 })
  await send('/api/mcp/authorize', { method: 'POST', token: jwt, body: { ...fields, tripId: friend }, expected: 400 })
  const { data } = await send('/api/mcp/authorize', { method: 'POST', token: jwt, body: { ...fields, tripId } })
  const callback = new URL(data)
  assert.equal(callback.searchParams.get('iss'), origin)
  assert.equal(callback.searchParams.get('state'), fields.state)
  const form = { grant_type: 'authorization_code', client_id: fields.client_id, resource: fields.resource,
    redirect_uri: fields.redirect_uri, code: callback.searchParams.get('code'), code_verifier }
  await send('/oauth/mcp/token', { method: 'POST', form: { ...form, code_verifier: 'A'.repeat(43) }, expected: 400 })
  const tokens = (await send('/oauth/mcp/token', { method: 'POST', form })).data
  await send('/oauth/mcp/token', { method: 'POST', form, expected: 400 })
  return tokens
}

const jwt = await register(ownerEmail)
const guest = await register(otherEmail)
let friend
try {
  friend = await makeTrip(jwt, 'Friends', 'FRIEND')
  const ai = await makeTrip(jwt, 'AI Seoul', 'AI')
  const other = await makeTrip(jwt, 'Other AI', 'AI')
  await send(`/api/trips/${friend}/mcp-connection`, { token: jwt, expected: 400 })
  await send(`/api/trips/${ai}/comments/members`, { method: 'POST', token: jwt, body: { email: otherEmail }, expected: 400 })
  await send(`/api/trips/${ai}`, { method: 'PATCH', token: jwt, body: { mode: 'FRIEND' }, expected: 400 })
  await send(`/api/trips/${ai}/mcp-connection`, { method: 'PUT', token: jwt,
    body: { displayName: '小机测试', avatarUrl: 'https://example.com/avatar.png' } })
  const resource = (await send('/.well-known/oauth-protected-resource/mcp')).data
  assert.equal(resource.resource, origin + '/mcp')
  const initialized = await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } })
  assert.equal(initialized.data.result.protocolVersion, '2025-11-25')
  await send('/mcp', { method: 'POST', body: { jsonrpc: '2.0', method: 'notifications/initialized' }, expected: 202 })
  const tools = (await rpc('tools/list', {})).data.result.tools
  assert.deepEqual(tools.map(tool => tool.name), ['get_trip', 'get_trip_plan', 'add_trip_comment'])
  assert.ok(tools.every(tool => !Object.hasOwn(tool.inputSchema.properties, 'tripId')))
  const unauth = await call('get_trip', {}, null, 401)
  assert.match(unauth.response.headers.get('www-authenticate'), /resource_metadata/)
  assert.deepEqual(unauth.data.result._meta['mcp/www_authenticate'], [unauth.response.headers.get('www-authenticate')])
  const grant = await authorize(ai, jwt)
  let token = grant.access_token
  assert.equal((await call('get_trip', {}, token)).data.result.structuredContent.title, 'AI Seoul')
  assert.deepEqual(Object.keys((await call('get_trip', {}, token)).data.result.structuredContent).sort(),
    ['country', 'destination', 'endDate', 'notes', 'preparationProgress', 'startDate', 'status', 'title', 'totalBudget'])
  assert.equal((await call('get_trip', { tripId: other }, token)).data.result.isError, true)
  await send('/api/trips', { token, expected: 401 })
  const plan = (await call('get_trip_plan', {}, token)).data.result.structuredContent
  assert.equal(typeof plan.version, 'number')
  const anchor = plan.days[1].commentAnchor
  const otherGrant = await authorize(other, jwt)
  const otherPlan = (await call('get_trip_plan', {}, otherGrant.access_token)).data.result.structuredContent
  assert.equal((await call('add_trip_comment', { content: 'bad', anchor: otherPlan.days[1].commentAnchor }, token)).data.result.isError, true)
  assert.equal((await call('add_trip_comment', { content: 'bad', anchor, authorType: 'USER' }, token)).data.result.isError, true)
  const result = (await call('add_trip_comment', { content: '第二天玩得开心 ♡', anchor }, token)).data.result
  const thread = (await send(`/api/trips/${ai}/comments`, { token: jwt })).data
  const note = thread.items.find(item => item.id === result.structuredContent.commentId)
  assert.equal(note.targetId, 'day-2')
  assert.equal(note.authorType, 'AI')
  assert.equal(note.authorId, null)
  assert.equal(note.authorName, '小机测试')
  assert.equal(note.avatarUrl, 'https://example.com/avatar.png')
  const refreshForm = { grant_type: 'refresh_token', client_id: process.env.WANDER_TEST_CLIENT_ID || 'https://chatgpt.com/oauth/client.json',
    resource: origin + '/mcp', refresh_token: grant.refresh_token }
  const refreshed = (await send('/oauth/mcp/token', { method: 'POST', form: refreshForm })).data
  await send('/oauth/mcp/token', { method: 'POST', form: refreshForm, expected: 400 })
  await call('get_trip', {}, token, 401)
  token = refreshed.access_token
  await call('get_trip', {}, token)
  await send(`/api/trips/${ai}/mcp-connection`, { method: 'DELETE', token: jwt })
  await call('get_trip', {}, token, 401)
  await send(`/api/trips/${other}`, { method: 'DELETE', token: jwt })
  trips.splice(trips.indexOf(other), 1)
  await call('get_trip', {}, otherGrant.access_token, 401)
  console.log('MCP protocol, OAuth, isolated grant, AI comment, revoke and cascade smoke checks passed.')
} finally {
  for (const trip of trips) await send(`/api/trips/${trip}`, { method: 'DELETE', token: jwt })
  console.log('Test trips removed. Test account emails:', ownerEmail, otherEmail)
}
