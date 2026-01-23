// Global state
let posts = [];
let currentPost = null;
let isEditing = false;

// API functions
async function fetchPosts() {
    try {
        const response = await fetch('/api/posts');
        if (!response.ok) throw new Error('Failed to fetch posts');
        return await response.json();
    } catch (error) {
        console.error('Error fetching posts:', error);
        return [];
    }
}

async function fetchPost(id) {
    try {
        const response = await fetch(`/api/posts/${id}`);
        if (!response.ok) throw new Error('Failed to fetch post');
        return await response.json();
    } catch (error) {
        console.error('Error fetching post:', error);
        return null;
    }
}

async function createPost(title, content) {
    try {
        const response = await fetch('/api/admin/posts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title, content }),
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to create post');
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error creating post:', error);
        throw error;
    }
}

async function updatePost(id, title, content) {
    try {
        const response = await fetch(`/api/admin/posts/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title, content }),
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to update post');
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error updating post:', error);
        throw error;
    }
}

async function deletePost(id) {
    try {
        const response = await fetch(`/api/admin/posts/${id}`, {
            method: 'DELETE',
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete post');
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error deleting post:', error);
        throw error;
    }
}

// UI functions
function showPage(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.style.display = 'none');
    document.getElementById(pageId).style.display = 'block';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function renderPostsList() {
    const postsListElement = document.getElementById('posts-list');
    
    if (posts.length === 0) {
        postsListElement.innerHTML = '<div class="loading">Записей не найдено</div>';
        return;
    }
    
    const postsHTML = posts.map(post => `
        <div class="post-item" onclick="showPost('${post.id}')">
            <h3 class="post-title">${post.title}</h3>
            <p class="post-excerpt">${post.excerpt}</p>
            <div class="post-meta">
                Опубликовано: ${formatDate(post.createdAt)}
                ${post.modifiedAt !== post.createdAt ? ` • Изменено: ${formatDate(post.modifiedAt)}` : ''}
            </div>
        </div>
    `).join('');
    
    postsListElement.innerHTML = postsHTML;
}

function renderAdminPostsList() {
    const adminPostsElement = document.getElementById('admin-posts');
    
    if (posts.length === 0) {
        adminPostsElement.innerHTML = '<div class="loading">Записей не найдено</div>';
        return;
    }
    
    const postsHTML = posts.map(post => `
        <div class="admin-post-item">
            <div class="admin-post-info">
                <h4>${post.title}</h4>
                <div class="post-meta">
                    Создано: ${formatDate(post.createdAt)}
                    ${post.modifiedAt !== post.createdAt ? ` • Изменено: ${formatDate(post.modifiedAt)}` : ''}
                </div>
            </div>
            <div class="admin-post-actions">
                <button onclick="editPost('${post.id}')" class="btn btn-secondary">Редактировать</button>
                <button onclick="confirmDeletePost('${post.id}')" class="btn btn-danger">Удалить</button>
            </div>
        </div>
    `).join('');
    
    adminPostsElement.innerHTML = postsHTML;
}

// Navigation functions
async function showHome() {
    showPage('home-page');
    document.getElementById('posts-list').innerHTML = '<div class="loading">Загрузка...</div>';
    
    posts = await fetchPosts();
    renderPostsList();
}

async function showPost(id) {
    showPage('post-page');
    document.getElementById('post-content').innerHTML = '<div class="loading">Загрузка...</div>';
    
    const post = await fetchPost(id);
    if (post) {
        currentPost = post;
        document.getElementById('post-content').innerHTML = post.html;
    } else {
        document.getElementById('post-content').innerHTML = '<div class="loading">Запись не найдена</div>';
    }
}

async function showAdmin() {
    showPage('admin-page');
    hideForm();
    document.getElementById('admin-posts').innerHTML = '<div class="loading">Загрузка...</div>';
    
    posts = await fetchPosts();
    renderAdminPostsList();
}

// Admin functions
function showCreateForm() {
    isEditing = false;
    document.getElementById('form-title').textContent = 'Создать новую запись';
    document.getElementById('post-id').value = '';
    document.getElementById('post-title').value = '';
    document.getElementById('post-content-textarea').value = '';
    document.getElementById('post-form').style.display = 'block';
}

async function editPost(id) {
    const post = await fetchPost(id);
    if (!post) {
        alert('Запись не найдена');
        return;
    }
    
    isEditing = true;
    document.getElementById('form-title').textContent = 'Редактировать запись';
    document.getElementById('post-id').value = id;
    document.getElementById('post-title').value = post.title;
    document.getElementById('post-content-textarea').value = post.content;
    document.getElementById('post-form').style.display = 'block';
}

function hideForm() {
    document.getElementById('post-form').style.display = 'none';
}

async function submitPost(event) {
    event.preventDefault();
    
    const title = document.getElementById('post-title').value.trim();
    const content = document.getElementById('post-content-textarea').value.trim();
    const postId = document.getElementById('post-id').value;
    
    if (!title || !content) {
        alert('Заполните все поля');
        return;
    }
    
    try {
        if (isEditing && postId) {
            await updatePost(postId, title, content);
            alert('Запись успешно обновлена');
        } else {
            await createPost(title, content);
            alert('Запись успешно создана');
        }
        
        hideForm();
        showAdmin(); // Refresh admin page
    } catch (error) {
        alert('Ошибка: ' + error.message);
    }
}

async function confirmDeletePost(id) {
    const post = posts.find(p => p.id === id);
    if (!post) return;
    
    if (confirm(`Вы уверены, что хотите удалить запись "${post.title}"?`)) {
        try {
            await deletePost(id);
            alert('Запись успешно удалена');
            showAdmin(); // Refresh admin page
        } catch (error) {
            alert('Ошибка при удалении: ' + error.message);
        }
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    showHome();
    
    // Handle browser back/forward buttons
    window.addEventListener('popstate', function(event) {
        if (event.state) {
            if (event.state.page === 'home') {
                showHome();
            } else if (event.state.page === 'post' && event.state.id) {
                showPost(event.state.id);
            } else if (event.state.page === 'admin') {
                showAdmin();
            }
        }
    });
    
    // Update browser history for better navigation
    const originalShowPost = showPost;
    showPost = function(id) {
        history.pushState({page: 'post', id: id}, '', `#post/${id}`);
        return originalShowPost(id);
    };
    
    const originalShowAdmin = showAdmin;
    showAdmin = function() {
        history.pushState({page: 'admin'}, '', '#admin');
        return originalShowAdmin();
    };
    
    const originalShowHome = showHome;
    showHome = function() {
        history.pushState({page: 'home'}, '', '#');
        return originalShowHome();
    };
});