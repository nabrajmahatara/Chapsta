import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../server.js';
import User from '../models/User.js';
import { signToken } from '../middleware/authMiddleware.js';

describe('New Features: Admin Verify, Bomb Effects, Themes, Block/Mute/Archive, Groups', () => {
  let app;

  before(async () => {
    process.env.USE_MEMORY_DB = 'true';
    await connectDB();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
  });

  it('supports admin-only verify & bomb, fonts/themes/cover, block/mute/archive, and group chats', async () => {
    // 1. Admin is created in code/script; normal register is always 'user'
    const adminDoc = await User.create({
      username: 'owner_admin',
      email: 'owner@chapsta.app',
      passwordHash: await bcrypt.hash('password123', 10),
      role: 'admin',
      isVerified: true,
    });
    const adminReg = {
      body: { token: signToken(adminDoc._id), user: adminDoc.toSafeJSON() },
    };
    const userReg = await request(app)
      .post('/api/auth/register')
      .send({ username: 'regular_user', email: 'reg@chapsta.app', password: 'password123' });

    const adminToken = adminReg.body.token;
    const userToken = userReg.body.token;
    const userId = userReg.body.user.id;
    const adminId = adminReg.body.user.id;

    assert.equal(adminReg.body.user.role, 'admin');
    assert.equal(userReg.body.user.role, 'user');
    assert.equal(userReg.body.user.isVerified, false);

    // 2. Non-admin cannot verify or bomb
    const forbiddenVerify = await request(app)
      .patch(`/api/admin/users/${userId}/verify`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ isVerified: true });
    assert.equal(forbiddenVerify.status, 403);

    // 3. Admin verifies regular user and sends bomb effect
    const verifyRes = await request(app)
      .patch(`/api/admin/users/${userId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isVerified: true });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.user.isVerified, true);

    const bombRes = await request(app)
      .post('/api/admin/effect')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetUserId: userId, effect: 'bomb' });
    assert.equal(bombRes.status, 200);
    assert.equal(bombRes.body.payload.effect, 'bomb');

    // 4. Profile font, appTheme, coverText & GIF cover upload
    const tinyGif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
    const profRes = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${userToken}`)
      .field('usernameFont', 'cyber')
      .field('appTheme', 'neon')
      .field('coverText', 'Hello Chapsta!')
      .attach('cover', tinyGif, { filename: 'banner.gif', contentType: 'image/gif' });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.user.usernameFont, 'cyber');
    assert.equal(profRes.body.user.appTheme, 'neon');
    assert.equal(profRes.body.user.coverText, 'Hello Chapsta!');
    assert.ok(profRes.body.user.coverUrl.startsWith('data:image/gif;base64,'));

    // 5. Follow & confirm, then create group chat, change theme, mute & archive
    const f = await request(app)
      .post(`/api/follows/${adminId}`)
      .set('Authorization', `Bearer ${userToken}`);
    await request(app)
      .patch(`/api/follows/${f.body.follow._id}/accept`)
      .set('Authorization', `Bearer ${adminToken}`);

    const grpRes = await request(app)
      .post('/api/messages/groups')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ groupName: 'VIP Squad', participantIds: [userId] });
    assert.equal(grpRes.status, 201);
    const groupId = grpRes.body.conversation.id;

    const themeRes = await request(app)
      .patch(`/api/messages/conversations/${groupId}/theme`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ theme: 'cyber' });
    assert.equal(themeRes.body.theme, 'cyber');

    const muteRes = await request(app)
      .patch(`/api/messages/conversations/${groupId}/mute`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(muteRes.body.isMuted, true);

    const archRes = await request(app)
      .patch(`/api/messages/conversations/${groupId}/archive`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(archRes.body.isArchived, true);

    // 6. Blocking prevents 1-on-1 chat
    await request(app)
      .post(`/api/users/${userId}/block`)
      .set('Authorization', `Bearer ${adminToken}`);

    const blockedChat = await request(app)
      .post('/api/messages/conversations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ peerId: adminId });
    assert.equal(blockedChat.status, 403);
  });
});
