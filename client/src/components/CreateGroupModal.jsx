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
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--wash-blue)]" />
            <h3 className="text-sm font-semibold">New Disappearing Group</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-5 space-y-4">
          <div>
            <label className="text-[11px] text-[var(--text-secondary)] block mb-1">
              Group Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Weekend Crew"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full h-10 rounded-lg bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--wash-blue)]"
            />
          </div>

          <div>
            <label className="text-[11px] text-[var(--text-secondary)] block mb-1.5">
              Confirmed Connections ({selectedIds.length} selected)
            </label>
            <div className="max-h-52 overflow-y-auto space-y-1.5">
              {connections.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  No confirmed connections available yet.
                </p>
              ) : (
                connections.map((c) => {
                  const checked = selectedIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between rounded-lg border p-2.5 cursor-pointer transition ${
                        checked
                          ? 'border-[var(--wash-blue)] bg-[var(--bg-elevated)]'
                          : 'border-[var(--line-card)] bg-[var(--bg-card)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(c.id)}
                          className="accent-[var(--butter)]"
                        />
                        <span className={`text-xs font-medium ${getFontClass(c.usernameFont)}`}>
                          {c.displayName}
                        </span>
                        <VerifiedBadge isVerified={c.isVerified} />
                      </div>
                      <span className="text-[11px] text-[var(--text-secondary)]">@{c.username}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || selectedIds.length === 0}
            className="w-full h-10 rounded-lg bg-[var(--butter)] text-[var(--butter-text)] text-xs font-semibold hover:brightness-105 disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      </div>
    </div>
  );
}
