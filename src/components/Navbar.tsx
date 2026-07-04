import { supabase } from '../supabase';
import { LogOut, MessageSquare, Code, Users, SquareTerminal, User2 } from 'lucide-react';
import { UserProfile } from '../types';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUserProfile: UserProfile | null;
}

export default function Navbar({ activeTab, setActiveTab, currentUserProfile }: NavbarProps) {
  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const navItems = [
    { id: 'feed', label: 'Feed', icon: SquareTerminal },
    { id: 'projects', label: 'Projects', icon: Code },
    { id: 'connections', label: 'Network', icon: Users },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'profile', label: 'Profile', icon: User2 },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded bg-blue-600 shadow">
            <span className="font-mono text-lg font-bold text-white">&lt;/&gt;</span>
          </div>
          <span className="font-sans text-xl font-extrabold tracking-tight text-slate-900">
            DevConnect
          </span>
        </div>

        {/* Navigation Items */}
        <nav className="hidden md:flex space-x-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded text-sm font-medium transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-blue-50 text-blue-600 border border-blue-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User Info / Logout */}
        <div className="flex items-center gap-4">
          {currentUserProfile && (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setActiveTab('profile')}
                className="hidden lg:flex flex-col items-end text-right cursor-pointer"
              >
                <span className="text-sm font-semibold text-slate-800 leading-tight">
                  {currentUserProfile.displayName}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  @{currentUserProfile.username}
                </span>
              </button>
              {currentUserProfile.avatarUrl ? (
                <img
                  src={currentUserProfile.avatarUrl}
                  alt={currentUserProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 cursor-pointer rounded border border-slate-200 object-cover"
                  onClick={() => setActiveTab('profile')}
                />
              ) : (
                <div
                  onClick={() => setActiveTab('profile')}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-slate-200 bg-slate-100 text-sm font-bold text-slate-700"
                >
                  {currentUserProfile.displayName[0]}
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleSignOut}
            title="Log Out"
            className="flex h-9 w-9 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-all duration-150 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 z-50 w-full border-t border-slate-200 bg-white/95 py-2 backdrop-blur-md shadow-lg">
        <div className="flex justify-around px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded text-[10px] font-medium transition-all duration-150 cursor-pointer ${
                  isActive ? 'text-blue-600 font-semibold' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
