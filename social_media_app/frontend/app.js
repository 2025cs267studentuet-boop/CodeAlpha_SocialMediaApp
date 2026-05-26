const API_BASE = 'http://localhost:8000/api';

// --- STATE MANAGEMENT ---
let currentUser = null;
let currentFeedTab = 'all'; // 'all' or 'following'
let currentActiveView = 'feed'; // 'feed', 'explore', 'profile'
let profileUserId = null;

// --- TOAST NOTIFICATIONS ---
function showToast(title, message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Set icons based on toast type
  let icon = 'info';
  if (type === 'success') icon = 'check-circle';
  if (type === 'error') icon = 'alert-triangle';

  toast.innerHTML = `
    <i data-lucide="${icon}"></i>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
  `;
  
  container.appendChild(toast);
  lucide.createIcons();

  // Slide out and remove toast after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3000);
}

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  // Check if user is logged in
  const savedUser = localStorage.getItem('vibenet_user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    showAppScreen();
  } else {
    showAuthScreen();
  }
  lucide.createIcons();
});

function showAuthScreen() {
  document.getElementById('auth-screen').classList.remove('hidden');
  document.getElementById('app-screen').classList.add('hidden');
  switchAuthTab('login');
}

function showAppScreen() {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  
  // Set up sidebar details
  document.getElementById('sidebar-username').textContent = currentUser.username;
  document.getElementById('sidebar-userhandle').textContent = `@${currentUser.username}`;
  document.getElementById('sidebar-user-avatar').src = currentUser.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.username}`;
  document.getElementById('create-post-avatar').src = currentUser.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.username}`;

  // Reset to feed view
  navigateTo('feed');
  loadSuggestedUsers();
}

// --- AUTHENTICATION FLOW ---

function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLoginBtn = document.getElementById('tab-login-btn');
  const tabRegisterBtn = document.getElementById('tab-register-btn');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    tabLoginBtn.classList.add('active');
    tabRegisterBtn.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    tabLoginBtn.classList.remove('active');
    tabRegisterBtn.classList.add('active');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const identifier = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const data = await res.json();

    if (!res.ok) {
      showToast('Login Failed', data.error || 'Invalid credentials', 'error');
      return;
    }

    currentUser = data;
    localStorage.setItem('vibenet_user', JSON.stringify(currentUser));
    showToast('Welcome back!', `Logged in as @${currentUser.username}`, 'success');
    showAppScreen();
    
    // Clear forms
    document.getElementById('login-form').reset();
  } catch (err) {
    showToast('Connection Error', 'Cannot connect to backend server', 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('register-username').value;
  const email = document.getElementById('register-email').value;
  const password = document.getElementById('register-password').value;
  const bio = document.getElementById('register-bio').value;
  const avatar = document.getElementById('register-avatar').value;

  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, bio, avatar })
    });
    const data = await res.json();

    if (!res.ok) {
      showToast('Registration Failed', data.error || 'Could not register user', 'error');
      return;
    }

    currentUser = data;
    localStorage.setItem('vibenet_user', JSON.stringify(currentUser));
    showToast('Success!', `Account created! Welcome, @${currentUser.username}`, 'success');
    showAppScreen();

    // Clear forms
    document.getElementById('register-form').reset();
  } catch (err) {
    showToast('Connection Error', 'Cannot connect to backend server', 'error');
  }
}

function handleLogout() {
  currentUser = null;
  localStorage.removeItem('vibenet_user');
  showToast('Logged Out', 'You have been successfully logged out', 'info');
  showAuthScreen();
}

// --- NAVIGATION FLOW ---

function navigateTo(view, param = null) {
  currentActiveView = view;
  
  // Update view classes
  document.getElementById('page-feed').classList.add('hidden');
  document.getElementById('page-explore').classList.add('hidden');
  document.getElementById('page-profile').classList.add('hidden');
  
  // Reset active classes on menu buttons
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-item').forEach(el => el.classList.remove('active'));

  if (view === 'feed') {
    document.getElementById('page-feed').classList.remove('hidden');
    document.getElementById('nav-feed').classList.add('active');
    document.getElementById('mobile-nav-feed').classList.add('active');
    loadFeed(currentFeedTab);
  } else if (view === 'explore') {
    document.getElementById('page-explore').classList.remove('hidden');
    document.getElementById('nav-explore').classList.add('active');
    document.getElementById('mobile-nav-explore').classList.add('active');
    loadExplore();
  } else if (view === 'profile') {
    document.getElementById('page-profile').classList.remove('hidden');
    document.getElementById('nav-profile').classList.add('active');
    document.getElementById('mobile-nav-profile').classList.add('active');
    profileUserId = param || currentUser.id;
    loadProfile(profileUserId);
  }
  
  lucide.createIcons();
}

// --- HOME FEED FLOW ---

function toggleImageInput() {
  const wrapper = document.getElementById('image-input-wrapper');
  wrapper.classList.toggle('collapse-input');
}

async function loadFeed(tab) {
  currentFeedTab = tab;
  
  // Highlight tab
  const tabAll = document.getElementById('feed-tab-all');
  const tabFollowing = document.getElementById('feed-tab-following');
  
  if (tab === 'all') {
    tabAll.classList.add('active');
    tabFollowing.classList.remove('active');
  } else {
    tabAll.classList.remove('active');
    tabFollowing.classList.add('active');
  }

  const container = document.getElementById('posts-container');
  container.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Gathering vibes...</p>
    </div>
  `;

  try {
    let url = `${API_BASE}/posts?requestingUserId=${currentUser.id}`;
    if (tab === 'following') {
      url += `&feed=true`;
    }

    const res = await fetch(url);
    const posts = await res.json();

    if (!res.ok) throw new Error(posts.error || 'Failed to load posts');
    
    renderPosts(posts, 'posts-container');
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <i data-lucide="alert-triangle"></i>
        <p>Could not fetch feed. Check connection.</p>
      </div>
    `;
    lucide.createIcons();
  }
}

function renderPosts(posts, containerId) {
  const container = document.getElementById(containerId);
  if (posts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i data-lucide="smile"></i>
        <p>Nothing here yet. Share your first vibe or follow someone!</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = '';
  posts.forEach(post => {
    const isLiked = post.is_liked > 0;
    const postTime = formatTime(post.created_at);
    
    const postCard = document.createElement('div');
    postCard.className = 'post-card card';
    postCard.id = `post-${post.id}`;

    // Post content structure
    postCard.innerHTML = `
      <div class="post-header">
        <div class="post-author" onclick="navigateTo('profile', ${post.user_id})">
          <img src="${post.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${post.username}`}" alt="avatar" class="avatar-img">
          <div class="post-meta">
            <span class="post-author-name">${post.username}</span>
            <span class="post-time">${postTime}</span>
          </div>
        </div>
      </div>
      <div class="post-content">${escapeHTML(post.content)}</div>
      ${post.image_url ? `<img src="${post.image_url}" alt="post image" class="post-image">` : ''}
      
      <div class="post-footer">
        <button class="btn-icon like-btn ${isLiked ? 'active' : ''}" onclick="toggleLike(${post.id}, this)">
          <i data-lucide="heart" fill="${isLiked ? '#ef4444' : 'none'}"></i>
          <span class="like-count">${post.likes_count}</span>
        </button>
        <button class="btn-icon comment-toggle-btn" onclick="toggleComments(${post.id})">
          <i data-lucide="message-square"></i>
          <span class="comment-count">${post.comments_count}</span>
        </button>
      </div>
      
      <!-- Comments Section (Hidden by default) -->
      <div class="post-comments-section hidden" id="comments-section-${post.id}">
        <div class="comments-list" id="comments-list-${post.id}"></div>
        <div class="add-comment-wrapper">
          <img src="${currentUser.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.username}`}" class="comment-avatar" alt="me">
          <input type="text" placeholder="Write a comment..." onkeydown="handleCommentSubmit(event, ${post.id})">
        </div>
      </div>
    `;

    container.appendChild(postCard);
  });
  
  lucide.createIcons();
}

async function createPost() {
  const contentInput = document.getElementById('post-content-input');
  const imageInput = document.getElementById('post-image-input');
  const content = contentInput.value.trim();
  const imageUrl = imageInput.value.trim();

  if (!content) {
    showToast('Post creation', 'Post content cannot be empty', 'error');
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.id,
        content,
        image_url: imageUrl || null
      })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Failed to create post');

    showToast('Vibe Shared!', 'Your post is now live.', 'success');
    
    // Clear fields
    contentInput.value = '';
    imageInput.value = '';
    document.getElementById('image-input-wrapper').classList.add('collapse-input');

    // Reload active feed
    loadFeed(currentFeedTab);
    
    // Increment post count if user profile is open
    if (currentActiveView === 'profile' && profileUserId === currentUser.id) {
      loadProfile(currentUser.id);
    }
  } catch (err) {
    showToast('Post Error', err.message, 'error');
  }
}

async function toggleLike(postId, btn) {
  try {
    const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: currentUser.id })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Failed to like post');

    // Trigger scaling animations and update counts
    const likeIcon = btn.querySelector('i');
    const likeCount = btn.querySelector('.like-count');
    
    likeCount.textContent = data.likes_count;
    if (data.liked) {
      btn.classList.add('active');
      likeIcon.setAttribute('fill', '#ef4444');
      // Simple pop animation trigger
      btn.style.transform = 'scale(1.3)';
      setTimeout(() => btn.style.transform = '', 150);
    } else {
      btn.classList.remove('active');
      likeIcon.setAttribute('fill', 'none');
    }
    
    lucide.createIcons();
  } catch (err) {
    showToast('Like Error', err.message, 'error');
  }
}

// --- COMMENTS FLOW ---

async function toggleComments(postId) {
  const section = document.getElementById(`comments-section-${postId}`);
  section.classList.toggle('hidden');

  if (!section.classList.contains('hidden')) {
    loadComments(postId);
  }
}

async function loadComments(postId) {
  const list = document.getElementById(`comments-list-${postId}`);
  list.innerHTML = `<div class="spinner" style="width:20px; height:20px; margin: 10px auto;"></div>`;

  try {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`);
    const comments = await res.json();

    if (!res.ok) throw new Error(comments.error);

    list.innerHTML = '';
    if (comments.length === 0) {
      list.innerHTML = `<p style="font-size:0.8rem; color:var(--text-muted); text-align:center; padding: 8px;">No comments yet. Write one below!</p>`;
      return;
    }

    comments.forEach(comment => {
      const commentTime = formatTime(comment.created_at);
      const item = document.createElement('div');
      item.className = 'comment-item';
      item.innerHTML = `
        <img src="${comment.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${comment.username}`}" class="comment-avatar" alt="avatar">
        <div class="comment-body">
          <div class="comment-user">
            <span>${comment.username}</span>
            <span class="comment-date">${commentTime}</span>
          </div>
          <div class="comment-text">${escapeHTML(comment.content)}</div>
        </div>
      `;
      list.appendChild(item);
    });
  } catch (err) {
    list.innerHTML = `<p style="color:var(--danger); font-size:0.8rem;">Error loading comments.</p>`;
  }
}

async function handleCommentSubmit(e, postId) {
  if (e.key !== 'Enter') return;
  const input = e.target;
  const content = input.value.trim();

  if (!content) return;

  try {
    const res = await fetch(`${API_BASE}/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.id,
        content
      })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    input.value = '';
    
    // Reload comments
    await loadComments(postId);
    
    // Increment comment count trigger in feed
    const postCard = document.getElementById(`post-${postId}`);
    if (postCard) {
      const countEl = postCard.querySelector('.comment-count');
      countEl.textContent = parseInt(countEl.textContent) + 1;
    }
  } catch (err) {
    showToast('Comment Error', err.message, 'error');
  }
}

// --- EXPLORE USERS FLOW ---

async function loadExplore() {
  const grid = document.getElementById('explore-users-grid');
  grid.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Finding awesome people...</p>
    </div>
  `;

  try {
    const res = await fetch(`${API_BASE}/users?requestingUserId=${currentUser.id}`);
    const users = await res.json();

    if (!res.ok) throw new Error(users.error);

    renderExplore(users);
  } catch (err) {
    grid.innerHTML = `
      <div class="empty-state">
        <i data-lucide="alert-triangle"></i>
        <p>Could not fetch explore list.</p>
      </div>
    `;
    lucide.createIcons();
  }
}

function renderExplore(users) {
  const grid = document.getElementById('explore-users-grid');
  if (users.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <i data-lucide="users"></i>
        <p>No other users exist on VibeNet yet.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  grid.innerHTML = '';
  users.forEach(user => {
    const isFollowing = user.is_following > 0;
    const card = document.createElement('div');
    card.className = 'explore-user-card card';
    
    card.innerHTML = `
      <img src="${user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.username}`}" class="explore-avatar" onclick="navigateTo('profile', ${user.id})">
      <div class="explore-username" onclick="navigateTo('profile', ${user.id})">${user.username}</div>
      <div class="explore-handle">@${user.username}</div>
      <div class="explore-bio">${user.bio ? escapeHTML(user.bio) : 'Sharing vibes.'}</div>
      <div class="explore-followers-count" id="explore-count-${user.id}">${user.followers_count} Followers</div>
      <button class="btn btn-follow-toggle ${isFollowing ? 'following' : 'not-following'}" onclick="toggleFollow(${user.id}, this)">
        <span>${isFollowing ? 'Following' : 'Follow'}</span>
      </button>
    `;
    grid.appendChild(card);
  });
  lucide.createIcons();
}

async function toggleFollow(targetUserId, btn) {
  try {
    const res = await fetch(`${API_BASE}/users/${targetUserId}/follow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ follower_id: currentUser.id })
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    // Update Follow buttons globally in active views
    const exploreCard = btn.closest('.explore-user-card');
    if (exploreCard) {
      const followersCountText = exploreCard.querySelector(`#explore-count-${targetUserId}`);
      if (followersCountText) {
        followersCountText.textContent = `${data.followers_count} Followers`;
      }
    }

    if (data.followed) {
      btn.className = 'btn btn-follow-toggle following';
      btn.querySelector('span').textContent = 'Following';
      showToast('Follow', `You started following this user!`, 'success');
    } else {
      btn.className = 'btn btn-follow-toggle not-following';
      btn.querySelector('span').textContent = 'Follow';
      showToast('Unfollow', `You unfollowed this user.`, 'info');
    }

    // Refresh Suggested section if it changes relationships
    loadSuggestedUsers();
    
    // Refresh Profile Stats if currently viewing that user's profile
    if (currentActiveView === 'profile' && profileUserId === targetUserId) {
      loadProfile(targetUserId);
    }
  } catch (err) {
    showToast('Follow Error', err.message, 'error');
  }
}

// --- PROFILE FLOW ---

async function loadProfile(userId) {
  const postsContainer = document.getElementById('user-posts-container');
  postsContainer.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Gathering user history...</p>
    </div>
  `;

  try {
    // 1. Fetch Profile Data
    const profileRes = await fetch(`${API_BASE}/users/${userId}?requestingUserId=${currentUser.id}`);
    const profileData = await profileRes.json();

    if (!profileRes.ok) throw new Error(profileData.error);

    // 2. Fetch User's Posts
    const postsRes = await fetch(`${API_BASE}/posts?userId=${userId}&requestingUserId=${currentUser.id}`);
    const userPosts = await postsRes.json();

    renderProfile(profileData);
    renderPosts(userPosts, 'user-posts-container');
  } catch (err) {
    postsContainer.innerHTML = `<p style="color:var(--danger); text-align:center;">Error loading profile content.</p>`;
  }
}

function renderProfile(profile) {
  // Set basic data
  document.getElementById('profile-display-name').textContent = profile.username;
  document.getElementById('profile-display-handle').textContent = `@${profile.username}`;
  document.getElementById('profile-display-bio').textContent = profile.bio || "No bio yet.";
  document.getElementById('profile-avatar').src = profile.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${profile.username}`;
  
  // Set statistics
  document.getElementById('profile-posts-count').textContent = profile.posts_count;
  document.getElementById('profile-followers-count').textContent = profile.followers_count;
  document.getElementById('profile-following-count').textContent = profile.following_count;

  const actionBtn = document.getElementById('profile-action-btn');

  if (profile.id === currentUser.id) {
    // If it's me
    actionBtn.className = 'btn btn-secondary edit-profile-btn';
    actionBtn.onclick = openEditProfileModal;
    actionBtn.innerHTML = `<i data-lucide="edit-3"></i><span>Edit Profile</span>`;
  } else {
    // If it's someone else
    const isFollowing = profile.is_following;
    actionBtn.className = `btn btn-follow-toggle edit-profile-btn ${isFollowing ? 'following' : 'not-following'}`;
    actionBtn.onclick = () => toggleFollow(profile.id, actionBtn);
    actionBtn.innerHTML = `<span>${isFollowing ? 'Following' : 'Follow'}</span>`;
  }
  lucide.createIcons();
}

function openEditProfileModal() {
  document.getElementById('edit-bio').value = currentUser.bio || '';
  document.getElementById('edit-avatar').value = currentUser.avatar || '';
  document.getElementById('edit-profile-modal').classList.remove('hidden');
}

function closeEditProfileModal(e = null) {
  document.getElementById('edit-profile-modal').classList.add('hidden');
}

async function handleProfileUpdate(e) {
  e.preventDefault();
  const bio = document.getElementById('edit-bio').value;
  const avatar = document.getElementById('edit-avatar').value;

  try {
    const res = await fetch(`${API_BASE}/users/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.id,
        bio,
        avatar
      })
    });
    const updatedUser = await res.json();

    if (!res.ok) throw new Error(updatedUser.error);

    currentUser = updatedUser;
    localStorage.setItem('vibenet_user', JSON.stringify(currentUser));
    
    // Close modal & reload elements
    closeEditProfileModal();
    showToast('Success', 'Profile updated successfully!', 'success');
    
    // Sync sidebar avatar
    document.getElementById('sidebar-user-avatar').src = currentUser.avatar;
    
    // Reload profile page
    loadProfile(currentUser.id);
  } catch (err) {
    showToast('Update Error', err.message, 'error');
  }
}

// --- SUGGESTIONS SIDEBAR ---

async function loadSuggestedUsers() {
  const container = document.getElementById('suggested-users-sidebar');
  container.innerHTML = `<div class="spinner" style="width:20px; height:20px; margin: 10px auto;"></div>`;

  try {
    const res = await fetch(`${API_BASE}/users?requestingUserId=${currentUser.id}`);
    const users = await res.json();

    if (!res.ok) throw new Error(users.error);

    // Filter to show only users NOT followed yet
    const nonFollowed = users.filter(u => u.is_following === null || u.is_following === 0).slice(0, 4);

    if (nonFollowed.length === 0) {
      container.innerHTML = `<p style="font-size:0.8rem; color:var(--text-muted); text-align:center;">You are following everyone! 🎉</p>`;
      return;
    }

    container.innerHTML = '';
    nonFollowed.forEach(user => {
      const row = document.createElement('div');
      row.className = 'suggested-user';
      row.innerHTML = `
        <div class="suggested-user-info" onclick="navigateTo('profile', ${user.id})">
          <img src="${user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.username}`}" class="avatar-img" alt="avatar" style="width:36px; height:36px;">
          <div class="user-info">
            <span class="user-name">${user.username}</span>
            <span class="user-bio">${user.bio ? escapeHTML(user.bio) : 'Sharing vibes'}</span>
          </div>
        </div>
        <button class="btn btn-follow-toggle not-following" onclick="toggleFollow(${user.id}, this)">
          <span>Follow</span>
        </button>
      `;
      container.appendChild(row);
    });
    lucide.createIcons();
  } catch (err) {
    container.innerHTML = `<p style="color:var(--text-muted); font-size:0.8rem;">Suggestions unavailable.</p>`;
  }
}

// --- HELPER FUNCTIONS ---

function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
