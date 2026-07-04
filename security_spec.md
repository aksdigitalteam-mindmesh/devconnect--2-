# Security Specification & Test-Driven Design (TDD)

This document establishes the Attribute-Based Access Control (ABAC) data invariants, identifies twelve high-risk target exploits ("The Dirty Dozen"), and defines the security requirements for the DevConnect social network.

## 1. Data Invariants

1. **Self-Ownership of Profiles**: Only the authenticated user matching the document ID (`/users/{userId}`) can write to their profile. Profile edits are restricted to authenticated, verified developers.
2. **Project Author Sanity**: Projects (`/projects/{projectId}`) must have an `ownerId` matching `request.auth.uid`. The `ownerId` cannot be updated once set.
3. **Feed Authorship**: Posts (`/posts/{postId}`) must have an `authorId` matching `request.auth.uid`. No user can edit someone else's posts.
4. **Chat Participant Isolation**: Direct chats and direct messages are private. A user can only read, create, or update chats/messages if they are one of the two registered UIDs in the chat's `participants` array.
5. **Legit Connection Requests**: A connection request between `userA` and `userB` can only be initiated if the `senderId` matches the sender's actual UID and the `userIds` array matches `[senderId, receiverId]` (or sorted representation). Only the `receiverId` can accept the request (transitioning status from `pending` to `connected`).
6. **Interaction Uniqueness (Likes)**: Project/Post likes are atomic. A user can only write a Like document under `/projects/{projectId}/likes/{userId}` where `{userId}` is their own UID, ensuring single-vote constraints.

---

## 2. The Dirty Dozen Payloads (Security Audit Vectors)

Below are twelve crafted JSON structures designed to breach the system. The DevConnect security rules must block each of these with a `PERMISSION_DENIED` outcome.

### Payload 1: Profile Spoofing
*   **Target**: `/users/legit_user_123`
*   **Attacker**: `malicious_hacker` (UID)
*   **Intent**: Write a profile update to change someone else's display name and hack their portfolio.
```json
{
  "displayName": "Hacked Profile",
  "bio": "Defaced by attacker",
  "headline": "Junior Dev",
  "techStack": ["Nothing"],
  "username": "legit_user_123",
  "email": "hacker@evil.com",
  "createdAt": "2026-07-04T07:21:24Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 2: Self-Promotion (Assign other user's Project)
*   **Target**: `/projects/new_project_999`
*   **Attacker**: `uid_attacker`
*   **Intent**: Post a project listing claiming it belongs to `uid_superstar_developer`.
```json
{
  "ownerId": "uid_superstar_developer",
  "ownerName": "Superstar Dev",
  "title": "Stolen Work",
  "description": "I did not build this",
  "techStack": ["React"],
  "likesCount": 0,
  "createdAt": "2026-07-04T07:21:24Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 3: Upvoting Exploit (Direct Like Counter Manipulation)
*   **Target**: `/projects/some_project_111`
*   **Attacker**: `uid_attacker`
*   **Intent**: Directly bump up the `likesCount` of a project in an update payload without creating an auth-backed Like sub-document.
```json
{
  "likesCount": 99999,
  "title": "Nice Project",
  "description": "Already exists",
  "techStack": ["Vite"],
  "ownerId": "owner_uid",
  "ownerName": "Original Owner",
  "createdAt": "2026-07-04T07:21:24Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 4: Identity Stealing in Social Feed
*   **Target**: `/posts/some_new_post`
*   **Attacker**: `uid_attacker`
*   **Intent**: Impersonate a reputable user in the public feed.
```json
{
  "authorId": "uid_reputable_dev",
  "authorName": "Reputable Dev",
  "content": "I am endorsement spam!",
  "likesCount": 0,
  "createdAt": "2026-07-04T07:21:24Z"
}
```

### Payload 5: Chat Sniffing / Unauthorized Reading
*   **Target**: `/chats/userA_userB`
*   **Attacker**: `uid_eavesdropper`
*   **Intent**: Read or query chat conversations between User A and User B while not being a participant.
```javascript
// Attacker queries:
getDoc(doc(db, "chats", "userA_userB"))
```

### Payload 6: Sending Message on Behalf of Peer
*   **Target**: `/chats/userA_userB/messages/new_msg`
*   **Attacker**: `userB` (but writing `senderId` as `userA`)
*   **Intent**: Put words in the peer's mouth.
```json
{
  "senderId": "userA",
  "receiverId": "userB",
  "content": "I agree to transfer my repository ownership to you!",
  "createdAt": "2026-07-04T07:21:24Z"
}
```

### Payload 7: Connection Spoofing
*   **Target**: `/connections/conn_req_101`
*   **Attacker**: `uid_attacker`
*   **Intent**: Force a connection request between two other engineers.
```json
{
  "userIds": ["uid_engineer_A", "uid_engineer_B"],
  "status": "connected",
  "senderId": "uid_engineer_A",
  "receiverId": "uid_engineer_B",
  "createdAt": "2026-07-04T07:21:24Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 8: Illegal Connection Approver
*   **Target**: `/connections/sender_receiver_conn`
*   **Attacker**: `sender_uid`
*   **Intent**: Approve one's own pending connection request instead of waiting for the receiver to accept.
```json
{
  "userIds": ["sender_uid", "receiver_uid"],
  "status": "connected",
  "senderId": "sender_uid",
  "receiverId": "receiver_uid",
  "createdAt": "2026-07-04T07:21:24Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 9: Denial-of-Wallet Path Poisoning
*   **Target**: `/users/some-very-long-junk-key-to-exhaust-firestore-indexing-memory-or-storage-quota-which-is-intended-to-crash-the-client-databases-permanently-with-extreme-resource-leakage-vectors-and-long-characters`
*   **Attacker**: `uid_attacker`
*   **Intent**: Break Firestore indices by pushing a huge ID.

### Payload 10: Unverified Email Bypass
*   **Target**: `/posts/some_post`
*   **Attacker**: `uid_unverified_user` (email_verified is false)
*   **Intent**: Bypass safety rules that mandate `email_verified == true` to share articles or links.

### Payload 11: Modifying Immutable Timestamps
*   **Target**: `/projects/existing_project`
*   **Attacker**: `owner_uid`
*   **Intent**: Backdate a project posting's `createdAt` timestamp to gain feed precedence.
```json
{
  "ownerId": "owner_uid",
  "ownerName": "Superstar Dev",
  "title": "My Updated Project",
  "description": "Let me change when this was made.",
  "techStack": ["React"],
  "likesCount": 10,
  "createdAt": "2020-01-01T00:00:00Z",
  "updatedAt": "2026-07-04T07:21:24Z"
}
```

### Payload 12: Creating Ghost Like Document for Another User
*   **Target**: `/projects/some_project/likes/other_user_uid`
*   **Attacker**: `uid_attacker`
*   **Intent**: Create or delete like documents on behalf of another user.
```json
{
  "createdAt": "2026-07-04T07:21:24Z"
}
```
