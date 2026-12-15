import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../server.js';

describe('Phase 1: Auth & User Profiles', () => {
  let app;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDB();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('registers, logs in, fetches /me, searches and updates profile', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice', email: 'alice@chapsta.app', password: 'password123', displayName: 'Alice' });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.username, 'alice');

    const reg2 = await request(app)
      .post('/api/auth/register')
      .send({ username: 'bob', email: 'bob@chapsta.app', password: 'password123', displayName: 'Bob' });
    assert.equal(reg2.status, 201);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'alice', password: 'password123' });
    assert.equal(login.status, 200);
    const token = login.body.token;

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, 'alice@chapsta.app');

    const search = await request(app)
      .get('/api/users/search?q=bo')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(search.status, 200);
    assert.equal(search.body.users.length, 1);
    assert.equal(search.body.users[0].username, 'bob');

    const updated = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ bio: 'Ephemeral vibes' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.user.bio, 'Ephemeral vibes');
  });

  it('enforces max 5 reset link resends and resets password cleanly', async () => {
    let lastToken = '';
    for (let i = 1; i <= 5; i += 1) {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ identifier: 'alice' });
      assert.equal(res.status, 200);
      assert.equal(res.body.remainingAttempts, 5 - i);
      lastToken = res.body.devResetToken;
    }

    const sixth = await request(app)
      .post('/api/auth/forgot-password')
      .send({ identifier: 'alice' });
    assert.equal(sixth.status, 429);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: lastToken, newPassword: 'newpassword123' });
    assert.equal(reset.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'alice', password: 'newpassword123' });
    assert.equal(loginNew.status, 200);
  });
});
