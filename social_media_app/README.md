# VibeNet - Mini Social Media Platform

VibeNet is a complete, feature-rich mini social media platform featuring a modern Single Page Application (SPA) frontend and a RESTful API backend.

## Tech Stack
- **Frontend**: Single Page Application built using semantic HTML5, modern vanilla CSS3 (featuring glassmorphic design, custom keyframe animations, responsive grid layouts, and custom scrollbars), and Vanilla JavaScript for asynchronous state updates and API networking.
- **Backend**: Express.js REST API handling registration, login, profile updates, feed sorting, liking, and following logic.
- **Database**: SQLite3 (`backend/social.db`) storing relational tables for users, posts, comments, likes, and followers, automatically seeded with mock profiles and interactive data.

## Features
- **User Authentication**: Secure password-hashed login and registration tabs.
- **Vibrant Home Feed**: A workspace to share thoughts and images. Supports filtering between a global discovery feed or posts solely from users you follow.
- **Interactive Liking**: Click to like/unlike posts with instant heart animation pops and counts synced across the UI.
- **Comments Thread**: Open collapsible drawers on posts to view discussion histories and submit new comments in real-time.
- **Exploration Board**: Browse all profiles on the platform, view follow counts and bios, and follow/unfollow them.
- **Comprehensive Profiles**: Customizable profiles showing total posts, follower/following statistics, all posts published by that user, and options to edit bios and avatar image URLs.
- **Dynamic Sidebar**: Highlights users you haven't followed yet, updating dynamically as you follow/unfollow.
- **Toast Messaging**: Custom animated popups informing users of system events (e.g. successful login, liked posts, updated profile details).

## Setup & Running the App

### 1. Start the Backend
Navigate to the `backend` folder, install the node modules, and start the development server:
```bash
cd backend
npm install
npm start
```
The server will initialize the SQLite database `social.db`, run initial data seeds, and start listening on port `5000`.

### 2. Launch the Frontend
Since the frontend communicates with the backend via fetch requests to `http://localhost:5000/api`, you can open `frontend/index.html` directly in any web browser, or serve it using a local static file server like Live Server or Python's HTTP server:
```bash
cd frontend
python -m http.server 8000
```
Then visit `http://localhost:8000`.

*Note: Initial user accounts are seeded with password `password123`. You can log in using `alex_travels`, `emma_code`, or `nature_dude` to test feed interactions immediately!*
