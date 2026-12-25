import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Bell, Send, CheckCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../lib/firebase';
import { clampString, formatRelativeTime, humanizeFirestoreError } from '../lib/validation';
import type { AppNotification, ChatMessage, Conversation } from '../types';

export const MessagesPage: React.FC<{ initialConversationId?: string }> = ({
  initialConversationId,
}) => {
  const { user, profile, isVerified, refreshUnreadCount } = useAuth();
  const [tab, setTab] = useState<'chats' | 'notifications'>('chats');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>(initialConversationId || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    const convQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', uid),
      limit(40)
    );
    const unsub = onSnapshot(
      convQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
          .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
        setConversations(list);
        if (!activeConvId && list.length > 0) {
          setActiveConvId(list[0].id);
        }
      },
      (err) => setError(humanizeFirestoreError(err))
    );
    return unsub;
  }, [uid, activeConvId]);

  useEffect(() => {
    if (!uid || !activeConvId) {
      setMessages([]);
      return;
    }
    const msgQuery = query(
      collection(db, 'conversations', activeConvId, 'messages'),
      limit(100)
    );
    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
          .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
        setMessages(list);
      },
      (err) => setError(humanizeFirestoreError(err))
    );
    return unsub;
  }, [uid, activeConvId]);

  useEffect(() => {
    if (!uid) return;
    const nq = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsub = onSnapshot(
      nq,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setNotifications(list);
      },
      () => {
        // quiet notification error
      }
    );
    return unsub;
  }, [uid]);

  const activeConv = conversations.find((c) => c.id === activeConvId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeConv || !draft.trim()) return;
    if (!isVerified) {
      setError('Verify your email to send messages.');
      return;
    }
    const text = clampString(draft, 2000);
    setDraft('');
    try {
      await addDoc(collection(db, 'conversations', activeConv.id, 'messages'), {
        senderId: user.uid,
        senderName: clampString(profile?.fullName || user.displayName || 'Member', 120),
        text,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'conversations', activeConv.id), {
        lastMessage: clampString(text, 500),
        lastSenderId: user.uid,
        updatedAt: serverTimestamp(),
      });
      const recipientId = activeConv.participantIds.find((id) => id !== user.uid);
      if (recipientId) {
        await addDoc(collection(db, 'notifications'), {
          userId: recipientId,
          senderId: user.uid,
          title: `New message from ${clampString(profile?.fullName || 'Member', 60)}`,
          body: clampString(text, 400),
          type: 'message',
          read: false,
          linkTab: 'messages',
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      setError(humanizeFirestoreError(err));
    }
  };

  const markAsRead = async (notif: AppNotification) => {
    if (notif.read) return;
    await updateDoc(doc(db, 'notifications', notif.id), { read: true });
    await refreshUnreadCount();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-14 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#35A853]">Direct Communication</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-[#174C32]">
            Messages &amp; Notifications
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#E9F0E5] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('chats')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'chats' ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
            }`}
          >
            Conversations ({conversations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
              tab === 'notifications' ? 'bg-white text-[#174C32] shadow-sm' : 'text-[#20372A]/75'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            Notifications ({unreadCount})
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">
          {error}
        </div>
      )}

      {tab === 'notifications' ? (
        notifications.length === 0 ? (
          <div className="bg-white border border-[#D8E2D4] rounded-2xl p-10 text-center text-sm text-[#20372A]/75">
            You have no notifications yet.
          </div>
        ) : (
          <div className="bg-white border border-[#D8E2D4] rounded-xl divide-y divide-[#E9F0E5]">
            {notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => void markAsRead(n)}
                className={`p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  n.read ? 'bg-white' : 'bg-[#E9F0E5]/55'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-[#174C32]">{n.title}</p>
                  <p className="text-xs text-[#20372A]/80 mt-0.5">{n.body}</p>
                  <p className="text-[11px] text-[#20372A]/55 mt-1">
                    {n.type} &middot; {formatRelativeTime(n.createdAt)}
                  </p>
                </div>
                {n.read ? (
                  <CheckCheck className="h-4 w-4 text-[#35A853] shrink-0" />
                ) : (
                  <span className="text-[11px] font-semibold text-[#174C32] whitespace-nowrap">
                    Mark read
                  </span>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="bg-white border border-[#D8E2D4] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E9F0E5] max-h-[480px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="p-6 text-xs text-[#20372A]/65">
                No conversations yet. Send an inquiry on any marketplace listing to begin chatting
                with a seller.
              </p>
            ) : (
              conversations.map((c) => {
                const otherUid = c.participantIds.find((id) => id !== uid) || '';
                const otherName = c.participantNames?.[otherUid] || 'RawLoop Member';
                const selected = c.id === activeConvId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConvId(c.id)}
                    className={`w-full text-left px-4 py-3.5 border-b border-[#E9F0E5] transition-colors cursor-pointer ${
                      selected ? 'bg-[#E9F0E5]' : 'hover:bg-[#FAF9F3]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#174C32] truncate">
                        {otherName}
                      </span>
                      <span className="text-[11px] text-[#20372A]/55 shrink-0">
                        {formatRelativeTime(c.updatedAt)}
                      </span>
                    </div>
                    {c.listingTitle && (
                      <p className="text-[11px] font-medium text-[#35A853] truncate">
                        {c.listingTitle}
                      </p>
                    )}
                    <p className="text-xs text-[#20372A]/70 truncate mt-0.5">{c.lastMessage}</p>
                  </button>
                );
              })
            )}
          </aside>

          <div className="md:col-span-8 flex flex-col justify-between">
            {!activeConv ? (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#20372A]/65">
                Select a conversation to view messages.
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-[#E9F0E5]">
                  <p className="text-sm font-bold text-[#174C32]">
                    {activeConv.participantNames?.[
                      activeConv.participantIds.find((id) => id !== uid) || ''
                    ] || 'RawLoop Member'}
                  </p>
                  {activeConv.listingTitle && (
                    <p className="text-xs text-[#20372A]/65">Listing: {activeConv.listingTitle}</p>
                  )}
                </div>

                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px]">
                  {messages.map((m) => {
                    const mine = m.senderId === uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-xl px-3.5 py-2 text-sm ${
                            mine
                              ? 'bg-[#174C32] text-white'
                              : 'bg-[#E9F0E5] text-[#20372A]'
                          }`}
                        >
                          {m.text}
                        </div>
                        <span className="text-[10px] text-[#20372A]/50 mt-1">
                          {mine ? 'You' : m.senderName} &middot; {formatRelativeTime(m.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-3 border-t border-[#E9F0E5] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write a message..."
                    maxLength={2000}
                    className="flex-1 rounded-lg border border-[#D8E2D4] bg-[#FAF9F3] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#174C32]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#174C32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064B2F] cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
