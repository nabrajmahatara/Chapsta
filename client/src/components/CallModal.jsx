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
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState]);

  if (callState === 'idle') return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <div className="relative w-full max-w-3xl rounded-3xl border border-zinc-800 bg-zinc-900 overflow-hidden shadow-2xl">
        <div className="relative aspect-video bg-zinc-950 flex items-center justify-center">
          {callState === 'active' && remoteStream ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-center space-y-2">
              <div className="mx-auto h-20 w-20 rounded-full bg-gradient-to-tr from-fuchsia-500 to-cyan-400 flex items-center justify-center text-2xl font-bold text-zinc-950">
                {(peerUser?.displayName || peerUser?.username || '?')[0].toUpperCase()}
              </div>
              <p className="text-lg font-semibold">{peerUser?.displayName || peerUser?.username}</p>
              <p className="text-xs text-zinc-400">
                {callState === 'outgoing' && `Calling (${callType})...`}
                {callState === 'incoming' && `Incoming ${callType} call`}
                {callState === 'active' && 'Connected'}
              </p>
            </div>
          )}

          {peerScreenSharing && (
            <span className="absolute top-4 left-4 rounded-full bg-cyan-500/20 border border-cyan-400/40 px-3 py-1 text-xs text-cyan-200">
              Screen sharing
            </span>
          )}

          {localStream && callType === 'video' && (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="absolute bottom-4 right-4 w-36 aspect-video rounded-xl border border-zinc-700 object-cover bg-zinc-900 shadow-lg"
            />
          )}
        </div>

        <div className="flex items-center justify-center gap-4 p-5 bg-zinc-900/95 border-t border-zinc-800">
          {callState === 'incoming' ? (
            <>
              <button
                onClick={acceptCall}
                className="flex items-center gap-2 rounded-full bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 transition"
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
                className={`rounded-full p-3.5 transition ${
                  isMuted ? 'bg-red-500/20 text-red-300' : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                }`}
              >
                {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              {callType === 'video' && (
                <button
                  onClick={toggleCamera}
                  title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`rounded-full p-3.5 transition ${
                    isCameraOff
                      ? 'bg-red-500/20 text-red-300'
                      : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                  }`}
                >
                  {isCameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </button>
              )}

              <button
                onClick={toggleScreenShare}
                title={isScreenSharing ? 'Stop sharing' : 'Share screen'}
                className={`rounded-full p-3.5 transition ${
                  isScreenSharing
                    ? 'bg-cyan-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700'
                }`}
              >
                <MonitorUp className="h-5 w-5" />
              </button>

              <button
                onClick={endCall}
                title="End call"
                className="rounded-full bg-red-500 p-3.5 text-white hover:bg-red-400 transition"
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
