
// src/shared/services/webrtc.service.ts
import { db } from './firebase';
import {
  doc, setDoc, getDoc, updateDoc, collection, addDoc, onSnapshot,
  getDocs, writeBatch
} from 'firebase/firestore';
 
export type CallStatus = 'ringing' | 'accepted' | 'ended' | 'rejected' | 'busy';
 
export interface IncomingCallData {
  callerId: string;
  callerName?: string;
  callerAvatar?: string;
  type: 'voice' | 'video';
}
 
// Servidores STUN públicos — resolvem o endereço público de cada cliente, o que
// permite atravessar a maioria das redes domésticas e móveis sem depender de
// estar na mesma WiFi. Em NAT simétrico ou firewalls mais restritivas, só um
// servidor TURN garante 100% das ligações — adiciona as credenciais do teu
// fornecedor (Twilio, Xirsys, metered.ca, ou o teu próprio coturn) abaixo,
// quando as tiveres. Sem TURN, a app já não depende da mesma rede, mas os
// casos mais difíceis de NAT continuam a poder falhar.
const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] }
  // , { urls: 'turn:SEU_SERVIDOR_TURN:3478', username: 'SEU_USER', credential: 'SUA_PASS' }
];
 
export class WebRTCService {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  // ID do documento da chamada — é sempre o UID de quem está a ser chamado.
  // Caller e callee concordam neste endereço para trocarem oferta, resposta e candidatos.
  private callDocId: string | null = null;
  private candidatesUnsub: (() => void) | null = null;
  private callDocUnsub: (() => void) | null = null;
  private incomingUnsub: (() => void) | null = null;
  private remoteDescSet = false;
 
  constructor(private myUid: string) {}
 
  // --- Escuta chamadas a chegar para mim. Chamar uma vez por sessão (ex: ao abrir o Inbox). ---
  public listenForIncomingCalls(
    onIncoming: (data: IncomingCallData) => void,
    onStatusChange: (status: CallStatus) => void
  ): () => void {
    const callDocRef = doc(db, 'calls', this.myUid);
    this.incomingUnsub = onSnapshot(callDocRef, (snap) => {
      if (!snap.exists()) return;
      const data: any = snap.data();
      if (!data) return;
      if (data.status === 'ringing') {
        onIncoming({ callerId: data.callerId, callerName: data.callerName, callerAvatar: data.callerAvatar, type: data.type || 'voice' });
      } else {
        onStatusChange(data.status);
      }
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Erro ao ouvir chamadas recebidas:', err.message);
      }
    });
    return () => { if (this.incomingUnsub) { this.incomingUnsub(); this.incomingUnsub = null; } };
  }
 
  // Avisa quem está a ligar que estou ocupado, sem aceitar a chamada.
  public async markBusy(_callerId: string) {
    try { await updateDoc(doc(db, 'calls', this.myUid), { status: 'busy' }); } catch (e) {}
  }
 
  // --- Lado de quem liga ---
  public async initCall(
    targetUserId: string,
    type: 'voice' | 'video',
    myName: string,
    myAvatar: string | undefined,
    onRemoteStream: (stream: MediaStream) => void,
    onStatusChange: (status: CallStatus) => void
  ): Promise<MediaStream> {
    this.localStream = await this.getMedia(type);
    this.callDocId = targetUserId;
    this.remoteDescSet = false;
 
    const pc = this.createPeerConnection(onRemoteStream, targetUserId, 'callerCandidates');
    this.pc = pc;
 
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
 
    const callDocRef = doc(db, 'calls', targetUserId);
    await setDoc(callDocRef, {
      callerId: this.myUid,
      callerName: myName,
      callerAvatar: myAvatar || '',
      calleeId: targetUserId,
      type,
      status: 'ringing',
      offer: { type: offer.type, sdp: offer.sdp },
      answer: null,
      createdAt: new Date()
    });
 
    this.callDocUnsub = onSnapshot(callDocRef, async (snap) => {
      const data: any = snap.data();
      if (!data) return;
      if (data.status === 'accepted' && data.answer && !this.remoteDescSet && this.pc) {
        this.remoteDescSet = true;
        await this.pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      }
      onStatusChange(data.status);
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Erro ao ouvir estado da chamada:', err.message);
      }
    });
 
    this.candidatesUnsub = this.listenForCandidates(targetUserId, 'calleeCandidates');
 
    return this.localStream;
  }
 
  // --- Lado de quem atende ---
  public async answerCall(
    type: 'voice' | 'video',
    onRemoteStream: (stream: MediaStream) => void
  ): Promise<MediaStream> {
    this.localStream = await this.getMedia(type);
    this.callDocId = this.myUid;
    this.remoteDescSet = false;
 
    const pc = this.createPeerConnection(onRemoteStream, this.myUid, 'calleeCandidates');
    this.pc = pc;
 
    const callDocRef = doc(db, 'calls', this.myUid);
    const callSnap = await getDoc(callDocRef);
    const data: any = callSnap.data();
    if (!data?.offer) throw new Error('A oferta da chamada já não existe — pode ter sido cancelada.');
 
    await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
    this.remoteDescSet = true;
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
 
    await updateDoc(callDocRef, {
      status: 'accepted',
      answer: { type: answer.type, sdp: answer.sdp }
    });
 
    this.candidatesUnsub = this.listenForCandidates(this.myUid, 'callerCandidates');
 
    return this.localStream;
  }
 
  private createPeerConnection(
    onRemoteStream: (stream: MediaStream) => void,
    calleeUid: string,
    myCandidateField: 'callerCandidates' | 'calleeCandidates'
  ): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
 
    this.localStream!.getTracks().forEach(track => pc.addTrack(track, this.localStream!));
 
    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) onRemoteStream(event.streams[0]);
    };
 
    // Cada candidato ICE encontrado (endereço local, refletido pelo STUN, ou TURN se
    // configurado) é publicado para o outro lado poder tentar todos os caminhos
    // possíveis — sem isto a chamada só "funciona por sorte" na mesma rede.
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        addDoc(collection(db, 'calls', calleeUid, myCandidateField), event.candidate.toJSON()).catch(() => {});
      }
    };
 
    return pc;
  }
 
  private listenForCandidates(calleeUid: string, field: 'callerCandidates' | 'calleeCandidates'): () => void {
    return onSnapshot(collection(db, 'calls', calleeUid, field), (snap) => {
      snap.docChanges().forEach(change => {
        if (change.type === 'added' && this.pc) {
          this.pc.addIceCandidate(new RTCIceCandidate(change.doc.data() as RTCIceCandidateInit)).catch(() => {});
        }
      });
    }, (err) => {
      if (err.code !== 'permission-denied') {
        console.warn('Erro ao ouvir candidatos ICE:', err.message);
      }
    });
  }
 
  private async getMedia(type: 'voice' | 'video'): Promise<MediaStream> {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: type === 'video' ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        audio: { echoCancellation: true, noiseSuppression: true }
      });
    } catch (err: any) {
      throw this.translateMediaError(err);
    }
  }
 
  private translateMediaError(err: any): Error {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return new Error('Permissão negada. Ativa o acesso à câmara/microfone nas definições do navegador.');
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return new Error('Não foi encontrada câmara ou microfone neste dispositivo.');
    }
    if (name === 'NotReadableError') {
      return new Error('A câmara ou microfone já está a ser usada por outra aplicação.');
    }
    return new Error('Erro ao aceder à câmara/microfone.');
  }
 
  // Regista um callback para quando a ligação P2P fica instável/falhada.
  // Só tem efeito depois de initCall/answerCall terem sido chamados (é quando o pc existe).
  public onConnectionStateChange(callback: (state: RTCIceConnectionState) => void) {
    if (this.pc) {
      this.pc.oniceconnectionstatechange = () => callback(this.pc!.iceConnectionState);
    }
  }
 
  // Devolve true se o microfone FICOU silenciado depois desta chamada.
  public toggleMute(): boolean {
    if (!this.localStream) return false;
    const track = this.localStream.getAudioTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;
  }
 
  // Devolve true se a câmara FICOU desligada depois desta chamada.
  public toggleCamera(): boolean {
    if (!this.localStream) return false;
    const track = this.localStream.getVideoTracks()[0];
    if (!track) return false;
    track.enabled = !track.enabled;
    return !track.enabled;
  }
 
  public async hangUp(notifyOther: boolean = true) {
    if (this.localStream) { this.localStream.getTracks().forEach(t => t.stop()); this.localStream = null; }
    if (this.pc) { this.pc.close(); this.pc = null; }
    if (this.candidatesUnsub) { this.candidatesUnsub(); this.candidatesUnsub = null; }
    if (this.callDocUnsub) { this.callDocUnsub(); this.callDocUnsub = null; }
 
    const callDocId = this.callDocId;
    if (callDocId) {
      if (notifyOther) {
        try { await updateDoc(doc(db, 'calls', callDocId), { status: 'ended' }); } catch (e) {}
      }
      this.cleanupCallArtifacts(callDocId);
    }
    this.callDocId = null;
    this.remoteDescSet = false;
  }
 
  // Limpeza best-effort dos candidatos ICE e do documento da chamada — nunca
  // bloqueia a UI; se falhar, o próximo "initCall"/"setDoc" sobrescreve o documento.
  private async cleanupCallArtifacts(calleeUid: string) {
    try {
      const [callerCandsSnap, calleeCandsSnap] = await Promise.all([
        getDocs(collection(db, 'calls', calleeUid, 'callerCandidates')),
        getDocs(collection(db, 'calls', calleeUid, 'calleeCandidates'))
      ]);
      const batch = writeBatch(db);
      callerCandsSnap.docs.forEach(d => batch.delete(d.ref));
      calleeCandsSnap.docs.forEach(d => batch.delete(d.ref));
      batch.delete(doc(db, 'calls', calleeUid));
      await batch.commit();
    } catch (e) { /* limpeza best-effort */ }
  }
}
