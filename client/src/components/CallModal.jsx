import { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { useCall } from '../context/CallContext';
import { resolveMediaUrl } from '../api/client';

export default function CallModal() {
  const {
    callState,
    callType,
    peerUser,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    isScreenSharing,
    peerScreenSharing,
    iceStatus,
    callError,
    setCallError,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  const hasRemoteVideo = Boolean(remoteStream && remoteStream.getVideoTracks().length > 0);
  const hasLocalVideo = Boolean(localStream && localStream.getVideoTracks().length > 0);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
      localVideoRef.current.play?.().catch(() => {});
    }
  }, [localStream, callState, hasLocalVideo]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream && hasRemoteVideo) {
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.play?.().catch(() => {});
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
      remoteAudioRef.current.play?.().catch(() => {});
    }
  }, [remoteStream, callState, hasRemoteVideo]);

  if (callState === 'idle') {
    if (!callError) return null;
    return (
      <div className="fixed bottom-4 right-4 z-50 rounded-2xl border border-red-400/40 bg-[var(--bg-popup)] px-4 py-3 text-xs text-red-300 shadow-2xl flex items-center gap-3">
        <span>{callError}</span>
        <button onClick={() => setCallError('')} className="underline text-[var(--text-primary)]">
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      <div className="relative w-full max-w-3xl rounded-2xl border border-[var(--line-popup)] bg-[var(--bg-popup)] overflow-hidden shadow-2xl">
        <div className="relative aspect-video bg-[var(--bg-canvas)] flex items-center justify-center">
          {callState === 'active' && hasRemoteVideo ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-contain bg-black"
            />
          ) : (
            <div className="text-center space-y-2 p-6">
              <div className="mx-auto h-20 w-20 rounded-full bg-[var(--wash-blue)] flex items-center justify-center text-2xl font-bold text-slate-950 overflow-hidden">
                {peerUser?.avatarUrl ? (
                  <img src={resolveMediaUrl(peerUser.avatarUrl)} alt="" className="h-full w-full object-cover" />
                ) : (
                  (peerUser?.displayName || peerUser?.username || '?')[0].toUpperCase()
                )}
              </div>
              <p className="text-lg font-semibold text-[var(--text-primary)]">
                {peerUser?.displayName || peerUser?.username}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {callState === 'outgoing' && `Calling (${callType})...`}
                {callState === 'incoming' && `Incoming ${callType} call`}
                {callState === 'active' &&
                  (iceStatus === 'failed'
                    ? 'Connection blocked by NAT/firewall (needs TURN server)'
                    : iceStatus === 'connected' || iceStatus === 'completed'
                    ? 'Connected'
                    : 'Connecting media...')}
              </p>
            </div>
          )}

          {peerScreenSharing && (
            <span className="absolute top-4 left-4 rounded-full bg-[var(--wash-blue)]/20 border border-[var(--wash-blue)]/40 px-3 py-1 text-xs text-[var(--wash-blue)]">
              Peer is sharing screen
            </span>
          )}

          {isScreenSharing && (
            <span className="absolute top-4 right-4 rounded-full bg-[var(--butter)] text-[var(--butter-text)] px-3 py-1 text-xs font-semibold">
              You are sharing screen
            </span>
          )}

          {hasLocalVideo && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-4 right-4 w-32 sm:w-40 aspect-video rounded-xl border border-[var(--line-popup)] object-cover bg-black shadow-lg"
            />
          )}
        </div>

        <div className="flex items-center justify-center gap-3 sm:gap-4 p-4 sm:p-5 bg-[var(--bg-popup)] border-t border-[var(--line-card)]">
          {callState === 'incoming' ? (
            <>
              <button
                onClick={acceptCall}
                className="flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 transition"
              >
                <Phone className="h-4 w-4" /> Accept
              </button>
              <button
                onClick={rejectCall}
                className="flex items-center gap-2 rounded-full bg-red-500 px-6 py-3 text-sm font-semibold text-white hover:bg-red-400 transition"
              >
                <PhoneOff className="h-4 w-4" /> Decline
              </button>
            </>
          ) : (
            <>
              <button
                onClick={toggleMute}
                title={isMuted ? 'Unmute' : 'Mute'}
                className={`h-12 w-12 rounded-full flex items-center justify-center transition ${
                  isMuted
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:brightness-110'
                }`}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              {callType === 'video' && (
                <button
                  onClick={toggleCamera}
                  title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`h-12 w-12 rounded-full flex items-center justify-center transition ${
                    isCameraOff
                      ? 'bg-red-500/20 text-red-300'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:brightness-110'
                  }`}
                >
                  {isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </button>
              )}

              <button
                onClick={toggleScreenShare}
                title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
                className={`h-12 w-12 rounded-full flex items-center justify-center transition ${
                  isScreenSharing
                    ? 'bg-[var(--butter)] text-[var(--butter-text)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:brightness-110'
                }`}
              >
                <MonitorUp className="h-5 w-5" />
              </button>

              <button
                onClick={endCall}
                title="End call"
                className="h-12 w-12 rounded-full bg-red-500 flex items-center justify-center text-white hover:bg-red-400 transition"
              >
                <PhoneOff className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
