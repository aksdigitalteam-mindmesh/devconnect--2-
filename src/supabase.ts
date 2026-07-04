/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta as any).env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = (import.meta as any).env.VITE_SUPABASE_ANON_KEY || '';

// Use valid placeholder values to prevent startup crash if keys are missing
const safeUrl = supabaseUrl && supabaseUrl.startsWith('http') ? supabaseUrl : 'https://placeholder.supabase.co';
const safeKey = supabaseAnonKey || 'placeholder-key';

export const supabase = createClient(safeUrl, safeKey);

export const isSupabaseConfigured = !!supabaseUrl && supabaseUrl.startsWith('http') && !!supabaseAnonKey;

export const SUPABASE_SETUP_SQL = `-- 1. CREATE USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  "displayName" TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  bio TEXT,
  headline TEXT,
  "techStack" TEXT[],
  "avatarUrl" TEXT,
  "githubUrl" TEXT,
  "linkedinUrl" TEXT,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CREATE PROJECTS TABLE
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "ownerId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "ownerName" TEXT NOT NULL,
  "ownerHeadline" TEXT,
  "ownerAvatar" TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  "techStack" TEXT[],
  "githubUrl" TEXT,
  "liveUrl" TEXT,
  "likesCount" INTEGER DEFAULT 0,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 3. CREATE PROJECT LIKES TABLE (COMPOSITE KEY)
CREATE TABLE IF NOT EXISTS project_likes (
  "projectId" UUID REFERENCES projects(id) ON DELETE CASCADE,
  "userId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY ("projectId", "userId")
);

-- 4. CREATE POSTS TABLE (FEED)
CREATE TABLE IF NOT EXISTS posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "authorId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "authorName" TEXT NOT NULL,
  "authorHeadline" TEXT,
  "authorAvatar" TEXT,
  content TEXT NOT NULL,
  "likesCount" INTEGER DEFAULT 0,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 5. CREATE POST LIKES TABLE (COMPOSITE KEY)
CREATE TABLE IF NOT EXISTS post_likes (
  "postId" UUID REFERENCES posts(id) ON DELETE CASCADE,
  "userId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY ("postId", "userId")
);

-- 6. CREATE CONNECTIONS TABLE
CREATE TABLE IF NOT EXISTS connections (
  id TEXT PRIMARY KEY,
  "userIds" TEXT[],
  status TEXT CHECK (status IN ('pending', 'connected')),
  "senderId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "receiverId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 7. CREATE CHATS TABLE
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  participants TEXT[],
  "lastMessage" TEXT,
  "lastMessageSenderId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "lastMessageAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 8. CREATE MESSAGES TABLE
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "chatId" TEXT REFERENCES chats(id) ON DELETE CASCADE,
  "senderId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  "receiverId" TEXT REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 9. ENABLE ROW LEVEL SECURITY (RLS) & POLICY BYPASS (FOR DEV MODE AND SIMPLICITY)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Dynamic policies to allow public reads and authenticated/anonymous updates
CREATE POLICY "Allow public select on users" ON users FOR SELECT USING (true);
CREATE POLICY "Allow public insert on users" ON users FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on users" ON users FOR UPDATE USING (true);

CREATE POLICY "Allow public select on projects" ON projects FOR SELECT USING (true);
CREATE POLICY "Allow public insert on projects" ON projects FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on projects" ON projects FOR UPDATE USING (true);

CREATE POLICY "Allow public select on project_likes" ON project_likes FOR SELECT USING (true);
CREATE POLICY "Allow public insert on project_likes" ON project_likes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete on project_likes" ON project_likes FOR DELETE USING (true);

CREATE POLICY "Allow public select on posts" ON posts FOR SELECT USING (true);
CREATE POLICY "Allow public insert on posts" ON posts FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on posts" ON posts FOR UPDATE USING (true);

CREATE POLICY "Allow public select on post_likes" ON post_likes FOR SELECT USING (true);
CREATE POLICY "Allow public insert on post_likes" ON post_likes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public delete on post_likes" ON post_likes FOR DELETE USING (true);

CREATE POLICY "Allow public select on connections" ON connections FOR SELECT USING (true);
CREATE POLICY "Allow public insert on connections" ON connections FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on connections" ON connections FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on connections" ON connections FOR DELETE USING (true);

CREATE POLICY "Allow public select on chats" ON chats FOR SELECT USING (true);
CREATE POLICY "Allow public insert on chats" ON chats FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on chats" ON chats FOR UPDATE USING (true);

CREATE POLICY "Allow public select on messages" ON messages FOR SELECT USING (true);
CREATE POLICY "Allow public insert on messages" ON messages FOR INSERT WITH CHECK (true);
`;
