import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Connection, UserProfile } from '../types';
import { Users, Search, UserPlus, Check, X, MessageSquare, Briefcase, Code, Sparkles, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ConnectionsProps {
  currentUserProfile: UserProfile;
  setActiveTab: (tab: string) => void;
  setSelectedChatUserId: (userId: string | null) => void;
}

export default function Connections({ currentUserProfile, setActiveTab, setSelectedChatUserId }: ConnectionsProps) {
  const [engineers, setEngineers] = useState<UserProfile[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  // Helper to generate deterministic unique connection document ID
  const getConnectionId = (uid1: string, uid2: string) => {
    return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
  };

  // Fetch all engineers
  useEffect(() => {
    let active = true;

    const fetchEngineers = async () => {
      try {
        const { data, error } = await supabase
          .from('users')
          .select('*');

        if (error) throw error;

        if (active) {
          const list: UserProfile[] = (data || [])
            .filter((docSnap: any) => docSnap.id !== currentUserProfile.id)
            .map((docSnap: any) => ({
              id: docSnap.id,
              username: docSnap.username,
              displayName: docSnap.displayName,
              email: docSnap.email,
              bio: docSnap.bio || '',
              headline: docSnap.headline || 'Software Engineer',
              techStack: docSnap.techStack || [],
              avatarUrl: docSnap.avatarUrl || '',
              githubUrl: docSnap.githubUrl || '',
              linkedinUrl: docSnap.linkedinUrl || '',
              createdAt: docSnap.createdAt,
              updatedAt: docSnap.updatedAt,
            }));
          setEngineers(list);
        }
      } catch (error) {
        console.error('Error listing engineers:', error);
      }
    };

    fetchEngineers();

    const channel = supabase
      .channel('public:users_connections')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        fetchEngineers();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [currentUserProfile.id]);

  // Fetch all connections involving current user
  useEffect(() => {
    let active = true;

    const fetchConnections = async () => {
      try {
        const { data, error } = await supabase
          .from('connections')
          .select('*');

        if (error) throw error;

        if (active) {
          const list: Connection[] = (data || [])
            .filter((docSnap: any) => docSnap.userIds?.includes(currentUserProfile.id))
            .map((docSnap: any) => ({
              id: docSnap.id,
              userIds: docSnap.userIds,
              status: docSnap.status,
              senderId: docSnap.senderId,
              receiverId: docSnap.receiverId,
              createdAt: docSnap.createdAt,
              updatedAt: docSnap.updatedAt,
            }));
          setConnections(list);
          setLoading(false);
        }
      } catch (error) {
        console.error('Error fetching connections:', error);
        setLoading(false);
      }
    };

    fetchConnections();

    const channel = supabase
      .channel('public:connections')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'connections' }, () => {
        fetchConnections();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [currentUserProfile.id]);

  // Send connection request
  const handleConnectRequest = async (targetId: string) => {
    const connId = getConnectionId(currentUserProfile.id, targetId);
    try {
      const { error } = await supabase
        .from('connections')
        .upsert({
          id: connId,
          userIds: [currentUserProfile.id, targetId],
          status: 'pending',
          senderId: currentUserProfile.id,
          receiverId: targetId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      if (error) throw error;
    } catch (error) {
      console.error('Error making connection request:', error);
    }
  };

  // Accept incoming connection request
  const handleAcceptRequest = async (connId: string) => {
    try {
      const { error } = await supabase
        .from('connections')
        .update({
          status: 'connected',
          updatedAt: new Date().toISOString(),
        })
        .eq('id', connId);
      if (error) throw error;
    } catch (error) {
      console.error('Error accepting connection request:', error);
    }
  };

  // Reject / Cancel / Remove connection
  const handleRemoveConnection = async (connId: string) => {
    try {
      const { error } = await supabase
        .from('connections')
        .delete()
        .eq('id', connId);
      if (error) throw error;
    } catch (error) {
      console.error('Error deleting connection:', error);
    }
  };

  // Start chat with peer
  const handleStartChat = (peerId: string) => {
    setSelectedChatUserId(peerId);
    setActiveTab('messages');
  };

  // Categorize connection status by engineer ID
  const getConnectionStatusMap = () => {
    const map: Record<string, { status: 'pending' | 'connected' | 'none'; senderId: string; connId: string }> = {};
    connections.forEach((conn) => {
      const peerId = conn.userIds.find((id) => id !== currentUserProfile.id) || '';
      if (peerId) {
        map[peerId] = {
          status: conn.status,
          senderId: conn.senderId,
          connId: conn.id,
        };
      }
    });
    return map;
  };

  const connectionStatusMap = getConnectionStatusMap();

  // Search filter
  const filteredEngineers = engineers.filter((eng) => {
    const searchLower = searchTerm.toLowerCase();
    const nameMatch = eng.displayName.toLowerCase().includes(searchLower);
    const bioMatch = eng.bio?.toLowerCase().includes(searchLower) || false;
    const headlineMatch = eng.headline?.toLowerCase().includes(searchLower) || false;
    const stackMatch = eng.techStack?.some((tech) => tech.toLowerCase().includes(searchLower)) || false;

    return nameMatch || bioMatch || headlineMatch || stackMatch;
  });

  // Extract pending requests for the current user
  const incomingPendingRequests = connections.filter(
    (conn) => conn.status === 'pending' && conn.receiverId === currentUserProfile.id
  );

  return (
    <div className="space-y-6">
      {/* Pending Incoming Requests Section */}
      {incomingPendingRequests.length > 0 && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-blue-700 flex items-center gap-2 mb-4">
            <Users className="h-4 w-4" />
            Incoming Collaborator Invitations ({incomingPendingRequests.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {incomingPendingRequests.map((req) => {
              const peerId = req.senderId;
              const peer = engineers.find((eng) => eng.id === peerId);
              if (!peer) return null;

              return (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    {peer.avatarUrl ? (
                      <img src={peer.avatarUrl} alt={peer.displayName} className="h-10 w-10 rounded object-cover border border-slate-100" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-700 border border-slate-200">
                        {peer.displayName[0]}
                      </div>
                    )}
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{peer.displayName}</h4>
                      <p className="text-xs text-slate-500 line-clamp-1">{peer.headline}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAcceptRequest(req.id)}
                      className="rounded bg-blue-600 hover:bg-blue-700 p-2 text-white shadow-xs transition-all duration-150 cursor-pointer"
                      title="Accept Invitation"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleRemoveConnection(req.id)}
                      className="rounded border border-slate-200 bg-slate-50 hover:bg-rose-50 p-2 text-slate-500 hover:text-rose-600 hover:border-rose-200 transition-all duration-150 cursor-pointer"
                      title="Decline Invitation"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Discover & Search Header */}
      <div className="relative">
        <Search className="absolute top-3 left-4 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter engineers by tech stack (e.g. React, Python), title, or developer name..."
          className="w-full rounded border border-slate-200 bg-white py-2.5 pr-4 pl-11 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none shadow-xs"
        />
      </div>

      {/* Peer Directory */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm text-slate-400 font-mono">Querying network node directory...</p>
          </div>
        ) : filteredEngineers.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white py-16 text-center shadow-xs">
            <Users className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-600">No software engineers match your search criteria</p>
            <p className="text-xs text-slate-400 font-mono mt-1">Try searching for generic stacks like React, TS, Python, or SQL.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredEngineers.map((eng) => {
              const connInfo = connectionStatusMap[eng.id];
              const isPending = connInfo?.status === 'pending';
              const isConnected = connInfo?.status === 'connected';
              const isOutgoing = isPending && connInfo?.senderId === currentUserProfile.id;

              return (
                <motion.div
                  key={eng.id}
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 shadow-sm transition-all duration-250"
                >
                  <div className="space-y-4">
                    {/* Upper */}
                    <div className="flex gap-4">
                      {eng.avatarUrl ? (
                        <img
                          src={eng.avatarUrl}
                          alt={eng.displayName}
                          className="h-12 w-12 rounded object-cover border border-slate-100"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded bg-slate-100 text-base font-bold text-slate-700 border border-slate-200">
                          {eng.displayName[0]}
                        </div>
                      )}
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{eng.displayName}</h4>
                        <p className="text-xs text-blue-600 line-clamp-1">{eng.headline}</p>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">@{eng.username}</p>
                      </div>
                    </div>

                    {/* Bio */}
                    {eng.bio && (
                      <p className="text-xs text-slate-600 leading-relaxed font-sans line-clamp-2">
                        {eng.bio}
                      </p>
                    )}

                    {/* Tech stacks */}
                    {eng.techStack && eng.techStack.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {eng.techStack.slice(0, 5).map((tech) => (
                          <span
                            key={tech}
                            className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[9px] font-mono text-slate-600"
                          >
                            {tech}
                          </span>
                        ))}
                        {eng.techStack.length > 5 && (
                          <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[9px] font-mono text-slate-400">
                            +{eng.techStack.length - 5} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Connect Actions Footer */}
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-4 mt-5">
                    {isConnected ? (
                      <>
                        <button
                          onClick={() => handleStartChat(eng.id)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded bg-blue-600 hover:bg-blue-700 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-150 cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Direct Message
                        </button>
                        <button
                          onClick={() => handleRemoveConnection(connInfo.connId)}
                          className="rounded border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 px-3 py-2 text-xs text-slate-500 transition-all duration-150 cursor-pointer"
                          title="Disconnect Peer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : isPending ? (
                      isOutgoing ? (
                        <button
                          onClick={() => handleRemoveConnection(connInfo.connId)}
                          className="flex-1 flex items-center justify-center gap-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 py-2 text-xs text-slate-500 transition-all duration-150 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel Invitation
                        </button>
                      ) : (
                        <div className="flex-1 flex gap-2">
                          <button
                            onClick={() => handleAcceptRequest(connInfo.connId)}
                            className="flex-1 flex items-center justify-center gap-1.5 rounded bg-emerald-600 hover:bg-emerald-700 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-150 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            onClick={() => handleRemoveConnection(connInfo.connId)}
                            className="rounded border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 px-3 py-2 text-xs text-slate-500 transition-all duration-150 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )
                    ) : (
                      <button
                        onClick={() => handleConnectRequest(eng.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-blue-600" />
                        Connect Peer
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
