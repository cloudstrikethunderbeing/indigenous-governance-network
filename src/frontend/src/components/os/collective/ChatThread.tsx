import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import type { Principal } from "@icp-sdk/core/principal";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { CollectiveError, ConversationId, Message } from "@/backend";
import { timestampToDate } from "@/components/os/discussions/discussionFormat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useConversation,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
} from "@/hooks/useCollective";

/** How often an open conversation re-reads its messages, in milliseconds. */
const POLL_INTERVAL_MS = 4000;

/** Plain-language message for a refused send. */
function sendRefusalMessage(error: CollectiveError): string {
  switch (error.__kind__) {
    case "bodyTooLong":
      return `Message is too long (${Number(error.bodyTooLong).toLocaleString()} characters maximum).`;
    case "missingBody":
      return "Write a message before sending.";
    case "notParticipant":
    case "notAuthorized":
    case "permissionDenied":
      return "You can't send messages in this conversation.";
    case "unknownConversation":
      return "This conversation could not be found.";
    default:
      return "Your message did not send. Please try again.";
  }
}

/** A short, readable label for a principal. */
function shortPrincipal(principal: Principal): string {
  const text = principal.toText();
  if (text.length <= 12) return text;
  return `${text.slice(0, 5)}…${text.slice(-4)}`;
}

/** A clock time for a message, e.g. "14:32". */
function formatTime(timestamp: bigint): string {
  const date = timestampToDate(timestamp);
  if (!date) return "—";
  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A day heading for a message, e.g. "Apr 11, 2026". */
function formatDay(timestamp: bigint): string {
  const date = timestampToDate(timestamp);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** The day key used to group messages under one date heading. */
function dayKey(timestamp: bigint): string {
  const date = timestampToDate(timestamp);
  if (!date) return "unknown";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * One conversation: its messages in order with sender and time, grouped by
 * day, plus a composer. The message list polls while the thread is open so new
 * messages appear without a manual reload, and the conversation is marked read
 * as the latest message arrives.
 */
export default function ChatThread({
  conversationId,
  memberNames,
  onBack,
}: {
  conversationId: ConversationId;
  memberNames: Map<string, string>;
  onBack: () => void;
}) {
  const { identity } = useInternetIdentity();
  const myPrincipal = identity?.getPrincipal().toText() ?? "";
  const queryClient = useQueryClient();

  const { data: conversation } = useConversation(conversationId);
  const { data: messages, isLoading, isError } = useMessages(conversationId);
  const sendMessage = useSendMessage();
  const markRead = useMarkConversationRead();

  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const ordered = useMemo(
    () =>
      [...(messages ?? [])].sort((a, b) =>
        a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0,
      ),
    [messages],
  );

  const latestId = ordered.length > 0 ? ordered[ordered.length - 1].id : null;

  // Poll the open conversation so new messages arrive without a reload.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void queryClient.invalidateQueries({
        queryKey: ["collective", "messages", conversationId.toString()],
      });
      void queryClient.invalidateQueries({
        queryKey: ["collective", "myConversations"],
      });
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [conversationId, queryClient]);

  // Mark the conversation read whenever a newer message arrives.
  useEffect(() => {
    if (latestId === null) return;
    markRead.mutate({
      conversation: conversationId,
      lastReadMessageId: latestId,
    });
  }, [conversationId, latestId, markRead]);

  // Keep the newest message in view as the thread grows.
  useEffect(() => {
    if (ordered.length === 0) return;
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [ordered]);

  const nameFor = (principal: Principal): string => {
    const key = principal.toText();
    if (key === myPrincipal) return "You";
    return memberNames.get(key) ?? shortPrincipal(principal);
  };

  const handleSend = () => {
    const body = draft.trim();
    if (body.length === 0 || sendMessage.isPending) return;
    setSendError(null);
    sendMessage.mutate(
      { conversation: conversationId, body },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "ok") {
            setDraft("");
            setSendError(null);
          } else {
            setSendError(sendRefusalMessage(result.err));
          }
        },
        onError: () => {
          setSendError("Your message did not send. Please try again.");
          setDraft((current) => (current === "" ? body : current));
        },
      },
    );
  };

  const title = conversation?.title?.trim() || "Conversation";
  const isGroup = conversation?.kind === "group";
  const participantCount = conversation?.participants.length ?? 0;

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-ocid="os.messages.back_button"
          onClick={onBack}
          className="os-focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
          aria-label="Back to conversations"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-medium tracking-tight text-foreground">
            {title}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {isGroup ? `Group · ${participantCount} members` : "Direct message"}
          </p>
        </div>
      </div>

      <div
        ref={scrollRef}
        data-ocid="os.messages.thread"
        className="min-h-[18rem] flex-1 space-y-3 overflow-y-auto rounded-lg border border-border bg-[oklch(var(--os2-surface))] p-3"
        style={{ maxHeight: "52vh" }}
      >
        {isLoading ? (
          <p
            data-ocid="os.messages.loading_state"
            className="py-8 text-center text-sm text-muted-foreground"
          >
            Loading messages…
          </p>
        ) : isError ? (
          <p
            data-ocid="os.messages.error_state"
            className="py-8 text-center text-sm text-destructive"
          >
            Messages could not be loaded. Please try again.
          </p>
        ) : ordered.length === 0 ? (
          <div
            data-ocid="os.messages.empty_state"
            className="flex flex-col items-center gap-1 py-10 text-center"
          >
            <p className="text-sm font-medium text-foreground">
              No messages yet
            </p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Say hello to start the conversation. Only the people in this chat
              can read it.
            </p>
          </div>
        ) : (
          ordered.map((message, index) => {
            const previous = index > 0 ? ordered[index - 1] : null;
            const showDay =
              !previous ||
              dayKey(previous.timestamp) !== dayKey(message.timestamp);
            return (
              <div key={message.id.toString()}>
                {showDay ? (
                  <p className="my-2 text-center text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
                    {formatDay(message.timestamp)}
                  </p>
                ) : null}
                <MessageBubble
                  message={message}
                  mine={message.sender.toText() === myPrincipal}
                  senderName={nameFor(message.sender)}
                />
              </div>
            );
          })
        )}
      </div>

      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          handleSend();
        }}
      >
        <label htmlFor="message-composer" className="sr-only">
          Write a message
        </label>
        <Textarea
          id="message-composer"
          data-ocid="os.messages.input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              handleSend();
            }
          }}
          placeholder="Write a message…"
          rows={2}
          className="min-h-[44px] resize-none"
        />
        {sendError ? (
          <p
            data-ocid="os.messages.error_state"
            className="text-xs text-destructive"
          >
            {sendError}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button
            type="submit"
            data-ocid="os.messages.send_button"
            disabled={draft.trim().length === 0 || sendMessage.isPending}
            className="min-h-[44px] gap-2"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {sendMessage.isPending ? "Sending…" : "Send"}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** One message bubble, aligned right for the caller and left for everyone else. */
function MessageBubble({
  message,
  mine,
  senderName,
}: {
  message: Message;
  mine: boolean;
  senderName: string;
}) {
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 ${
          mine
            ? "bg-primary text-primary-foreground"
            : "border border-border bg-card text-foreground"
        }`}
      >
        {!mine ? (
          <p className="mb-0.5 text-xs font-semibold text-muted-foreground">
            {senderName}
          </p>
        ) : null}
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {message.body}
        </p>
        <p
          className={`mt-1 text-right text-[0.65rem] ${
            mine ? "text-primary-foreground/70" : "text-muted-foreground"
          }`}
        >
          {formatTime(message.timestamp)}
        </p>
      </div>
    </div>
  );
}
