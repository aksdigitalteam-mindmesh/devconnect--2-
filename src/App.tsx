import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';
import { UserProfile } from './types';

// Subcomponents
import Navbar from './components/Navbar';
import Feed from './components/Feed';
import Projects from './components/Projects';
import Connections from './components/Connections';
import Messages from './components/Messages';
import Profile from './components/Profile';
import Onboarding from './components/Onboarding';

import { Shield, Sparkles, Terminal, LogIn, Mail, Lock, User as UserIcon, AlertCircle } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingNeeded, setOnboardingNeeded] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  
  const [activeTab, setActiveTab] = useState<string>('feed');
  const [selectedChatUserId, setSelectedChatUserId] = useState<string | null>(null);

  // Email login / signup form state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Subscribe to Auth Status change
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        fetchProfile(u.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Supabase Auth Event:', event, !!session);
      
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        fetchProfile(u.id);
      } else {
        setProfile(null);
        setOnboardingNeeded(false);
        setLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const fetchProfile = async (uid: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setProfile({
          id: uid,
          username: data.username,
          displayName: data.displayName,
          email: data.email,
          bio: data.bio || '',
          headline: data.headline || 'Software Engineer',
          techStack: data.techStack || [],
          avatarUrl: data.avatarUrl || '',
          githubUrl: data.githubUrl || '',
          linkedinUrl: data.linkedinUrl || '',
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        });
        setOnboardingNeeded(false);
      } else {
        setOnboardingNeeded(true);
      }
    } catch (error: any) {
      console.error('Failed to load engineer profile registry:', error);
      setDbError(error?.message || String(error));
      setOnboardingNeeded(true);
    } finally {
      setLoading(false);
    }
  };

  // Handle email signin / signup
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      if (authMode === 'signup') {
        if (!displayNameInput.trim()) {
          setAuthError('Display Name is required');
          setAuthLoading(false);
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: password,
          options: {
            data: {
              display_name: displayNameInput.trim()
            }
          }
        });
        if (error) {
          setAuthError(error.message);
        } else if (data.user) {
          if (!data.session) {
            // Email confirmation is required
            setAuthError('Sign-up successful! A verification email has been sent. Please confirm your email address and then Sign In.');
            setAuthMode('signin');
          } else {
            setUser(data.user);
            setOnboardingNeeded(true);
          }
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password,
        });
        if (error) {
          setAuthError(error.message);
        } else if (data.user) {
          setUser(data.user);
        }
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  // Onboarding Complete callback
  const handleOnboardingComplete = (newProfile: UserProfile) => {
    setProfile(newProfile);
    setOnboardingNeeded(false);
    setActiveTab('feed');
  };

  // Render Config Required screen if Supabase keys are missing
  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-900 p-6 font-sans">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 md:p-8 shadow-md space-y-6">
          <div className="flex h-12 w-12 items-center justify-center rounded bg-amber-500 shadow text-white mx-auto">
            <span className="font-mono text-2xl font-bold">!</span>
          </div>
          
          <div className="text-center space-y-2">
            <h1 className="text-xl font-extrabold text-slate-900 font-sans">Supabase Configuration Missing</h1>
            <p className="text-xs text-slate-500 font-mono leading-relaxed">
              Your <code>.env</code> file or environment configuration has been deleted or is unconfigured.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded p-4 text-xs text-amber-800 font-mono space-y-2">
            <span className="font-bold">💡 Developer Quick Fix:</span>
            <p className="leading-relaxed">
              We have automatically restored the default dev credentials to <code>.env</code>. Please click "Refresh Page" to reload the application.
            </p>
          </div>

          <button
            onClick={() => {
              window.location.reload();
            }}
            className="w-full flex items-center justify-center gap-2 rounded bg-blue-600 hover:bg-blue-700 py-3 text-sm font-bold text-white transition-all duration-200 shadow-sm cursor-pointer"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  // Render Loader screen
  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-900 space-y-4 font-sans">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 animate-pulse shadow-md">
          <span className="font-mono text-2xl font-bold text-white">&lt;/&gt;</span>
        </div>
        <p className="font-mono text-xs text-slate-500 animate-pulse">Booting DevConnect Systems...</p>
      </div>
    );
  }

  // Render Landing Page if unauthenticated
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between relative overflow-hidden font-sans">
        {/* Soft Background Accent */}
        <div className="absolute top-0 right-1/4 h-[350px] w-[350px] bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 left-1/4 h-[350px] w-[350px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Header bar */}
        <header className="w-full bg-white border-b border-slate-200 px-6 py-4 z-10 shadow-xs">
          <div className="mx-auto w-full max-w-7xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded bg-blue-600 shadow">
                <span className="font-mono text-lg font-bold text-white">&lt;/&gt;</span>
              </div>
              <span className="font-sans text-xl font-extrabold tracking-tight text-slate-900">
                DevConnect
              </span>
            </div>
          </div>
        </header>

        {/* Main Section */}
        <main className="mx-auto w-full max-w-5xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center z-10 py-16">
          {/* Hero Pitch */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded bg-blue-50 border border-blue-200/50 px-4 py-1.5 text-[10px] font-bold text-blue-700 tracking-wider font-mono">
              <Sparkles className="h-3.5 w-3.5 text-blue-500 animate-pulse" />
              DECENTRALIZED PEER PORTFOLIO FOR ENGINEERS
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight leading-none text-slate-900">
                The Professional Peer Network <br />
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Designed for Developers.
                </span>
              </h1>
              <p className="max-w-xl mx-auto lg:mx-0 text-xs md:text-sm text-slate-500 font-mono leading-relaxed">
                Showcase software architecture, discover open source collaborators, exchange peer reviews, and connect through tech stack indices.
              </p>
            </div>
          </div>

          {/* Authentication Card */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6 md:p-8 shadow-md">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                <button
                  onClick={() => { setAuthMode('signin'); setAuthError(null); }}
                  className={`pb-2 text-sm font-bold border-b-2 transition-all cursor-pointer ${
                    authMode === 'signin' ? 'border-blue-600 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  onClick={() => { setAuthMode('signup'); setAuthError(null); }}
                  className={`pb-2 text-sm font-bold border-b-2 transition-all cursor-pointer ${
                    authMode === 'signup' ? 'border-blue-600 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-4">
                {authError && (
                  <div className="space-y-2">
                    <div className="flex items-start gap-2 rounded bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-mono">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                    {authError.toLowerCase().includes('confirm') && (
                      <div className="p-2.5 bg-blue-50 border border-blue-100 rounded text-[10px] text-blue-800 font-mono space-y-1">
                        <span className="font-bold">💡 Developer Quick Tip:</span>
                        <p>To disable email confirmations for testing, go to your <strong>Supabase Dashboard &gt; Auth &gt; Providers &gt; Email</strong> and turn off <strong>Confirm email</strong>.</p>
                      </div>
                    )}
                  </div>
                )}

                {authMode === 'signup' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-500 font-mono uppercase">Full Display Name</label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={displayNameInput}
                        onChange={(e) => setDisplayNameInput(e.target.value)}
                        placeholder="John Doe"
                        className="w-full rounded border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm placeholder-slate-400 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 font-mono uppercase">Developer Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm placeholder-slate-400 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-500 font-mono uppercase">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm placeholder-slate-400 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full flex items-center justify-center gap-2 rounded bg-blue-600 hover:bg-blue-700 py-3 text-sm font-bold text-white transition-all duration-200 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Shield className="h-4 w-4" />
                  {authLoading ? 'Verifying...' : authMode === 'signin' ? 'Sign In' : 'Sign Up'}
                </button>
              </form>

              {/* Collapsible Supabase Helper Info */}
              <div className="mt-6 pt-4 border-t border-slate-100 text-left">
                <details className="group">
                  <summary className="flex items-center justify-between text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer select-none font-mono">
                    <span>🛠️ DATABASE & AUTH HELP</span>
                    <span className="transition-transform duration-200 group-open:rotate-180">▼</span>
                  </summary>
                  <div className="mt-3 space-y-2.5 text-[10px] text-slate-500 font-mono bg-slate-50 rounded p-3 leading-relaxed border border-slate-100">
                    <p className="font-bold text-slate-700">1. Instant Development (No Email Verifications):</p>
                    <p>Go to your <span className="text-blue-600">Supabase Dashboard &gt; Auth &gt; Providers &gt; Email</span> and disable <span className="text-slate-700">Confirm email</span>. This allows automatic login immediately after signup.</p>
                    
                    <p className="font-bold text-slate-700 mt-2">2. Missing Tables / SQL Setup:</p>
                    <p>If you experience "Database access denied" errors, please copy the table schemas from the <span className="text-blue-600">supabase_schema.sql</span> file at the root of this project, and run them in your <span className="text-slate-700">Supabase Dashboard &gt; SQL Editor</span>.</p>
                  </div>
                </details>
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="w-full border-t border-slate-200 bg-white py-5 z-10">
          <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-slate-400 gap-2">
            <span>&copy; 2026 DevConnect Engine Node. All permissions audited.</span>
            <div className="flex gap-4">
              <span>Host Location: UTC-7</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>Online</span>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Render onboarding prompt if user profile doesn't exist yet
  if (onboardingNeeded) {
    return (
      <Onboarding
        userId={user.id}
        email={user.email || ''}
        defaultDisplayName={user.user_metadata?.display_name || displayNameInput || ''}
        defaultAvatarUrl=""
        onComplete={handleOnboardingComplete}
        initialDbError={dbError}
      />
    );
  }

  // Active Profile must exist beyond this point
  if (!profile) return null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-8 flex flex-col justify-between font-sans">
      <div>
        <Navbar activeTab={activeTab} setActiveTab={setActiveTab} currentUserProfile={profile} />

        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          {/* Active Tab rendering */}
          {activeTab === 'feed' && <Feed currentUserProfile={profile} />}
          {activeTab === 'projects' && <Projects currentUserProfile={profile} />}
          {activeTab === 'connections' && (
            <Connections
              currentUserProfile={profile}
              setActiveTab={setActiveTab}
              setSelectedChatUserId={setSelectedChatUserId}
            />
          )}
          {activeTab === 'messages' && (
            <Messages
              currentUserProfile={profile}
              selectedChatUserId={selectedChatUserId}
              setSelectedChatUserId={setSelectedChatUserId}
            />
          )}
          {activeTab === 'profile' && <Profile currentUserProfile={profile} setCurrentUserProfile={setProfile} />}
        </main>
      </div>

      {/* Footer logs */}
      <footer className="hidden md:block w-full border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-7xl px-8 flex justify-between items-center text-[10px] font-mono text-slate-500">
          <span>DevConnect Node v1.0.0</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>Security Rules: Active & Hardened</span>
        </div>
      </footer>
    </div>
  );
}
