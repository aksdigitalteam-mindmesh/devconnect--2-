import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { Project, UserProfile } from '../types';
import { Code2, Github, ExternalLink, Heart, Plus, Search, Tag, X, Terminal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ProjectsProps {
  currentUserProfile: UserProfile;
}

export default function Projects({ currentUserProfile }: ProjectsProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Search parameters
  const [searchTerm, setSearchTerm] = useState('');
  const [likedProjects, setLikedProjects] = useState<Record<string, boolean>>({});

  // New Project Fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);

  // Fetch projects in real-time
  useEffect(() => {
    let active = true;

    const fetchProjects = async () => {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .order('createdAt', { ascending: false });

        if (error) throw error;

        if (active) {
          const projectList: Project[] = (data || []).map(p => ({
            id: p.id,
            ownerId: p.ownerId,
            ownerName: p.ownerName,
            ownerHeadline: p.ownerHeadline || 'Developer',
            ownerAvatar: p.ownerAvatar || '',
            title: p.title,
            description: p.description,
            techStack: p.techStack || [],
            githubUrl: p.githubUrl || '',
            liveUrl: p.liveUrl || '',
            likesCount: p.likesCount || 0,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
          }));

          setProjects(projectList);
          setLoading(false);

          // Fetch user's liked status for each project
          if (currentUserProfile && projectList.length > 0) {
            const { data: likesData, error: likesError } = await supabase
              .from('project_likes')
              .select('projectId')
              .eq('userId', currentUserProfile.id)
              .in('projectId', projectList.map(p => p.id));

            if (!likesError && likesData) {
              const likedStatus: Record<string, boolean> = {};
              likesData.forEach(l => {
                likedStatus[l.projectId] = true;
              });
              setLikedProjects(likedStatus);
            }
          }
        }
      } catch (error) {
        console.error('Error loading projects:', error);
        setLoading(false);
      }
    };

    fetchProjects();

    // Set up real-time channel
    const projectChannel = supabase
      .channel('public:projects')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => {
        fetchProjects();
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(projectChannel);
    };
  }, [currentUserProfile]);

  // Handle adding custom technology tag
  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleanedTag = tagInput.trim().replace(/,/g, '');
      if (cleanedTag && !tags.includes(cleanedTag) && tags.length < 15) {
        setTags([...tags, cleanedTag]);
        setTagInput('');
      }
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  // Submit portfolio project
  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || tags.length === 0) return;

    try {
      const { error } = await supabase
        .from('projects')
        .insert({
          ownerId: currentUserProfile.id,
          ownerName: currentUserProfile.displayName,
          ownerHeadline: currentUserProfile.headline || 'Software Engineer',
          ownerAvatar: currentUserProfile.avatarUrl || '',
          title: title.trim(),
          description: description.trim(),
          techStack: tags,
          githubUrl: githubUrl.trim(),
          liveUrl: liveUrl.trim(),
          likesCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

      if (error) throw error;

      // Clear Form
      setTitle('');
      setDescription('');
      setGithubUrl('');
      setLiveUrl('');
      setTags([]);
      setShowAddForm(false);
    } catch (error) {
      console.error('Failed to create project:', error);
    }
  };

  // Handle Project Likes with exact transactional logic
  const handleLikeProject = async (projectId: string) => {
    const isLiked = likedProjects[projectId];

    try {
      if (isLiked) {
        const { error: unlikeErr } = await supabase
          .from('project_likes')
          .delete()
          .eq('projectId', projectId)
          .eq('userId', currentUserProfile.id);

        if (unlikeErr) throw unlikeErr;

        const currentProject = projects.find(p => p.id === projectId);
        const newCount = Math.max(0, (currentProject?.likesCount || 1) - 1);

        const { error: updateErr } = await supabase
          .from('projects')
          .update({ likesCount: newCount })
          .eq('id', projectId);

        if (updateErr) throw updateErr;

        setLikedProjects(prev => ({ ...prev, [projectId]: false }));
        setProjects(prev => prev.map(p => p.id === projectId ? { ...p, likesCount: newCount } : p));
      } else {
        const { error: likeErr } = await supabase
          .from('project_likes')
          .insert({
            projectId: projectId,
            userId: currentUserProfile.id,
          });

        if (likeErr) throw likeErr;

        const currentProject = projects.find(p => p.id === projectId);
        const newCount = (currentProject?.likesCount || 0) + 1;

        const { error: updateErr } = await supabase
          .from('projects')
          .update({ likesCount: newCount })
          .eq('id', projectId);

        if (updateErr) throw updateErr;

        setLikedProjects(prev => ({ ...prev, [projectId]: true }));
        setProjects(prev => prev.map(p => p.id === projectId ? { ...p, likesCount: newCount } : p));
      }
    } catch (error) {
      console.error('Failed to like project:', error);
    }
  };

  // Filter projects based on tech stack or title keywords
  const filteredProjects = projects.filter(proj => {
    const searchLower = searchTerm.toLowerCase();
    const matchesTitle = proj.title.toLowerCase().includes(searchLower);
    const matchesAuthor = proj.ownerName.toLowerCase().includes(searchLower);
    const matchesStack = proj.techStack.some(tech => tech.toLowerCase().includes(searchLower));
    return matchesTitle || matchesStack || matchesAuthor;
  });

  return (
    <div className="space-y-6">
      {/* Search and Share Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute top-3 left-4 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Query by technology (e.g., React, TypeScript, Rust, Go)..."
            className="w-full rounded border border-slate-200 bg-white py-2.5 pr-4 pl-11 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none shadow-xs"
          />
        </div>

        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center justify-center gap-1.5 rounded bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-blue-700 cursor-pointer"
        >
          {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showAddForm ? 'Cancel Showcase' : 'Showcase Project'}
        </button>
      </div>

      {/* Add Project Showcase Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
          >
            <form onSubmit={handleAddProject} className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Code2 className="h-4 w-4 text-blue-600" />
                Broadcast New Portfolio Project
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Project Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Decentralized Git Client"
                    className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Tech Stack (Type & hit Enter)</label>
                  <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-slate-50 p-1.5 min-h-[38px]">
                    {tags.map((tag) => (
                      <span key={tag} className="flex items-center gap-1 rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs text-slate-700 font-mono">
                        {tag}
                        <button type="button" onClick={() => handleRemoveTag(tag)} className="hover:text-rose-600">
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleAddTag}
                      placeholder={tags.length === 0 ? "e.g., NextJS, Go, Rust" : ""}
                      className="flex-1 min-w-[80px] bg-transparent px-1 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Project Architecture / Description</label>
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Elaborate on database schemas, server design, caching strategies, or engineering hurdles overcome..."
                  rows={4}
                  className="w-full rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none resize-none transition"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">GitHub Repository Link</label>
                  <div className="relative">
                    <Github className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/username/project"
                      className="w-full rounded border border-slate-200 bg-slate-50 py-2 pr-3 pl-10 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Live Preview / Demo Link</label>
                  <div className="relative">
                    <ExternalLink className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                    <input
                      type="url"
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder="https://project-demo.com"
                      className="w-full rounded border border-slate-200 bg-slate-50 py-2 pr-3 pl-10 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-100 pt-3">
                <button
                  type="submit"
                  disabled={!title.trim() || !description.trim() || tags.length === 0}
                  className="rounded bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-xs transition duration-150 disabled:opacity-50 cursor-pointer"
                >
                  Confirm Broadcast
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Projects Grid */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm text-slate-400 font-mono">Compiling engineering portfolio directory...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white py-16 text-center shadow-sm">
            <Code2 className="mx-auto h-8 w-8 text-slate-300 mb-3" />
            <p className="text-sm font-medium text-slate-600">No software engineering projects match your query</p>
            <p className="text-xs text-slate-400 font-mono mt-1">Refine your search tags or add your own portfolio!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            <AnimatePresence initial={false}>
              {filteredProjects.map((proj) => {
                const isLiked = likedProjects[proj.id];
                return (
                  <motion.div
                    key={proj.id}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 hover:border-slate-300 shadow-sm transition-all duration-200 gap-4"
                  >
                    {/* Project Header */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        {proj.ownerAvatar ? (
                          <img
                            src={proj.ownerAvatar}
                            alt={proj.ownerName}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 rounded object-cover border border-slate-100"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded bg-slate-100 text-sm font-bold text-slate-700 border border-slate-200">
                            {proj.ownerName[0]}
                          </div>
                        )}
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{proj.ownerName}</h4>
                          <p className="text-[10px] text-slate-500 font-mono line-clamp-1">{proj.ownerHeadline}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {proj.githubUrl && (
                          <a
                            href={proj.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition duration-150"
                          >
                            <Github className="h-4.5 w-4.5" />
                          </a>
                        )}
                        {proj.liveUrl && (
                          <a
                            href={proj.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded p-2 text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition duration-150"
                          >
                            <ExternalLink className="h-4.5 w-4.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Project Body */}
                    <div className="space-y-2">
                      <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        <Terminal className="h-4 w-4 text-blue-600" />
                        {proj.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap font-sans">
                        {proj.description}
                      </p>
                    </div>

                    {/* Tech Tags */}
                    <div className="flex flex-wrap gap-1.5 py-1">
                      {proj.techStack.map((tech) => (
                        <span key={tech} className="flex items-center gap-1 rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-mono text-slate-600">
                          <Tag className="h-2.5 w-2.5 text-blue-500" />
                          {tech}
                        </span>
                      ))}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                      <button
                        onClick={() => handleLikeProject(proj.id)}
                        className={`flex items-center gap-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                          isLiked ? 'text-rose-650' : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${isLiked ? 'fill-rose-600 stroke-rose-600' : ''}`} />
                        <span>{proj.likesCount} Appraisals</span>
                      </button>

                      <span className="text-[10px] font-mono text-slate-400">
                        System validated ID: #{proj.id.substring(0, 6)}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
