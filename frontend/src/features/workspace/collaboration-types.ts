export interface Channel {
  id: number;
  kind: "workspace" | "room" | "direct";
  title: string;
  room: string | null;
  channelKey: string;
  peerId: number | null;
  avatar: number | null;
  unread: number;
}
export interface ChatMessage {
  id: number;
  conversationId: number;
  body: string;
  createdAt: string;
  sender: { id: number; name: string; avatar: number };
  kind?: Channel["kind"];
}
export interface HelpRequest {
  id: number;
  requesterId: number;
  requesterName: string;
  helperId: number | null;
  helperName: string | null;
  conversationId: number | null;
  description: string;
  priority: "low" | "normal" | "urgent";
  status: "pending" | "accepted" | "in_progress" | "resolved" | "cancelled";
  skill: string;
  createdAt: string;
  invited: boolean;
}
export interface Match {
  id: number;
  name: string;
  avatar: number;
  rejected?: boolean;
}
export interface HelpDetails {
  request: HelpRequest;
  history: { action: string; actor: string | null; createdAt: string }[];
  matches: Match[];
}
export interface Notice {
  id: number;
  requestId: number | null;
  subjectId: number | null;
  kind: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}
export interface Inbox {
  notifications: Notice[];
  unread: number;
  before: number | null;
}
export type OfficePanel = "chat" | "help" | "notifications";
export type ChatIntent = { userId: number } | { conversationId: number };
