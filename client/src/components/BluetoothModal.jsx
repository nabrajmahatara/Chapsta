import { useRef, useState } from 'react';
import { Bluetooth, Send, WifiOff, X } from 'lucide-react';
import { connectBluetoothChat, isWebBluetoothSupported } from '../utils/bluetoothChat';

export default function BluetoothModal({ onClose }) {
  const [connectedName, setConnectedName] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const sessionRef = useRef(null);

  async function handleConnect() {
    setError('');
    setConnecting(true);
    try {
      const session = await connectBluetoothChat(
        (incoming) => {
          setMessages((prev) => [
            ...prev,
            { id: Date.now() + Math.random(), from: 'peer', text: incoming, time: new Date() },
          ]);
        },
        () => {
          setConnectedName('');
          sessionRef.current = null;
        }
      );
      sessionRef.current = session;
      setConnectedName(session.deviceName);
    } catch (err) {
      setError(
        err.message ||
          'Could not connect. Make sure Bluetooth is on and the nearby device exposes BLE UART.'
      );
    } finally {
      setConnecting(false);
    }
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!text.trim() || !sessionRef.current) return;
    const msg = text.trim();
    setText('');
    try {
      await sessionRef.current.send(msg);
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + Math.random(), from: 'me', text: msg, time: new Date() },
      ]);
    } catch (err) {
      setError(err.message || 'Failed to send over Bluetooth');
    }
  }

  function handleClose() {
    sessionRef.current?.disconnect();
    onClose();
  }

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] text-[var(--text-primary)] overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--line-card)]">
          <div className="flex items-center gap-2">
            <Bluetooth className="h-4 w-4 text-[var(--wash-blue)]" />
            <h3 className="text-sm font-semibold">Offline Bluetooth Chat (BLE)</h3>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          <div className="rounded-xl border border-[var(--line-card)] bg-[var(--bg-card)] p-3 text-xs text-[var(--text-secondary)] space-y-1">
            <p className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
              <WifiOff className="h-3.5 w-3.5 text-[var(--butter)]" />
              Works without internet via Web Bluetooth (BLE UART)
            </p>
            <p className="text-[11px]">
              Requires Chrome/Edge/Android and a nearby BLE GATT UART peer/bridge (browsers act as
              BLE clients and cannot advertise as peripherals themselves).
            </p>
          </div>

          {!isWebBluetoothSupported() ? (
            <div className="rounded-xl bg-red-500/15 border border-red-400/30 p-3 text-xs text-red-300">
              Web Bluetooth is not available in this browser. Open Chapsta in Chrome or Edge.
            </div>
          ) : !connectedName ? (
            <button
              onClick={handleConnect}
              disabled={connecting}
              className="w-full h-11 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] text-xs font-bold hover:brightness-105 transition disabled:opacity-50"
            >
              {connecting ? 'Scanning nearby Bluetooth...' : 'Pair Nearby Bluetooth Device'}
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-300">
              <span>Connected to {connectedName}</span>
              <button
                onClick={() => sessionRef.current?.disconnect()}
                className="underline text-[11px]"
              >
                Disconnect
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/30 p-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="space-y-2 min-h-36 max-h-60 overflow-y-auto rounded-xl bg-[var(--bg-canvas)] border border-[var(--line-card)] p-3">
            {messages.length === 0 ? (
              <p className="text-center text-[11px] text-[var(--text-secondary)] mt-10">
                No offline Bluetooth messages yet.
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.from === 'me' ? 'items-end' : 'items-start'}`}
                >
                  <span
                    className={`rounded-xl px-3 py-1.5 text-xs ${
                      m.from === 'me'
                        ? 'bg-[var(--butter)] text-[var(--butter-text)] font-medium'
                        : 'bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--line-card)]'
                    }`}
                  >
                    {m.text}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {connectedName && (
          <form
            onSubmit={handleSend}
            className="p-3 border-t border-[var(--line-card)] flex items-center gap-2"
          >
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Send offline Bluetooth message..."
              className="flex-1 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--line-card)] px-3 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="h-10 px-3.5 rounded-xl bg-[var(--butter)] text-[var(--butter-text)] font-semibold"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
