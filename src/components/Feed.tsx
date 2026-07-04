import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Post, UserProfile } from '../types';
import { Send, Heart, Flame, Sparkles, MessageSquare, Terminal, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface FeedProps {
  currentUserProfile: UserProfile;
}

export default function Feed({ currentUserProfile }: FeedProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [newPostContent, setNewPostContent] = useState('');
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  // Read posts with real-time updates and fallbacks
  useEffect(() => {
    let active = true;

    const fetchPosts = async () => {
      try {
        const { data, error } = await supabase
          .from('posts')
          .select('*')
          .order('createdAt', { ascending: false });

        if (error) throw error;

        if (active) {
          const postsList: Post[] = (data || []).map(p => ({
            id: p.id,
            authorId: p.authorId,
            authorName: p.authorName,
            authorHeadline: p.authorHeadline || 'Software Engineer',
            authorAvatar: p.authorAvatar || '',
            content: p.content,
            likesCount: p.likesCount || 0,
            createdAt: p.createdAt,
          }));

          setPosts(postsList);
          setLoading(false);

          // Fetch current user likes
          if (currentUserProfile && postsList.length > 0) {
            const { data: likesData, error: likesError } = await supabase
              .from('post_likes')
              .select('postId')
              .eq('userId', currentUserProfile.id)
              .in('postId', postsList.map(p => p.id));

            if (!likesError && likesData) {
              const likedStatus: Record<string, boolean> = {};
              likesData.forEach(l => {
                likedStatus[l.postId] = true;
              });
              setLikedPosts(likedStatus);
            }
          }
        }
      } catch (error) {
        console.error('Error loading posts:', error);
        setLoading(false);
      }
    };

    fetchPosts();

    // Set up real-time updates
    const postChannel = supabase
      .channel('public:posts')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'posts' }, () => {
        fetchPosts();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(postChannel);
    };
  }, [currentUserProfile]);

  // Handle Create Post
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostContent.trim()) return;

    try {
      const { error } = await supabase
        .from('posts')
        .insert({
          authorId: currentUserProfile.id,
          authorName: currentUserProfile.displayName,
          authorHeadline: currentUserProfile.headline || 'Software Engineer',
          authorAvatar: currentUserProfile.avatarUrl || '',
          content: newPostContent.trim(),
          likesCount: 0,
        });

      if (error) throw error;
      setNewPostContent('');
    } catch (error) {
      console.error('Failed to create post:', error);
    }
  };

  // Handle Atomic Like/Unlike
  const handleLikePost = async (postId: string) => {
    const isLiked = likedPosts[postId];
    try {
      if (isLiked) {
        // Unlike post
        const { error: unlikeErr } = await supabase
          .from('post_likes')
          .delete()
          .eq('postId', postId)
          .eq('userId', currentUserProfile.id);

        if (unlikeErr) throw unlikeErr;

        const currentPost = posts.find(p => p.id === postId);
        const newCount = Math.max(0, (currentPost?.likesCount || 1) - 1);

        const { error: updateErr } = await supabase
          .from('posts')
          .update({ likesCount: newCount })
          .eq('id', postId);

        if (updateErr) throw updateErr;

        setLikedPosts(prev => ({ ...prev, [postId]: false }));
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, likesCount: newCount } : p));
      } else {
        // Like post
        const { error: likeErr } = await supabase
          .from('post_likes')
          .insert({
            postId: postId,
            userId: currentUserProfile.id,
          });

        if (likeErr) throw likeErr;

        const currentPost = posts.find(p => p.id === postId);
        const newCount = (currentPost?.likesCount || 0) + 1;

        const { error: updateErr } = await supabase
          .from('posts')
          .update({ likesCount: newCount })
          .eq('id', postId);

        if (updateErr) throw updateErr;

        setLikedPosts(prev => ({ ...prev, [postId]: true }));
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, likesCount: newCount } : p));
      }
    } catch (error) {
      console.error('Failed to update post like:', error);
    }
  };

  // Filter posts
  const filteredPosts = posts.filter(post => {
    const searchLower = searchTerm.toLowerCase();
    return (
      post.content.toLowerCase().includes(searchLower) ||
      post.authorName.toLowerCase().includes(searchLower) ||
      (post.authorHeadline && post.authorHeadline.toLowerCase().includes(searchLower))
    );
  });

  return (
    <div className="space-y-6">
      {/* Create Post Card */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <form onSubmit={handleCreatePost} className="space-y-4">
          <div className="flex gap-4">
            {currentUserProfile.avatarUrl ? (
              <img
                src={currentUserProfile.avatarUrl}
                alt={currentUserProfile.displayName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded object-cover border border-slate-100"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-700 border border-slate-200">
                {currentUserProfile.displayName[0]}
              </div>
            )}
            <div className="relative flex-1">
              <textarea
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                placeholder="What cool project or software engineering thought are you cooking today?"
                rows={3}
                className="w-full resize-none rounded border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none font-sans text-sm transition-all"
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="flex items-center gap-1.5 font-mono text-xs text-slate-400">
              <Terminal className="h-3.5 w-3.5 text-blue-500" />
              Markdown-friendly thought sharing
            </span>
            <button
              type="submit"
              disabled={!newPostContent.trim()}
              className="flex items-center gap-1.5 rounded bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Broadcast
            </button>
          </div>
        </form>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute top-3 left-4 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search thoughts, engineering insights, or specific tags..."
          className="w-full rounded border border-slate-200 bg-white py-2.5 pr-4 pl-11 text-sm text-slate-850 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none shadow-xs"
        />
      </div>

      {/* Feed Content */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm text-slate-400 font-mono">Querying decentralized social node...</p>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white py-16 text-center shadow-xs">
            <Sparkles className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-600">No developer thoughts matched your search query</p>
            <p className="text-xs text-slate-400 font-mono mt-1">Be the first to share your engineering wisdom!</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {filteredPosts.map((post) => {
              const isLiked = likedPosts[post.id];
              const formattedDate = post.createdAt 
                ? new Date(post.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : 'Connecting...';

              return (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 shadow-sm transition-all duration-200"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex gap-3">
                      {post.authorAvatar ? (
                        <img
                          src={post.authorAvatar}
                          alt={post.authorName}
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded object-cover border border-slate-100"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-700 border border-slate-200">
                          {post.authorName[0]}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{post.authorName}</h4>
                          <span className="text-[10px] font-mono text-slate-400">{formattedDate}</span>
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-1">{post.authorHeadline}</p>
                      </div>
                    </div>
                  </div>

                  {/* Post Content */}
                  <div className="mt-4 whitespace-pre-wrap text-sm text-slate-800 leading-relaxed font-sans">
                    {post.content}
                  </div>

                  {/* Post Actions */}
                  <div className="mt-5 flex items-center gap-6 border-t border-slate-100 pt-3">
                    <button
                      onClick={() => handleLikePost(post.id)}
                      className={`flex items-center gap-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                        isLiked ? 'text-rose-600' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isLiked ? 'fill-rose-600 stroke-rose-600' : ''}`} />
                      <span>{post.likesCount} {post.likesCount === 1 ? 'Like' : 'Likes'}</span>
                    </button>

                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer">
                      <MessageSquare className="h-4 w-4" />
                      <span>Peer Review</span>
                    </span>

                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
