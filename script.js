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

// Toast
function showToast(msg) {
  const c = document.getElementById('toast-container');
  if (!c) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 3500);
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

// 4 ta boyitilgan standart shifokor
async function initDefaultDoctorsIfEmpty() {
  const snap = await getDocs(collection(db, "clinic_doctors"));
  if (snap.empty) {
    const defaults = [
      { name: 'Dr. Aziz Karimov', specialty: 'Terapevt', room: '101-xona', status: 'in', experience: '12 yil', price: '120 000 so‘m', workHours: '09:00 - 17:00', rating: '4.9', bio: 'Oliy toifali terapevt. Umumiy ichki kasalliklar diagnostikasi, profilaktika va individual davolash bo‘yicha mutaxassis.', lastAction: '08:55 da ishga kirdi', order: 1 },
      { name: 'Dr. Malika Norova', specialty: 'Kardiolog', room: '102-xona', status: 'in', experience: '9 yil', price: '180 000 so‘m', workHours: '10:00 - 18:00', rating: '5.0', bio: 'Yurak-qon tomir tizimi kasalliklari, EKG va ExoKG diagnostikasi bo‘yicha tajribali kardiolog.', lastAction: '09:45 da ishga kirdi', order: 2 },
      { name: 'Dr. Sardor Rahimov', specialty: 'Stomatolog', room: '203-xona', status: 'break', experience: '8 yil', price: '150 000 so‘m', workHours: '09:00 - 16:00', rating: '4.8', bio: 'Stomatolog-ortoped. Og‘riqsiz davolash, tish implantatsiyasi va estetik restavratsiya mutaxassisi.', lastAction: '13:00 tanaffusda', order: 3 },
      { name: 'Dr. Nilufar Sobirova', specialty: 'Nevrolog', room: '205-xona', status: 'in', experience: '11 yil', price: '160 000 so‘m', workHours: '09:00 - 17:30', rating: '4.9', bio: 'Asab tizimi kasalliklari, migren, uyqu buzilishi va umurtqa muammolarini zamonaviy usulda davolovchi nevrolog.', lastAction: '09:00 da ishga kirdi', order: 4 }
    ];
    for (const d of defaults) await addDoc(collection(db, "clinic_doctors"), d);
  }
}

const statusMap = {
  in: { cls: 'status-in', text: '🟢 Kabinetda (Qabul ochiq)', canBook: true },
  break: { cls: 'status-break', text: '🟡 Tanaffusda', canBook: true },
  out: { cls: 'status-out', text: '🔴 Ishdan ketgan (Yopiq)', canBook: false }
};

function getInitials(name) {
  return name.replace('Dr. ', '').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

function renderPublicDoctors() {
  const listEl = document.getElementById('doctors-list');
  const selectEl = document.getElementById('doctor-select');
  const filtersEl = document.getElementById('doctor-filters');
  const heroDocsEl = document.getElementById('stat-docs-hero');
  if (heroDocsEl && doctors.length > 0) heroDocsEl.textContent = doctors.length;
  if (!listEl) return;

  const specs = ['all', ...new Set(doctors.map(d => d.specialty))];
  if (filtersEl) {
    filtersEl.innerHTML = specs.map(s => `<button class="filter-btn ${currentFilter === s ? 'active' : ''}" data-filter="${s}">${s === 'all' ? 'Barchasi' : s}</button>`).join('');
    filtersEl.querySelectorAll('.filter-btn').forEach(btn => {
      btn.onclick = () => { currentFilter = btn.dataset.filter; renderPublicDoctors(); };
    });
  }

  const filtered = doctors.filter(d => {
    const mSpec = currentFilter === 'all' || d.specialty === currentFilter;
    const mText = !searchTerm || d.name.toLowerCase().includes(searchTerm) || d.specialty.toLowerCase().includes(searchTerm) || (d.room || '').toLowerCase().includes(searchTerm);
    return mSpec && mText;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = '<p class="empty-msg">Qidiruv bo‘yicha shifokor topilmadi.</p>';
  } else {
    listEl.innerHTML = filtered.map(d => {
      const st = statusMap[d.status] || statusMap.out;
      const fullLabel = `${d.name} (${d.specialty})`;
      const chatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(fullLabel)}`;
      return `
        <div class="doctor-card">
          <div>
            <div class="avatar">${getInitials(d.name)}</div>
            <h3>${d.name}</h3>
            <p class="specialty">${d.specialty} • ${d.room || 'Klinika'}</p>
            <p class="doc-meta-line">Tajriba: ${d.experience || '-'} • ⭐ ${d.rating || '5.0'}</p>
            <div><span class="doc-price-badge">${d.price || 'Kelishilgan'}</span></div>
            <div><span class="status-pill ${st.cls}">${st.text}</span></div>
          </div>
          <div class="doc-actions">
            <div class="doc-btn-row">
              <button class="btn btn-sm select-doc ${!st.canBook ? 'btn-disabled' : ''}" data-doc="${fullLabel}">${st.canBook ? 'Tanlash' : 'Yopiq'}</button>
              <button class="btn btn-sm" style="background:transparent;" onclick="openDocModal('${d.id}')">Batafsil</button>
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
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
        showToast(`${btn.dataset.doc} tanlandi`);
      }
    };
  });

  if (selectEl) {
    const prev = selectEl.value;
    selectEl.innerHTML = `<option value="">Shifokorni tanlang...</option>` +
      doctors.map(d => {
        const label = `${d.name} (${d.specialty})`;
        return `<option value="${label}" ${d.status === 'out' ? 'disabled' : ''}>${d.name} — ${d.specialty} (${d.price || 'Kelishilgan'}) ${d.status === 'out' ? '[Yopiq]' : ''}</option>`;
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
  const found = doctors.find(d => `${d.name} (${d.specialty})` === val);
  if (found) {
    metaEl.textContent = `📍 ${found.room || 'Klinika'} • 🕒 ${found.workHours || '09:00 - 17:00'} • 💵 ${found.price || 'Kelishilgan'}`;
    metaEl.classList.remove('hidden');
  } else {
    metaEl.classList.add('hidden');
  }
}
const docSelectEl = document.getElementById('doctor-select');
if (docSelectEl) docSelectEl.addEventListener('change', updateSelectedDocMeta);

// Shifokor Batafsil Modali
window.openDocModal = (id) => {
  const d = doctors.find(item => item.id === id);
  if (!d) return;
  const st = statusMap[d.status] || statusMap.out;
  const fullLabel = `${d.name} (${d.specialty})`;
  document.getElementById('modalDocAvatar').textContent = getInitials(d.name);
  document.getElementById('modalDocName').textContent = d.name;
  document.getElementById('modalDocSpec').textContent = `${d.specialty} • ${d.room || 'Klinika'}`;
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
    document.getElementById('doctor-select').value = fullLabel;
    updateSelectedDocMeta();
    document.getElementById('docProfileModal').classList.add('hidden');
    document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
  };
  document.getElementById('docProfileModal').classList.remove('hidden');
};
document.getElementById('closeDocModal')?.addEventListener('click', () => document.getElementById('docProfileModal').classList.add('hidden'));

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
    const chatUrl = `https://xmegmed.vercel.app/?doctor=${encodeURIComponent(a.doctor)}&patient=${encodeURIComponent(a.name)}&date=${encodeURIComponent(a.date)}&time=${encodeURIComponent(a.time)}`;
    return `
      <div class="appointment-item">
        <div class="app-top"><strong>#${i + 1} ${a.name}</strong><span style="font-size:12px;">${labels[a.status || 'waiting']}</span></div>
        <div class="app-doc">${a.doctor}</div>
        <div class="app-meta">📅 ${a.date} • ⏰ ${a.time} • 📞 ${a.phone}</div>
        ${a.note ? `<div class="app-note">📝 Izoh: ${a.note}</div>` : ''}
        ${a.adminNote ? `<div class="app-note" style="border-left:3px solid #4f46e5;">Admin eslatmasi: ${a.adminNote}</div>` : ''}
        <a href="${chatUrl}" target="_blank" rel="noopener noreferrer" class="app-chat-btn">💬 ${a.doctor} chatiga kirish (xmegmed)</a>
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
      status: 'waiting', createdAt: Date.now()
    });
    e.target.reset();
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    updateSelectedDocMeta();
    showToast('Navbatingiz muvaffaqiyatli tasdiqlandi!');
  } catch (err) {
    showToast('Xatolik: ' + err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Navbatni tasdiqlash';
  }
});

async function startCloudSync() {
  await initDefaultDoctorsIfEmpty();
  onSnapshot(query(collection(db, "clinic_doctors"), orderBy("order", "asc")), (snap) => {
    doctors = []; snap.forEach(d => doctors.push({ id: d.id, ...d.data() }));
    renderPublicDoctors();
  });
  onSnapshot(query(collection(db, "clinic_appointments"), orderBy("createdAt", "asc")), (snap) => {
    appointments = []; snap.forEach(d => appointments.push({ id: d.id, ...d.data() }));
    renderAppointments();
  });
}
startCloudSync();
