import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../server.js';

describe('Phase 4: Disappearing 24h Stories', () => {
  let app;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDB();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('hides stories from unconfirmed users and shows them after follow confirmation', async () => {
    const a = await request(app)
      .post('/api/auth/register')
      .send({ username: 'story_a', email: 'story_a@chapsta.app', password: 'password123' });
    const b = await request(app)
      .post('/api/auth/register')
      .send({ username: 'story_b', email: 'story_b@chapsta.app', password: 'password123' });

    const tokenA = a.body.token;
    const tokenB = b.body.token;
    const idA = a.body.user.id;

    // 1. Alice uploads a 1x1 PNG story
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const postRes = await request(app)
      .post('/api/stories')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('caption', '24h Snap!')
      .attach('media', tinyPng, { filename: 'snap.png', contentType: 'image/png' });
    assert.equal(postRes.status, 201);
    const storyId = postRes.body.story.id;

    // 2. Bob cannot see Alice's story yet
    const feedBefore = await request(app)
      .get('/api/stories/feed')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(feedBefore.body.stories.length, 0);

    // 3. Bob follows Alice & Alice accepts
    const f = await request(app)
      .post(`/api/follows/${idA}`)
      .set('Authorization', `Bearer ${tokenB}`);
    await request(app)
      .patch(`/api/follows/${f.body.follow._id}/accept`)
      .set('Authorization', `Bearer ${tokenA}`);

    // 4. Bob now sees Alice's story, views it, and reacts
    const feedAfter = await request(app)
      .get('/api/stories/feed')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(feedAfter.body.stories.length, 1);

    const viewRes = await request(app)
      .post(`/api/stories/${storyId}/view`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(viewRes.status, 200);
    assert.equal(viewRes.body.viewersCount, 1);

    const reactRes = await request(app)
      .post(`/api/stories/${storyId}/react`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ emoji: '❤️' });
    assert.equal(reactRes.status, 200);
    assert.equal(reactRes.body.story.reactions.length, 1);
  });
});
