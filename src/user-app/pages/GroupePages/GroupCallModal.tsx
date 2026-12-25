// GroupCallModal.tsx — WebRTC group call MVP for small Bazar TV groups.
// Uses Firestore only for signaling. Media stays peer-to-peer.
// For large rooms, replace this transport with an SFU such as LiveKit/Agora.

import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../../shared/services/firebase';
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  PhoneOff,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Group } from './GroupChatModal';

interface GroupCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group;
  myUid: string;
  myName: string;
  myAvatar?: string;
  initialType: 'audio' | 'video';
  isDay: boolean;
  showToast: (message: string) => void;
}

type Participant = {
  uid: string;
  name: string;
  avatar?: string;
  joinedAt?: any;
};

type Signal = {
  id: string;
  from: string;
  to: string;
  kind: 'offer' | 'answer' | 'candidate' | 'hangup';
  payload?: any;
};

export const GroupCallModal: React.FC<GroupCallModalProps> = ({
  isOpen,
  onClose,
  group,
  myUid,
  myName,
  myAvatar,
  initialType,
  isDay,
  showToast,
}) => {
  const [callId, setCallId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(initialType === 'audio');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [connecting, setConnecting] = useState(true);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteVideoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const participantIdsRef = useRef<string[]>([]);

  const rtcConfig: RTCConfiguration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  useEffect(() => {
    if (!isOpen || !myUid) return;

    let disposed = false;

    const start = async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: initialType === 'video',
        });

        if (disposed) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = media;
        if (localVideoRef.current) localVideoRef.current.srcObject = media;

        const activeCallRef = doc(db, 'groups', group.id, 'calls', 'active');
        const callId = await runTransaction(db, async (transaction) => {
          const current = await transaction.get(activeCallRef);
          if (current.exists() && current.data()?.status === 'active') {
            return 'active';
          }

          transaction.set(activeCallRef, {
            hostId: myUid,
            type: initialType,
            status: 'active',
            createdAt: serverTimestamp(),
          });
          return 'active';
        });

        setCallId(callId);

        await setDoc(doc(db, `groups/${group.id}/calls/${callId}/participants/${myUid}`), {
          uid: myUid,
          name: myName,
          avatar: myAvatar || '',
          joinedAt: serverTimestamp(),
        });

        setConnecting(false);
      } catch (error) {
        console.error(error);
        setConnecting(false);
        showToast('Permite o acesso ao microfone/câmara para iniciar a chamada.');
        onClose();
      }
    };

    void start();

    return () => {
      disposed = true;
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
      peersRef.current.forEach((peer) => peer.close());
      peersRef.current.clear();
    };
  }, [group.id, initialType, isOpen, myAvatar, myName, myUid, onClose, showToast]);

  useEffect(() => {
    if (!isOpen || !callId) return;

    const participantsQuery = collection(
      db,
      `groups/${group.id}/calls/${callId}/participants`
    );

    return onSnapshot(participantsQuery, (snap) => {
      const next = snap.docs.map((d) => d.data() as Participant);
      setParticipants(next);
      participantIdsRef.current = next.map((p) => p.uid).filter((uid) => uid !== myUid);
    }, (err) => {
      if (err.code !== 'permission-denied') console.warn('Erro ao ouvir participantes:', err.message);
    });
  }, [callId, group.id, isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !callId) return;

    const signalsQuery = query(
      collection(db, `groups/${group.id}/calls/${callId}/signals`),
      where('to', '==', myUid)
    );

    return onSnapshot(signalsQuery, async (snap) => {
      for (const change of snap.docChanges()) {
        if (change.type !== 'added') continue;

        const signal = { id: change.doc.id, ...change.doc.data() } as Signal;
        const peer = peersRef.current.get(signal.from);

        try {
          if (signal.kind === 'offer') {
            const connection = peer || await ensurePeer(signal.from, false);
            await connection.setRemoteDescription(new RTCSessionDescription(signal.payload));
            const answer = await connection.createAnswer();
            await connection.setLocalDescription(answer);

            await addDoc(collection(db, `groups/${group.id}/calls/${callId}/signals`), {
              from: myUid,
              to: signal.from,
              kind: 'answer',
              payload: answer,
              createdAt: serverTimestamp(),
            });
          }

          if (signal.kind === 'answer' && peer) {
            await peer.setRemoteDescription(new RTCSessionDescription(signal.payload));
          }

          if (signal.kind === 'candidate' && peer && signal.payload) {
            await peer.addIceCandidate(new RTCIceCandidate(signal.payload));
          }

          await deleteDoc(doc(db, `groups/${group.id}/calls/${callId}/signals/${signal.id}`));
        } catch (error) {
          console.error('WebRTC signal error:', error);
        }
      }
    }, (err) => {
      if (err.code !== 'permission-denied') console.warn('Erro ao ouvir sinais WebRTC:', err.message);
    });
  }, [callId, group.id, isOpen, myUid]);

  useEffect(() => {
    if (!isOpen || !callId) return;

    const unsubscribe = onSnapshot(
      collection(db, `groups/${group.id}/calls/${callId}/participants`),
      async (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type !== 'added') continue;
          const participant = change.doc.data() as Participant;
          if (participant.uid === myUid) continue;
          if (!peersRef.current.has(participant.uid)) {
            await ensurePeer(participant.uid, true);
          }
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') console.warn('Erro ao sincronizar pares da chamada:', err.message);
      }
    );

    return unsubscribe;
  }, [callId, group.id, isOpen, myUid]);

  const ensurePeer = async (remoteUid: string, initiator: boolean): Promise<RTCPeerConnection> => {
    const existing = peersRef.current.get(remoteUid);
    if (existing) return existing;

    const peer = new RTCPeerConnection(rtcConfig);
    peersRef.current.set(remoteUid, peer);

    localStreamRef.current?.getTracks().forEach((track) => {
      peer.addTrack(track, localStreamRef.current!);
    });

    peer.ontrack = (event) => {
      const video = remoteVideoRefs.current.get(remoteUid);
      if (video && event.streams[0]) video.srcObject = event.streams[0];
    };

    peer.onicecandidate = async (event) => {
      if (!event.candidate || !callId) return;
      await addDoc(collection(db, `groups/${group.id}/calls/${callId}/signals`), {
        from: myUid,
        to: remoteUid,
        kind: 'candidate',
        payload: event.candidate.toJSON(),
        createdAt: serverTimestamp(),
      });
    };

    peer.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(peer.connectionState)) {
        peer.close();
        peersRef.current.delete(remoteUid);
      }
    };

    if (initiator && callId) {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);

      await addDoc(collection(db, `groups/${group.id}/calls/${callId}/signals`), {
        from: myUid,
        to: remoteUid,
        kind: 'offer',
        payload: offer,
        createdAt: serverTimestamp(),
      });
    }

    return peer;
  };

  const leaveCall = async () => {
    try {
      if (callId) {
        await deleteDoc(doc(db, `groups/${group.id}/calls/${callId}/participants/${myUid}`));
        if (participants.some((participant) => participant.uid !== myUid) === false) {
          await deleteDoc(doc(db, `groups/${group.id}/calls/${callId}`));
        }
      }
    } catch (error) {
      console.error(error);
    }

    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    peersRef.current.forEach((peer) => peer.close());
    peersRef.current.clear();
    onClose();
  };

  const toggleMute = () => {
    const next = !muted;
    localStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  };

  const toggleCamera = () => {
    const next = !cameraOff;
    localStreamRef.current?.getVideoTracks().forEach((track) => { track.enabled = !next; });
    setCameraOff(next);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1300] bg-black text-white flex flex-col">
      <header className="px-4 py-4 flex items-center justify-between bg-black/80 backdrop-blur-xl">
        <div className="min-w-0">
          <p className="text-xs font-black truncate">{group.name}</p>
          <p className="text-[10px] text-zinc-400">
            {connecting ? 'A ligar...' : `${participants.length} participante(s)`}
          </p>
        </div>
        <button onClick={leaveCall} className="p-2.5 rounded-full bg-white/10">
          <X size={18} />
        </button>
      </header>

      <main className="flex-1 p-3 overflow-y-auto">
        <div className={`grid gap-2 h-full ${participants.length <= 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="relative min-h-[240px] rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800">
            <video ref={localVideoRef} autoPlay muted playsInline className={`w-full h-full object-cover ${cameraOff ? 'hidden' : ''}`} />
            {cameraOff && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                {myAvatar ? <img src={myAvatar} alt="" className="w-20 h-20 rounded-full object-cover" /> : <div className="w-20 h-20 rounded-full bg-red-600 flex items-center justify-center text-2xl font-black">{myName.charAt(0)}</div>}
                <span className="text-xs font-black">{myName} · Tu</span>
              </div>
            )}
            <span className="absolute left-3 bottom-3 text-[10px] font-black bg-black/60 px-2 py-1 rounded-full">Tu</span>
          </div>

          {participants.filter((p) => p.uid !== myUid).map((participant) => (
            <div key={participant.uid} className="relative min-h-[240px] rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800">
              <video
                ref={(node) => {
                  if (node) remoteVideoRefs.current.set(participant.uid, node);
                  else remoteVideoRefs.current.delete(participant.uid);
                }}
                autoPlay
                playsInline
                muted={!speakerOn}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {participant.avatar && <img src={participant.avatar} alt="" className="w-20 h-20 rounded-full object-cover" />}
              </div>
              <span className="absolute left-3 bottom-3 text-[10px] font-black bg-black/60 px-2 py-1 rounded-full">{participant.name}</span>
            </div>
          ))}
        </div>
      </main>

      <footer className="px-4 py-5 bg-black/90 backdrop-blur-xl flex items-center justify-center gap-3">
        <button onClick={toggleMute} className={`w-12 h-12 rounded-full flex items-center justify-center ${muted ? 'bg-white text-black' : 'bg-white/10'}`} title={muted ? 'Ativar microfone' : 'Silenciar'}>
          {muted ? <MicOff size={19} /> : <Mic size={19} />}
        </button>

        <button onClick={toggleCamera} className={`w-12 h-12 rounded-full flex items-center justify-center ${cameraOff ? 'bg-white text-black' : 'bg-white/10'}`} title={cameraOff ? 'Ligar câmara' : 'Desligar câmara'}>
          {cameraOff ? <CameraOff size={19} /> : <Camera size={19} />}
        </button>

        <button onClick={() => setSpeakerOn((v) => !v)} className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" title="Som">
          {speakerOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>

        <button onClick={leaveCall} className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center shadow-xl" title="Terminar chamada">
          <PhoneOff size={20} />
        </button>

        <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" title="Participantes">
          <Users size={18} />
        </div>
      </footer>
    </div>
  );
};

export default GroupCallModal;
