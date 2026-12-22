import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
 
const firebaseConfig = {
  apiKey: "AIzaSyD7E_7QcVBGaJ8AZTV24JhbRoQn9mWfrbo",
  authDomain: "xmegmed.firebaseapp.com",
  projectId: "xmegmed",
  storageBucket: "xmegmed.firebasestorage.app",
  messagingSenderId: "861806316882",
  appId: "1:861806316882:web:50c26302277600f8597e8b",
  measurementId: "G-VPKNJ1NGER"
};
 
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
 
const CACHE_DOCS_KEY = 'yumd_doctors_cache_v4';
const syncChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('yumd_clinic_sync') : null;
 
let doctors = [];
let appointments = [];
let currentFilter = 'all';
let searchTerm = '';
 
// 8 ta boyitilgan standart shifokor (barcha asosiy bo'limlar qamrab olingan)
const DEFAULT_DOCTORS = [
  { name: 'Dr. Aziz Karimov', specialty: 'Terapevt', room: '101-xona', status: 'in', experience: '12 yil', price: '120 000 so‘m', workHours: '09:00 - 17:00', rating: '4.9', bio: 'Oliy toifali terapevt. Umumiy ichki kasalliklar diagnostikasi, profilaktika va individual davolash bo‘yicha mutaxassis.', lastAction: '08:55 da ishga kirdi', order: 1 },
  { name: 'Dr. Malika Norova', specialty: 'Kardiolog', room: '102-xona', status: 'in', experience: '9 yil', price: '180 000 so‘m', workHours: '10:00 - 18:00', rating: '5.0', bio: 'Yurak-qon tomir tizimi kasalliklari, EKG va ExoKG diagnostikasi bo‘yicha tajribali kardiolog.', lastAction: '09:45 da ishga kirdi', order: 2 },
  { name: 'Dr. Sardor Rahimov', specialty: 'Stomatolog', room: '203-xona', status: 'break', experience: '8 yil', price: '150 000 so‘m', workHours: '09:00 - 16:00', rating: '4.8', bio: 'Stomatolog-ortoped. Og‘riqsiz davolash, tish implantatsiyasi va estetik restavratsiya mutaxassisi.', lastAction: '13:00 tanaffusda', order: 3 },
  { name: 'Dr. Nilufar Sobirova', specialty: 'Nevrolog', room: '205-xona', status: 'in', experience: '11 yil', price: '160 000 so‘m', workHours: '09:00 - 17:30', rating: '4.9', bio: 'Asab tizimi kasalliklari, migren, uyqu buzilishi va umurtqa muammolarini zamonaviy usulda davolovchi nevrolog.', lastAction: '09:00 da ishga kirdi', order: 4 },
  { name: 'Dr. Jasurbek Qodirov', specialty: 'UZI Diagnost', room: '106-xona', status: 'in', experience: '10 yil', price: '140 000 so‘m', workHours: '08:30 - 16:30', rating: '4.9', bio: '4D UZI diagnostikasi, qorin bo‘shlig‘i, qalqonsimon bez va qon tomirlar dopplerografiyasi bo‘yicha mutaxassis.', lastAction: '08:30 da ishga kirdi', order: 5 },
  { name: 'Dr. Shahnoza Rustamova', specialty: 'Pediatr', room: '108-xona', status: 'in', experience: '14 yil', price: '130 000 so‘m', workHours: '09:00 - 17:00', rating: '5.0', bio: 'Yangi tug‘ilgan chaqaloqlar va o‘smirlar salomatligi, emlash jadvali va immunitetni tiklash bo‘yicha oliy toifali pediatr.', lastAction: '09:05 da ishga kirdi', order: 6 },
  { name: 'Dr. Boburmirzo Toshev', specialty: 'LOR', room: '201-xona', status: 'in', experience: '7 yil', price: '145 000 so‘m', workHours: '09:30 - 18:00', rating: '4.8', bio: 'Quloq, burun va tomoq kasalliklari, endoskopik diagnostika, gaymorit va tonzillitni zamonaviy davolash.', lastAction: '09:30 da ishga kirdi', order: 7 },
  { name: 'Dr. Madina Ismoilova', specialty: 'Endokrinolog', room: '204-xona', status: 'in', experience: '13 yil', price: '170 000 so‘m', workHours: '10:00 - 17:00', rating: '4.9', bio: 'Qandli diabet, qalqonsimon bez va gormonal muvozanat buzilishlarini zamonaviy protokollar asosida davolovchi endokrinolog.', lastAction: '10:00 da ishga kirdi', order: 8 }
];
 
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
 
function showToast(msg, isError = false) {
  const c = document.getElementById('toast-container');
  if (!c) return;
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
 
function setSyncBadge(text, isWarn = false) {
  const badge = document.getElementById('sync-badge');
  if (!badge) return;
  badge.textContent = text;
  badge.classList.toggle('warn', isWarn);
}
 
function sortDoctors(list) {
  return [...list].sort((a, b) => {
    const oa = Number.isFinite(Number(a.order)) ? Number(a.order) : 9999;
    const ob = Number.isFinite(Number(b.order)) ? Number(b.order) : 9999;
    if (oa !== ob) return oa - ob;
    return (a.name || '').localeCompare(b.name || '');
  });
}
 
function saveLocalCache(list) {
  try {
    localStorage.setItem(CACHE_DOCS_KEY, JSON.stringify(list));
  } catch (_) {}
}
 
function loadLocalCache() {
  try {
    const raw = localStorage.getItem(CACHE_DOCS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch (_) {
    return null;
  }
}
 
// Theme
const themeBtn = document.getElementById('theme-toggle');
const savedTheme = localStorage.getItem('yumd_theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
if (themeBtn) {
  themeBtn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  themeBtn.onclick = () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('yumd_theme', next);
    themeBtn.textContent = next === 'dark' ? '☀️' : '🌙';
  };
}
 
const dateInput = document.getElementById('visit-date');
if (dateInput) {
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;
  dateInput.value = today;
}
 
const searchInput = document.getElementById('doctor-search');
if (searchInput) {
  searchInput.addEventListener('input', (e) => {
    searchTerm = e.target.value.toLowerCase().trim();
    renderPublicDoctors();
  });
}
 
async function initDefaultDoctorsIfEmpty() {
  try {
    const snap = await getDocs(collection(db, "clinic_doctors"));
    if (snap.empty) {
      for (const d of DEFAULT_DOCTORS) {
        await addDoc(collection(db, "clinic_doctors"), { ...d, createdAt: Date.now() });
      }
    }
  } catch (err) {
    console.warn('Standart shifokorlarni yozishda xatolik:', err);
  }
}
 
const statusMap = {
  in: { cls: 'status-in', text: '🟢 Kabinetda (Qabul ochiq)', canBook: true },
  break: { cls: 'status-break', text: '🟡 Tanaffusda', canBook: true },
  out: { cls: 'status-out', text: '🔴 Ishdan ketgan (Yopiq)', canBook: false }
};
 
function getInitials(name) {
  const clean = String(name || 'DR').replace(/^Dr\.?\s*/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  return parts.map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'DR';
}
 
function renderPublicDoctors() {
  const listEl = document.getElementById('doctors-list');
  const selectEl = document.getElementById('doctor-select');
  const filtersEl = document.getElementById('doctor-filters');
  const heroDocsEl = document.getElementById('stat-docs-hero');
  const heroOnlineEl = document.getElementById('stat-docs-online');
 
  if (heroDocsEl) heroDocsEl.textContent = doctors.length;
  if (heroOnlineEl) heroOnlineEl.textContent = doctors.filter(d => d.status === 'in').length;
  if (!listEl) return;
 
  const specs = ['all', ...new Set(doctors.map(d => (d.specialty || 'Shifokor').trim()).filter(Boolean))];
  if (!specs.includes(currentFilter)) currentFilter = 'all';
 
  if (filtersEl) {
    filtersEl.innerHTML = specs.map(s =>
      `<button class="filter-btn ${currentFilter === s ? 'active' : ''}" data-filter="${escapeHtml(s)}">${s === 'all' ? 'Barchasi (' + doctors.length + ')' : escapeHtml(s)}</button>`
    ).join('');
    filtersEl.querySelectorAll('.filter-btn').forEach(btn => {
      btn.onclick = () => { currentFilter = btn.dataset.filter; renderPublicDoctors(); };
    });
  }
 
  const filtered = doctors.filter(d => {
    const spec = (d.specialty || '').trim();
    const mSpec = currentFilter === 'all' || spec === currentFilter;
    const mText = !searchTerm ||
      (d.name || '').toLowerCase().includes(searchTerm) ||
      spec.toLowerCase().includes(searchTerm) ||
      (d.room || '').toLowerCase().includes(searchTerm);
    return mSpec && mText;
  });
 
  if (filtered.length === 0) {
    listEl.innerHTML = '<p class="empty-msg">Qidiruv bo‘yicha shifokor topilmadi.</p>';
  } else {
    listEl.innerHTML = filtered.map(d => {
      const st = statusMap[d.status] || statusMap.out;
      const spec = d.specialty || 'Shifokor';
      const fullLabel = `${d.name} (${spec})`;
      const chatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(fullLabel)}`;
      return `
        <div class="doctor-card">
          <div>
            <div class="avatar">${escapeHtml(getInitials(d.name))}</div>
            <h3>${escapeHtml(d.name)}</h3>
            <p class="specialty">${escapeHtml(spec)} • ${escapeHtml(d.room || 'Klinika')}</p>
            <p class="doc-meta-line">Tajriba: ${escapeHtml(d.experience || '-')} • ⭐ ${escapeHtml(d.rating || '5.0')}</p>
            <div><span class="doc-price-badge">${escapeHtml(d.price || 'Kelishilgan')}</span></div>
            <div><span class="status-pill ${st.cls}">${st.text}</span></div>
          </div>
          <div class="doc-actions">
            <div class="doc-btn-row">
              <button class="btn btn-sm select-doc ${!st.canBook ? 'btn-disabled' : ''}" data-doc="${escapeHtml(fullLabel)}">${st.canBook ? 'Tanlash' : 'Yopiq'}</button>
              <button class="btn btn-sm detail-doc" style="background:transparent;" data-id="${escapeHtml(d.id)}">Batafsil</button>
            </div>
            <a href="${chatUrl}" target="_blank" rel="noopener noreferrer" class="xmeg-doc-link">💬 xmegmed orqali yozish</a>
          </div>
        </div>`;
    }).join('');
  }
 
  listEl.querySelectorAll('.select-doc').forEach(btn => {
    btn.onclick = () => {
      if (selectEl) {
        selectEl.value = btn.dataset.doc;
        updateSelectedDocMeta();
        document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
        showToast(`${btn.dataset.doc} tanlandi`);
      }
    };
  });
 
  listEl.querySelectorAll('.detail-doc').forEach(btn => {
    btn.onclick = () => window.openDocModal(btn.dataset.id);
  });
 
  if (selectEl) {
    const prev = selectEl.value;
    selectEl.innerHTML = `<option value="">Shifokorni tanlang...</option>` +
      doctors.map(d => {
        const spec = d.specialty || 'Shifokor';
        const label = `${d.name} (${spec})`;
        return `<option value="${escapeHtml(label)}" ${d.status === 'out' ? 'disabled' : ''}>${escapeHtml(d.name)} — ${escapeHtml(spec)} (${escapeHtml(d.price || 'Kelishilgan')}) ${d.status === 'out' ? '[Yopiq]' : ''}</option>`;
      }).join('') + `<option value="UZI / Laboratoriya">UZI / Laboratoriya tekshiruvi</option>`;
    if (prev) selectEl.value = prev;
    updateSelectedDocMeta();
  }
}
 
function updateSelectedDocMeta() {
  const selectEl = document.getElementById('doctor-select');
  const metaEl = document.getElementById('selected-doc-meta');
  if (!selectEl || !metaEl) return;
  const val = selectEl.value;
  const found = doctors.find(d => `${d.name} (${d.specialty || 'Shifokor'})` === val);
  if (found) {
    metaEl.textContent = `📍 ${found.room || 'Klinika'} • 🕒 ${found.workHours || '09:00 - 17:00'} • 💵 ${found.price || 'Kelishilgan'}`;
    metaEl.classList.remove('hidden');
  } else {
    metaEl.classList.add('hidden');
  }
}
document.getElementById('doctor-select')?.addEventListener('change', updateSelectedDocMeta);
 
// Shifokor Batafsil Modali
window.openDocModal = (id) => {
  const d = doctors.find(item => item.id === id);
  if (!d) return;
  const st = statusMap[d.status] || statusMap.out;
  const spec = d.specialty || 'Shifokor';
  const fullLabel = `${d.name} (${spec})`;
  document.getElementById('modalDocAvatar').textContent = getInitials(d.name);
  document.getElementById('modalDocName').textContent = d.name;
  document.getElementById('modalDocSpec').textContent = `${spec} • ${d.room || 'Klinika'}`;
  const stEl = document.getElementById('modalDocStatus');
  stEl.className = `status-pill ${st.cls}`;
  stEl.textContent = st.text;
  document.getElementById('modalDocExp').textContent = d.experience || '-';
  document.getElementById('modalDocPrice').textContent = d.price || 'Kelishilgan';
  document.getElementById('modalDocRating').textContent = `⭐ ${d.rating || '5.0'}`;
  document.getElementById('modalDocHours').textContent = d.workHours || '09:00 - 17:00';
  document.getElementById('modalDocBio').textContent = d.bio || 'Tajribali klinika mutaxassisi.';
  document.getElementById('modalChatBtn').href = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(fullLabel)}`;
  const bookBtn = document.getElementById('modalBookBtn');
  bookBtn.disabled = !st.canBook;
  bookBtn.textContent = st.canBook ? 'Qabulga yozilish' : 'Bugun qabul yopiq';
  bookBtn.onclick = () => {
    const sel = document.getElementById('doctor-select');
    if (sel) sel.value = fullLabel;
    updateSelectedDocMeta();
    document.getElementById('docProfileModal').classList.add('hidden');
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
  };
  document.getElementById('docProfileModal').classList.remove('hidden');
};
document.getElementById('closeDocModal')?.addEventListener('click', () => document.getElementById('docProfileModal').classList.add('hidden'));
document.getElementById('docProfileModal')?.addEventListener('click', (e) => {
  if (e.target.id === 'docProfileModal') document.getElementById('docProfileModal').classList.add('hidden');
});
 
function renderAppointments() {
  const listEl = document.getElementById('appointments-list');
  const countEl = document.getElementById('nav-count');
  if (countEl) countEl.textContent = appointments.length;
  if (!listEl) return;
  if (appointments.length === 0) {
    listEl.innerHTML = '<p class="empty-msg">Hozircha faol navbatlar yo‘q.</p>';
    return;
  }
  const labels = {
    waiting: '<span style="color:#d97706;font-weight:600;">⏳ Kutmoqda</span>',
    in_progress: '<span style="color:#4f46e5;font-weight:700;">🔵 Hozir qabulga kiring!</span>',
    completed: '<span style="color:#059669;font-weight:600;">✅ Yakunlandi</span>'
  };
  listEl.innerHTML = appointments.map((a, i) => {
    const chatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(a.doctor || '')}&patient=${encodeURIComponent(a.name || '')}&date=${encodeURIComponent(a.date || '')}&time=${encodeURIComponent(a.time || '')}`;
    return `
      <div class="appointment-item">
        <div class="app-top"><strong>#${i + 1} ${escapeHtml(a.name)}</strong><span style="font-size:12px;">${labels[a.status || 'waiting'] || labels.waiting}</span></div>
        <div class="app-doc">${escapeHtml(a.doctor)}</div>
        <div class="app-meta">📅 ${escapeHtml(a.date)} • ⏰ ${escapeHtml(a.time)} • 📞 ${escapeHtml(a.phone)}</div>
        ${a.note ? `<div class="app-note">📝 Izoh: ${escapeHtml(a.note)}</div>` : ''}
        ${a.adminNote ? `<div class="app-note" style="border-left:3px solid #4f46e5;">Admin eslatmasi: ${escapeHtml(a.adminNote)}</div>` : ''}
        <a href="${chatUrl}" target="_blank" rel="noopener noreferrer" class="app-chat-btn">💬 ${escapeHtml(a.doctor)} chatiga kirish (xmegmed)</a>
      </div>`;
  }).join('');
}
 
document.getElementById('appointment-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('submit-booking-btn');
  btn.disabled = true; btn.textContent = 'Saqlanmoqda...';
  try {
    await addDoc(collection(db, "clinic_appointments"), {
      name: document.getElementById('patient-name').value.trim(),
      phone: document.getElementById('patient-phone').value.trim(),
      doctor: document.getElementById('doctor-select').value,
      date: document.getElementById('visit-date').value,
      time: document.getElementById('visit-time').value,
      note: document.getElementById('patient-note').value.trim(),
      status: 'waiting',
      createdAt: Date.now()
    });
    e.target.reset();
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    updateSelectedDocMeta();
    showToast('Navbatingiz muvaffaqiyatli tasdiqlandi!');
  } catch (err) {
    showToast('Xatolik: ' + err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = 'Navbatni tasdiqlash';
  }
});
 
// Admin paneldan darhol keladigan mahalliy sinxronizatsiya (bir brauzerdagi tablar orasida)
function applySyncedDoctors(list, sourceLabel) {
  doctors = sortDoctors(list);
  saveLocalCache(doctors);
  renderPublicDoctors();
  if (sourceLabel) setSyncBadge(sourceLabel, false);
}
 
if (syncChannel) {
  syncChannel.onmessage = (event) => {
    if (event.data?.type === 'doctors_updated' && Array.isArray(event.data.doctors)) {
      applySyncedDoctors(event.data.doctors, '● Admin paneldan hozirgina yangilandi');
      showToast('Shifokorlar ro‘yxati yangilandi!');
    }
  };
}
 
window.addEventListener('storage', (e) => {
  if (e.key === CACHE_DOCS_KEY && e.newValue) {
    try {
      const updated = JSON.parse(e.newValue);
      if (Array.isArray(updated)) {
        doctors = sortDoctors(updated);
        renderPublicDoctors();
        setSyncBadge('● Admin paneldan yangilandi', false);
      }
    } catch (_) {}
  }
});
 
async function startCloudSync() {
  // Avval keshdagi shifokorlarni tez ko'rsatamiz
  const cached = loadLocalCache();
  if (cached) {
    doctors = sortDoctors(cached);
    renderPublicDoctors();
  }
 
  await initDefaultDoctorsIfEmpty();
 
  // MUHIM: orderBy() ISHLATILMAYDI! Aks holda order maydoni yo'q shifokorlar ko'rinmay qoladi.
  onSnapshot(collection(db, "clinic_doctors"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    if (list.length > 0) {
      applySyncedDoctors(list, `● Jonli sinxronizatsiya faol (${list.length} shifokor)`);
    } else if (!cached) {
      doctors = [];
      renderPublicDoctors();
      setSyncBadge('● Hozircha shifokorlar yo‘q', true);
    }
  }, (err) => {
    console.error('Shifokorlar sinxronizatsiya xatosi:', err);
    setSyncBadge('⚠ Bulut bilan aloqa cheklangan (kesh ishlatilmoqda)', true);
    if (!doctors.length) {
      applySyncedDoctors(DEFAULT_DOCTORS.map((d, i) => ({ ...d, id: `local-${i + 1}` })), '⚠ Oflayn rejim (standart shifokorlar)');
    }
  });
 
  onSnapshot(collection(db, "clinic_appointments"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    appointments = list;
    renderAppointments();
  }, (err) => {
    console.error('Navbatlar sinxronizatsiya xatosi:', err);
  });
}
 
startCloudSync();
