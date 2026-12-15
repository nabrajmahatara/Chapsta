import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../server.js';
import { canInteract } from '../utils/followGate.js';

describe('Phase 2: Instagram-style Follow & Confirm Gate', () => {
  let app;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDB();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('requires follow confirmation before interaction is allowed', async () => {
    const aliceReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice_f', email: 'alice_f@chapsta.app', password: 'password123' });
    const bobReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'bob_f', email: 'bob_f@chapsta.app', password: 'password123' });

    const aliceToken = aliceReg.body.token;
    const bobToken = bobReg.body.token;
    const aliceId = aliceReg.body.user.id;
    const bobId = bobReg.body.user.id;

    // 1. Alice sends follow request to Bob (private by default)
    const followRes = await request(app)
      .post(`/api/follows/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(followRes.status, 201);
    assert.equal(followRes.body.status, 'pending');
    const followId = followRes.body.follow._id;

    // 2. Interaction gate must still block while pending
    assert.equal(await canInteract(aliceId, bobId), false);

    // 3. Bob sees incoming request and confirms it
    const reqList = await request(app)
      .get('/api/follows/requests')
      .set('Authorization', `Bearer ${bobToken}`);
    assert.equal(reqList.status, 200);
    assert.equal(reqList.body.requests.length, 1);

    const acceptRes = await request(app)
      .patch(`/api/follows/${followId}/accept`)
      .set('Authorization', `Bearer ${bobToken}`);
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.body.status, 'accepted');

    // 4. Interaction gate now allows chat/calls/snaps
    assert.equal(await canInteract(aliceId, bobId), true);

    const conns = await request(app)
      .get('/api/follows/connections')
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(conns.status, 200);
    assert.equal(conns.body.connections.length, 1);
    assert.equal(conns.body.connections[0].username, 'bob_f');

    // 5. Privacy: empty search returns [], and hideFollowLists hides list from others
    const emptySearch = await request(app)
      .get('/api/users/search?q=')
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(emptySearch.body.users.length, 0);

    await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ hideFollowLists: true });

    const stats = await request(app)
      .get(`/api/follows/stats/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(stats.body.followersCount, 1);

    const hiddenList = await request(app)
      .get(`/api/follows/list/${bobId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    assert.equal(hiddenList.body.hidden, true);
    assert.equal(hiddenList.body.followers.length, 0);
  });
});
