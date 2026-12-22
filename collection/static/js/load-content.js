

// LOAD CONTENT
async function loadContent() {
  const container = document.getElementById('content');

  // 1. fetch the manifest (list of things)
  let manifest;
  try {
    const res = await fetch('/collection/index.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
    manifest = await res.json();
  } catch (err) {
    container.innerHTML = '<p style="color:#c00">Could not load index.json: '
      + escapeHtml(err.message) + '</p>';
    return;
  }

  // 2. fetch every post file in parallel
  const files = manifest.content || [];
  const content = await Promise.all(files.map(async name => {
    try {
      const res = await fetch('content/' + name, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
      return { name, raw: await res.text() };
    } catch (err) {
      return { name, raw: null, error: err.message };
    }
  }));

  // 3. sort newest first by front-matter date
  content.sort((a, b) => {
    const da = a.raw ? (parseFrontMatter(a.raw).meta.date || '') : '';
    const db = b.raw ? (parseFrontMatter(b.raw).meta.date || '') : '';
    return db.localeCompare(da);
  });

  // 4. build a card for each post
  for (const p of content) {
    if (p.raw === null) {
      const err = document.createElement('p');
      err.style.color = '#c00';
      err.textContent = 'Failed to load ' + p.name + ': ' + p.error;
      container.appendChild(err);
    } else {
      container.appendChild(buildCard(p));
    }
  }
}

// Pull title/date/tags/cover out of the --- block at the top of a .md file
function parseFrontMatter(raw) {
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  m[1].split('\n').forEach(line => {
    const kv = line.match(/^(\w+)\s*:\s*(.*)$/);
    if (!kv) return;
    const key = kv[1].trim();
    let val = kv[2].trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      val = val.slice(1, -1).split(',').map(s => s.trim()).filter(Boolean);
    } else {
      val = val.replace(/^["']|["']$/g, '');
    }
    meta[key] = val;
  });
  return { meta, body: raw.slice(m[0].length) };
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildCard(post) {
  const { meta, body } = parseFrontMatter(post.raw);
  const title = meta.title || post.name.replace(/\.md$/, '');
  const date = meta.date || '';

  const card = document.createElement('article');
  card.className = 'card';

  // cover
  if (meta.cover) {
    const img = document.createElement('img');
    img.className = 'cover';
    img.alt = meta['cover-alt'] || '';
    img.loading = 'lazy';
    img.src = meta.cover;
    card.appendChild(img);
  } else {
    const ph = document.createElement('div');
    ph.className = 'cover-placeholder';
    card.appendChild(ph);
  }

  // title + date
  const info = document.createElement('div');
  info.className = 'info';

  const h = document.createElement('h2');
  h.className = 'title';
  h.textContent = title;
  info.appendChild(h);

  if (date) {
    const d = document.createElement('div');
    d.className = 'date';
    d.textContent = date;
    info.appendChild(d);
  }

  card.appendChild(info);

  // click => open reader
  card.addEventListener('click', () => {
    if (typeof openReader === 'function') {
      openReader({ meta, body, title, date });
    }
  });

  return card;
}

function openReader({ meta, body, title, date }) {
  const reader = document.getElementById('reader');
  const inner = document.getElementById('readerInner');
  if (!reader || !inner) return;

  inner.innerHTML = '';
  if (meta.cover) {
    const img = document.createElement('img');
    img.src = meta.cover;
    img.style.width = '100%';
    img.style.borderRadius = '12px';
    img.style.marginBottom = '1.5rem';
    inner.appendChild(img);
  }
  const h = document.createElement('h1');
  h.textContent = title;
  inner.appendChild(h);

  if (date) {
    const d = document.createElement('div');
    d.textContent = date;
    d.style.color = '#888';
    d.style.marginBottom = '1rem';
    inner.appendChild(d);
  }

  const bodyEl = document.createElement('div');
  bodyEl.innerHTML = markdown(body);   // ← needs your markdown() converter
  inner.appendChild(bodyEl);

  reader.classList.add('open');
  reader.setAttribute('aria-hidden', 'false');
  reader.style.display = 'block';
}

function closeReader() {
  const reader = document.getElementById('reader');
  if (!reader) return;
  reader.classList.remove('open');
  reader.setAttribute('aria-hidden', 'true');
  reader.style.display = 'none';
}


const slider = document.getElementById('cardSize');
if (slider) {
  const apply = () => {
    document.getElementById('content')
      .style.setProperty('--card-size', slider.value + 'px');
  };
  slider.addEventListener('input', apply);
  apply();
}



loadContent();
