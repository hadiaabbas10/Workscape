export type CallParticipant = {
  id: number;
  name: string;
  avatar: number;
  mic: boolean;
  camera: boolean;
  sharing: boolean;
  avatarOnly?: boolean;
};
export type CallState = {
  id: string;
  title: string;
  room?: string;
  meetingId?: number;
  invited: number | null;
  participants: CallParticipant[];
};
export type CallInvite = { id: string; caller: string; callerId: number };
export type Signal = {
  id: string;
  from: number;
  kind: "offer" | "answer" | "ice";
  value: string;
};
export type CallAction = (
  event: "call:command" | "call:signal",
  payload: Record<string, unknown>,
) => Promise<{ ok: boolean; error?: string; state?: CallState }>;
type Peer = {
  connection: RTCPeerConnection;
  stream: MediaStream;
  remoteReady: boolean;
  candidates: RTCIceCandidateInit[];
  queue: Promise<void>;
};

export class CallMedia {
  private call?: CallState;
  private peers = new Map<number, Peer>();
  private early = new Map<string, Signal[]>();
  private closed = new Set<string>();
  private audio?: MediaStreamTrack;
  private video?: MediaStreamTrack;
  private screen?: MediaStreamTrack;
  private generation = 0;
  private servers: RTCIceServer[] = [];
  constructor(
    private readonly userId: number,
    private readonly send: CallAction,
    private readonly changed: (
      streams: Map<number, MediaStream>,
      local: MediaStream | null,
    ) => void,
    private readonly report: (problem: string) => void,
  ) {}
  configure(servers: RTCIceServer[]) {
    this.servers = servers;
  }
  state(call: CallState) {
    if (this.closed.has(call.id)) return;
    if (this.call && this.call.id !== call.id) this.reset();
    this.call = call;
    const ids = new Set(
      call.participants
        .filter((peer) => peer.id !== this.userId && !peer.avatarOnly)
        .map((peer) => peer.id),
    );
    for (const [id, peer] of this.peers)
      if (!ids.has(id)) {
        peer.connection.close();
        this.peers.delete(id);
      }
    if (typeof RTCPeerConnection === "undefined") {
      this.report(
        "This browser does not support calls. Try Chrome, Edge or Firefox.",
      );
      return;
    }
    for (const id of ids)
      if (!this.peers.has(id)) {
        void this.get(id, this.userId < id);
      }
    const signals = this.early.get(call.id) ?? [];
    this.early.delete(call.id);
    for (const signal of signals) this.signal(signal);
    this.render();
  }
  reset(id?: string) {
    if (id && this.call?.id !== id) {
      this.early.delete(id);
      return;
    }
    if (this.call) this.closed.add(this.call.id);
    this.generation++;
    for (const peer of this.peers.values()) peer.connection.close();
    this.peers.clear();
    this.early.clear();
    for (const track of [this.audio, this.video, this.screen]) track?.stop();
    this.audio = this.video = this.screen = undefined;
    this.call = undefined;
    this.render();
  }
  attachLocal(stream: MediaStream | null) {
    this.audio = stream?.getAudioTracks()[0];
    this.video = stream?.getVideoTracks()[0];
    if (this.call) void this.updateMedia();
  }
  async device(kind: "mic" | "camera" | "sharing") {
    try {
      if (!this.call) return;
      const generation = this.generation;
      if (kind === "mic" && this.audio) {
        this.audio.enabled = !this.audio.enabled;
      } else if (kind === "camera" && this.video) {
        this.video.stop();
        this.video = undefined;
      } else if (kind === "sharing" && this.screen) {
        this.screen.stop();
        this.screen = undefined;
      } else {
        if (!navigator.mediaDevices)
          throw new Error("Media devices require HTTPS or localhost.");
        const stream =
          kind === "sharing"
            ? await navigator.mediaDevices.getDisplayMedia({ video: true })
            : await navigator.mediaDevices.getUserMedia({
                audio: kind === "mic",
                video: kind === "camera",
              });
        const track = stream.getTracks()[0];
        if (generation !== this.generation || !this.call) {
          stream.getTracks().forEach((candidate) => candidate.stop());
          return;
        }
        if (kind === "mic") this.audio = track;
        if (kind === "camera") this.video = track;
        if (kind === "sharing") this.screen = track;
        track.onended = () => {
          if (kind === "mic" && this.audio === track) this.audio = undefined;
          if (kind === "camera" && this.video === track) this.video = undefined;
          if (kind === "sharing" && this.screen === track)
            this.screen = undefined;
          if (this.call) void this.updateMedia();
        };
      }
      await this.updateMedia();
    } catch (problem) {
      this.report(
        problem instanceof DOMException &&
          (problem.name === "NotAllowedError" || problem.name === "AbortError")
          ? "Permission was denied or the picker was closed. You can stay in the call."
          : problem instanceof DOMException
            ? "No usable device is available. Check the browser and device settings."
            : problem instanceof Error
              ? problem.message
              : "Media could not start.",
      );
    }
  }
  private async updateMedia() {
    if (!this.call) return;
    try {
      for (const peer of this.peers.values()) await this.replace(peer);
      const response = await this.send("call:command", {
        action: "media",
        id: this.call.id,
        mic: Boolean(this.audio?.enabled),
        camera: Boolean(this.video),
        sharing: Boolean(this.screen),
      });
      if(response.ok)this.render();
      else this.report(response.error??"The call service could not update your media status.");
    } catch {
      this.report("Media could not update. Leave and rejoin if it continues.");
    }
  }
  private render() {
    const live = this.screen ?? this.video;
    this.changed(
      new Map([...this.peers].map(([id, data]) => [id, data.stream])),
      live ? new MediaStream([live]) : null,
    );
  }
  private async emit(
    callId: string,
    to: number,
    kind: Signal["kind"],
    value: string,
  ) {
    if (this.call?.id !== callId) return;
    const result = await this.send("call:signal", {
      id: callId,
      to,
      kind,
      value,
    });
    if (!result.ok && kind !== "ice")
      this.report(result.error ?? "Signaling failed.");
  }
  private async replace(peer: Peer) {
    const transceivers = peer.connection.getTransceivers();
    const audio = transceivers.find(
      (item) => item.receiver.track.kind === "audio",
    );
    const video = transceivers.find(
      (item) => item.receiver.track.kind === "video",
    );
    if (audio) await audio.sender.replaceTrack(this.audio ?? null);
    if (video)
      await video.sender.replaceTrack(this.screen ?? this.video ?? null);
  }
  private async get(id: number, offer: boolean) {
    const existing = this.peers.get(id);
    if (existing) return existing;
    const callId = this.call!.id;
    const connection = new RTCPeerConnection({ iceServers: this.servers });
    const peer: Peer = {
      connection,
      stream: new MediaStream(),
      remoteReady: false,
      candidates: [],
      queue: Promise.resolve(),
    };
    this.peers.set(id, peer);
    connection.onicecandidate = (event) => {
      if (event.candidate)
        void this.emit(
          callId,
          id,
          "ice",
          JSON.stringify(event.candidate.toJSON()),
        );
    };
    connection.ontrack = (event) => {
      if (!peer.stream.getTracks().some((track) => track.id === event.track.id))
        peer.stream.addTrack(event.track);
      this.render();
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === "failed")
        this.report(
          "A media connection failed. Rejoin, or check TURN configuration.",
        );
    };
    if (offer) {
      peer.queue = peer.queue
        .then(async () => {
          connection.addTransceiver("audio", { direction: "sendrecv" });
          connection.addTransceiver("video", { direction: "sendrecv" });
          await this.replace(peer);
          await connection.setLocalDescription(await connection.createOffer());
          if (connection.localDescription)
            await this.emit(
              callId,
              id,
              "offer",
              connection.localDescription.sdp,
            );
        })
        .catch(() => {
          if (this.call?.id === callId)
            this.report("The media offer could not be created.");
        });
    }
    return peer;
  }
  signal(input: Signal) {
    if (this.closed.has(input.id) || typeof RTCPeerConnection === "undefined")
      return;
    if (this.call?.id !== input.id) {
      const saved = this.early.get(input.id) ?? [];
      if (saved.length < 80 && this.early.size < 8)
        this.early.set(input.id, [...saved, input]);
      return;
    }
    void this.receive(input);
  }
  private async receive(input: Signal) {
    const peer = await this.get(input.from, false);
    peer.queue = peer.queue
      .then(async () => {
        const pc = peer.connection;
        if (this.call?.id !== input.id || pc.signalingState === "closed")
          return;
        if (input.kind === "ice") {
          const value = JSON.parse(input.value) as RTCIceCandidateInit;
          if (peer.remoteReady) await pc.addIceCandidate(value);
          else if (peer.candidates.length < 80) peer.candidates.push(value);
          return;
        }
        await pc.setRemoteDescription({ type: input.kind, sdp: input.value });
        peer.remoteReady = true;
        for (const candidate of peer.candidates.splice(0))
          await pc.addIceCandidate(candidate);
        if (input.kind === "offer") {
          for (const transceiver of pc.getTransceivers())
            transceiver.direction = "sendrecv";
          await this.replace(peer);
          await pc.setLocalDescription(await pc.createAnswer());
          if (pc.localDescription)
            await this.emit(
              input.id,
              input.from,
              "answer",
              pc.localDescription.sdp,
            );
        }
      })
      .catch(() => {
        if (this.call?.id === input.id)
          this.report("Could not negotiate media with this participant.");
      });
  }
}
