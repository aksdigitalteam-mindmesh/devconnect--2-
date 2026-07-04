export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email: string;
  bio?: string;
  headline?: string;
  techStack?: string[];
  avatarUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Project {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerHeadline?: string;
  ownerAvatar?: string;
  title: string;
  description: string;
  techStack: string[];
  githubUrl?: string;
  liveUrl?: string;
  likesCount: number;
  createdAt: any;
  updatedAt: any;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorHeadline?: string;
  authorAvatar?: string;
  content: string;
  likesCount: number;
  createdAt: any;
}

export interface Chat {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageSenderId: string;
  lastMessageAt: any;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: any;
}

export interface Connection {
  id: string;
  userIds: string[];
  status: 'pending' | 'connected';
  senderId: string;
  receiverId: string;
  createdAt: any;
  updatedAt: any;
}
