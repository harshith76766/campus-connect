
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  MessageCircle,
  RefreshCw,
  Send,
  UserCircle,
} from "lucide-react";
import { supabase } from "../services/supabase";

type Student = {
  id: string;
  full_name: string;
  department: string | null;
  avatar_url: string | null;
};

type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
};

export default function Messages() {
  const navigate = useNavigate();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<string | null>(null);
  const userIdRef = useRef("");

  const [userId, setUserId] = useState("");
  const [contacts, setContacts] = useState<Student[]>([]);
  const [selected, setSelected] = useState<Student | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState("Connecting");
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
  );

  useEffect(() => {
    selectedRef.current = selected?.id || null;
  }, [selected]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  const loadUnreadCounts = useCallback(async (currentUserId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select("sender_id")
      .eq("receiver_id", currentUserId)
      .eq("is_read", false);

    if (error) throw error;

    const counts: Record<string, number> = {};

    (data || []).forEach((message) => {
      counts[message.sender_id] = (counts[message.sender_id] || 0) + 1;
    });

    setUnreadCounts(counts);
  }, []);

  const loadContacts = useCallback(async () => {
    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError) throw authError;

    const user = authData.user;

    if (!user) {
      navigate("/login");
      return;
    }

    setUserId(user.id);

    const { data: connectionData, error: connectionError } =
      await supabase
        .from("connection_requests")
        .select("sender_id, receiver_id")
        .eq("status", "accepted")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

    if (connectionError) throw connectionError;

    const contactIds = Array.from(
      new Set(
        (connectionData || []).map((connection) =>
          connection.sender_id === user.id
            ? connection.receiver_id
            : connection.sender_id
        )
      )
    );

    if (contactIds.length === 0) {
      setContacts([]);
      setSelected(null);
      setMessages([]);
      setUnreadCounts({});
      return;
    }

    const { data: studentData, error: studentError } =
      await supabase
        .from("student_directory")
        .select("id, full_name, department, avatar_url")
        .in("id", contactIds);

    if (studentError) throw studentError;

    setContacts((studentData || []) as Student[]);
    await loadUnreadCounts(user.id);
  }, [navigate, loadUnreadCounts]);

  const loadMessages = useCallback(
    async (contact: Student, currentUserId: string) => {
      setMessagesLoading(true);

      try {
        const { data, error: messageError } = await supabase
          .from("messages")
          .select("*")
          .or(
            `and(sender_id.eq.${currentUserId},receiver_id.eq.${contact.id}),and(sender_id.eq.${contact.id},receiver_id.eq.${currentUserId})`
          )
          .order("created_at", { ascending: true });

        if (messageError) throw messageError;

        setMessages((data || []) as Message[]);

        const { error: readError } = await supabase
          .from("messages")
          .update({ is_read: true })
          .eq("sender_id", contact.id)
          .eq("receiver_id", currentUserId)
          .eq("is_read", false);

        if (readError) throw readError;

        await loadUnreadCounts(currentUserId);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load messages."
        );
      } finally {
        setMessagesLoading(false);
      }
    },
    [loadUnreadCounts]
  );

  useEffect(() => {
    async function initialize() {
      try {
        await loadContacts();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load contacts."
        );
      } finally {
        setLoading(false);
      }
    }

    initialize();
  }, [loadContacts]);

  useEffect(() => {
    if (selected && userId) {
      loadMessages(selected, userId);
    } else {
      setMessages([]);
    }
  }, [selected, userId, loadMessages]);

  // Listen for all message events belonging to this user.
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`user-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${userId}`,
        },
        async (payload) => {
          const incoming = payload.new as Message;

          if (incoming.sender_id === selectedRef.current) {
            const contact = contacts.find(
              (item) => item.id === incoming.sender_id
            );

            if (contact) {
              await loadMessages(contact, userId);
            }
          } else {
            await loadUnreadCounts(userId);

            const sender = contacts.find(
              (item) => item.id === incoming.sender_id
            );

            if (
              notificationsEnabled &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              new Notification(
                sender?.full_name || "New campus message",
                {
                  body: incoming.content,
                  tag: `campus-message-${incoming.sender_id}`,
                }
              );
            }
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${userId}`,
        },
        async () => {
          await loadUnreadCounts(userId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [
    userId,
    contacts,
    notificationsEnabled,
    loadMessages,
    loadUnreadCounts,
  ]);

  // Listen for changes in the currently selected conversation.
  useEffect(() => {
    if (!selected || !userId) {
      setRealtimeStatus("Disconnected");
      return;
    }

    let active = true;

    const channel = supabase
      .channel(`conversation-${userId}-${selected.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const record = (payload.new || payload.old) as
            | Partial<Message>
            | undefined;

          if (!record) return;

          const belongs =
            (record.sender_id === userId &&
              record.receiver_id === selected.id) ||
            (record.sender_id === selected.id &&
              record.receiver_id === userId);

          if (belongs && active) {
            await loadMessages(selected, userId);
          }
        }
      )
      .subscribe((status) => {
        if (!active) return;

        setRealtimeStatus(
          status === "SUBSCRIBED"
            ? "Live"
            : status === "CHANNEL_ERROR" || status === "TIMED_OUT"
              ? "Connection error"
              : "Connecting"
        );
      });

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [selected, userId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setError("Your browser does not support notifications.");
      return;
    }

    const permission = await Notification.requestPermission();

    setNotificationsEnabled(permission === "granted");

    if (permission !== "granted") {
      setError("Notification permission was not granted.");
    } else {
      setError("");
    }
  }

  async function handleSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = newMessage.trim();

    if (!content || !selected || !userId || sending) return;

    setSending(true);
    setError("");

    try {
      const { error: sendError } = await supabase
        .from("messages")
        .insert({
          sender_id: userId,
          receiver_id: selected.id,
          content,
        });

      if (sendError) throw sendError;

      setNewMessage("");
      await loadMessages(selected, userId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Message could not be sent."
      );
    } finally {
      setSending(false);
    }
  }

  async function refreshMessages() {
    try {
      setError("");
      await loadContacts();

      if (selected && userId) {
        await loadMessages(selected, userId);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Refresh failed."
      );
    }
  }

  const filteredContacts = contacts.filter((contact) =>
    contact.full_name.toLowerCase().includes(search.toLowerCase())
  );

  function formatTime(value: string) {
    return new Date(value).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const totalUnread = Object.values(unreadCounts).reduce(
    (sum, count) => sum + count,
    0
  );

  if (loading) {
    return <div className="messages-loading">Loading messages...</div>;
  }

  return (
    <main className="messages-page">
      <header className="messages-topbar">
        <button
          className="messages-back"
          onClick={() => navigate("/dashboard")}
        >
          <ArrowLeft size={19} />
          Dashboard
        </button>

        <h1>
          <MessageCircle size={25} />
          Messages
          {totalUnread > 0 && (
            <span className="messages-total-unread">{totalUnread}</span>
          )}
        </h1>

        <div className="messages-top-actions">
          <button
            className="messages-notification-btn"
            onClick={enableNotifications}
            title="Enable browser notifications"
          >
            <Bell size={18} />
            {notificationsEnabled ? "Enabled" : "Enable alerts"}
          </button>

          <button
            className="messages-refresh"
            onClick={refreshMessages}
            title="Refresh conversations"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </header>

      {error && <div className="messages-error">{error}</div>}

      <section className="messages-layout">
        <aside
          className={`messages-sidebar ${
            selected ? "mobile-hidden" : ""
          }`}
        >
          <div className="messages-sidebar-heading">
            <h2>Connections</h2>
            <span>{contacts.length}</span>
          </div>

          <input
            className="messages-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search connections..."
          />

          <div className="messages-contact-list">
            {filteredContacts.length === 0 ? (
              <div className="messages-empty">
                <UserCircle size={35} />
                <p>
                  {contacts.length === 0
                    ? "You don't have any visible connections yet."
                    : "No matching connections."}
                </p>
                <button onClick={() => navigate("/campus-match")}>
                  Find students
                </button>
              </div>
            ) : (
              filteredContacts.map((contact) => (
                <button
                  key={contact.id}
                  className={`messages-contact ${
                    selected?.id === contact.id ? "selected" : ""
                  }`}
                  onClick={() => setSelected(contact)}
                >
                  <div className="messages-avatar">
                    {contact.avatar_url ? (
                      <img
                        src={contact.avatar_url}
                        alt={contact.full_name}
                      />
                    ) : (
                      contact.full_name.charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="messages-contact-info">
                    <strong>{contact.full_name}</strong>
                    <span>{contact.department || "Student"}</span>
                  </div>

                  {unreadCounts[contact.id] > 0 && (
                    <span className="messages-unread-badge">
                      {unreadCounts[contact.id]}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>

        <section
          className={`messages-chat ${
            !selected ? "mobile-hidden" : ""
          }`}
        >
          {!selected ? (
            <div className="messages-welcome">
              <MessageCircle size={55} />
              <h2>Your conversations</h2>
              <p>Select a connection to start messaging.</p>
            </div>
          ) : (
            <>
              <header className="messages-chat-header">
                <button
                  className="messages-mobile-back"
                  onClick={() => setSelected(null)}
                >
                  <ArrowLeft size={19} />
                </button>

                <div className="messages-avatar">
                  {selected.avatar_url ? (
                    <img
                      src={selected.avatar_url}
                      alt={selected.full_name}
                    />
                  ) : (
                    selected.full_name.charAt(0).toUpperCase()
                  )}
                </div>

                <div>
                  <strong>{selected.full_name}</strong>
                  <span>
                    {selected.department || "Campus connection"}
                  </span>
                </div>

                <span
                  className={`messages-live-status ${
                    realtimeStatus === "Live" ? "online" : ""
                  }`}
                >
                  {realtimeStatus}
                </span>
              </header>

              <div className="messages-history">
                {messagesLoading ? (
                  <p className="messages-placeholder">
                    Loading conversation...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="messages-placeholder">
                    <MessageCircle size={35} />
                    <p>No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const ownMessage = message.sender_id === userId;

                    return (
                      <div
                        key={message.id}
                        className={`messages-row ${
                          ownMessage ? "own" : "received"
                        }`}
                      >
                        <div className="messages-bubble">
                          <p>{message.content}</p>
                          <span>
                            {formatTime(message.created_at)}
                            {ownMessage && (
                              <span className="messages-read">
                                {message.is_read ? " • Read" : " • Sent"}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form className="messages-composer" onSubmit={handleSend}>
                <input
                  value={newMessage}
                  onChange={(event) => setNewMessage(event.target.value)}
                  placeholder="Write a message..."
                  maxLength={5000}
                  autoComplete="off"
                />

                <button
                  type="submit"
                  disabled={!newMessage.trim() || sending}
                  aria-label="Send message"
                >
                  <Send size={19} />
                </button>
              </form>
            </>
          )}
        </section>
      </section>
    </main>
  );
}
