(function () {
  const API = 'https://blog-comments.ndelcid.workers.dev';

  const qs = new URLSearchParams(location.search);
  if (qs.get('admin')) {
    localStorage.setItem('blog-admin-key', qs.get('admin'));
  }
  const adminKey = localStorage.getItem('blog-admin-key') || '';

  const container = document.getElementById('comments');
  if (!container) return;
  const page = container.dataset.page;
  if (!page) return;

  container.innerHTML = `
    <style>
      #comments {
        margin-top: 56px;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 15px;
        color: #000;
        line-height: 1.5;
      }
      #comments h3 {
        font-size: 15px;
        font-weight: bold;
        margin: 0 0 12px 0;
      }
      #comments form.new {
        margin: 0 0 24px 0;
      }
      #comments input, #comments textarea {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 14px;
        background: #fff;
        border: 1px solid #999;
        padding: 4px 6px;
        display: block;
        box-sizing: border-box;
      }
      #comments input[name="name"] { width: 200px; margin-bottom: 6px; }
      #comments textarea { width: 100%; max-width: 420px; min-height: 60px; resize: vertical; margin-bottom: 6px; }
      #comments button {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 13px;
        background: #fff;
        border: 1px solid #999;
        padding: 3px 12px;
        cursor: pointer;
      }
      #comments .comment { margin-bottom: 14px; }
      #comments .comment.reply { margin-left: 24px; border-left: 2px solid #bbb; padding-left: 10px; }
      #comments .comment .name { font-weight: bold; }
      #comments .comment.admin .name { color: #009; }
      #comments .comment .text { white-space: pre-wrap; margin-top: 2px; }
      #comments .actions { font-size: 12px; margin-top: 2px; }
      #comments .actions button {
        background: none; border: none; padding: 0; color: #009;
        text-decoration: underline; cursor: pointer; font-size: 12px;
        font-family: Georgia, 'Times New Roman', serif;
      }
      #comments .reply-form { margin: 8px 0 8px 0; }
      #comments .empty { color: #666; font-style: italic; }
    </style>
    <h3>thoughts?</h3>
    <form class="new">
      <input type="text" name="name" placeholder="Nickname (optional)" maxlength="60" />
      <textarea name="text" placeholder="Comment" required maxlength="2000"></textarea>
      <button type="submit">Post</button>
    </form>
    <div class="list"></div>
  `;

  const list = container.querySelector('.list');
  const form = container.querySelector('form.new');

  async function load() {
    try {
      const res = await fetch(`${API}/comments?page=${encodeURIComponent(page)}`);
      const { comments = [] } = await res.json();
      render(comments);
    } catch (e) {
      list.innerHTML = '<div class="empty">Could not load comments.</div>';
    }
  }

  function render(comments) {
    list.innerHTML = '';
    if (!comments.length) {
      list.innerHTML = '<div class="empty">no thoughts yet.</div>';
      return;
    }
    const byParent = new Map();
    for (const c of comments) {
      const k = c.replyTo || 'root';
      if (!byParent.has(k)) byParent.set(k, []);
      byParent.get(k).push(c);
    }
    const roots = (byParent.get('root') || []).sort((a, b) => a.ts - b.ts);
    for (const c of roots) list.appendChild(renderComment(c, byParent, false));
  }

  function renderComment(c, byParent, isReply) {
    const div = document.createElement('div');
    div.className = 'comment' + (c.isAdmin ? ' admin' : '') + (isReply ? ' reply' : '');

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = c.name;
    div.appendChild(name);

    const text = document.createElement('div');
    text.className = 'text';
    text.textContent = c.text;
    div.appendChild(text);

    if (adminKey) {
      const actions = document.createElement('div');
      actions.className = 'actions';
      const replyBtn = document.createElement('button');
      replyBtn.textContent = 'reply';
      replyBtn.onclick = () => openReplyForm(c.id, div);
      actions.appendChild(replyBtn);
      const delBtn = document.createElement('button');
      delBtn.textContent = ' · delete';
      delBtn.onclick = () => deleteComment(c.id);
      actions.appendChild(delBtn);
      div.appendChild(actions);
    }

    const replies = (byParent.get(c.id) || []).sort((a, b) => a.ts - b.ts);
    for (const r of replies) div.appendChild(renderComment(r, byParent, true));

    return div;
  }

  function openReplyForm(parentId, afterEl) {
    if (afterEl.querySelector('.reply-form')) return;
    const rf = document.createElement('form');
    rf.className = 'reply-form';
    rf.innerHTML = `
      <textarea name="text" placeholder="Reply as Nataly" required maxlength="2000"></textarea>
      <button type="submit">Reply</button>
    `;
    rf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = rf.querySelector('textarea').value.trim();
      if (!text) return;
      await post({ text, replyTo: parentId });
      rf.remove();
      load();
    });
    afterEl.appendChild(rf);
  }

  async function deleteComment(id) {
    if (!confirm('Delete this comment?')) return;
    await fetch(`${API}/comments`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, id, adminKey }),
    });
    load();
  }

  async function post({ text, name, replyTo }) {
    await fetch(`${API}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page, name, text, replyTo, adminKey: adminKey || undefined }),
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const text = (fd.get('text') || '').toString().trim();
    if (!text) return;
    await post({ text, name: (fd.get('name') || '').toString() });
    form.reset();
    load();
  });

  load();
})();
