import { sfx } from './sfx.js';
import { profile, education, skills, skillCubes, experience, projects, certifications, extracurricular } from './data.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (href, label, cls = '') => (href ? `<a class="link-btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : '');
const skillColor = (name) => skillCubes.find((s) => name.toLowerCase().startsWith(s.label.toLowerCase().replace('.js', '')))?.color || '#94a3b8';

function hero(kicker, title, sub, tags = []) {
  return `<div class="p-hero">
    <div class="p-kicker">${esc(kicker)}</div>
    <div class="p-title">${esc(title)}</div>
    ${sub ? `<div class="p-sub">${esc(sub)}</div>` : ''}
    ${tags.length ? `<div class="p-meta">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
  </div>`;
}

function contactRows() {
  const rows = [
    { ico: '✉️', bg: '#ef4444', label: 'Email', value: profile.email, href: `mailto:${profile.email}` },
    { ico: '📞', bg: '#10b981', label: 'Phone', value: profile.phone, href: `tel:${profile.phone.replace(/[^+\d]/g, '')}` },
    { ico: 'in', bg: '#0a66c2', label: 'LinkedIn', value: profile.linkedin.replace(/^https?:\/\/(www\.)?/, ''), href: profile.linkedin },
    { ico: '⌨️', bg: '#111827', label: 'GitHub', value: profile.github.replace(/^https?:\/\/(www\.)?/, ''), href: profile.github },
    { ico: '📍', bg: '#f59e0b', label: 'Location', value: profile.location },
  ].filter((r) => r.value);
  return rows
    .map((r) => {
      const inner = `<div class="contact-ico" style="background:${r.bg};color:#fff;font-weight:900">${r.ico}</div>
        <div><div class="contact-label">${r.label}</div><div class="contact-value">${esc(r.value)}</div></div>`;
      return r.href
        ? `<a class="contact-row" href="${esc(r.href)}" ${r.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${inner}</a>`
        : `<div class="contact-row">${inner}</div>`;
    })
    .join('');
}

// ---------------------------------------------------------------------------
// panel renderers keyed by zone.panel
// ---------------------------------------------------------------------------
const renderers = {
  about: () => `
    ${hero('About me', profile.name, `${profile.role} · ${profile.location}`, ['MERN', 'REST APIs', 'Responsive UI'])}
    <div class="p-section"><h3>Summary</h3><p>${esc(profile.summary)}</p></div>
    <div class="p-section"><h3>At a glance</h3>
      <ul class="p-list">
        <li>Currently <b>${esc(experience.at(-1).role)}</b> at <b>${esc(experience.at(-1).company)}</b> (${esc(experience.at(-1).place)}).</li>
        <li>${experience.length} roles across product companies and agencies since 2021.</li>
        <li>B.Tech in Computer Science (2022).</li>
        <li>Certified in MERN stack and backend development.</li>
      </ul>
    </div>
    <div class="p-section"><h3>Explore</h3><p>Drive to the glowing rings, or use <b>Quick travel</b> in the top bar. Prefer reading? Open the <b>Resume</b> view any time.</p></div>
    <div class="links">${link(profile.resumeUrl, '⬇ Download resume')}<a class="link-btn ghost" href="#" data-action="resume">📄 Classic resume</a></div>`,

  education: () => `
    ${hero('Education', 'Academic background', 'Computer Science graduate')}
    <div class="timeline">
      ${education
        .map(
          (e) => `<div class="card">
          <div class="card-row"><div class="card-title">${esc(e.school)}</div></div>
          <div class="card-sub">${esc(e.degree)}</div>
          <div class="p-meta"><span class="tag">📅 ${esc(e.period)}</span><span class="tag">📍 ${esc(e.place)}</span></div>
        </div>`
        )
        .join('')}
    </div>`,

  skills: () => `
    ${hero('Skills', 'Tech stack', 'Tip: drive through the cube pyramid 💥')}
    ${Object.entries(skills)
      .map(
        ([group, list]) => `<div class="p-section"><h3>${esc(group)}</h3>
        <div class="skill-grid">${list.map((s) => `<span class="skill"><i style="background:${skillColor(s)}"></i>${esc(s)}</span>`).join('')}</div></div>`
      )
      .join('')}`,

  certs: () => `
    ${hero('Achievements', 'Certifications', 'Plus extracurricular work')}
    <div class="p-section"><h3>Certifications</h3>
      ${certifications
        .map((c) => `<div class="card"><div class="card-row"><div class="card-title">🏆 ${esc(c.title)}</div>${c.url ? `<a class="card-date" href="${esc(c.url)}" target="_blank" rel="noopener">View ↗</a>` : ''}</div></div>`)
        .join('')}
    </div>
    <div class="p-section"><h3>Extracurricular</h3>
      ${extracurricular
        .map(
          (e) => `<div class="card">
          <div class="card-row"><div class="card-title">⭐ ${esc(e.org)}</div><div class="card-date">${esc(e.period)}</div></div>
          <div class="card-sub">${esc(e.role)} · ${esc(e.place)}</div>
          <ul class="p-list" style="margin-top:12px">${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
          ${e.url ? `<div class="links">${link(e.url, 'Certificate ↗', 'ghost')}</div>` : ''}
        </div>`
        )
        .join('')}
    </div>`,

  contact: () => `
    ${hero("Let's talk", 'Get in touch', 'Open to full-time roles and freelance projects')}
    <div class="p-section">${contactRows()}</div>
    <div class="links">${link(`mailto:${profile.email}?subject=${encodeURIComponent('Hello Apurv — from your portfolio')}`, '✉️ Say hello')}${link(profile.resumeUrl, '⬇ Resume', 'ghost')}</div>`,
};

for (const job of experience) {
  renderers['exp:' + job.id] = () => {
    const i = experience.indexOf(job);
    return `
    ${hero('Experience', job.company, job.role, [job.period, job.place])}
    <div class="p-section"><h3>What I did</h3><ul class="p-list">${job.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
    <div class="p-section"><h3>Career path</h3>
      <div class="timeline">${[...experience]
        .reverse()
        .map(
          (j) => `<div class="card ${j === job ? 'current' : ''}" style="--dot:${j.color}">
            <div class="card-row"><div class="card-title">${esc(j.company)}</div><div class="card-date">${esc(j.period)}</div></div>
            <div class="card-sub">${esc(j.role)} · ${esc(j.place)}</div></div>`
        )
        .join('')}</div>
    </div>
    <div class="p-nav">
      ${i > 0 ? `<button data-goto="exp-${experience[i - 1].id}">← ${esc(experience[i - 1].company)}</button>` : ''}
      ${i < experience.length - 1 ? `<button data-goto="exp-${experience[i + 1].id}">${esc(experience[i + 1].company)} →</button>` : ''}
    </div>`;
  };
}

for (const p of projects) {
  renderers['proj:' + p.id] = () => {
    const l = p.links;
    const btns = [link(l.live, '🚀 Live demo'), link(l.source, '⌨️ Source code', 'ghost'), link(l.frontend, '⌨️ Frontend', 'ghost'), link(l.backend, '⌨️ Backend', 'ghost')].join('');
    return `
    ${hero('Project', p.title, p.date)}
    <div class="p-section"><h3>Overview</h3><p>${esc(p.description)}</p></div>
    <div class="p-section"><h3>Built with</h3><div class="skill-grid">${p.stack.map((s) => `<span class="skill"><i style="background:${skillColor(s)}"></i>${esc(s)}</span>`).join('')}</div></div>
    ${btns ? `<div class="links">${btns}</div>` : '<p class="p-sub">Links available on request.</p>'}`;
  };
}

// ---------------------------------------------------------------------------
// classic resume
// ---------------------------------------------------------------------------
function resumeHTML() {
  const c = [
    `<a href="mailto:${esc(profile.email)}">${esc(profile.email)}</a>`,
    esc(profile.phone),
    profile.linkedin && `<a href="${esc(profile.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
    profile.github && `<a href="${esc(profile.github)}" target="_blank" rel="noopener">GitHub</a>`,
    esc(profile.location),
  ].filter(Boolean);
  const item = (title, date, sub, place, points = []) => `<div class="r-item">
    <div class="r-row"><span class="r-title">${title}</span><span class="r-date">${esc(date)}</span></div>
    <div class="r-row"><span class="r-sub">${esc(sub)}</span><span class="r-sub">${esc(place || '')}</span></div>
    ${points.length ? `<ul>${points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</div>`;
  return `
  <div class="r-head"><h1>${esc(profile.name)}</h1><div class="r-role">${esc(profile.role)}</div><div class="r-contacts">${c.join('<span>·</span>')}</div></div>
  <div class="r-section"><h2>Summary</h2><p style="margin:0;line-height:1.6;font-size:14px">${esc(profile.summary)}</p></div>
  <div class="r-section"><h2>Work experience</h2>${[...experience].reverse().map((j) => item(esc(j.company), j.period, j.role, j.place, j.points)).join('')}</div>
  <div class="r-section"><h2>Projects</h2>${projects.map((p) => item(`${esc(p.title)} <span style="font-weight:500;color:#6b7280">| ${esc(p.stack.join(', '))}</span>`, p.date, p.description, '')).join('')}</div>
  <div class="r-section"><h2>Technical skills</h2><div class="r-skills">${Object.entries(skills).map(([g, l]) => `<div><b>${esc(g)}:</b> ${esc(l.join(', '))}</div>`).join('')}</div></div>
  <div class="r-section"><h2>Education</h2>${education.map((e) => item(esc(e.school), e.period, e.degree, e.place)).join('')}</div>
  <div class="r-section"><h2>Certifications</h2><ul style="margin:0;padding-left:20px;line-height:1.7;font-size:14px">${certifications.map((x) => `<li>${esc(x.title)}</li>`).join('')}</ul></div>
  <div class="r-section"><h2>Extracurricular</h2>${extracurricular.map((e) => item(esc(e.org), e.period, e.role, e.place, e.points)).join('')}</div>
  <div class="r-actions">${profile.resumeUrl ? `<a class="btn btn-primary" href="${esc(profile.resumeUrl)}" download>⬇ Download PDF</a>` : ''}<button class="btn btn-ghost" data-action="print">🖨 Print</button><button class="btn btn-ghost" data-action="close-resume">🚗 Back to the game</button></div>`;
}

// ---------------------------------------------------------------------------
// UI controller
// ---------------------------------------------------------------------------
export class UI {
  constructor({ zones, onTravel, onNight, onReset, onPanelChange, onFirstVisit }) {
    this.onFirstVisit = onFirstVisit;
    this.zones = zones;
    this.onTravel = onTravel;
    this.onPanelChange = onPanelChange;
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem('ag-visited') || '[]');
    } catch {}
    this.visited = new Set(saved.filter((id) => zones.some((z) => z.id === id)));
    for (const z of zones) z.visited = this.visited.has(z.id);
    this.current = null;
    this.panelOpen = false;
    this.resumeOpen = false;

    $('#intro-name').textContent = profile.name;
    $('#intro-role').textContent = `${profile.role} · ${profile.stack}`;
    $('#intro-summary').textContent = profile.summary;
    $('#brand-name').textContent = profile.name;
    $('#brand-role').textContent = profile.role;
    $('#discover-total').textContent = zones.length;
    this.updateDiscover();

    // panel
    this.panel = $('#panel');
    this.panel.querySelector('.panel-close').addEventListener('click', () => this.closePanel());
    this.panel.addEventListener('click', (e) => {
      const goto = e.target.closest('[data-goto]');
      if (goto) {
        const z = zones.find((x) => x.id === goto.dataset.goto);
        if (z) {
          onTravel(z);
          this.openPanel(z);
        }
      }
      if (e.target.closest('[data-action="resume"]')) {
        e.preventDefault();
        this.openResume();
      }
    });

    // prompt
    this.prompt = $('#zone-prompt');
    this.prompt.querySelector('.zp-btn').addEventListener('click', () => this.current && this.openPanel(this.current));

    // resume
    $('#resume-body').innerHTML = resumeHTML();
    $('#resume-btn').addEventListener('click', () => this.openResume());
    $('#intro-resume-btn').addEventListener('click', () => this.openResume());
    $('#resume').addEventListener('click', (e) => {
      if (e.target.id === 'resume' || e.target.closest('.resume-close') || e.target.closest('[data-action="close-resume"]')) this.closeResume();
      if (e.target.closest('[data-action="print"]')) window.print();
    });

    // travel menu
    const menu = $('#travel-menu');
    const renderMenu = () => {
      menu.innerHTML = zones
        .map((z) => `<button data-zone="${z.id}"><span class="dot" style="background:${z.color}"></span>${esc(z.title)}${this.visited.has(z.id) ? '<span class="seen">✓</span>' : ''}</button>`)
        .join('');
    };
    $('#travel-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      renderMenu();
      menu.classList.toggle('hidden');
    });
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-zone]');
      if (!b) return;
      const z = zones.find((x) => x.id === b.dataset.zone);
      menu.classList.add('hidden');
      onTravel(z);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.travel')) menu.classList.add('hidden');
    });

    $('#night-btn').addEventListener('click', () => onNight());
    $('#mute-btn').textContent = sfx.muted ? '🔇' : '🔊';
    $('#mute-btn').addEventListener('click', () => this.toggleMute());
    $('#reset-btn').addEventListener('click', () => onReset());
  }

  toggleMute() {
    $('#mute-btn').textContent = sfx.toggle() ? '🔇' : '🔊';
  }

  setStars(n, total) {
    $('#star-count').textContent = n;
    $('#star-total').textContent = total;
  }

  setNightIcon(night) {
    $('#night-btn').textContent = night ? '☀️' : '🌙';
  }

  showHUD() {
    for (const id of ['#hud-top', '#minimap-wrap', '#help', '#discover']) $(id).classList.remove('hidden');
    if (matchMedia('(pointer: coarse)').matches) $('#joystick').classList.remove('hidden');
  }

  setZone(zone) {
    if (zone === this.current) return;
    this.current = zone;
    if (!zone) {
      this.prompt.classList.add('hidden');
      return;
    }
    this.prompt.style.setProperty('--accent', zone.color);
    this.prompt.querySelector('.zp-title').textContent = zone.title;
    this.prompt.querySelector('.zp-hint').textContent = `${zone.hint} · stop here to open`;
    this.prompt.classList.remove('hidden');
    // restart pop animation
    this.prompt.style.animation = 'none';
    void this.prompt.offsetWidth;
    this.prompt.style.animation = '';
  }

  openPanel(zone) {
    const r = renderers[zone.panel];
    if (!r) return;
    this.panel.style.setProperty('--accent', zone.color);
    this.panel.querySelector('.panel-body').innerHTML = r();
    this.panel.querySelector('.panel-body').scrollTop = 0;
    this.panel.classList.add('open');
    this.panel.setAttribute('aria-hidden', 'false');
    this.panelOpen = true;
    this.prompt.classList.add('hidden');
    this.markVisited(zone);
    this.onPanelChange?.(true);
  }

  closePanel() {
    if (!this.panelOpen) return;
    this.panel.classList.remove('open');
    this.panel.setAttribute('aria-hidden', 'true');
    this.panelOpen = false;
    if (this.current) this.prompt.classList.remove('hidden');
    this.onPanelChange?.(false);
  }

  openResume() {
    $('#resume').classList.remove('hidden');
    this.resumeOpen = true;
    this.onPanelChange?.(true);
  }

  closeResume() {
    $('#resume').classList.add('hidden');
    this.resumeOpen = false;
    this.onPanelChange?.(this.panelOpen);
  }

  markVisited(zone) {
    if (this.visited.has(zone.id)) return;
    this.visited.add(zone.id);
    zone.visited = true;
    try {
      localStorage.setItem('ag-visited', JSON.stringify([...this.visited]));
    } catch {}
    this.onFirstVisit?.(zone);
    this.updateDiscover();
    if (this.visited.size === this.zones.length) this.toast('🎉 You explored every zone — thanks for visiting!', 4000);
  }

  updateDiscover() {
    $('#discover-count').textContent = this.visited.size;
  }

  toast(msg, ms = 2200) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => t.classList.remove('show'), ms);
  }

  setSpeed(kmh) {
    const el = $('#speed');
    const v = String(Math.round(kmh));
    if (el.textContent !== v) el.textContent = v;
  }
}

// ---------------------------------------------------------------------------
// minimap
// ---------------------------------------------------------------------------
export class Minimap {
  constructor(canvas, world, radius) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = world;
    this.R = radius;
    // pre-render static layer
    this.base = document.createElement('canvas');
    this.base.width = canvas.width;
    this.base.height = canvas.height;
    this.drawBase();
  }

  toMap(x, z) {
    const s = this.c.width / 2 / (this.R + 14);
    return [this.c.width / 2 + x * s, this.c.height / 2 + z * s];
  }

  drawBase() {
    const ctx = this.base.getContext('2d');
    const W = this.base.width;
    const s = W / 2 / (this.R + 14);
    ctx.fillStyle = '#3aa0d8';
    ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#ecd9a8';
    ctx.beginPath();
    ctx.arc(W / 2, W / 2, (this.R + 10) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#86c46d';
    ctx.beginPath();
    ctx.arc(W / 2, W / 2, (this.R + 4) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7e1d6';
    ctx.beginPath();
    ctx.arc(W / 2, W / 2, 19 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#55606e';
    ctx.lineWidth = 7 * s;
    ctx.lineCap = 'round';
    for (const r of this.world.roads) {
      ctx.beginPath();
      ctx.moveTo(...this.toMap(r.x1, r.z1));
      ctx.lineTo(...this.toMap(r.x2, r.z2));
      ctx.stroke();
    }
    ctx.fillStyle = '#2f7a43';
    for (const t of this.world.trees) {
      const [x, y] = this.toMap(t.x, t.z);
      ctx.beginPath();
      ctx.arc(x, y, 1.6 * s * t.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(30,41,59,0.55)';
    for (const b of this.world.boxes) {
      const [x, y] = this.toMap(b.x - b.hw, b.z - b.hd);
      ctx.fillRect(x, y, b.hw * 2 * s, b.hd * 2 * s);
    }
  }

  draw(car, t) {
    const ctx = this.ctx;
    const W = this.c.width;
    ctx.clearRect(0, 0, W, W);
    ctx.drawImage(this.base, 0, 0);
    for (const z of this.world.zones) {
      const [x, y] = this.toMap(z.x, z.z);
      ctx.fillStyle = z.color;
      ctx.globalAlpha = 0.3 + Math.sin(t * 3) * 0.1;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (const st of this.world.stars || []) {
      if (st.taken) continue;
      const [x, y] = this.toMap(st.x, st.z);
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const [cx, cy] = this.toMap(car.pos.x, car.pos.z);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-car.heading + Math.PI);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
