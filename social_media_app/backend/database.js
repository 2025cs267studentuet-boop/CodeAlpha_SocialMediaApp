const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'social.db');
const db = new sqlite3.Database(dbPath);

// Helper function to run a query (INSERT, UPDATE, DELETE)
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

// Helper function to get all rows
function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

// Helper function to get a single row
function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// Initialize tables and seed initial data
async function initDatabase() {
  // Enable foreign keys
  await dbRun("PRAGMA foreign_keys = ON;");

  // Create Users table
  await dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      bio TEXT,
      avatar TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create Posts table
  await dbRun(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create Comments table
  await dbRun(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create Likes table
  await dbRun(`
    CREATE TABLE IF NOT EXISTS likes (
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      PRIMARY KEY (post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create Follows table
  await dbRun(`
    CREATE TABLE IF NOT EXISTS follows (
      follower_id INTEGER NOT NULL,
      following_id INTEGER NOT NULL,
      PRIMARY KEY (follower_id, following_id),
      FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  console.log("Database tables initialized successfully.");

  // Check if seeding is needed
  const userCount = await dbGet("SELECT COUNT(*) as count FROM users");
  if (userCount.count === 0) {
    console.log("Seeding initial data...");

    // Create 3 users
    const salt = await bcrypt.genSalt(10);
    const defaultPassword = await bcrypt.hash("password123", salt);

    // Default Avatars: Dicebear or standard beautiful gradient images
    const users = [
      {
        username: "alex_travels",
        email: "alex@example.com",
        bio: "Adventure seeker 🏔️ | Photographer 📸 | Exploring the world one step at a time.",
        avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150"
      },
      {
        username: "emma_code",
        email: "emma@example.com",
        bio: "Software Engineer 💻 | Open Source contributor | Cat lover 🐱 | Building cool stuff.",
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150"
      },
      {
        username: "nature_dude",
        email: "dude@example.com",
        bio: "Nature lover 🌱 | Hiking is life 🥾 | Positive vibes only ✨",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150"
      }
    ];

    for (const u of users) {
      await dbRun(
        "INSERT INTO users (username, email, password, bio, avatar) VALUES (?, ?, ?, ?, ?)",
        [u.username, u.email, defaultPassword, u.bio, u.avatar]
      );
    }

    // Fetch user IDs
    const alex = await dbGet("SELECT id FROM users WHERE username = 'alex_travels'");
    const emma = await dbGet("SELECT id FROM users WHERE username = 'emma_code'");
    const dude = await dbGet("SELECT id FROM users WHERE username = 'nature_dude'");

    // Insert Posts
    const posts = [
      {
        user_id: alex.id,
        content: "Just reached the summit of Mount Rainier! The view from up here is absolutely breathtaking. Highly recommend this hike to everyone! 🏔️✨",
        image_url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800"
      },
      {
        user_id: emma.id,
        content: "Spent the weekend refactoring a massive legacy codebase. Cleaned up 1000+ lines of redundant code and boosted API performance by 40%. Nothing feels better! 💻🚀",
        image_url: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800"
      },
      {
        user_id: dude.id,
        content: "Quiet morning walks in the forest are the best therapy. Connecting with nature helps reset the mind. Have a great week, folks! 🌲🍄🧘‍♂️",
        image_url: "https://images.unsplash.com/photo-1448375240586-882707db888b?w=800"
      }
    ];

    for (const p of posts) {
      await dbRun(
        "INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)",
        [p.user_id, p.content, p.image_url]
      );
    }

    // Get post IDs
    const allPosts = await dbAll("SELECT id FROM posts");

    // Insert Comments
    await dbRun("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)", [
      allPosts[0].id, // Alex's post
      emma.id,
      "Wow Alex! That looks amazing. Added to my bucket list! 🤩"
    ]);
    await dbRun("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)", [
      allPosts[0].id,
      dude.id,
      "Agreed, Rainier is stunning. Watch out for the weather change up there!"
    ]);
    await dbRun("INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)", [
      allPosts[1].id, // Emma's post
      alex.id,
      "40% is huge! Teach me your ways, Emma! 😂"
    ]);

    // Insert Likes
    await dbRun("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [allPosts[0].id, emma.id]);
    await dbRun("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [allPosts[0].id, dude.id]);
    await dbRun("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [allPosts[1].id, alex.id]);
    await dbRun("INSERT INTO likes (post_id, user_id) VALUES (?, ?)", [allPosts[2].id, alex.id]);

    // Insert Follows
    await dbRun("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [emma.id, alex.id]); // Emma follows Alex
    await dbRun("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [dude.id, alex.id]); // Dude follows Alex
    await dbRun("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [alex.id, emma.id]); // Alex follows Emma
    await dbRun("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)", [alex.id, dude.id]); // Alex follows Dude

    console.log("Seeding complete.");
  }
}

module.exports = {
  dbRun,
  dbAll,
  dbGet,
  initDatabase
};
