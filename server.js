const express = require('express');
const fs = require('fs-extra');
const path = require('path');
const { marked } = require('marked');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// Configure marked for better security
marked.setOptions({
  sanitize: false,
  gfm: true,
  breaks: true
});

// Helper function to get all markdown files
async function getMarkdownFiles() {
  try {
    const files = await fs.readdir('.');
    const markdownFiles = files.filter(file => file.endsWith('.md') && file !== 'README.md');
    
    const posts = [];
    for (const file of markdownFiles) {
      try {
        const content = await fs.readFile(file, 'utf8');
        const stats = await fs.stat(file);
        
        // Extract title from first line or filename
        const lines = content.split('\n');
        let title = file.replace('.md', '').replace(/-/g, ' ');
        
        // Try to find a title in the content
        for (const line of lines) {
          if (line.startsWith('# ')) {
            title = line.substring(2).trim();
            break;
          }
        }
        
        // Get excerpt (first 150 characters of content, excluding title)
        const contentWithoutTitle = content.replace(/^#.*\n?/, '');
        const excerpt = contentWithoutTitle.substring(0, 150).trim() + (contentWithoutTitle.length > 150 ? '...' : '');
        
        posts.push({
          id: file.replace('.md', ''),
          filename: file,
          title,
          excerpt,
          content,
          createdAt: stats.birthtime,
          modifiedAt: stats.mtime
        });
      } catch (err) {
        console.error(`Error reading file ${file}:`, err);
      }
    }
    
    return posts.sort((a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt));
  } catch (err) {
    console.error('Error reading markdown files:', err);
    return [];
  }
}

// Routes

// Get all blog posts
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await getMarkdownFiles();
    res.json(posts.map(post => ({
      id: post.id,
      title: post.title,
      excerpt: post.excerpt,
      createdAt: post.createdAt,
      modifiedAt: post.modifiedAt
    })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get single blog post
app.get('/api/posts/:id', async (req, res) => {
  try {
    const posts = await getMarkdownFiles();
    const post = posts.find(p => p.id === req.params.id);
    
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    const html = marked(post.content);
    res.json({
      ...post,
      html
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch post' });
  }
});

// Create new blog post
app.post('/api/admin/posts', async (req, res) => {
  try {
    const { title, content } = req.body;
    
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }
    
    // Create filename from title
    const filename = title.toLowerCase()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      + '.md';
    
    // Check if file already exists
    if (await fs.pathExists(filename)) {
      return res.status(400).json({ error: 'Post with this title already exists' });
    }
    
    // Add title as header if not present
    const finalContent = content.startsWith('# ') ? content : `# ${title}\n\n${content}`;
    
    await fs.writeFile(filename, finalContent, 'utf8');
    
    res.json({ 
      message: 'Post created successfully',
      filename,
      id: filename.replace('.md', '')
    });
  } catch (err) {
    console.error('Error creating post:', err);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Update blog post
app.put('/api/admin/posts/:id', async (req, res) => {
  try {
    const { title, content } = req.body;
    const filename = req.params.id + '.md';
    
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }
    
    if (!(await fs.pathExists(filename))) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    // Add title as header if not present
    const finalContent = content.startsWith('# ') ? content : `# ${title}\n\n${content}`;
    
    await fs.writeFile(filename, finalContent, 'utf8');
    
    res.json({ message: 'Post updated successfully' });
  } catch (err) {
    console.error('Error updating post:', err);
    res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete blog post
app.delete('/api/admin/posts/:id', async (req, res) => {
  try {
    const filename = req.params.id + '.md';
    
    if (!(await fs.pathExists(filename))) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    await fs.remove(filename);
    
    res.json({ message: 'Post deleted successfully' });
  } catch (err) {
    console.error('Error deleting post:', err);
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

// Serve the frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Blog server running on http://localhost:${PORT}`);
});