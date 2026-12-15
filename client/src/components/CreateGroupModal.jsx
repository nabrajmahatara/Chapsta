import { useState } from 'react';
import { Users, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { VerifiedBadge, getFontClass } from '../utils/themes';

export default function CreateGroupModal({ connections, onCreated, onClose }) {
  const [groupName, setGroupName] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  function toggleMember(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!groupName.trim() || selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      const data = await apiFetch('/messages/groups', {
        method: 'POST',
        body: JSON.stringify({ groupName: groupName.trim(), participantIds: selectedIds }),
      });
      onCreated(data.conversation);
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-fuchsia-400" />
            <h3 className="text-sm font-semibold">Create Disappearing Group Chat</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-5 space-y-4">
          <div>
            <label className="text-[11px] text-zinc-400 block mb-1">Group Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Squad Snaps 🔥"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs focus:outline-none focus:border-fuchsia-500"
            />
          </div>

          <div>
            <label className="text-[11px] text-zinc-400 block mb-1.5">
              Select Confirmed Connections ({selectedIds.length} selected)
            </label>
            <div className="max-h-52 overflow-y-auto space-y-1.5">
              {connections.length === 0 ? (
                <p className="text-xs text-zinc-500">No confirmed connections available.</p>
              ) : (
                connections.map((c) => {
                  const checked = selectedIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between rounded-xl border p-2.5 cursor-pointer transition ${
                        checked
                          ? 'border-fuchsia-500/50 bg-fuchsia-500/10'
                          : 'border-zinc-800 bg-zinc-950/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(c.id)}
                          className="accent-fuchsia-500"
                        />
                        <span className={`text-xs font-medium ${getFontClass(c.usernameFont)}`}>
                          {c.displayName}
                        </span>
                        <VerifiedBadge isVerified={c.isVerified} />
                      </div>
                      <span className="text-[11px] text-zinc-400">@{c.username}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || selectedIds.length === 0}
            className="w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-400 py-2.5 text-xs font-bold text-zinc-950 disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Create Group Chat'}
          </button>
        </form>
      </div>
    </div>
  );
}
