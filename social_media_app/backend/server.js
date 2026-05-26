const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { initDatabase, dbRun, dbAll, dbGet } = require('./database');

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

// Initialize Database
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

// --- API ROUTES ---

// 1. AUTHENTICATION

// Register
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password, bio, avatar } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({ error: "Username, email, and password are required" });
  }

  try {
    // Check if user exists
    const existingUser = await dbGet(
      "SELECT id FROM users WHERE username = ? OR email = ?",
      [username.trim(), email.trim()]
    );

    if (existingUser) {
      return res.status(400).json({ error: "Username or email already exists" });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Default avatar if none provided
    const userAvatar = avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${username.trim()}`;
    const userBio = bio || "Hello, I am new here!";

    const result = await dbRun(
      "INSERT INTO users (username, email, password, bio, avatar) VALUES (?, ?, ?, ?, ?)",
      [username.trim(), email.trim(), hashedPassword, userBio, userAvatar]
    );

    const newUser = await dbGet(
      "SELECT id, username, email, bio, avatar, created_at FROM users WHERE id = ?",
      [result.id]
    );

    res.status(201).json(newUser);
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { identifier, password } = req.body; // identifier can be username or email

  if (!identifier || !password) {
    return res.status(400).json({ error: "Username/Email and password are required" });
  }

  try {
    const user = await dbGet(
      "SELECT * FROM users WHERE username = ? OR email = ?",
      [identifier.trim(), identifier.trim()]
    );

    if (!user) {
      return res.status(400).json({ error: "Invalid username/email or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid username/email or password" });
    }

    // Remove password hash from response
    delete user.password;
    res.json(user);
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});


// 2. POSTS

// Get posts (all, specific user, or follow feed)
app.get('/api/posts', async (req, res) => {
  const { userId, feed, requestingUserId } = req.query;
  const reqUserId = requestingUserId ? parseInt(requestingUserId) : 0;

  try {
    let sql = `
      SELECT p.*, u.username, u.avatar,
             (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as likes_count,
             (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
             (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
      FROM posts p
      JOIN users u ON p.user_id = u.id
    `;
    let params = [reqUserId];

    if (userId) {
      sql += " WHERE p.user_id = ?";
      params.push(parseInt(userId));
    } else if (feed === 'true' && reqUserId) {
      sql += `
        WHERE p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)
        OR p.user_id = ?
      `;
      params.push(reqUserId, reqUserId);
    }

    sql += " ORDER BY p.created_at DESC";

    const posts = await dbAll(sql, params);
    res.json(posts);
  } catch (error) {
    console.error("Get posts error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create post
app.post('/api/posts', async (req, res) => {
  const { user_id, content, image_url } = req.body;

  if (!user_id || !content) {
    return res.status(400).json({ error: "User ID and content are required" });
  }

  try {
    const result = await dbRun(
      "INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)",
      [parseInt(user_id), content.trim(), image_url ? image_url.trim() : null]
    );

    // Fetch the newly created post with author details
    const newPost = await dbGet(
      `SELECT p.*, u.username, u.avatar, 0 as likes_count, 0 as comments_count, 0 as is_liked
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
      [result.id]
    );

    res.status(201).json(newPost);
  } catch (error) {
    console.error("Create post error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Like/Unlike post
app.post('/api/posts/:id/like', async (req, res) => {
  const postId = parseInt(req.params.id);
  const { user_id } = req.body;

  if (!user_id) {
    return res.status(400).json({ error: "User ID is required" });
  }

  const userId = parseInt(user_id);

  try {
    // Check if like exists
    const like = await dbGet(
      "SELECT 1 FROM likes WHERE post_id = ? AND user_id = ?",
      [postId, userId]
    );

    let liked = false;
    if (like) {
      // Unlike
      await dbRun("DELETE FROM likes WHERE post_id = ? AND user_id = ?", [postId, userId]);
    } else {
      // Like
      await dbRun("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [postId, userId]);
      liked = true;
    }

    // Get updated like count
    const countResult = await dbGet("SELECT COUNT(*) as count FROM likes WHERE post_id = ?", [postId]);
    res.json({ liked, likes_count: countResult.count });
  } catch (error) {
    console.error("Like post error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});


// 3. COMMENTS

// Get comments for a post
app.get('/api/posts/:id/comments', async (req, res) => {
  const postId = parseInt(req.params.id);

  try {
    const comments = await dbAll(
      `SELECT c.*, u.username, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [postId]
    );
    res.json(comments);
  } catch (error) {
    console.error("Get comments error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Add comment to a post
app.post('/api/posts/:id/comments', async (req, res) => {
  const postId = parseInt(req.params.id);
  const { user_id, content } = req.body;

  if (!user_id || !content) {
    return res.status(400).json({ error: "User ID and content are required" });
  }

  try {
    const result = await dbRun(
      "INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)",
      [postId, parseInt(user_id), content.trim()]
    );

    const newComment = await dbGet(
      `SELECT c.*, u.username, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [result.id]
    );

    res.status(201).json(newComment);
  } catch (error) {
    console.error("Add comment error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});


// 4. USER PROFILES & FOLLOWS

// Get user profile detail
app.get('/api/users/:id', async (req, res) => {
  const targetUserId = parseInt(req.params.id);
  const { requestingUserId } = req.query;
  const reqUserId = requestingUserId ? parseInt(requestingUserId) : 0;

  try {
    const profile = await dbGet(
      "SELECT id, username, email, bio, avatar, created_at FROM users WHERE id = ?",
      [targetUserId]
    );

    if (!profile) {
      return res.status(404).json({ error: "User profile not found" });
    }

    // Get statistics
    const postsCount = await dbGet("SELECT COUNT(*) as count FROM posts WHERE user_id = ?", [targetUserId]);
    const followersCount = await dbGet("SELECT COUNT(*) as count FROM follows WHERE following_id = ?", [targetUserId]);
    const followingCount = await dbGet("SELECT COUNT(*) as count FROM follows WHERE follower_id = ?", [targetUserId]);

    // Check if requested user follows target user
    let isFollowing = false;
    if (reqUserId && reqUserId !== targetUserId) {
      const follow = await dbGet(
        "SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?",
        [reqUserId, targetUserId]
      );
      isFollowing = !!follow;
    }

    res.json({
      ...profile,
      posts_count: postsCount.count,
      followers_count: followersCount.count,
      following_count: followingCount.count,
      is_following: isFollowing
    });
  } catch (error) {
    console.error("Get user profile error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update profile bio and avatar
app.put('/api/users/profile', async (req, res) => {
  const { user_id, bio, avatar } = req.body;

  if (!user_id) {
    return res.status(400).json({ error: "User ID is required" });
  }

  try {
    await dbRun(
      "UPDATE users SET bio = ?, avatar = ? WHERE id = ?",
      [bio.trim(), avatar.trim(), parseInt(user_id)]
    );

    const updatedUser = await dbGet(
      "SELECT id, username, email, bio, avatar, created_at FROM users WHERE id = ?",
      [parseInt(user_id)]
    );

    res.json(updatedUser);
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Follow/Unfollow user
app.post('/api/users/:id/follow', async (req, res) => {
  const followingId = parseInt(req.params.id);
  const { follower_id } = req.body;

  if (!follower_id) {
    return res.status(400).json({ error: "Follower ID is required" });
  }

  const followerId = parseInt(follower_id);

  if (followerId === followingId) {
    return res.status(400).json({ error: "You cannot follow yourself" });
  }

  try {
    // Verify user exists
    const targetUser = await dbGet("SELECT 1 FROM users WHERE id = ?", [followingId]);
    if (!targetUser) {
      return res.status(404).json({ error: "User to follow not found" });
    }

    // Check if relationship exists
    const follow = await dbGet(
      "SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?",
      [followerId, followingId]
    );

    let followed = false;
    if (follow) {
      // Unfollow
      await dbRun("DELETE FROM follows WHERE follower_id = ? AND following_id = ?", [followerId, followingId]);
    } else {
      // Follow
      await dbRun("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [followerId, followingId]);
      followed = true;
    }

    // Get updated follower count
    const followersCount = await dbGet("SELECT COUNT(*) as count FROM follows WHERE following_id = ?", [followingId]);

    res.json({ followed, followers_count: followersCount.count });
  } catch (error) {
    console.error("Follow error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// List users for Explore (except current user)
app.get('/api/users', async (req, res) => {
  const { requestingUserId } = req.query;
  const reqUserId = requestingUserId ? parseInt(requestingUserId) : 0;

  try {
    // List all users, joining whether the requestor is following them
    let sql = `
      SELECT u.id, u.username, u.bio, u.avatar,
             (SELECT COUNT(*) FROM follows WHERE following_id = u.id) as followers_count,
             (SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id) as is_following
      FROM users u
    `;
    let params = [reqUserId];

    if (reqUserId) {
      sql += " WHERE u.id != ?";
      params.push(reqUserId);
    }

    sql += " ORDER BY followers_count DESC";

    const users = await dbAll(sql, params);
    res.json(users);
  } catch (error) {
    console.error("Get users explore error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});
