import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { UserProfile } from '../types';
import { User, Tag, Github, Linkedin, Briefcase, FileText, Check, Save, Edit3, X, Sparkles, Code2 } from 'lucide-react';
import { motion } from 'motion/react';

interface ProfileProps {
  currentUserProfile: UserProfile;
  setCurrentUserProfile: (profile: UserProfile) => void;
}

export default function Profile({ currentUserProfile, setCurrentUserProfile }: ProfileProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(currentUserProfile.displayName);
  const [headline, setHeadline] = useState(currentUserProfile.headline || '');
  const [bio, setBio] = useState(currentUserProfile.bio || '');
  const [githubUrl, setGithubUrl] = useState(currentUserProfile.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(currentUserProfile.linkedinUrl || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUserProfile.avatarUrl || '');
  
  const [techStack, setTechStack] = useState<string[]>(currentUserProfile.techStack || []);
  const [techInput, setTechInput] = useState('');
  
  // Custom project counting stats
  const [projectCount, setProjectCount] = useState(0);
  const [totalLikes, setTotalLikes] = useState(0);

  // Fetch stats (shared projects & accolades)
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data, error } = await supabase
          .from('projects')
          .select('likesCount')
          .eq('ownerId', currentUserProfile.id);

        if (error) throw error;

        if (data) {
          setProjectCount(data.length);
          let likes = 0;
          data.forEach((p) => {
            likes += p.likesCount || 0;
          });
          setTotalLikes(likes);
        }
      } catch (err) {
        console.warn('Silent stats fetch failure:', err);
      }
    };
    fetchStats();
  }, [currentUserProfile.id]);

  // Handle tech stack tags
  const handleAddTech = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = techInput.trim().replace(/,/g, '');
      if (cleaned && !techStack.includes(cleaned) && techStack.length < 20) {
        setTechStack([...techStack, cleaned]);
        setTechInput('');
      }
    }
  };

  const handleRemoveTech = (tech: string) => {
    setTechStack(techStack.filter(t => t !== tech));
  };

  // Submit profile changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;

    try {
      const updatedFields = {
        displayName: displayName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        githubUrl: githubUrl.trim(),
        linkedinUrl: linkedinUrl.trim(),
        avatarUrl: avatarUrl.trim(),
        techStack: techStack,
        updatedAt: new Date().toISOString()
      };

      const { error } = await supabase
        .from('users')
        .update(updatedFields)
        .eq('id', currentUserProfile.id);

      if (error) throw error;
      
      setCurrentUserProfile({
        ...currentUserProfile,
        ...updatedFields,
      });
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to update profile:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Header Block */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 md:p-8 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 h-24 w-24 bg-blue-500/5 rounded-full blur-2xl" />
        
        <div className="flex flex-col md:flex-row gap-6 items-center md:items-start justify-between">
          <div className="flex flex-col md:flex-row gap-5 items-center md:items-start">
            {currentUserProfile.avatarUrl ? (
              <img
                src={currentUserProfile.avatarUrl}
                alt={currentUserProfile.displayName}
                referrerPolicy="no-referrer"
                className="h-20 w-20 rounded object-cover border border-slate-100 shadow-xs"
              />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded bg-slate-100 text-3xl font-bold text-slate-700 border border-slate-200">
                {currentUserProfile.displayName[0]}
              </div>
            )}
            <div className="text-center md:text-left space-y-2">
              <div className="space-y-0.5">
                <h2 className="text-xl font-bold text-slate-900 flex items-center justify-center md:justify-start gap-2">
                  {currentUserProfile.displayName}
                  <Sparkles className="h-4 w-4 text-blue-600" />
                </h2>
                <p className="text-sm text-blue-600 font-mono font-semibold">
                  {currentUserProfile.headline || 'Software Engineer'}
                </p>
                <p className="text-xs text-slate-400 font-mono">@{currentUserProfile.username}</p>
              </div>

              {/* Stats Bar */}
              <div className="flex items-center gap-4 justify-center md:justify-start py-1">
                <div className="flex flex-col items-center md:items-start">
                  <span className="text-sm font-bold text-slate-800">{projectCount}</span>
                  <span className="text-[10px] text-slate-400 font-mono">Shared Projects</span>
                </div>
                <div className="h-6 w-[1px] bg-slate-200" />
                <div className="flex flex-col items-center md:items-start">
                  <span className="text-sm font-bold text-slate-800">{totalLikes}</span>
                  <span className="text-[10px] text-slate-400 font-mono">Appraisals</span>
                </div>
              </div>
            </div>
          </div>

          {!isEditing && (
            <button
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all duration-150 cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Modify Profile
            </button>
          )}
        </div>

        {/* Bio Readout */}
        {!isEditing && currentUserProfile.bio && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-2">Architectural Pitch / Bio</h4>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-sans">
              {currentUserProfile.bio}
            </p>
          </div>
        )}

        {/* Tech Stack Chips Readout */}
        {!isEditing && techStack.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4 space-y-2">
            <h4 className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Engineering Tech Stack</h4>
            <div className="flex flex-wrap gap-1.5">
              {techStack.map((tech) => (
                <span
                  key={tech}
                  className="rounded bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-mono text-slate-600"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Social Links Readout */}
        {!isEditing && (currentUserProfile.githubUrl || currentUserProfile.linkedinUrl) && (
          <div className="mt-6 border-t border-slate-100 pt-4 flex gap-4">
            {currentUserProfile.githubUrl && (
              <a
                href={currentUserProfile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-mono text-slate-500 hover:text-blue-600 transition-all duration-150"
              >
                <Github className="h-4 w-4 text-slate-400" />
                GitHub Portfolio
              </a>
            )}
            {currentUserProfile.linkedinUrl && (
              <a
                href={currentUserProfile.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs font-mono text-slate-500 hover:text-blue-600 transition-all duration-150"
              >
                <Linkedin className="h-4 w-4 text-slate-400" />
                LinkedIn Profile
              </a>
            )}
          </div>
        )}
      </div>

      {/* Profile Modification Form */}
      {isEditing && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Code2 className="h-4 w-4 text-blue-600" />
                Modify Developer Profile Registry
              </h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Linus Torvalds"
                  className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Headline / Professional Focus</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Staff Distributed Systems Architect | Rust & Go"
                  className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Avatar Image URL (Optional)</label>
              <input
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://images.unsplash.com/... or other image link"
                className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Architectural Pitch / Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Briefly state your core engineering values, design philosophies, and what you build..."
                rows={4}
                className="w-full rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none resize-none transition"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Tech Stack (Type & Hit Enter)</label>
              <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-slate-50 p-2 min-h-[38px]">
                {techStack.map((tech) => (
                  <span key={tech} className="flex items-center gap-1 rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs text-slate-700 font-mono">
                    {tech}
                    <button type="button" onClick={() => handleRemoveTech(tech)} className="hover:text-rose-600">
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  onKeyDown={handleAddTech}
                  placeholder={techStack.length === 0 ? "e.g., Kubernetes, React, Zig" : ""}
                  className="flex-1 min-w-[100px] bg-transparent px-1 text-xs text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">GitHub Link</label>
                <div className="relative">
                  <Github className="absolute top-2 left-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username"
                    className="w-full rounded border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">LinkedIn Link</label>
                <div className="relative">
                  <Linkedin className="absolute top-2 left-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full rounded border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="rounded border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded bg-blue-600 hover:bg-blue-700 px-5 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Commit registry updates
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
