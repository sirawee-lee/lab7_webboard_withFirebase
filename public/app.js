// =============================================
//  Firebase Config — replace with YOUR project
// =============================================
const firebaseConfig = {
  apiKey: "AIzaSyB7NwIQvZZCYErQ7VaG5rb6wUCrR9fJsWs",
  authDomain: "lab7--simple-forum.firebaseapp.com",
  databaseURL: "https://lab7--simple-forum-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lab7--simple-forum",
  storageBucket: "lab7--simple-forum.firebasestorage.app",
  messagingSenderId: "323782300682",
  appId: "1:323782300682:web:c85bc00aba3fe2a3233bf3",
  measurementId: "G-X7BMFYN1VH"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.database();

// =============================================
//  State
// =============================================
let currentUser = null;
let postsRef = null;
let postsCallback = null;
let pendingDeleteId = null;

// =============================================
//  Auth state listener
// =============================================
auth.onAuthStateChanged(user => {
  currentUser = user;

  if (user) {
    // Logged in
    document.getElementById('loginMenuItem').style.display = 'none';
    document.getElementById('logoutMenuItem').style.display = 'block';
    document.getElementById('userInfoMenuItem').style.display = 'block';
    document.getElementById('currentUserEmail').textContent = user.email;
    document.getElementById('notLoggedInAlert').style.display = 'none';
    startListeningPosts();
  } else {
    // Logged out
    document.getElementById('loginMenuItem').style.display = 'block';
    document.getElementById('logoutMenuItem').style.display = 'none';
    document.getElementById('userInfoMenuItem').style.display = 'none';
    document.getElementById('currentUserEmail').textContent = '';
    document.getElementById('notLoggedInAlert').style.display = 'block';
    stopListeningPosts();
    document.getElementById('postsContainer').innerHTML = '';
  }
});

// =============================================
//  Login
// =============================================
document.getElementById('loginBtn').addEventListener('click', () => {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  errorEl.style.display = 'none';

  if (!email || !password) {
    showError(errorEl, 'Please enter email and password.');
    return;
  }

  auth.signInWithEmailAndPassword(email, password)
    .then(() => {
      closeModal('loginModal');
      clearLoginForm();
    })
    .catch(err => showError(errorEl, err.message));
});

// Allow Enter key to submit login
document.getElementById('loginPassword').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('loginBtn').click();
});

// =============================================
//  Register
// =============================================
document.getElementById('registerBtn').addEventListener('click', () => {
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const errorEl = document.getElementById('registerError');
  const successEl = document.getElementById('registerSuccess');
  errorEl.style.display = 'none';
  successEl.style.display = 'none';

  if (!email || !password) {
    showError(errorEl, 'Please enter email and password.');
    return;
  }

  auth.createUserWithEmailAndPassword(email, password)
    .then(() => {
      successEl.style.display = 'block';
      setTimeout(() => {
        closeModal('loginModal');
        clearLoginForm();
      }, 1200);
    })
    .catch(err => showError(errorEl, err.message));
});

// =============================================
//  Logout
// =============================================
document.getElementById('logoutBtn').addEventListener('click', e => {
  e.preventDefault();
  auth.signOut();
});

// =============================================
//  Character counter (Bonus feature #1)
// =============================================
document.getElementById('postContent').addEventListener('input', function () {
  const len = this.value.length;
  const countEl = document.getElementById('charCount');
  countEl.textContent = `${len} / 500`;
  countEl.classList.toggle('text-danger', len >= 480);
  countEl.classList.toggle('fw-semibold', len >= 480);
});

// =============================================
//  Submit post
// =============================================
document.getElementById('submitBtn').addEventListener('click', submitPost);

document.getElementById('postContent').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.ctrlKey) submitPost();
});

function submitPost() {
  if (!currentUser) {
    alert('Please login first to post a message!');
    return;
  }

  const textarea = document.getElementById('postContent');
  const content = textarea.value.trim();

  if (!content) {
    textarea.classList.add('is-invalid');
    setTimeout(() => textarea.classList.remove('is-invalid'), 1500);
    return;
  }
  if (content.length > 500) {
    alert('Post is too long! Maximum 500 characters.');
    return;
  }

  const submitBtn = document.getElementById('submitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Posting...';

  db.ref('posts').push({
    email: currentUser.email,
    uid: currentUser.uid,
    message: content,
    timestamp: firebase.database.ServerValue.TIMESTAMP
  })
    .then(() => {
      textarea.value = '';
      document.getElementById('charCount').textContent = '0 / 500';
      document.getElementById('charCount').classList.remove('text-danger', 'fw-semibold');
    })
    .catch(err => alert('Failed to post: ' + err.message))
    .finally(() => {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit';
    });
}

// =============================================
//  Real-time posts listener
// =============================================
function startListeningPosts() {
  const container = document.getElementById('postsContainer');
  container.innerHTML = `
    <div class="loading-spinner">
      <div class="spinner-border text-secondary" role="status">
        <span class="visually-hidden">Loading...</span>
      </div>
    </div>`;

  postsRef = db.ref('posts').orderByChild('timestamp');
  postsCallback = postsRef.on('value', snapshot => {
    container.innerHTML = '';

    if (!snapshot.exists()) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="bi bi-chat-dots fs-2 d-block mb-2"></i>
          No posts yet. Be the first to post!
        </div>`;
      return;
    }

    const posts = [];
    snapshot.forEach(child => posts.unshift({ id: child.key, ...child.val() }));
    posts.forEach(post => container.appendChild(buildPostCard(post)));
  }, err => {
    container.innerHTML = `
      <div class="alert alert-danger">Failed to load posts: ${err.message}</div>`;
  });
}

function stopListeningPosts() {
  if (postsRef && postsCallback) {
    postsRef.off('value', postsCallback);
    postsRef = null;
    postsCallback = null;
  }
}

// =============================================
//  Build post card DOM element
// =============================================
function buildPostCard(post) {
  const card = document.createElement('div');
  card.className = 'card post-card';

  const isOwner = currentUser && currentUser.uid === post.uid;
  const likedByMe = post.likedBy && currentUser && post.likedBy[currentUser.uid];
  const likeCount = post.likedBy ? Object.keys(post.likedBy).length : 0;
  const dateStr = post.timestamp
    ? new Date(post.timestamp).toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      })
    : '';

  card.innerHTML = `
    <div class="card-header">Recent updates</div>
    <div class="card-body py-2 px-3">
      <div class="d-flex align-items-start gap-3">
        <div class="post-avatar" style="background-color:${avatarColor(post.email || post.uid)}"></div>
        <div class="flex-grow-1 overflow-hidden">
          <div class="d-flex justify-content-between align-items-start">
            <div class="overflow-hidden me-2">
              <div class="post-email">${escapeHtml(post.email || 'Anonymous')}</div>
              <p class="post-message">${escapeHtml(post.message)}</p>
            </div>
            <div class="d-flex gap-1 flex-shrink-0 mt-1">
              <button class="btn-like${likedByMe ? ' liked' : ''}" data-id="${post.id}" title="Like">
                <i class="bi ${likedByMe ? 'bi-heart-fill' : 'bi-heart'}"></i>
                <span class="like-count">${likeCount}</span>
              </button>
              ${isOwner ? `<button class="btn-delete" data-id="${post.id}" title="Delete post">
                <i class="bi bi-trash3"></i>
              </button>` : ''}
            </div>
          </div>
          <small class="post-timestamp">${dateStr}</small>
        </div>
      </div>
    </div>`;

  // Like button handler
  card.querySelector('.btn-like').addEventListener('click', () => {
    if (!currentUser) return;
    toggleLike(post.id, !!likedByMe);
  });

  // Delete button handler (Bonus feature #2)
  if (isOwner) {
    card.querySelector('.btn-delete').addEventListener('click', () => {
      pendingDeleteId = post.id;
      new bootstrap.Modal(document.getElementById('deleteModal')).show();
    });
  }

  return card;
}

// =============================================
//  Like toggle (Bonus feature #3 — real-time likes)
// =============================================
function toggleLike(postId, alreadyLiked) {
  const ref = db.ref(`posts/${postId}/likedBy/${currentUser.uid}`);
  if (alreadyLiked) {
    ref.remove();
  } else {
    ref.set(true);
  }
}

// =============================================
//  Delete post (Bonus feature #2)
// =============================================
document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
  if (!pendingDeleteId) return;
  db.ref(`posts/${pendingDeleteId}`).remove()
    .catch(err => alert('Failed to delete: ' + err.message))
    .finally(() => {
      bootstrap.Modal.getInstance(document.getElementById('deleteModal')).hide();
      pendingDeleteId = null;
    });
});

// =============================================
//  Helpers
// =============================================
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = String(str);
  return d.innerHTML;
}

function avatarColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 55%, 45%)`;
}

function showError(el, msg) {
  el.textContent = msg;
  el.style.display = 'block';
}

function closeModal(id) {
  const el = document.getElementById(id);
  const instance = bootstrap.Modal.getInstance(el);
  if (instance) instance.hide();
}

function clearLoginForm() {
  ['loginEmail', 'loginPassword', 'registerEmail', 'registerPassword'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('loginError').style.display = 'none';
  document.getElementById('registerError').style.display = 'none';
  document.getElementById('registerSuccess').style.display = 'none';
}
