import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../server.js';
import Message from '../models/Message.js';
import { compactAndCompressText, decompressText } from '../utils/textCompact.js';

describe('Phase 3: Ephemeral Chat, TTL & Emoji Reactions', () => {
  let app;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDB();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('blocks unconfirmed chat, allows confirmed chat, toggles reactions, and expires viewed messages', async () => {
    const a = await request(app)
      .post('/api/auth/register')
      .send({ username: 'chat_a', email: 'chat_a@chapsta.app', password: 'password123' });
    const b = await request(app)
      .post('/api/auth/register')
      .send({ username: 'chat_b', email: 'chat_b@chapsta.app', password: 'password123' });

    const tokenA = a.body.token;
    const tokenB = b.body.token;
    const idB = b.body.user.id;

    // 1. Blocked before follow confirmation
    const blocked = await request(app)
      .post('/api/messages/conversations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ peerId: idB });
    assert.equal(blocked.status, 403);

    // 2. Follow + Confirm
    const f = await request(app)
      .post(`/api/follows/${idB}`)
      .set('Authorization', `Bearer ${tokenA}`);
    await request(app)
      .patch(`/api/follows/${f.body.follow._id}/accept`)
      .set('Authorization', `Bearer ${tokenB}`);

    // 3. Open conversation
    const convRes = await request(app)
      .post('/api/messages/conversations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ peerId: idB });
    assert.equal(convRes.status, 200);
    const convId = convRes.body.conversation.id;

    // 3b. Set shared disappearingMode on conversation -> applies to both users
    const modeRes = await request(app)
      .patch(`/api/messages/conversations/${convId}/mode`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ disappearingMode: 'after_view' });
    assert.equal(modeRes.status, 200);
    assert.equal(modeRes.body.disappearingMode, 'after_view');

    // 4. Send disappearing (after_view) message & verify ZERO DB storage
    const longText = 'Chapsta ephemeral chat text! '.repeat(20);
    const compacted = compactAndCompressText(longText);
    assert.ok(compacted.startsWith('gz:'));
    assert.ok(compacted.length < longText.length * 0.4);
    assert.equal(decompressText(compacted), longText.trim());

    const msgRes = await request(app)
      .post(`/api/messages/${convId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ content: longText, disappearingMode: 'after_view' });
    assert.equal(msgRes.status, 201);
    assert.equal(await Message.countDocuments(), 0);
    const msgId = msgRes.body.message.id;

    // 5. Emoji reaction add & toggle off
    const react1 = await request(app)
      .post(`/api/messages/${msgId}/react`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ emoji: '🔥' });
    assert.equal(react1.status, 200);
    assert.equal(react1.body.message.reactions.length, 1);

    const react2 = await request(app)
      .post(`/api/messages/${msgId}/react`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ emoji: '🔥' });
    assert.equal(react2.body.message.reactions.length, 0);

    // 5b. Pin & unpin message, and test sender-only delete
    const pinRes = await request(app)
      .patch(`/api/messages/${msgId}/pin`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(pinRes.status, 200);
    assert.equal(pinRes.body.message.isPinned, true);

    const forbiddenDel = await request(app)
      .delete(`/api/messages/${msgId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenDel.status, 403);

    // 6. Recipient views after_view message -> vanishes
    const viewRes = await request(app)
      .post(`/api/messages/${msgId}/view`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ immediate: true });
    assert.equal(viewRes.status, 200);
    assert.equal(viewRes.body.expired, true);

    const listAfter = await request(app)
      .get(`/api/messages/${convId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(listAfter.body.messages.length, 0);
  });
});
