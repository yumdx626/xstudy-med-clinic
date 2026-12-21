// Bugungi sanani minimal sana qilib belgilash
const dateInput = document.getElementById("visit-date");
const today = new Date().toISOString().split("T")[0];
dateInput.min = today;
dateInput.value = today;

// Shifokorlarni mutaxassisligi bo'yicha saralash
const filterBtns = document.querySelectorAll(".filter-btn");
const doctorCards = document.querySelectorAll(".doctor-card");

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const filter = btn.getAttribute("data-filter");
    doctorCards.forEach((card) => {
      const specialty = card.getAttribute("data-specialty");
      card.style.display = filter === "all" || specialty === filter ? "block" : "none";
    });
  });
});

// Shifokor kartochkasidan "Qabulga tanlash" bosilganda formaga tushirish
const selectDocBtns = document.querySelectorAll(".select-doc");
const doctorSelect = document.getElementById("doctor-select");

selectDocBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    doctorSelect.value = btn.getAttribute("data-doc");
    document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
  });
});

// Backend API bilan ishlash
const form = document.getElementById("appointment-form");
const appointmentsList = document.getElementById("appointments-list");
const navCount = document.getElementById("nav-count");

async function loadAppointments() {
  try {
    const res = await fetch("/api/appointments");
    const appointments = await res.json();

    navCount.textContent = appointments.length;

    if (appointments.length === 0) {
      appointmentsList.innerHTML = '<p class="empty-msg">Hozircha faol navbatlar yo‘q.</p>';
      return;
    }

    appointmentsList.innerHTML = appointments
      .map(
        (item) => `
        <div class="app-item">
          <div class="app-info">
            <h4>${item.doctor}</h4>
            <p>Bemor: <strong>${item.name}</strong> (${item.phone})</p>
            <p>Vaqt: ${item.visit_date} • soat ${item.visit_time}</p>
          </div>
          <button class="btn-cancel" onclick="cancelAppointment(${item.id})">Bekor qilish</button>
        </div>
      `
      )
      .join("");
  } catch (err) {
    console.error("Server bilan aloqa xatosi:", err);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    name: document.getElementById("patient-name").value.trim(),
    phone: document.getElementById("patient-phone").value.trim(),
    doctor: doctorSelect.value,
    date: dateInput.value,
    time: document.getElementById("visit-time").value,
  };

  const res = await fetch("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (res.ok) {
    form.reset();
    dateInput.value = today;
    await loadAppointments();
    alert("Navbatingiz ma'lumotlar bazasiga muvaffaqiyatli saqlandi!");
  }
});

window.cancelAppointment = async function (id) {
  const res = await fetch(`/api/appointments/${id}`, { method: "DELETE" });
  if (res.ok) {
    await loadAppointments();
  }
};

// Sahifa ochilganda bazadagi navbatlarni yuklash
loadAppointments();
