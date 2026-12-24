import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, updateDoc, doc, onSnapshot, getDocs, query, where } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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

const CACHE_DOCS_KEY = 'yumd_doctors_cache_v6';
const PATIENT_SESSION_KEY = 'yumd_patient_session_v6';
const CHAT_THREAD_KEY = 'yumd_chat_thread_id';
const CHAT_NAME_KEY = 'yumd_chat_patient_name';
const CHAT_PHONE_KEY = 'yumd_chat_patient_phone';
const syncChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('yumd_clinic_sync') : null;

let doctors = [];
let appointments = [];
let prescriptions = [];
let chatMessages = [];
let currentFilter = 'all';
let searchTerm = '';
let isChatOpen = false;
let authMode = 'login';

let currentPatient = null;
try { currentPatient = JSON.parse(localStorage.getItem(PATIENT_SESSION_KEY) || 'null'); } catch (_) {}

let chatThreadId = localStorage.getItem(CHAT_THREAD_KEY) || '';
if (!chatThreadId) {
  chatThreadId = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  localStorage.setItem(CHAT_THREAD_KEY, chatThreadId);
}
let chatPatientName = currentPatient?.name || localStorage.getItem(CHAT_NAME_KEY) || '';
let chatPatientPhone = currentPatient?.phone || localStorage.getItem(CHAT_PHONE_KEY) || '';

// 8 ta standart shifokor (Shifokor ID va standart PIN bilan)
const DEFAULT_DOCTORS = [
  { docId: 'DR-101', pin: '1234', name: 'Dr. Aziz Karimov', specialty: 'Terapevt', room: '101-xona', status: 'in', experience: '12 yil', price: '120 000 so‘m', workHours: '09:00 - 17:00', rating: '4.9', bio: 'Oliy toifali terapevt. Umumiy ichki kasalliklar diagnostikasi va individual davolash.', lastAction: '08:55 da ishga kirdi', order: 1 },
  { docId: 'DR-102', pin: '1234', name: 'Dr. Malika Norova', specialty: 'Kardiolog', room: '102-xona', status: 'in', experience: '9 yil', price: '180 000 so‘m', workHours: '10:00 - 18:00', rating: '5.0', bio: 'Yurak-qon tomir tizimi kasalliklari, EKG va ExoKG diagnostikasi mutaxassisi.', lastAction: '09:45 da ishga kirdi', order: 2 },
  { docId: 'DR-103', pin: '1234', name: 'Dr. Sardor Rahimov', specialty: 'Stomatolog', room: '203-xona', status: 'break', experience: '8 yil', price: '150 000 so‘m', workHours: '09:00 - 16:00', rating: '4.8', bio: 'Stomatolog-ortoped. Og‘riqsiz davolash va estetik restavratsiya.', lastAction: '13:00 tanaffusda', order: 3 },
  { docId: 'DR-104', pin: '1234', name: 'Dr. Nilufar Sobirova', specialty: 'Nevrolog', room: '205-xona', status: 'in', experience: '11 yil', price: '160 000 so‘m', workHours: '09:00 - 17:30', rating: '4.9', bio: 'Asab tizimi, migren va umurtqa muammolarini zamonaviy davolash.', lastAction: '09:00 da ishga kirdi', order: 4 },
  { docId: 'DR-105', pin: '1234', name: 'Dr. Jasurbek Qodirov', specialty: 'UZI Diagnost', room: '106-xona', status: 'in', experience: '10 yil', price: '140 000 so‘m', workHours: '08:30 - 16:30', rating: '4.9', bio: '4D UZI diagnostikasi va dopplerografiya mutaxassisi.', lastAction: '08:30 da ishga kirdi', order: 5 },
  { docId: 'DR-106', pin: '1234', name: 'Dr. Shahnoza Rustamova', specialty: 'Pediatr', room: '108-xona', status: 'in', experience: '14 yil', price: '130 000 so‘m', workHours: '09:00 - 17:00', rating: '5.0', bio: 'Bolalar salomatligi, emlash jadvali va immunitet mutaxassisi.', lastAction: '09:05 da ishga kirdi', order: 6 },
  { docId: 'DR-107', pin: '1234', name: 'Dr. Boburmirzo Toshev', specialty: 'LOR', room: '201-xona', status: 'in', experience: '7 yil', price: '145 000 so‘m', workHours: '09:30 - 18:00', rating: '4.8', bio: 'Quloq, burun va tomoq kasalliklari hamda endoskopik diagnostika.', lastAction: '09:30 da ishga kirdi', order: 7 },
  { docId: 'DR-108', pin: '1234', name: 'Dr. Madina Ismoilova', specialty: 'Endokrinolog', room: '204-xona', status: 'in', experience: '13 yil', price: '170 000 so‘m', workHours: '10:00 - 17:00', rating: '4.9', bio: 'Qandli diabet, qalqonsimon bez va gormonal tizim mutaxassisi.', lastAction: '10:00 da ishga kirdi', order: 8 }
];

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function normalizePhone(p) {
  return String(p || '').replace(/[^\d+]/g, '');
}
function formatTime(ts) {
  return ts ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
}
function formatDate(ts) {
  return ts ? new Date(ts).toLocaleDateString('uz-UZ') : '';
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
    return oa !== ob ? oa - ob : (a.name || '').localeCompare(b.name || '');
  });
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

document.getElementById('doctor-search')?.addEventListener('input', (e) => {
  searchTerm = e.target.value.toLowerCase().trim();
  renderPublicDoctors();
});

// ================= BEMOR AUTENTIFIKATSIYA (TELEFON + PIN) =================
function updatePatientUI() {
  const authBtn = document.getElementById('patientAuthBtn');
  const subEl = document.getElementById('patientCabinetSub');
  const logoutBtn = document.getElementById('cabinetLogoutBtn');
  if (currentPatient) {
    if (authBtn) authBtn.textContent = `👤 ${currentPatient.patientId || currentPatient.name}`;
    if (subEl) subEl.textContent = `${currentPatient.name} • ID: ${currentPatient.patientId} • ${currentPatient.phone}`;
    logoutBtn?.classList.remove('hidden');
    const pName = document.getElementById('patient-name');
    const pPhone = document.getElementById('patient-phone');
    if (pName && !pName.value) pName.value = currentPatient.name;
    if (pPhone && !pPhone.value) pPhone.value = currentPatient.phone;
    chatPatientName = currentPatient.name;
    chatPatientPhone = currentPatient.phone;
  } else {
    if (authBtn) authBtn.textContent = '👤 Kirish';
    if (subEl) subEl.textContent = 'Shaxsiy navbat va retseptlarni ko‘rish uchun telefon raqam bilan kiring.';
    logoutBtn?.classList.add('hidden');
  }
  syncChatIdentityUI();
  renderAppointments();
  renderPrescriptions();
}

function setAuthMode(mode) {
  authMode = mode;
  const isReg = mode === 'register';
  document.getElementById('authModeLogin').classList.toggle('active', !isReg);
  document.getElementById('authModeRegister').classList.toggle('active', isReg);
  document.getElementById('authNameGroup').classList.toggle('hidden', !isReg);
  document.getElementById('authNameInput').required = isReg;
  document.getElementById('authSubmitBtn').textContent = isReg ? 'Ro‘yxatdan o‘tish' : 'Kirish';
  document.getElementById('authErrorMsg').classList.add('hidden');
}

document.getElementById('patientAuthBtn')?.addEventListener('click', () => {
  if (currentPatient) {
    document.getElementById('my-appointments')?.scrollIntoView({ behavior: 'smooth' });
  } else {
    setAuthMode('login');
    document.getElementById('patientAuthModal').classList.remove('hidden');
  }
});
document.getElementById('closePatientAuthModal')?.addEventListener('click', () => {
  document.getElementById('patientAuthModal').classList.add('hidden');
});
document.getElementById('authModeLogin')?.addEventListener('click', () => setAuthMode('login'));
document.getElementById('authModeRegister')?.addEventListener('click', () => setAuthMode('register'));

document.getElementById('cabinetLogoutBtn')?.addEventListener('click', () => {
  currentPatient = null;
  localStorage.removeItem(PATIENT_SESSION_KEY);
  updatePatientUI();
  showToast('Kabinetdan chiqdingiz');
});

document.getElementById('patientAuthForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('authErrorMsg');
  const btn = document.getElementById('authSubmitBtn');
  errEl.classList.add('hidden');
  const phone = normalizePhone(document.getElementById('authPhoneInput').value);
  const pin = document.getElementById('authPinInput').value.trim();
  const name = document.getElementById('authNameInput').value.trim();
  if (phone.length < 9) {
    errEl.textContent = 'Telefon raqamni to‘liq kiriting!';
    errEl.classList.remove('hidden');
    return;
  }
  btn.disabled = true;
  try {
    const q = query(collection(db, "clinic_patients"), where("phoneNorm", "==", phone));
    const snap = await getDocs(q);
    if (authMode === 'register') {
      if (!name) throw new Error('Ismingizni kiriting!');
      if (!snap.empty) throw new Error('Bu telefon raqam allaqachon ro‘yxatdan o‘tgan. “Kirish” bo‘limidan kiring.');
      const pid = `BM-${Math.floor(1000 + Math.random() * 9000)}`;
      const newPatient = { patientId: pid, name, phone: document.getElementById('authPhoneInput').value.trim(), phoneNorm: phone, pin, createdAt: Date.now() };
      const ref = await addDoc(collection(db, "clinic_patients"), newPatient);
      currentPatient = { id: ref.id, ...newPatient };
      localStorage.setItem(PATIENT_SESSION_KEY, JSON.stringify(currentPatient));
      document.getElementById('patientAuthModal').classList.add('hidden');
      showToast(`Xush kelibsiz! Sizning Bemor ID: ${pid}`);
    } else {
      if (snap.empty) throw new Error('Bu raqam topilmadi. “Ro‘yxatdan o‘tish” bo‘limini tanlang.');
      const found = snap.docs[0];
      const data = found.data();
      if (String(data.pin) !== pin) throw new Error('PIN kod noto‘g‘ri!');
      currentPatient = { id: found.id, ...data };
      localStorage.setItem(PATIENT_SESSION_KEY, JSON.stringify(currentPatient));
      document.getElementById('patientAuthModal').classList.add('hidden');
      showToast(`Xush kelibsiz, ${data.name}!`);
    }
    updatePatientUI();
  } catch (err) {
    errEl.textContent = err.message || 'Xatolik yuz berdi';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
  }
});

// Kabinet tablari (Navbatlar / Retseptlar)
document.getElementById('cabTabQueue')?.addEventListener('click', () => {
  document.getElementById('cabTabQueue').classList.add('active');
  document.getElementById('cabTabRx').classList.remove('active');
  document.getElementById('appointments-list').classList.remove('hidden');
  document.getElementById('prescriptions-list').classList.add('hidden');
});
document.getElementById('cabTabRx')?.addEventListener('click', () => {
  document.getElementById('cabTabRx').classList.add('active');
  document.getElementById('cabTabQueue').classList.remove('active');
  document.getElementById('prescriptions-list').classList.remove('hidden');
  document.getElementById('appointments-list').classList.add('hidden');
});

// ================= SHIFOKORLAR =================
const statusMap = {
  in: { cls: 'status-in', text: '🟢 Kabinetda (Qabul ochiq)', canBook: true },
  break: { cls: 'status-break', text: '🟡 Tanaffusda', canBook: true },
  out: { cls: 'status-out', text: '🔴 Ishdan ketgan (Yopiq)', canBook: false }
};

function getInitials(name) {
  return String(name || 'DR').replace(/^Dr\.?\s*/i, '').trim().split(/\s+/).filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'DR';
}

function populateChatDoctorOptions() {
  const sel = document.getElementById('chatDoctorSelect');
  if (!sel) return;
  const prev = sel.value || 'Umumiy qabulxona';
  sel.innerHTML = `<option value="Umumiy qabulxona">Umumiy qabulxona</option>` +
    doctors.map(d => {
      const label = `${d.name} (${d.specialty || 'Shifokor'})`;
      return `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`;
    }).join('');
  if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
}

function renderPublicDoctors() {
  const listEl = document.getElementById('doctors-list');
  const selectEl = document.getElementById('doctor-select');
  const filtersEl = document.getElementById('doctor-filters');
  document.getElementById('stat-docs-hero').textContent = doctors.length;
  document.getElementById('stat-docs-online').textContent = doctors.filter(d => d.status === 'in').length;
  populateChatDoctorOptions();
  if (!listEl) return;

  const specs = ['all', ...new Set(doctors.map(d => (d.specialty || 'Shifokor').trim()).filter(Boolean))];
  if (!specs.includes(currentFilter)) currentFilter = 'all';
  if (filtersEl) {
    filtersEl.innerHTML = specs.map(s => `<button class="filter-btn ${currentFilter === s ? 'active' : ''}" data-filter="${escapeHtml(s)}">${s === 'all' ? 'Barchasi (' + doctors.length + ')' : escapeHtml(s)}</button>`).join('');
    filtersEl.querySelectorAll('.filter-btn').forEach(btn => {
      btn.onclick = () => { currentFilter = btn.dataset.filter; renderPublicDoctors(); };
    });
  }

  const filtered = doctors.filter(d => {
    const spec = (d.specialty || '').trim();
    const mSpec = currentFilter === 'all' || spec === currentFilter;
    const mText = !searchTerm || (d.name || '').toLowerCase().includes(searchTerm) || spec.toLowerCase().includes(searchTerm) || (d.room || '').toLowerCase().includes(searchTerm);
    return mSpec && mText;
  });

  if (!filtered.length) {
    listEl.innerHTML = '<p class="empty-msg">Qidiruv bo‘yicha shifokor topilmadi.</p>';
  } else {
    listEl.innerHTML = filtered.map(d => {
      const st = statusMap[d.status] || statusMap.out;
      const spec = d.specialty || 'Shifokor';
      const fullLabel = `${d.name} (${spec})`;
      return `
        <div class="doctor-card">
          <div>
            <div class="avatar">${escapeHtml(getInitials(d.name))}</div>
            <h3>${escapeHtml(d.name)}</h3>
            <p class="specialty">${escapeHtml(spec)} • ${escapeHtml(d.room || 'Klinika')}</p>
            <p class="doc-meta-line">ID: ${escapeHtml(d.docId || '-')} • Tajriba: ${escapeHtml(d.experience || '-')} • ⭐ ${escapeHtml(d.rating || '5.0')}</p>
            <div><span class="doc-price-badge">${escapeHtml(d.price || 'Kelishilgan')}</span></div>
            <div><span class="status-pill ${st.cls}">${st.text}</span></div>
          </div>
          <div class="doc-actions">
            <div class="doc-btn-row">
              <button class="btn btn-sm select-doc ${!st.canBook ? 'btn-disabled' : ''}" data-doc="${escapeHtml(fullLabel)}">${st.canBook ? 'Tanlash' : 'Yopiq'}</button>
              <button class="btn btn-sm detail-doc" style="background:transparent;" data-id="${escapeHtml(d.id)}">Batafsil</button>
            </div>
            <button type="button" class="xmeg-doc-link open-doc-chat" data-doc="${escapeHtml(fullLabel)}">💬 Jonli chatda yozish</button>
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
  listEl.querySelectorAll('.detail-doc').forEach(btn => { btn.onclick = () => window.openDocModal(btn.dataset.id); });
  listEl.querySelectorAll('.open-doc-chat').forEach(btn => { btn.onclick = () => openChatDrawer(btn.dataset.doc); });

  if (selectEl) {
    const prev = selectEl.value;
    selectEl.innerHTML = `<option value="">Shifokorni tanlang...</option>` +
      doctors.map(d => {
        const spec = d.specialty || 'Shifokor';
        const label = `${d.name} (${spec})`;
        return `<option value="${escapeHtml(label)}" ${d.status === 'out' ? 'disabled' : ''}>${escapeHtml(d.name)} — ${escapeHtml(spec)} (${escapeHtml(d.price || 'Kelishilgan')}) ${d.status === 'out' ? '[Yopiq]' : ''}</option>`;
      }).join('');
    if (prev) selectEl.value = prev;
    updateSelectedDocMeta();
  }
}

function updateSelectedDocMeta() {
  const selectEl = document.getElementById('doctor-select');
  const metaEl = document.getElementById('selected-doc-meta');
  if (!selectEl || !metaEl) return;
  const found = doctors.find(d => `${d.name} (${d.specialty || 'Shifokor'})` === selectEl.value);
  if (found) {
    metaEl.textContent = `📍 ${found.room || 'Klinika'} • 🕒 ${found.workHours || '09:00 - 17:00'} • 💵 ${found.price || 'Kelishilgan'}`;
    metaEl.classList.remove('hidden');
  } else metaEl.classList.add('hidden');
}
document.getElementById('doctor-select')?.addEventListener('change', updateSelectedDocMeta);

window.openDocModal = (id) => {
  const d = doctors.find(item => item.id === id);
  if (!d) return;
  const st = statusMap[d.status] || statusMap.out;
  const spec = d.specialty || 'Shifokor';
  const fullLabel = `${d.name} (${spec})`;
  document.getElementById('modalDocAvatar').textContent = getInitials(d.name);
  document.getElementById('modalDocName').textContent = d.name;
  document.getElementById('modalDocSpec').textContent = `${spec} • ${d.room || 'Klinika'} • ID: ${d.docId || '-'}`;
  const stEl = document.getElementById('modalDocStatus');
  stEl.className = `status-pill ${st.cls}`;
  stEl.textContent = st.text;
  document.getElementById('modalDocExp').textContent = d.experience || '-';
  document.getElementById('modalDocPrice').textContent = d.price || 'Kelishilgan';
  document.getElementById('modalDocRating').textContent = `⭐ ${d.rating || '5.0'}`;
  document.getElementById('modalDocHours').textContent = d.workHours || '09:00 - 17:00';
  document.getElementById('modalDocBio').textContent = d.bio || 'Tajribali klinika mutaxassisi.';
  document.getElementById('modalChatBtn').href = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(fullLabel)}`;
  document.getElementById('modalLocalChatBtn').onclick = () => {
    document.getElementById('docProfileModal').classList.add('hidden');
    openChatDrawer(fullLabel);
  };
  const bookBtn = document.getElementById('modalBookBtn');
  bookBtn.disabled = !st.canBook;
  bookBtn.textContent = st.canBook ? 'Qabulga yozilish' : 'Bugun qabul yopiq';
  bookBtn.onclick = () => {
    document.getElementById('doctor-select').value = fullLabel;
    updateSelectedDocMeta();
    document.getElementById('docProfileModal').classList.add('hidden');
    document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
  };
  document.getElementById('docProfileModal').classList.remove('hidden');
};
document.getElementById('closeDocModal')?.addEventListener('click', () => document.getElementById('docProfileModal').classList.add('hidden'));

// ================= NAVBATLAR & RETSEPTLAR =================
function renderAppointments() {
  const listEl = document.getElementById('appointments-list');
  const myPhone = currentPatient ? normalizePhone(currentPatient.phone) : null;
  const visible = myPhone ? appointments.filter(a => normalizePhone(a.phone) === myPhone) : appointments;
  document.getElementById('cab-q-count').textContent = visible.length;
  document.getElementById('nav-count').textContent = visible.length;
  if (!listEl) return;
  if (!visible.length) {
    listEl.innerHTML = '<p class="empty-msg">Hozircha navbatlar yo‘q.</p>';
    return;
  }
  const labels = {
    waiting: '<span style="color:#d97706;font-weight:600;">⏳ Kutmoqda</span>',
    in_progress: '<span style="color:#4f46e5;font-weight:700;">🔵 Hozir qabulga kiring!</span>',
    completed: '<span style="color:#059669;font-weight:600;">✅ Yakunlandi</span>'
  };
  listEl.innerHTML = visible.map((a, i) => `
    <div class="appointment-item">
      <div class="app-top"><strong>#${i + 1} ${escapeHtml(a.name)}</strong><span style="font-size:12px;">${labels[a.status || 'waiting'] || labels.waiting}</span></div>
      <div class="app-doc">${escapeHtml(a.doctor)}</div>
      <div class="app-meta">📅 ${escapeHtml(a.date)} • ⏰ ${escapeHtml(a.time)} • 📞 ${escapeHtml(a.phone)}</div>
      ${a.note ? `<div class="app-note">📝 Izoh: ${escapeHtml(a.note)}</div>` : ''}
      ${a.adminNote ? `<div class="app-note" style="border-left:3px solid #4f46e5;">Shifokor/Admin eslatmasi: ${escapeHtml(a.adminNote)}</div>` : ''}
      <button type="button" class="app-chat-btn open-app-chat" data-doc="${escapeHtml(a.doctor || '')}">💬 Chatda yozish</button>
    </div>`
  ).join('');
  listEl.querySelectorAll('.open-app-chat').forEach(btn => { btn.onclick = () => openChatDrawer(btn.dataset.doc); });
}

function renderPrescriptions() {
  const box = document.getElementById('prescriptions-list');
  if (!box) return;
  if (!currentPatient) {
    document.getElementById('cab-rx-count').textContent = 0;
    box.innerHTML = '<p class="empty-msg">Elektron retseptlaringizni ko‘rish uchun yuqoridagi “Kirish” tugmasi orqali telefon raqamingiz bilan kiring.</p>';
    return;
  }
  const myPhone = normalizePhone(currentPatient.phone);
  const mine = prescriptions.filter(r => normalizePhone(r.patientPhone) === myPhone || (currentPatient.patientId && r.patientId === currentPatient.patientId));
  document.getElementById('cab-rx-count').textContent = mine.length;
  if (!mine.length) {
    box.innerHTML = '<p class="empty-msg">Sizga hali elektron retsept yozilmagan.</p>';
    return;
  }
  box.innerHTML = mine.map(r => {
    const isDone = r.status === 'dispensed';
    return `
      <div class="appointment-item">
        <div class="app-top">
          <span class="rx-code-badge">${escapeHtml(r.rxCode)}</span><button type="button" class="rx-copy-btn" onclick="copyRxCode('${escapeHtml(r.rxCode)}')">📋 Nusxa</button>
          <span class="status-pill ${isDone ? 'status-in' : 'status-break'}" style="margin:0;">${isDone ? '✅ Dorixonada berildi' : '⏳ Kutilmoqda'}</span>
        </div>
        <div class="app-doc" style="margin-top:6px;">🩺 ${escapeHtml(r.doctorName || 'Shifokor')}</div>
        <div class="app-meta">📅 ${formatDate(r.createdAt)} • ${isDone ? 'Berilgan joy: ' + escapeHtml(r.dispensedBy || 'Dorixona') : 'Dorixonaga RX kodni ko‘rsating'}</div>
        <div class="rx-meds">${escapeHtml(r.medications || '')}</div>
        ${r.instructions ? `<div class="app-note">ℹ️ ${escapeHtml(r.instructions)}</div>` : ''}
      </div>`;
  }).join('');
}

document.getElementById('appointment-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('submit-booking-btn');
  btn.disabled = true; btn.textContent = 'Saqlanmoqda...';
  const pName = document.getElementById('patient-name').value.trim();
  const pPhone = document.getElementById('patient-phone').value.trim();
  const docLabel = document.getElementById('doctor-select').value;
  const matchedDoc = doctors.find(d => `${d.name} (${d.specialty || 'Shifokor'})` === docLabel);
  try {
    await addDoc(collection(db, "clinic_appointments"), {
      name: pName,
      phone: pPhone,
      phoneNorm: normalizePhone(pPhone),
      patientId: currentPatient?.patientId || '',
      doctor: docLabel,
      doctorId: matchedDoc?.docId || '',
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

// ================= JONLI CHAT =================
function syncChatIdentityUI() {
  const hasName = Boolean(chatPatientName.trim());
  document.getElementById('chatIdentityForm')?.classList.toggle('hidden', hasName);
  document.getElementById('chatSendForm')?.classList.toggle('hidden', !hasName);
  document.getElementById('chatQuickChips')?.classList.toggle('hidden', !hasName);
}
function openChatDrawer(doctorLabel) {
  isChatOpen = true;
  document.getElementById('liveChatDrawer')?.classList.remove('hidden');
  if (doctorLabel) {
    const sel = document.getElementById('chatDoctorSelect');
    if (sel && [...sel.options].some(o => o.value === doctorLabel)) sel.value = doctorLabel;
  }
  syncChatIdentityUI();
  markAdminRepliesAsRead();
  renderChatMessages();
}
function closeChatDrawer() {
  isChatOpen = false;
  document.getElementById('liveChatDrawer')?.classList.add('hidden');
}
document.getElementById('floating-chat-btn')?.addEventListener('click', () => isChatOpen ? closeChatDrawer() : openChatDrawer());
document.getElementById('nav-chat-btn')?.addEventListener('click', () => openChatDrawer());
document.getElementById('hero-chat-btn')?.addEventListener('click', () => openChatDrawer());
document.getElementById('closeChatDrawer')?.addEventListener('click', closeChatDrawer);
document.getElementById('chatIdentityForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  chatPatientName = document.getElementById('chatPatientName').value.trim();
  chatPatientPhone = document.getElementById('chatPatientPhone').value.trim();
  localStorage.setItem(CHAT_NAME_KEY, chatPatientName);
  localStorage.setItem(CHAT_PHONE_KEY, chatPatientPhone);
  syncChatIdentityUI();
});
document.querySelectorAll('.quick-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('chatMessageInput');
    if (inp) { inp.value = btn.dataset.text; inp.focus(); }
  });
});
async function markAdminRepliesAsRead() {
  const unread = chatMessages.filter(m => m.sender === 'admin' && m.readByPatient === false);
  const badge = document.getElementById('chat-unread-badge');
  if (badge) badge.classList.add('hidden');
  for (const m of unread) { try { await updateDoc(doc(db, "clinic_chats", m.id), { readByPatient: true }); } catch (_) {} }
}
function renderChatMessages() {
  const box = document.getElementById('chatMessagesBox');
  if (!box) return;
  if (!chatMessages.length) {
    box.innerHTML = '<div class="chat-welcome">Assalomu alaykum! Savolingizni yozing — xabaringiz darhol admin va shifokorga boradi.</div>';
    return;
  }
  box.innerHTML = chatMessages.map(m => {
    const isP = m.sender === 'patient';
    return `<div class="msg-bubble ${isP ? 'msg-patient' : 'msg-admin'}"><div>${escapeHtml(m.text)}</div><div class="msg-meta"><span>${escapeHtml(isP ? 'Siz' : (m.senderName || 'Shifokor/Admin'))}</span><span>${formatTime(m.createdAt)}</span></div></div>`;
  }).join('');
  box.scrollTop = box.scrollHeight;
}
document.getElementById('chatSendForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const inp = document.getElementById('chatMessageInput');
  const text = inp.value.trim();
  if (!text) return;
  const docLabel = document.getElementById('chatDoctorSelect')?.value || 'Umumiy qabulxona';
  const matched = doctors.find(d => `${d.name} (${d.specialty || 'Shifokor'})` === docLabel);
  try {
    await addDoc(collection(db, "clinic_chats"), {
      threadId: chatThreadId,
      patientName: chatPatientName || 'Mehmon',
      patientPhone: chatPatientPhone || '',
      doctor: docLabel,
      doctorId: matched?.docId || '',
      sender: 'patient',
      senderName: chatPatientName || 'Bemor',
      text,
      readByAdmin: false,
      readByPatient: true,
      createdAt: Date.now()
    });
    inp.value = '';
  } catch (err) { showToast('Xabar yuborilmadi: ' + (err.code || err.message), true); }
});

// ================= SYNC =================
if (syncChannel) {
  syncChannel.onmessage = (e) => {
    if (e.data?.type === 'doctors_updated' && Array.isArray(e.data.doctors)) {
      doctors = sortDoctors(e.data.doctors);
      renderPublicDoctors();
      setSyncBadge('● Hozirgina yangilandi', false);
    }
  };
}

async function initDefaultDoctorsIfEmpty() {
  try {
    const snap = await getDocs(collection(db, "clinic_doctors"));
    if (snap.empty) {
      for (const d of DEFAULT_DOCTORS) await addDoc(collection(db, "clinic_doctors"), { ...d, createdAt: Date.now() });
    }
  } catch (_) {}
}

async function startCloudSync() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_DOCS_KEY) || 'null');
    if (Array.isArray(cached) && cached.length) { doctors = sortDoctors(cached); renderPublicDoctors(); }
  } catch (_) {}
  updatePatientUI();
  await initDefaultDoctorsIfEmpty();

  onSnapshot(collection(db, "clinic_doctors"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    doctors = sortDoctors(list);
    try { localStorage.setItem(CACHE_DOCS_KEY, JSON.stringify(doctors)); } catch (_) {}
    renderPublicDoctors();
    setSyncBadge(`● Jonli sinxronizatsiya faol (${doctors.length} shifokor)`, false);
  }, () => setSyncBadge('⚠ Firestore ruxsatlarini tekshiring', true));

  onSnapshot(collection(db, "clinic_appointments"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    appointments = list;
    renderAppointments();
  });

  onSnapshot(collection(db, "clinic_prescriptions"), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    prescriptions = list;
    renderPrescriptions();
  });

  onSnapshot(query(collection(db, "clinic_chats"), where("threadId", "==", chatThreadId)), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    chatMessages = list;
    renderChatMessages();
    if (isChatOpen) markAdminRepliesAsRead();
    else {
      const cnt = list.filter(m => m.sender === 'admin' && m.readByPatient === false).length;
      const b = document.getElementById('chat-unread-badge');
      if (b) { b.textContent = cnt; b.classList.toggle('hidden', cnt === 0); }
    }
  });
}

startCloudSync();


// === Universal v6.1: Mobil menyu, Pastki bar va E-Rx nusxalash ===
window.copyRxCode = (code) => {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code).then(() => toast(`📋 ${code} nusxalandi!`)).catch(() => toast(code));
  } else {
    toast(`Kod: ${code}`);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const mBtn = document.getElementById('mobileMenuBtn');
  const mDrawer = document.getElementById('mobileDrawer');
  if (mBtn && mDrawer) {
    mBtn.addEventListener('click', () => {
      const open = mDrawer.classList.toggle('hidden');
      mBtn.textContent = open ? '☰' : '✕';
    });
    mDrawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      mDrawer.classList.add('hidden');
      mBtn.textContent = '☰';
    }));
  }
  const mbnChat = document.getElementById('mbnChatBtn');
  if (mbnChat) {
    mbnChat.addEventListener('click', () => {
      const trigger = document.getElementById('floating-chat-btn');
      if (trigger) trigger.click();
    });
  }
  // Sync nav-count into mobile bottom bar count
  const navCount = document.getElementById('nav-count');
  const mbnCount = document.getElementById('mbn-count');
  if (navCount && mbnCount && typeof MutationObserver !== 'undefined') {
    mbnCount.textContent = navCount.textContent;
    new MutationObserver(() => { mbnCount.textContent = navCount.textContent; })
      .observe(navCount, { childList: true, characterData: true, subtree: true });
  }
});


// === v6.2: Bemor Ko'rsatkichlari (Vitals), Kasallik tarixi va DMED JShShIR ===
let currentPatientRecord = null;

function setV62CabTab(tab) {
  const map = {
    queue: ['cabTabQueue', 'appointments-list'],
    rx: ['cabTabRx', 'prescriptions-list'],
    vitals: ['cabTabVitals', 'vitals-panel'],
    history: ['cabTabHistory', 'history-panel']
  };
  Object.entries(map).forEach(([k, [btnId, panelId]]) => {
    const b = document.getElementById(btnId);
    const p = document.getElementById(panelId);
    if (b) b.classList.toggle('active', k === tab);
    if (p) p.classList.toggle('hidden', k !== tab);
  });
}

function renderPatientV62() {
  const vList = document.getElementById('vitals-list');
  const hList = document.getElementById('medical-history-list');
  const badge = document.getElementById('patDmedStatusBadge');
  if (!vList || !hList) return;

  if (!currentPatientRecord) {
    vList.innerHTML = '<p class="empty-msg">Ko‘rsatkichlarni ko‘rish va yozish uchun kabinetga kiring.</p>';
    hList.innerHTML = '<p class="empty-msg">Kasallik tarixini ko‘rish uchun kabinetga kiring.</p>';
    if (badge) badge.textContent = 'Holat: kiritilmagan';
    return;
  }

  const p = currentPatientRecord;
  const pinflIn = document.getElementById('patPinflInput');
  const dmedIn = document.getElementById('patDmedIdInput');
  if (pinflIn && document.activeElement !== pinflIn) pinflIn.value = p.pinfl || '';
  if (dmedIn && document.activeElement !== dmedIn) dmedIn.value = p.dmedId || '';
  if (badge) {
    badge.textContent = p.dmedStatus === 'synced'
      ? 'Holat: DMED sinxron ✅'
      : (p.pinfl || p.dmedId) ? 'Holat: sinxron kutmoqda ⏳' : 'Holat: ulanmagan';
  }

  const vitals = [...(p.vitals || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  vList.innerHTML = vitals.length
    ? vitals.map(v => `<div class="app-card" style="padding:10px 12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:12px;">${escapeHtml(v.date || '')}</strong>
          <button type="button" onclick="deleteMyVital('${escapeHtml(v.id)}')" style="border:none;background:none;color:#ef4444;cursor:pointer;font-size:12px;">✕ O‘chirish</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:12px;margin-top:4px;">
          ${v.bp ? `<span>❤️ <b>${escapeHtml(v.bp)}</b></span>` : ''}
          ${v.pulse ? `<span>💓 <b>${escapeHtml(v.pulse)}</b></span>` : ''}
          ${v.temp ? `<span>🌡 <b>${escapeHtml(v.temp)}°C</b></span>` : ''}
          ${v.sugar ? `<span>🩸 <b>${escapeHtml(v.sugar)}</b></span>` : ''}
          ${v.weight ? `<span>⚖️ <b>${escapeHtml(v.weight)} kg</b></span>` : ''}
        </div>
        ${v.note ? `<div style="font-size:11px;color:#64748b;margin-top:3px;">${escapeHtml(v.note)}</div>` : ''}
      </div>`).join('')
    : '<p class="empty-msg">Hozircha ko‘rsatkich kiritilmagan.</p>';

  const hist = [...(p.medicalHistory || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  hList.innerHTML = hist.length
    ? hist.map(h => `<div class="app-card" style="padding:10px 12px;">
        <div style="display:flex;justify-content:space-between;gap:8px;">
          <strong style="font-size:13px;color:#0f766e;">${escapeHtml(h.diagnosis)}</strong>
          <span style="font-size:11px;color:#64748b;">${escapeHtml(h.date || '')}</span>
        </div>
        <p style="font-size:12px;margin:4px 0;white-space:pre-line;">${escapeHtml(h.treatment)}</p>
        ${h.note ? `<p style="font-size:11px;color:#64748b;">${escapeHtml(h.note)}</p>` : ''}
        <p style="font-size:11px;color:#94a3b8;margin-top:2px;">Shifokor: ${escapeHtml(h.doctorName || '')}</p>
      </div>`).join('')
    : '<p class="empty-msg">Shifokor hali kasallik tarixi yozuvi qo‘shmagan.</p>';
}

window.deleteMyVital = async (vitalId) => {
  if (!currentPatientRecord) return;
  try {
    const next = (currentPatientRecord.vitals || []).filter(v => v.id !== vitalId);
    await updateDoc(doc(db, "clinic_patients", currentPatientRecord.id), { vitals: next });
    toast('Ko‘rsatkich o‘chirildi.');
  } catch (err) { toast('Xatolik: ' + err.message, true); }
};

// Listen to live clinic_patients for logged-in patient
onSnapshot(collection(db, "clinic_patients"), (snap) => {
  if (!currentPatient || !currentPatient.phone) { currentPatientRecord = null; renderPatientV62(); return; }
  const pNorm = normalizePhone(currentPatient.phone);
  let found = null;
  snap.forEach(d => {
    const data = d.data();
    if ((currentPatient.patientId && data.patientId === currentPatient.patientId) ||
        (pNorm && normalizePhone(data.phone) === pNorm)) {
      found = { id: d.id, ...data };
    }
  });
  currentPatientRecord = found;
  renderPatientV62();
});

document.addEventListener('DOMContentLoaded', () => {
  const tQ = document.getElementById('cabTabQueue');
  const tR = document.getElementById('cabTabRx');
  const tV = document.getElementById('cabTabVitals');
  const tH = document.getElementById('cabTabHistory');
  if (tQ) tQ.addEventListener('click', () => setV62CabTab('queue'));
  if (tR) tR.addEventListener('click', () => setV62CabTab('rx'));
  if (tV) tV.addEventListener('click', () => setV62CabTab('vitals'));
  if (tH) tH.addEventListener('click', () => setV62CabTab('history'));

  const vForm = document.getElementById('vitalForm');
  if (vForm) {
    vForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentPatientRecord) { toast('Avval telefon va PIN bilan kabinetga kiring!', true); return; }
      const bp = document.getElementById('vitalBp').value.trim();
      const pulse = document.getElementById('vitalPulse').value.trim();
      const temp = document.getElementById('vitalTemp').value.trim();
      const sugar = document.getElementById('vitalSugar').value.trim();
      const weight = document.getElementById('vitalWeight').value.trim();
      const note = document.getElementById('vitalNote').value.trim();
      if (!bp && !pulse && !temp && !sugar && !weight && !note) { toast('Kamida bitta ko‘rsatkich kiriting.', true); return; }
      const item = {
        id: 'VT-' + Date.now(), ts: Date.now(), date: new Date().toLocaleString('uz-UZ'),
        bp, pulse, temp, sugar, weight, note
      };
      try {
        await updateDoc(doc(db, "clinic_patients", currentPatientRecord.id), {
          vitals: [...(currentPatientRecord.vitals || []), item],
          dmedStatus: 'pending'
        });
        vForm.reset();
        toast('✅ Ko‘rsatkichingiz saqlandi — shifokor ko‘radi!');
      } catch (err) { toast('Xatolik: ' + err.message, true); }
    });
  }

  const dForm = document.getElementById('dmedLinkForm');
  if (dForm) {
    dForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentPatientRecord) { toast('Avval kabinetga kiring!', true); return; }
      const pinfl = document.getElementById('patPinflInput').value.trim();
      const dmedId = document.getElementById('patDmedIdInput').value.trim();
      try {
        await updateDoc(doc(db, "clinic_patients", currentPatientRecord.id), {
          pinfl, dmedId, dmedStatus: (pinfl || dmedId) ? 'pending' : 'not_linked'
        });
        toast('✅ DMED / JShShIR ma’lumoti saqlandi!');
      } catch (err) { toast('Xatolik: ' + err.message, true); }
    });
  }
});
