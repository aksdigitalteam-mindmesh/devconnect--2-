import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';
import { Chat, Message, UserProfile } from '../types';
import { Send, Terminal, MessageSquare, Sparkles, User, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface MessagesProps {
  currentUserProfile: UserProfile;
  selectedChatUserId: string | null;
  setSelectedChatUserId: (userId: string | null) => void;
}

export default function Messages({ currentUserProfile, selectedChatUserId, setSelectedChatUserId }: MessagesProps) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [peers, setPeers] = useState<Record<string, UserProfile>>({});
  const [messageInput, setMessageInput] = useState('');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [loadingChats, setLoadingChats] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Helper: sorted deterministic chat ID
  const getChatId = (uid1: string, uid2: string) => {
    return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
  };

  // 1. Fetch all chats the user is part of
  useEffect(() => {
    let active = true;

    const fetchChats = async () => {
      try {
        const { data, error } = await supabase
          .from('chats')
          .select('*');

        if (error) throw error;

        if (active) {
          const chatsList: Chat[] = (data || [])
            .filter((c: any) => c.participants?.includes(currentUserProfile.id))
            .map((c: any) => ({
              id: c.id,
              participants: c.participants,
              lastMessage: c.lastMessage,
              lastMessageSenderId: c.lastMessageSenderId,
              lastMessageAt: c.lastMessageAt,
            }));

          const missingPeerIds: string[] = [];
          chatsList.forEach(chat => {
            const peerId = chat.participants.find((p: string) => p !== currentUserProfile.id);
            if (peerId && !peers[peerId] && !missingPeerIds.includes(peerId)) {
              missingPeerIds.push(peerId);
            }
          });

          // Client-side sort on lastMessageAt
          chatsList.sort((a, b) => {
            const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
            const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
            return bTime - aTime;
          });

          setChats(chatsList);
          setLoadingChats(false);

          // Batch fetch missing peers' profiles
          if (missingPeerIds.length > 0) {
            const fetchedPeers: Record<string, UserProfile> = { ...peers };
            await Promise.all(
              missingPeerIds.map(async (pId) => {
                const { data: userData, error: userError } = await supabase
                  .from('users')
                  .select('*')
                  .eq('id', pId)
                  .maybeSingle();

                if (!userError && userData) {
                  fetchedPeers[pId] = {
                    id: userData.id,
                    username: userData.username,
                    displayName: userData.displayName,
                    email: userData.email,
                    headline: userData.headline || 'Software Engineer',
                    avatarUrl: userData.avatarUrl || '',
                    createdAt: userData.createdAt,
                    updatedAt: userData.updatedAt,
                  };
                }
              })
            );
            setPeers(fetchedPeers);
          }
        }
      } catch (err) {
        console.error('Error fetching chats:', err);
      }
    };

    fetchChats();

    const channel = supabase
      .channel('public:chats')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, () => {
        fetchChats();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [currentUserProfile.id, peers]);

  // 2. Select Chat User ID triggers active chat selection
  useEffect(() => {
    if (selectedChatUserId) {
      const cId = getChatId(currentUserProfile.id, selectedChatUserId);
      setActiveChatId(cId);

      // Fetch peer profile if not yet fetched
      if (!peers[selectedChatUserId]) {
        supabase
          .from('users')
          .select('*')
          .eq('id', selectedChatUserId)
          .maybeSingle()
          .then(({ data: uData, error: uErr }) => {
            if (!uErr && uData) {
              setPeers(prev => ({
                ...prev,
                [selectedChatUserId]: {
                  id: uData.id,
                  username: uData.username,
                  displayName: uData.displayName,
                  email: uData.email,
                  headline: uData.headline || 'Software Engineer',
                  avatarUrl: uData.avatarUrl || '',
                  createdAt: uData.createdAt,
                  updatedAt: uData.updatedAt,
                }
              }));
            }
          });
      }
    } else {
      setActiveChatId(null);
    }
  }, [selectedChatUserId, currentUserProfile.id]);

  // 3. Subscribe to messages inside the active chat
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }

    let active = true;

    const fetchMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('chatId', activeChatId)
          .order('createdAt', { ascending: true });

        if (error) throw error;

        if (active) {
          const msgsList: Message[] = (data || []).map((msg: any) => ({
            id: msg.id,
            senderId: msg.senderId,
            receiverId: msg.receiverId,
            content: msg.content,
            createdAt: msg.createdAt,
          }));
          setMessages(msgsList);
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 100);
        }
      } catch (err) {
        console.error('Error loading chat messages:', err);
      }
    };

    fetchMessages();

    const channel = supabase
      .channel(`public:messages:${activeChatId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `chatId=eq.${activeChatId}` }, () => {
        fetchMessages();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [activeChatId]);

  // 4. Send message handler (atomic transaction set chat and message)
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !selectedChatUserId || !activeChatId) return;

    const content = messageInput.trim();
    setMessageInput('');

    try {
      // 1. Set Chat container
      const { error: chatError } = await supabase
        .from('chats')
        .upsert({
          id: activeChatId,
          participants: [currentUserProfile.id, selectedChatUserId],
          lastMessage: content,
          lastMessageSenderId: currentUserProfile.id,
          lastMessageAt: new Date().toISOString(),
        });

      if (chatError) throw chatError;

      // 2. Set Message entity
      const { error: msgError } = await supabase
        .from('messages')
        .insert({
          chatId: activeChatId,
          senderId: currentUserProfile.id,
          receiverId: selectedChatUserId,
          content: content,
          createdAt: new Date().toISOString(),
        });

      if (msgError) throw msgError;
    } catch (err) {
      console.error('Error sending message:', err);
    }
  };

  const activePeer = selectedChatUserId ? peers[selectedChatUserId] : null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 rounded-lg border border-slate-200 bg-white min-h-[550px] overflow-hidden shadow-sm">
      {/* Inbox Left Rail */}
      <div className="md:col-span-1 border-r border-slate-200 bg-slate-50/50 p-4 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-blue-600" />
          Terminal Conversations
        </h3>

        <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
          {loadingChats ? (
            <div className="flex justify-center py-10">
              <div className="h-5 w-5 animate-spin rounded-full border border-blue-600 border-t-transparent" />
            </div>
          ) : chats.length === 0 ? (
            <div className="py-12 text-center rounded border border-slate-200 bg-white shadow-xs">
              <Sparkles className="mx-auto h-6 w-6 text-slate-300 mb-2" />
              <p className="text-xs text-slate-650 font-mono">No active threads</p>
              <p className="text-[10px] text-slate-400 font-mono mt-1">Connect with peers to start messaging!</p>
            </div>
          ) : (
            chats.map((chat) => {
              const peerId = chat.participants.find((id) => id !== currentUserProfile.id) || '';
              const peerProfile = peers[peerId];
              const isSelected = selectedChatUserId === peerId;

              if (!peerProfile) return null;

              return (
                <button
                  key={chat.id}
                  onClick={() => setSelectedChatUserId(peerId)}
                  className={`w-full text-left flex items-center gap-3 p-3 rounded transition-all duration-150 border cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-200 shadow-xs'
                      : 'border-transparent bg-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  {peerProfile.avatarUrl ? (
                    <img
                      src={peerProfile.avatarUrl}
                      alt={peerProfile.displayName}
                      className="h-9 w-9 rounded object-cover border border-slate-100"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
                      {peerProfile.displayName[0]}
                    </div>
                  )}
                  <div className="flex-1 overflow-hidden">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 truncate">{peerProfile.displayName}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 truncate mt-0.5">{chat.lastMessage}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Thread Right Grid */}
      <div className="md:col-span-2 flex flex-col justify-between bg-white min-h-[500px]">
        {selectedChatUserId && activePeer ? (
          <>
            {/* Thread Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/50 p-4">
              <div className="flex items-center gap-3">
                {activePeer.avatarUrl ? (
                  <img src={activePeer.avatarUrl} alt={activePeer.displayName} className="h-9 w-9 rounded object-cover border border-slate-100" />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-700 border border-slate-200">
                    {activePeer.displayName[0]}
                  </div>
                )}
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{activePeer.displayName}</h4>
                  <p className="text-[10px] text-blue-600 font-mono line-clamp-1">{activePeer.headline}</p>
                </div>
              </div>

              <span className="text-[9px] font-mono text-slate-400 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                SECURE END-TO-END
              </span>
            </div>

            {/* Message History Scroller */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[380px]">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 space-y-2">
                  <Terminal className="h-6 w-6 text-slate-300" />
                  <p className="text-xs font-mono">No telemetry logs exchanged</p>
                  <p className="text-[10px] font-mono">Send an invitation message to kickstart collaboration.</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isOwn = msg.senderId === currentUserProfile.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] rounded px-4 py-2 text-xs leading-relaxed ${
                          isOwn
                            ? 'bg-blue-600 text-white rounded-br-none shadow-xs'
                            : 'bg-slate-100 text-slate-800 rounded-bl-none border border-slate-200'
                        }`}
                      >
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Form */}
            <form onSubmit={handleSendMessage} className="border-t border-slate-200 bg-slate-50/50 p-4">
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Enter secure message content..."
                  className="w-full rounded border border-slate-200 bg-white py-2.5 pr-12 pl-4 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all shadow-xs"
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim()}
                  className="absolute right-2.5 rounded bg-blue-600 hover:bg-blue-700 p-1.5 text-white disabled:opacity-50 transition-all duration-150 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-50 border border-slate-200 text-blue-600 shadow-xs">
              <MessageSquare className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Secure Direct Mailbox</h3>
              <p className="text-xs text-slate-400 font-mono mt-1">Select an active conversation on the left panel to begin.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
