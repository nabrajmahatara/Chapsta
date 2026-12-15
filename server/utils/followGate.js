import Follow from '../models/Follow.js';
import User from '../models/User.js';

/**
 * Returns true if neither user has blocked the other AND they have at least
 * one confirmed (accepted) follow relationship in either direction.
 */
export async function canInteract(userIdA, userIdB) {
  if (!userIdA || !userIdB) return false;
  if (userIdA.toString() === userIdB.toString()) return true;

  const [userA, userB] = await Promise.all([
    User.findById(userIdA).select('blockedUsers').lean(),
    User.findById(userIdB).select('blockedUsers').lean(),
  ]);

  if (!userA || !userB) return false;
  const aBlockedB = (userA.blockedUsers || []).some((id) => id.toString() === userIdB.toString());
  const bBlockedA = (userB.blockedUsers || []).some((id) => id.toString() === userIdA.toString());
  if (aBlockedB || bBlockedA) return false;

  const accepted = await Follow.findOne({
    status: 'accepted',
    $or: [
      { follower: userIdA, following: userIdB },
      { follower: userIdB, following: userIdA },
    ],
  }).lean();

  return Boolean(accepted);
}

/**
 * Returns unique string IDs of all users with whom userId has an accepted
 * follow relationship (for chat contacts, calls, and stories feed).
 */
export async function getAcceptedConnectionIds(userId) {
  const rows = await Follow.find({
    status: 'accepted',
    $or: [{ follower: userId }, { following: userId }],
  }).lean();

  const ids = new Set();
  const selfId = userId.toString();
  for (const row of rows) {
    const f1 = row.follower.toString();
    const f2 = row.following.toString();
    if (f1 !== selfId) ids.add(f1);
    if (f2 !== selfId) ids.add(f2);
  }
  return Array.from(ids);
}
