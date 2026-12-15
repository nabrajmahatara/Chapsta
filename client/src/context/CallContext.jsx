import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useSocket } from './SocketContext';

const CallContext = createContext(null);

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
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

  const pcRef = useRef(null);
  const pendingOfferRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerIdRef = useRef(null);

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
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];
    peerIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setPeerUser(null);
    setCallState('idle');
    setIsMuted(false);
    setIsCameraOff(false);
    setIsScreenSharing(false);
    setPeerScreenSharing(false);
  }

  function createPeerConnection(targetUserId) {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    const remote = new MediaStream();
    setRemoteStream(remote);

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        remote.addTrack(track);
      });
      setRemoteStream(new MediaStream(remote.getTracks()));
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('call:ice-candidate', {
          to: targetUserId,
          candidate: event.candidate,
        });
      }
    };

    pcRef.current = pc;
    return pc;
  }

  async function acquireMedia(type) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === 'video',
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    setIsCameraOff(type !== 'video');
    return stream;
  }

  async function startCall(targetUser, type = 'video') {
    if (!socket || callState !== 'idle') return;
    try {
      setPeerUser(targetUser);
      peerIdRef.current = targetUser.id;
      setCallType(type);
      setCallState('outgoing');

      const stream = await acquireMedia(type);
      const pc = createPeerConnection(targetUser.id);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('call:offer', {
        to: targetUser.id,
        offer,
        callType: type,
      });
    } catch (err) {
      console.error('Failed to start call:', err);
      cleanupCall();
    }
  }

  async function acceptCall() {
    if (!socket || !pendingOfferRef.current || !peerUser) return;
    try {
      const stream = await acquireMedia(callType);
      const pc = createPeerConnection(peerUser.id);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(pendingOfferRef.current));
      for (const candidate of pendingCandidatesRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
      pendingCandidatesRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('call:answer', { to: peerUser.id, answer });
      setCallState('active');
    } catch (err) {
      console.error('Failed to accept call:', err);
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

  async function toggleScreenShare() {
    const pc = pcRef.current;
    if (!pc) return;

    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        await sender.replaceTrack(camTrack);
      }
      setIsScreenSharing(false);
      socket?.emit('call:screen-toggle', { to: peerIdRef.current, isSharing: false });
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
      }

      screenTrack.onended = () => {
        if (pcRef.current) {
          const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
          const vSender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video');
          if (vSender && camTrack) {
            vSender.replaceTrack(camTrack);
          }
          setIsScreenSharing(false);
          socket?.emit('call:screen-toggle', { to: peerIdRef.current, isSharing: false });
        }
      };

      setIsScreenSharing(true);
      socket?.emit('call:screen-toggle', { to: peerIdRef.current, isSharing: true });
    } catch (err) {
      console.error('Screen share cancelled or failed:', err);
    }
  }

  useEffect(() => {
    if (!socket) return;

    const onIncoming = ({ from, offer, callType: type }) => {
      if (callState !== 'idle') {
        socket.emit('call:reject', { to: from.id, reason: 'busy' });
        return;
      }
      setPeerUser(from);
      peerIdRef.current = from.id;
      setCallType(type || 'video');
      pendingOfferRef.current = offer;
      setCallState('incoming');
    };

    const onAnswered = async ({ answer }) => {
      if (!pcRef.current) return;
      await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      for (const candidate of pendingCandidatesRef.current) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
      pendingCandidatesRef.current = [];
      setCallState('active');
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
    socket.on('call:ice-candidate', onIce);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);
    socket.on('call:screen-toggle', onScreenToggle);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:answered', onAnswered);
      socket.off('call:ice-candidate', onIce);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
      socket.off('call:screen-toggle', onScreenToggle);
    };
  }, [socket, callState]);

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
    </CallContext.Provider>
  );
}

export function useCall() {
  return useContext(CallContext);
}
