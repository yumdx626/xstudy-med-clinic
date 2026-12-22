// Standart shifokorlar (agar admin panelda hali o'zgartirilmagan bo'lsa)
const defaultDoctors = [
  { id: 'doc1', name: 'Dr. Aziz Karimov', specialty: 'Terapevt', room: '101-xona', status: 'in', lastAction: '08:55 da keldi' },
  { id: 'doc2', name: 'Dr. Malika Norova', specialty: 'Kardiolog', room: '102-xona', status: 'in', lastAction: '09:45 da keldi' },
  { id: 'doc3', name: 'Dr. Sardor Rahimov', specialty: 'Stomatolog', room: '203-xona', status: 'break', lastAction: '13:00 tanaffus' }
];

let currentFilter = 'all';

function getDoctors() {
  const saved = localStorage.getItem('yumd_doctors');
  if (!saved) {
    localStorage.setItem('yumd_doctors', JSON.stringify(defaultDoctors));
    return defaultDoctors;
  }
  return JSON.parse(saved);
}

function getAppointments() {
  return JSON.parse(localStorage.getItem('appointments')) || [];
}

// 1. Shifokorlar kartochkalarini Admin Panel holatiga qarab chizish
function renderPublicDoctors() {
  const doctors = getDoctors();
  const listEl = document.getElementById('doctors-list');
  const selectEl = document.getElementById('doctor-select');
  const filtersEl = document.getElementById('doctor-filters');

  if (!listEl) return;

  // Filtr tugmalarini dinamik yangilash (yangi mutaxassislik qo'shilsa ham chiqadi)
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

  // Kartochkalarni chizish
  const statusMap = {
    in: { cls: 'status-in', text: '🟢 Kabinetda (Qabul ochiq)', canBook: true },
    break: { cls: 'status-break', text: '🟡 Tanaffusda', canBook: true },
    out: { cls: 'status-out', text: '🔴 Ishdan ketgan (Qabul yopiq)', canBook: false }
  };

  const filteredDocs = doctors.filter(d => currentFilter === 'all' || d.specialty === currentFilter);

  listEl.innerHTML = filteredDocs.map(doc => {
    const st = statusMap[doc.status] || statusMap.out;
    const initials = doc.name.replace('Dr. ', '').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    const fullLabel = `${doc.name} (${doc.specialty})`;

    return `
      <div class="doctor-card" data-specialty="${doc.specialty}">
        <div class="avatar">${initials}</div>
        <h3>${doc.name}</h3>
        <p class="specialty">${doc.specialty} • ${doc.room}</p>
        <div><span class="status-pill ${st.cls}">${st.text}</span></div>
        <div class="doc-actions">
          <button class="btn btn-sm select-doc ${!st.canBook ? 'btn-disabled' : ''}" data-doc="${fullLabel}">
            ${st.canBook ? 'Qabulga tanlash' : 'Bugun qabul yopiq'}
          </button>
          <a href="https://xmegmed.vercel.app" target="_blank" rel="noopener noreferrer" class="xmeg-doc-link">
            💬 xmegmed orqali yozish
          </a>
        </div>
      </div>
    `;
  }).join('');

  // "Qabulga tanlash" tugmalari hodisasi
  listEl.querySelectorAll('.select-doc').forEach(btn => {
    btn.addEventListener('click', () => {
      if (selectEl) {
        selectEl.value = btn.dataset.doc;
        document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Qabul formasi ro'yxatini (Select) yangilash
  if (selectEl) {
    const prevVal = selectEl.value;
    selectEl.innerHTML = `<option value="">Shifokorni tanlang...</option>` +
      doctors.map(doc => {
        const label = `${doc.name} (${doc.specialty})`;
        const isOut = doc.status === 'out';
        return `<option value="${label}" ${isOut ? 'disabled' : ''}>${doc.name} — ${doc.specialty} ${isOut ? '(Ishda emas)' : ''}</option>`;
      }).join('') +
      `<option value="UZI / Laboratoriya">UZI / Laboratoriya tekshiruvi</option>`;
    if (prevVal) selectEl.value = prevVal;
  }
}

// 2. Navbatlarni chizish (Admin paneldagi holat bilan birga)
function renderAppointments() {
  const appointments = getAppointments();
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

  listEl.innerHTML = appointments.map((app, idx) => `
    <div class="appointment-item" style="padding:12px; border:1px solid #e2e8f0; border-radius:10px; margin-bottom:10px; background:#fff;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
        <strong>#${idx + 1} ${app.name || app.patientName}</strong>
        <span style="font-size:12px;">${statusLabels[app.status || 'waiting']}</span>
      </div>
      <div style="font-size:13px; color:#334155;">${app.doctor}</div>
      <div style="font-size:12px; color:#64748b; margin-top:4px;">📅 ${app.date} | ⏰ ${app.time} | 📞 ${app.phone}</div>
    </div>
  `).join('');
}

// 3. Yangi navbat qo'shish
const form = document.getElementById('appointment-form');
if (form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const appointments = getAppointments();
    appointments.push({
      name: document.getElementById('patient-name').value.trim(),
      phone: document.getElementById('patient-phone').value.trim(),
      doctor: document.getElementById('doctor-select').value,
      date: document.getElementById('visit-date').value,
      time: document.getElementById('visit-time').value,
      status: 'waiting'
    });
    localStorage.setItem('appointments', JSON.stringify(appointments));
    form.reset();
    renderAppointments();
    alert('Navbatingiz muvaffaqiyatli tasdiqlandi!');
  });
}

// 4. Boshqa vkladkada (Admin Panelda) o'zgarish bo'lsa, asosiy sahifani darhol yangilash
window.addEventListener('storage', (e) => {
  if (e.key === 'yumd_doctors') renderPublicDoctors();
  if (e.key === 'appointments') renderAppointments();
});

// Sahifa yuklanganda ishga tushirish
document.addEventListener('DOMContentLoaded', () => {
  renderPublicDoctors();
  renderAppointments();
});

