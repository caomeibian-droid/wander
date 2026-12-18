import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'

const origin = process.env.WANDER_TEST_ORIGIN || 'http://localhost:18080'
const suffix = Date.now()
const trips = []
const memories = []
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
  trips.push({ id:data.id, token })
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
  if (tripId) await send('/api/mcp/authorize', { method: 'POST', token: guest, body: { ...fields, tripId }, expected: 404 })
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
let friend, publicPost
const resultOf = async (name, args, token) => (await call(name, args, token)).data.result
async function tool(name, args, token) {
  const result = await resultOf(name, args, token)
  assert.equal(result.isError, undefined, result.content?.[0]?.text)
  return result.structuredContent
}
async function memory(token, title) {
  const { data } = await send('/api/memories', { method:'POST', token, body:{
    title, destination:'Seoul', startDate:'2027-01-01',endDate:'2027-01-02',photoCount:0,
    reflection:'notes',story:'story',favoriteCaption:'',coverImageUrl:'https://example.com/private-cover.jpg',
  } })
  memories.push({ id:data.id, token })
  return data.id
}

try {
  friend=await makeTrip(jwt,'Friend','FRIEND')
  const ai=await makeTrip(jwt,'AI Seoul','AI')
  const other=await makeTrip(jwt,'Other AI','AI')
  const foreign=await makeTrip(guest,'Guest AI','AI')
  await send(`/api/trips/${friend}/mcp-connection`,{token:jwt,expected:400})
  await send(`/api/trips/${ai}/comments/members`,{method:'POST',token:jwt,body:{email:otherEmail},expected:400})
  await send(`/api/trips/${ai}`,{method:'PATCH',token:jwt,body:{mode:'FRIEND'},expected:400})
  await send('/api/mcp/connection',{method:'PUT',token:jwt,body:{displayName:'小机测试',avatarUrl:'https://example.com/avatar.png'}})
  assert.equal((await send('/.well-known/oauth-protected-resource/mcp')).data.resource,origin+'/mcp')
  assert.equal((await rpc('initialize',{protocolVersion:'2025-11-25'})).data.result.protocolVersion,'2025-11-25')
  await send('/mcp',{method:'POST',body:{jsonrpc:'2.0',method:'notifications/initialized'},expected:202})
  const descriptors=(await rpc('tools/list',{})).data.result.tools
  assert.equal(descriptors.length,17)
  assert.ok(descriptors.every(tool=>!Object.hasOwn(tool.inputSchema.properties,'userId')))
  assert.deepEqual(Object.keys(descriptors.find(tool=>tool.name==='add_memory_note').inputSchema.properties).sort(),['requestId','text'])
  assert.ok(!descriptors.some(tool=>tool.name.includes('publish')))
  const unauth=await call('get_trip',{},null,401)
  assert.deepEqual(unauth.data.result._meta['mcp/www_authenticate'],[unauth.response.headers.get('www-authenticate')])

  // Phase 1 client can still read without a Trip ID and leave a Day comment.
  const legacy=(await authorize(ai,jwt)).access_token
  assert.equal((await tool('get_trip',{},legacy)).title,'AI Seoul')
  const first=await tool('get_trip_plan',{},legacy)
  await call('list_ai_trips',{},legacy,403)
  assert.equal((await resultOf('get_trip',{tripId:other},legacy)).isError,true)
  const note=await tool('add_trip_comment',{content:'第二天玩得开心 ♡',anchor:first.days[1].commentAnchor},legacy)
  const thread=(await send(`/api/trips/${ai}/comments`,{token:jwt})).data
  assert.ok(thread.items.some(item=>item.id===note.commentId && item.authorType==='AI' && item.authorName==='小机测试' && item.targetId==='day-2'))

  const grant=await authorize(undefined,jwt)
  let token=grant.access_token
  await call('get_trip',{},legacy,401)
  assert.deepEqual((await tool('list_ai_trips',{},token)).trips.map(trip=>trip.tripId).sort(),[ai,other].sort())
  const newTrip=await makeTrip(jwt,'New AI','AI')
  assert.equal((await tool('get_trip',{tripId:newTrip},token)).title,'New AI')
  assert.equal((await tool('get_trip',{tripId:other},token)).title,'Other AI')
  for (const tripId of [friend,foreign])
    assert.equal((await resultOf('get_trip',{tripId},token)).isError,true)
  await send('/api/trips',{token,expected:401})

  const day=first.days[1]
  let version=first.version
  const mutate=async (name,args)=>{
    const updated=await tool(name,{...args,tripId:ai,expectedVersion:version},token)
    assert.equal(updated.version,++version)
    return updated
  }
  await mutate('add_trip_day',{title:'Day 3'})
  await mutate('update_trip_day',{dayId:day.id,title:'Night',notes:'Northern lights'})
  const item=await mutate('add_itinerary_item',{dayId:day.id,text:'追极光'})
  await mutate('update_itinerary_item',{dayId:day.id,itemId:item.itemId,text:'晚上追极光',done:true})
  const checked=await mutate('add_checklist_item',{title:'保暖衣物'})
  await mutate('update_checklist_item',{itemId:checked.itemId,done:true})
  await mutate('update_trip_budget',{category:'住宿',amount:1200})
  const latest=await tool('get_trip_plan',{tripId:ai},token)
  assert.equal(latest.days[1].itinerary.at(-1).done,true)
  assert.equal(latest.checklist.at(-1).done,true)
  assert.equal(latest.budget.find(item=>item.category==='住宿').amount,1200)
  const stale=await resultOf('delete_itinerary_item',{tripId:ai,expectedVersion:version-1,dayId:day.id,itemId:item.itemId},token)
  assert.equal(stale.structuredContent.code,'conflict')
  await mutate('delete_itinerary_item',{dayId:day.id,itemId:item.itemId})
  await mutate('delete_checklist_item',{itemId:checked.itemId})
  const otherPlan=await tool('get_trip_plan',{tripId:other},token)
  assert.equal((await resultOf('add_trip_comment',{tripId:ai,content:'bad',anchor:otherPlan.days[1].commentAnchor},token)).isError,true)

  const ownedMemory=await memory(jwt,'Linked Memory')
  const foreignMemory=await memory(guest,'Guest Memory')
  assert.equal((await resultOf('get_trip_memory',{tripId:ai},token)).isError,true)
  await send(`/api/trips/${ai}/linked-memory`,{method:'PUT',token:jwt,body:{memoryId:foreignMemory},expected:404})
  await send(`/api/trips/${ai}/linked-memory`,{method:'PUT',token:jwt,body:{memoryId:ownedMemory}})
  const linked=await tool('get_trip_memory',{tripId:ai},token)
  assert.equal(linked.title,'Linked Memory')
  assert.ok(!JSON.stringify(linked).includes('private-cover'))
  const keepsakes=await tool('add_memory_keepsake',{tripId:ai,expectedVersion:linked.keepsakesVersion,text:'难忘的一天'},token)
  assert.deepEqual(keepsakes.items,['难忘的一天'])
  const requestId=linked.noteRequestPrefix+'same-note'
  assert.equal((await resultOf('add_memory_note',{text:'bad',requestId,x:0},token)).isError,true)
  const retryNote=()=>tool('add_memory_note',{requestId,text:'留一句'},token)
  const [collageNote,retry]=await Promise.all([retryNote(),retryNote()])
  assert.deepEqual(retry,collageNote)
  assert.equal((await tool('get_trip_memory',{tripId:ai},token)).collageText.length,1)
  assert.equal((await resultOf('add_memory_note',{requestId:foreign+':bad',text:'bad'},token)).isError,true)

  const draft=await tool('create_community_post_draft',{tripId:ai,title:'Private smoke draft '+suffix,
    body:'旅行正文',poll:{title:'投票',options:['山','海']}},token)
  const drafts=(await send('/api/community/drafts',{token:jwt})).data
  assert.equal(drafts[0].id,draft.draftId)
  assert.equal(drafts[0].aiName,'小机测试')
  assert.deepEqual((await send('/api/community/drafts',{token:guest})).data,[])
  await send('/api/community/drafts',{expected:401})
  assert.equal((await send('/api/community/posts?keyword='+encodeURIComponent(drafts[0].document.title))).data.items.length,0)
  await send(`/api/community/drafts/${draft.draftId}/publish`,{method:'POST',token,body:drafts[0].document,expected:401})
  await send(`/api/community/drafts/${draft.draftId}/publish`,{method:'POST',token:guest,body:drafts[0].document,expected:404})
  publicPost=(await send(`/api/community/drafts/${draft.draftId}/publish`,{method:'POST',token:jwt,body:drafts[0].document})).data.id
  assert.equal((await send('/api/community/posts/'+publicPost)).data.title,drafts[0].document.title)
  assert.deepEqual((await send('/api/community/drafts',{token:jwt})).data,[])

  const refreshForm={grant_type:'refresh_token',client_id:'https://chatgpt.com/oauth/client.json',resource:origin+'/mcp',refresh_token:grant.refresh_token}
  const refreshed=(await send('/oauth/mcp/token',{method:'POST',form:refreshForm})).data
  await call('get_trip',{tripId:ai},token,401)
  token=refreshed.access_token
  await send('/api/mcp/connection',{method:'DELETE',token:jwt})
  for (const descriptor of descriptors) await call(descriptor.name,{},token,401)
  await send('/oauth/mcp/token',{method:'POST',form:{...refreshForm,refresh_token:refreshed.refresh_token},expected:400})
  console.log('Phase 1 and Phase 2 MCP integration passed (OAuth, scope, versions, Memory, draft and revoke).')
} finally {
  if (publicPost) await send('/api/community/posts/'+publicPost,{method:'DELETE',token:jwt})
  for (const memory of memories) await send('/api/memories/'+memory.id,{method:'DELETE',token:memory.token})
  for (const trip of trips) await send('/api/trips/'+trip.id,{method:'DELETE',token:trip.token})
}