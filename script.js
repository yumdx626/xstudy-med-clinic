import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, addDoc, onSnapshot, query, orderBy, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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

let doctors = [];
let appointments = [];
let currentFilter = 'all';
let searchTerm = '';

// Toast bildirishnoma
function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = message;
  container.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// Dark / Light rejim
const themeBtn = document.getElementById('theme-toggle');
const savedTheme = localStorage.getItem('yumd_theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
if (themeBtn) {
  themeBtn.textContent = savedTheme === 'dark' ? '☀️' : '🌙';
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('yumd_theme', next);
    themeBtn.textContent = next === 'dark' ? '☀️' : '🌙';
  });
}

// Minimal sana = bugun
const dateInput = document.getElementById('visit-date');
if (dateInput) {
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;
  dateInput.value = today;
}

// Qidiruv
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
      const defaults = [
        { name: 'Dr. Aziz Karimov', specialty: 'Terapevt', room: '101-xona', status: 'in', lastAction: '08:55 da keldi', order: 1 },
        { name: 'Dr. Malika Norova', specialty: 'Kardiolog', room: '102-xona', status: 'in', lastAction: '09:45 da keldi', order: 2 },
        { name: 'Dr. Sardor Rahimov', specialty: 'Stomatolog', room: '203-xona', status: 'break', lastAction: '13:00 tanaffus', order: 3 }
      ];
      for (const d of defaults) await addDoc(collection(db, "clinic_doctors"), d);
    }
  } catch (err) {
    console.error("Firebase init error:", err);
  }
}

function renderPublicDoctors() {
  const listEl = document.getElementById('doctors-list');
  const selectEl = document.getElementById('doctor-select');
  const filtersEl = document.getElementById('doctor-filters');
  const heroDocsEl = document.getElementById('stat-docs-hero');
  if (heroDocsEl && doctors.length > 0) heroDocsEl.textContent = doctors.length;
  if (!listEl) return;

  const specialties = ['all', ...new Set(doctors.map(d => d.specialty))];
  if (filtersEl) {
    filtersEl.innerHTML = specialties.map(spec => `
      <button class="filter-btn ${currentFilter === spec ? 'active' : ''}" data-filter="${spec}">
        ${spec === 'all' ? 'Barchasi' : spec}
      </button>
    `).join('');
    filtersEl.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.filter;
        renderPublicDoctors();
      });
    });
  }

  const statusMap = {
    in: { cls: 'status-in', text: '🟢 Kabinetda (Qabul ochiq)', canBook: true },
    break: { cls: 'status-break', text: '🟡 Tanaffusda', canBook: true },
    out: { cls: 'status-out', text: '🔴 Ishdan ketgan (Qabul yopiq)', canBook: false }
  };

  const filteredDocs = doctors.filter(d => {
    const matchSpec = currentFilter === 'all' || d.specialty === currentFilter;
    const matchSearch = !searchTerm || d.name.toLowerCase().includes(searchTerm) || d.specialty.toLowerCase().includes(searchTerm) || (d.room || '').toLowerCase().includes(searchTerm);
    return matchSpec && matchSearch;
  });

  if (filteredDocs.length === 0) {
    listEl.innerHTML = '<p class="empty-msg">Qidiruv bo‘yicha shifokor topilmadi.</p>';
  } else {
    listEl.innerHTML = filteredDocs.map(docItem => {
      const st = statusMap[docItem.status] || statusMap.out;
      const initials = docItem.name.replace('Dr. ', '').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
      const fullLabel = `${docItem.name} (${docItem.specialty})`;
      const directChatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(fullLabel)}`;
      return `
        <div class="doctor-card" data-specialty="${docItem.specialty}">
          <div class="avatar">${initials}</div>
          <h3>${docItem.name}</h3>
          <p class="specialty">${docItem.specialty} • ${docItem.room || 'Klinika'}</p>
          <div><span class="status-pill ${st.cls}">${st.text}</span></div>
          <div class="doc-actions">
            <button class="btn btn-sm select-doc ${!st.canBook ? 'btn-disabled' : ''}" data-doc="${fullLabel}">
              ${st.canBook ? 'Qabulga tanlash' : 'Bugun qabul yopiq'}
            </button>
            <a href="${directChatUrl}" target="_blank" rel="noopener noreferrer" class="xmeg-doc-link">
              💬 xmegmed orqali yozish
            </a>
          </div>
        </div>
      `;
    }).join('');
  }

  listEl.querySelectorAll('.select-doc').forEach(btn => {
    btn.addEventListener('click', () => {
      if (selectEl) {
        selectEl.value = btn.dataset.doc;
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
        showToast(`${btn.dataset.doc} tanlandi`);
      }
    });
  });

  if (selectEl) {
    const prevVal = selectEl.value;
    selectEl.innerHTML = `<option value="">Shifokorni tanlang...</option>` +
      doctors.map(docItem => {
        const label = `${docItem.name} (${docItem.specialty})`;
        const isOut = docItem.status === 'out';
        return `<option value="${label}" ${isOut ? 'disabled' : ''}>${docItem.name} — ${docItem.specialty} ${isOut ? '(Ishda emas)' : ''}</option>`;
      }).join('') +
      `<option value="UZI / Laboratoriya">UZI / Laboratoriya tekshiruvi</option>`;
    if (prevVal) selectEl.value = prevVal;
  }
}

function renderAppointments() {
  const listEl = document.getElementById('appointments-list');
  const countEl = document.getElementById('nav-count');
  if (countEl) countEl.textContent = appointments.length;
  if (!listEl) return;

  if (appointments.length === 0) {
    listEl.innerHTML = '<p class="empty-msg">Hozircha faol navbatlar yo‘q.</p>';
    return;
  }

  const statusLabels = {
    waiting: '<span style="color:#d97706; font-weight:600;">⏳ Navbat kutmoqda</span>',
    in_progress: '<span style="color:#4f46e5; font-weight:700;">🔵 Hozir qabulga kiring!</span>',
    completed: '<span style="color:#059669; font-weight:600;">✅ Qabul yakunlandi</span>'
  };

  listEl.innerHTML = appointments.map((appItem, idx) => {
    const directChatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(appItem.doctor)}&patient=${encodeURIComponent(appItem.name)}&date=${encodeURIComponent(appItem.date)}&time=${encodeURIComponent(appItem.time)}`;
    return `
      <div class="appointment-item">
        <div class="app-top">
          <strong>#${idx + 1} ${appItem.name}</strong>
          <span style="font-size:12px;">${statusLabels[appItem.status || 'waiting']}</span>
        </div>
        <div class="app-doc">${appItem.doctor}</div>
        <div class="app-meta">📅 ${appItem.date} • ⏰ ${appItem.time} • 📞 ${appItem.phone}</div>
        <a href="${directChatUrl}" target="_blank" rel="noopener noreferrer" class="app-chat-btn">
          💬 ${appItem.doctor} chatiga kirish (xmegmed)
        </a>
      </div>
    `;
  }).join('');
}

const form = document.getElementById('appointment-form');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('submit-booking-btn');
    btn.disabled = true;
    btn.textContent = 'Saqlanmoqda...';
    try {
      await addDoc(collection(db, "clinic_appointments"), {
        name: document.getElementById('patient-name').value.trim(),
        phone: document.getElementById('patient-phone').value.trim(),
        doctor: document.getElementById('doctor-select').value,
        date: document.getElementById('visit-date').value,
        time: document.getElementById('visit-time').value,
        status: 'waiting',
        createdAt: Date.now()
      });
      form.reset();
      if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
      showToast('Navbatingiz muvaffaqiyatli tasdiqlandi!');
    } catch (err) {
      showToast('Xatolik yuz berdi: ' + err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Navbatni tasdiqlash';
    }
  });
}

async function startCloudSync() {
  await initDefaultDoctorsIfEmpty();
  onSnapshot(query(collection(db, "clinic_doctors"), orderBy("order", "asc")), (snapshot) => {
    doctors = [];
    snapshot.forEach(docSnap => doctors.push({ id: docSnap.id, ...docSnap.data() }));
    renderPublicDoctors();
  });
  onSnapshot(query(collection(db, "clinic_appointments"), orderBy("createdAt", "asc")), (snapshot) => {
    appointments = [];
    snapshot.forEach(docSnap => appointments.push({ id: docSnap.id, ...docSnap.data() }));
    renderAppointments();
  });
}

startCloudSync();
