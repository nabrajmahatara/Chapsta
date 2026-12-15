import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client';
import { hasPermissionConsent } from '../utils/permissions';
import { useSocket } from './SocketContext';
import PermissionModal from '../components/PermissionModal';

const CallContext = createContext(null);

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(import.meta.env.VITE_TURN_URL
      ? [
          {
            urls: import.meta.env.VITE_TURN_URL,
            username: import.meta.env.VITE_TURN_USERNAME || '',
            credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
          },
        ]
      : []),
  ],
};

export function CallProvider({ children }) {
  const { socket } = useSocket();
  const [callState, setCallState] = useState('idle'); // idle | outgoing | incoming | active
  const [callType, setCallType] = useState('video'); // voice | video
  const [peerUser, setPeerUser] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [peerScreenSharing, setPeerScreenSharing] = useState(false);
  const [callError, setCallError] = useState('');
  const [iceStatus, setIceStatus] = useState('new');
  const [pendingCallPerm, setPendingCallPerm] = useState(null); // { targetUser, type }

  const callStateRef = useRef('idle');
  const pcRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerIdRef = useRef(null);

  function updateCallState(next) {
    callStateRef.current = next;
    setCallState(next);
  }

  function cleanupCall() {
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    peerIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setPeerUser(null);
    updateCallState('idle');
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    setPeerScreenSharing(false);
    setIceStatus('new');
  }

  async function createPeerConnection(targetUserId) {
    let iceConfig = ICE_SERVERS;
    try {
      const data = await apiFetch('/calls/ice-servers');
      if (data?.iceServers?.length) {
        iceConfig = { iceServers: data.iceServers };
      }
    } catch {
      // fall back to static ICE_SERVERS
    }

    const pc = new RTCPeerConnection(iceConfig);
    const remote = new MediaStream();
    remoteStreamRef.current = remote;
    setRemoteStream(remote);

    pc.ontrack = (event) => {
      const target = remoteStreamRef.current || new MediaStream();
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!target.getTracks().some((t) => t.id === track.id)) {
            target.addTrack(track);
          }
        });
      } else if (event.track && !target.getTracks().some((t) => t.id === event.track.id)) {
        target.addTrack(event.track);
      }
      remoteStreamRef.current = target;
      setRemoteStream(new MediaStream(target.getTracks()));
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('call:ice-candidate', {
          to: targetUserId,
          candidate: event.candidate,
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      setIceStatus(pc.iceConnectionState);
    };

    pcRef.current = pc;
    return pc;
  }

  async function acquireMedia(type) {
    setCallError('');
    let stream;
    if (type === 'video') {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      } catch {
        // Fallback to audio-only if device has no webcam or camera is busy
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
    } else {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    localStreamRef.current = stream;
    setLocalStream(stream);
    setIsCameraOff(stream.getVideoTracks().length === 0);
    return stream;
  }

  async function startCall(targetUser, type = 'video') {
    if (!socket || callStateRef.current !== 'idle') return;
    const permKey = type === 'video' ? 'video_call' : 'voice_call';
    if (!hasPermissionConsent(permKey)) {
      setPendingCallPerm({ targetUser, type, permKey });
      return;
    }
    await executeStartCall(targetUser, type);
  }

  async function executeStartCall(targetUser, type = 'video') {
    if (!socket || callStateRef.current !== 'idle') return;
    try {
      setPeerUser(targetUser);
      peerIdRef.current = targetUser.id;
      setCallType(type);
      updateCallState('outgoing');

      const stream = await acquireMedia(type);
      const pc = await createPeerConnection(targetUser.id);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('call:offer', {
        to: targetUser.id,
        offer,
        callType: type,
      });
    } catch (err) {
      setCallError(err.message || 'Microphone/camera permission denied');
      cleanupCall();
    }
  }

  async function acceptCall() {
    if (!socket || !pendingOfferRef.current || !peerUser) return;
    try {
      const stream = await acquireMedia(callType);
      const pc = await createPeerConnection(peerUser.id);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
      for (const candidate of pendingCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
      pendingCandidatesRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('call:answer', { to: peerUser.id, answer });
      updateCallState('active');
    } catch (err) {
      setCallError(err.message || 'Could not access microphone/camera');
      rejectCall();
    }
  }

  function rejectCall() {
    if (socket && peerIdRef.current) {
      socket.emit('call:reject', { to: peerIdRef.current, reason: 'declined' });
    }
    cleanupCall();
  }

  function endCall() {
    if (socket && peerIdRef.current) {
      socket.emit('call:end', { to: peerIdRef.current });
    }
    cleanupCall();
  }

  function toggleMute() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsMuted(next);
  }

  function toggleCamera() {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !isCameraOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsCameraOff(next);
  }

  async function renegotiateWithPeer(pc) {
    if (!socket || !peerIdRef.current) return;
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('call:renegotiate', { to: peerIdRef.current, offer });
  }

  async function stopScreenShareInternal() {
    const pc = pcRef.current;
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (pc) {
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack);
      } else if (sender && !camTrack) {
        pc.removeTrack(sender);
        await renegotiateWithPeer(pc);
      }
    }
    setIsScreenSharing(false);
    socket?.emit('call:screen-toggle', { to: peerIdRef.current, isSharing: false });
  }

  async function toggleScreenShare() {
    const pc = pcRef.current;
    if (!pc) return;

    if (isScreenSharing) {
      await stopScreenShareInternal();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      screenStreamRef.current = displayStream;

      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack);
      } else {
        pc.addTrack(screenTrack, displayStream);
        await renegotiateWithPeer(pc);
      }

      screenTrack.onended = () => {
        stopScreenShareInternal().catch(() => {});
      };

      setIsScreenSharing(true);
      socket?.emit('call:screen-toggle', { to: peerIdRef.current, isSharing: true });
    } catch (err) {
      setCallError(err.message || 'Screen share cancelled or blocked');
    }
  }

  useEffect(() => {
    if (!socket) return;

    const onIncoming = ({ from, offer, callType: type }) => {
      if (callStateRef.current !== 'idle') {
        socket.emit('call:reject', { to: from.id, reason: 'busy' });
        return;
      }
      setPeerUser(from);
      peerIdRef.current = from.id;
      setCallType(type || 'video');
      pendingOfferRef.current = offer;
      updateCallState('incoming');
    };

    const onAnswered = async ({ answer }) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      for (const candidate of pendingCandidatesRef.current) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
      pendingCandidatesRef.current = [];
      updateCallState('active');
    };

    const onRenegotiate = async ({ from, offer }) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pcRef.current.createAnswer();
      await pcRef.current.setLocalDescription(answer);
      socket.emit('call:renegotiate-answer', { to: from, answer });
    };

    const onRenegotiateAnswer = async ({ answer }) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
    };

    const onIce = async ({ candidate }) => {
      if (!candidate) return;
      if (pcRef.current && pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const onRejected = () => cleanupCall();
    const onEnded = () => cleanupCall();
    const onScreenToggle = ({ isSharing }) => setPeerScreenSharing(isSharing);

    socket.on('call:incoming', onIncoming);
    socket.on('call:answered', onAnswered);
    socket.on('call:renegotiate', onRenegotiate);
    socket.on('call:renegotiate-answer', onRenegotiateAnswer);
    socket.on('call:ice-candidate', onIce);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);
    socket.on('call:screen-toggle', onScreenToggle);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:answered', onAnswered);
      socket.off('call:renegotiate', onRenegotiate);
      socket.off('call:renegotiate-answer', onRenegotiateAnswer);
      socket.off('call:ice-candidate', onIce);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
      socket.off('call:screen-toggle', onScreenToggle);
    };
  }, [socket]);

  return (
    <CallContext.Provider
      value={{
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
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        toggleScreenShare,
      }}
    >
      {children}
      {pendingCallPerm && (
        <PermissionModal
          permKey={pendingCallPerm.permKey}
          onCancel={() => setPendingCallPerm(null)}
          onAllow={() => {
            const { targetUser, type } = pendingCallPerm;
            setPendingCallPerm(null);
            executeStartCall(targetUser, type);
          }}
        />
      )}
    </CallContext.Provider>
  );
}

export function useCall() {
  return useContext(CallContext);
}
