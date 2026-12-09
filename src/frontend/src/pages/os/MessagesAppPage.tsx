import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import type { Principal } from "@icp-sdk/core/principal";
import { MessageSquarePlus, Users } from "lucide-react";
import { useMemo, useState } from "react";

import type {
  ConversationId,
  ConversationSummary__1 as ConversationSummary,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import ChatThread from "@/components/os/collective/ChatThread";
import { formatRelativeActivity } from "@/components/os/discussions/discussionFormat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCreateGroupConversation,
  useMyConversations,
  useStartDirectConversation,
} from "@/hooks/useCollective";
import { useNationMembers } from "@/hooks/useSovereign";

/** A short, readable label for a principal. */
function shortPrincipal(principal: Principal): string {
  const text = principal.toText();
  if (text.length <= 12) return text;
  return `${text.slice(0, 5)}…${text.slice(-4)}`;
}

/**
 * The Messages app: one-to-one and group conversations among Nation members.
 * The list shows unread counts; opening a conversation shows its messages and
 * a composer. Only participants can read a conversation — the backend enforces
 * that boundary, and the UI only lists conversations the caller belongs to.
 */
export default function MessagesAppPage() {
  const { nationId, readOnly } = useActiveNation();
  const { identity } = useInternetIdentity();
  const myPrincipal = identity?.getPrincipal().toText() ?? "";

  const {
    data: conversations,
    isLoading,
    isError,
  } = useMyConversations(nationId);
  const { data: members } = useNationMembers(nationId);

  const startDirect = useStartDirectConversation();
  const createGroup = useCreateGroupConversation();

  const [openId, setOpenId] = useState<ConversationId | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [groupTitle, setGroupTitle] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [composerError, setComposerError] = useState<string | null>(null);

  const memberNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of members ?? []) {
      map.set(member.member.toText(), member.displayName);
    }
    return map;
  }, [members]);

  const others = useMemo(
    () =>
      (members ?? []).filter(
        (member) => member.member.toText() !== myPrincipal,
      ),
    [members, myPrincipal],
  );

  const ordered = useMemo(
    () =>
      [...(conversations ?? [])].sort((a, b) =>
        a.conversation.timestamp < b.conversation.timestamp
          ? 1
          : a.conversation.timestamp > b.conversation.timestamp
            ? -1
            : 0,
      ),
    [conversations],
  );

  const totalUnread = ordered.reduce(
    (sum, entry) => sum + Number(entry.unreadCount),
    0,
  );

  const titleFor = (entry: ConversationSummary): string => {
    const title = entry.conversation.title.trim();
    if (title.length > 0) return title;
    if (entry.conversation.kind === "direct") {
      const other = entry.conversation.participants.find(
        (participant) => participant.toText() !== myPrincipal,
      );
      if (other) {
        return memberNames.get(other.toText()) ?? shortPrincipal(other);
      }
    }
    return "Conversation";
  };

  const toggleSelected = (key: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const resetComposer = () => {
    setComposerOpen(false);
    setMode("direct");
    setGroupTitle("");
    setSelected(new Set());
    setComposerError(null);
  };

  const handleStartDirect = (other: Principal) => {
    setComposerError(null);
    startDirect.mutate(
      { nation: nationId, other },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "ok") {
            setOpenId(result.ok);
            resetComposer();
          } else {
            setComposerError(
              "That conversation could not be started. Please try again.",
            );
          }
        },
        onError: () => {
          setComposerError(
            "That conversation could not be started. Please try again.",
          );
        },
      },
    );
  };

  const handleCreateGroup = () => {
    const title = groupTitle.trim();
    if (title.length === 0 || selected.size === 0) return;
    setComposerError(null);
    const participants = others
      .filter((member) => selected.has(member.member.toText()))
      .map((member) => member.member);
    createGroup.mutate(
      { nation: nationId, title, participants, project: null },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "ok") {
            setOpenId(result.ok);
            resetComposer();
          } else {
            setComposerError(
              "That group could not be created. Please try again.",
            );
          }
        },
        onError: () => {
          setComposerError(
            "That group could not be created. Please try again.",
          );
        },
      },
    );
  };

  const openEntry = ordered.find((entry) => entry.conversation.id === openId);

  return (
    <OsAppPage appKey="messages">
      <div className="space-y-4">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Messages</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Conversations
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Direct and group conversations with the people you collaborate with.
            Only the people in a chat can read it.
          </p>
          <div className="rule-accent" />
        </header>

        {openEntry ? (
          <ChatThread
            conversationId={openEntry.conversation.id}
            memberNames={memberNames}
            onBack={() => setOpenId(null)}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {totalUnread > 0
                  ? `${totalUnread} unread ${totalUnread === 1 ? "message" : "messages"}`
                  : "You're all caught up"}
              </p>
              <Button
                type="button"
                data-ocid="os.messages.new_chat_button"
                onClick={() => {
                  setComposerOpen((open) => !open);
                  setComposerError(null);
                }}
                disabled={readOnly}
                className="min-h-[44px] gap-2"
              >
                <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                New chat
              </Button>
            </div>

            {readOnly ? (
              <p className="rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                Sign in to a Nation to start conversations. You are viewing the
                Sample Nation, which is read-only.
              </p>
            ) : null}

            {composerOpen && !readOnly ? (
              <div
                data-ocid="os.messages.composer_panel"
                className="space-y-3 rounded-lg border border-border bg-card p-3"
              >
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-ocid="os.messages.mode.tab"
                    onClick={() => setMode("direct")}
                    className={`min-h-[44px] flex-1 rounded-md border px-3 text-sm font-medium transition-colors ${
                      mode === "direct"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    Direct message
                  </button>
                  <button
                    type="button"
                    data-ocid="os.messages.mode.tab"
                    onClick={() => setMode("group")}
                    className={`min-h-[44px] flex-1 rounded-md border px-3 text-sm font-medium transition-colors ${
                      mode === "group"
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    Group chat
                  </button>
                </div>

                {mode === "group" ? (
                  <div className="space-y-1">
                    <label
                      htmlFor="group-title"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Group name
                    </label>
                    <Input
                      id="group-title"
                      data-ocid="os.messages.group_title_input"
                      value={groupTitle}
                      onChange={(event) => setGroupTitle(event.target.value)}
                      placeholder="e.g. Watershed restoration team"
                      className="min-h-[44px]"
                    />
                  </div>
                ) : null}

                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {mode === "direct"
                      ? "Choose a member"
                      : "Choose members to include"}
                  </p>
                  {others.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No other members are in this Nation yet.
                    </p>
                  ) : (
                    <ul className="max-h-56 space-y-1 overflow-y-auto">
                      {others.map((member) => {
                        const key = member.member.toText();
                        const isSelected = selected.has(key);
                        return (
                          <li key={key}>
                            <button
                              type="button"
                              data-ocid="os.messages.member_option"
                              onClick={() => {
                                if (mode === "direct") {
                                  handleStartDirect(member.member);
                                } else {
                                  toggleSelected(key);
                                }
                              }}
                              disabled={
                                mode === "direct" && startDirect.isPending
                              }
                              className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-md border px-3 text-left text-sm transition-colors ${
                                isSelected
                                  ? "border-primary bg-primary/10 text-foreground"
                                  : "border-border bg-card text-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="min-w-0 truncate">
                                {member.displayName}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {member.roleLabel}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {mode === "group" ? (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      data-ocid="os.messages.create_group_button"
                      onClick={handleCreateGroup}
                      disabled={
                        groupTitle.trim().length === 0 ||
                        selected.size === 0 ||
                        createGroup.isPending
                      }
                      className="min-h-[44px] gap-2"
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                      {createGroup.isPending ? "Creating…" : "Create group"}
                    </Button>
                  </div>
                ) : null}

                {composerError ? (
                  <p
                    data-ocid="os.messages.error_state"
                    className="text-xs text-destructive"
                  >
                    {composerError}
                  </p>
                ) : null}
              </div>
            ) : null}

            {isLoading ? (
              <p
                data-ocid="os.messages.loading_state"
                className="py-8 text-center text-sm text-muted-foreground"
              >
                Loading conversations…
              </p>
            ) : isError ? (
              <p
                data-ocid="os.messages.error_state"
                className="py-8 text-center text-sm text-destructive"
              >
                Conversations could not be loaded. Please try again.
              </p>
            ) : ordered.length === 0 ? (
              <div
                data-ocid="os.messages.empty_state"
                className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card px-4 py-10 text-center"
              >
                <MessageSquarePlus
                  className="h-8 w-8 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-foreground">
                  No conversations yet
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Start a direct message or create a group chat with the people
                  you work with.
                </p>
              </div>
            ) : (
              <ul data-ocid="os.messages.list" className="space-y-2">
                {ordered.map((entry, index) => {
                  const unread = Number(entry.unreadCount);
                  return (
                    <li key={entry.conversation.id.toString()}>
                      <button
                        type="button"
                        data-ocid={`os.messages.item.${index + 1}`}
                        onClick={() => setOpenId(entry.conversation.id)}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          {entry.conversation.kind === "group" ? (
                            <Users className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <MessageSquarePlus
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-foreground">
                              {titleFor(entry)}
                            </span>
                            <span className="shrink-0 text-[0.65rem] text-muted-foreground">
                              {formatRelativeActivity(
                                entry.conversation.timestamp,
                              )}
                            </span>
                          </span>
                          <span className="mt-0.5 flex items-center gap-2">
                            <span className="truncate text-xs text-muted-foreground">
                              {entry.conversation.kind === "group"
                                ? `Group · ${entry.conversation.participants.length} members`
                                : "Direct message"}
                            </span>
                            {unread > 0 ? (
                              <span
                                data-ocid={`os.messages.unread.${index + 1}`}
                                className="ml-auto inline-flex min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[0.65rem] font-semibold text-primary-foreground"
                                aria-label={`${unread} unread`}
                              >
                                {unread}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </OsAppPage>
  );
}
