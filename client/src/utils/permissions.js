const STORAGE_PREFIX = 'chapsta_perm_';

export const PERMISSION_INFO = {
  media_upload: {
    title: 'Allow Photo & Video Access',
    description:
      'Chapsta needs permission to pick photos and videos from your device. Profile media is compressed and stored securely; snaps and stories expire automatically.',
    actionLabel: 'Allow Photos & Videos',
  },
  voice_call: {
    title: 'Allow Microphone for Voice Call',
    description:
      'Chapsta needs access to your microphone so you can talk during peer-to-peer voice calls.',
    actionLabel: 'Allow Microphone',
  },
  video_call: {
    title: 'Allow Camera & Microphone',
    description:
      'Chapsta needs access to your camera and microphone for live video calls and screen sharing.',
    actionLabel: 'Allow Camera & Mic',
  },
  voice_message: {
    title: 'Allow Microphone for Voice Messages',
    description:
      'Chapsta needs access to your microphone to record and send disappearing voice notes.',
    actionLabel: 'Allow Microphone',
  },
};

export function hasPermissionConsent(key) {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${key}`) === 'granted';
  } catch {
    return false;
  }
}

export function grantPermissionConsent(key) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${key}`, 'granted');
  } catch {
    // ignore
  }
}
