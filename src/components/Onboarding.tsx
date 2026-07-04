import React, { useState } from 'react';
import { supabase } from '../supabase';
import { UserProfile } from '../types';
import { Terminal, Shield, Sparkles, Code2, AlertCircle, Check } from 'lucide-react';

interface OnboardingProps {
  userId: string;
  email: string;
  defaultDisplayName: string;
  defaultAvatarUrl: string;
  onComplete: (profile: UserProfile) => void;
  initialDbError?: string | null;
}

export default function Onboarding({ userId, email, defaultDisplayName, defaultAvatarUrl, onComplete, initialDbError }: OnboardingProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  
  const [techStack, setTechStack] = useState<string[]>([]);
  const [techInput, setTechInput] = useState('');

  const [checkingUsername, setCheckingUsername] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'none' | 'available' | 'taken' | 'invalid'>('none');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialDbError ? `Database setup error: ${initialDbError}. You may need to run the SQL schemas in Supabase SQL Editor.` : '');

  // Validate and check username uniqueness
  const handleUsernameChange = async (val: string) => {
    const clean = val.toLowerCase().trim().replace(/[^a-z0-9_]/g, '');
    setUsername(clean);

    if (clean.length < 3) {
      setUsernameStatus('invalid');
      return;
    }

    setCheckingUsername(true);
    setUsernameStatus('none');

    try {
      const { data, error } = await supabase
        .from('users')
        .select('username')
        .eq('username', clean)
        .maybeSingle();
      
      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setUsernameStatus('taken');
      } else {
        setUsernameStatus('available');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`Failed to check username availability: ${err.message || 'database error'}. Make sure your tables are created by running the schemas in the Supabase SQL Editor.`);
    } finally {
      setCheckingUsername(false);
    }
  };

  // Add tech tag helper
  const handleAddTech = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = techInput.trim().replace(/,/g, '');
      if (cleaned && !techStack.includes(cleaned) && techStack.length < 15) {
        setTechStack([...techStack, cleaned]);
        setTechInput('');
      }
    }
  };

  const handleRemoveTech = (tech: string) => {
    setTechStack(techStack.filter(t => t !== tech));
  };

  // Register Profile
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (usernameStatus !== 'available' || !displayName.trim()) {
      setErrorMsg('Please enter a valid, unique username and display name.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const profileData: UserProfile = {
      id: userId,
      username: username,
      displayName: displayName.trim(),
      email: email,
      headline: headline.trim() || 'Software Engineer',
      bio: bio.trim(),
      avatarUrl: defaultAvatarUrl || '',
      githubUrl: githubUrl.trim(),
      techStack: techStack,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      // Direct Doc registration using transaction-grade server constraints
      const { error } = await supabase
        .from('users')
        .insert({
          id: userId,
          username: profileData.username,
          displayName: profileData.displayName,
          email: profileData.email,
          headline: profileData.headline,
          bio: profileData.bio,
          avatarUrl: profileData.avatarUrl,
          githubUrl: profileData.githubUrl,
          techStack: profileData.techStack,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });

      if (error) throw error;

      onComplete(profileData);
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Database access denied. Please verify credentials or set up Supabase database tables.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white p-6 md:p-8 shadow-sm space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded bg-blue-600 shadow-xs">
            <span className="font-mono text-2xl font-bold text-white">&lt;/&gt;</span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Onboard DevConnect Registry</h2>
          <p className="text-xs text-slate-400 font-mono">Set up your peer identity to start broadcasting projects</p>
        </div>

        {errorMsg && (
          <div className="rounded border border-rose-200 bg-rose-50/50 p-3 flex items-center gap-2.5 text-xs text-rose-600 font-mono">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Username Input */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Choose Handle / Username</label>
            <div className="relative">
              <span className="absolute top-2.5 left-3 text-xs font-mono text-slate-400">@</span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => handleUsernameChange(e.target.value)}
                placeholder="linus_t"
                className="w-full rounded border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-7 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
              />
              <div className="absolute right-3 top-3">
                {checkingUsername ? (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border border-blue-600 border-t-transparent" />
                ) : usernameStatus === 'available' ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : usernameStatus === 'taken' || usernameStatus === 'invalid' ? (
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                ) : null}
              </div>
            </div>
            {usernameStatus === 'available' && <p className="text-[10px] text-emerald-600 font-mono">Handle is available</p>}
            {usernameStatus === 'taken' && <p className="text-[10px] text-rose-600 font-mono">Handle is already registered</p>}
            {usernameStatus === 'invalid' && <p className="text-[10px] text-slate-400 font-mono">Minimum 3 alphanumeric characters</p>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Display Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Full Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Linus Torvalds"
                className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none transition"
              />
            </div>

            {/* Headline */}
            <div className="space-y-1">
              <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Title / Headline</label>
              <input
                type="text"
                required
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Senior Backend Engineer"
                className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
              />
            </div>
          </div>

          {/* Tech stack */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Languages & Frameworks (Enter to add)</label>
            <div className="flex flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-slate-50 p-2 min-h-[38px]">
              {techStack.map((tech) => (
                <span key={tech} className="flex items-center gap-1 rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] text-slate-600 font-mono">
                  {tech}
                  <button type="button" onClick={() => handleRemoveTech(tech)} className="hover:text-rose-600 font-bold ml-0.5">
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                onKeyDown={handleAddTech}
                placeholder={techStack.length === 0 ? "e.g. Go, Rust, React" : ""}
                className="flex-1 min-w-[100px] bg-transparent text-xs text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">Bio / Engineering Philosophy</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="What makes you a passionate software developer? Share your philosophy."
              rows={3}
              className="w-full rounded border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none resize-none transition"
            />
          </div>

          {/* GitHub URL */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-slate-500 uppercase tracking-wider block">GitHub profile link (Optional)</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username"
              className="w-full rounded border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={usernameStatus !== 'available' || submitting}
            className="w-full flex items-center justify-center gap-2 rounded bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-50 transition-all duration-150 mt-6 cursor-pointer"
          >
            <Shield className="h-4 w-4" />
            {submitting ? 'Registering...' : 'Complete Registry Entry'}
          </button>
        </form>
      </div>
    </div>
  );
}
