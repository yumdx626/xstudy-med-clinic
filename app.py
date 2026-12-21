import sqlite3
from flask import Flask, request, jsonify, send_from_directory

app = Flask(__name__, static_folder=".", static_url_path="")
DB_NAME = "clinic.db"
ADMIN_PASSWORD = "yumd2026"  # Admin panel paroli

def init_db():
    with sqlite3.connect(DB_NAME) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS appointments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                doctor TEXT NOT NULL,
                visit_date TEXT NOT NULL,
                visit_time TEXT NOT NULL
            )
        """)

@app.route("/")
def serve_index():
    return send_from_directory(".", "index.html")

@app.route("/admin")
def serve_admin():
    return send_from_directory(".", "admin.html")

# Admin parolini tekshirish
@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json()
    if data and data.get("password") == ADMIN_PASSWORD:
        return jsonify({"status": "ok"})
    return jsonify({"error": "Noto'g'ri parol"}), 401

# Barcha navbatlarni olish
@app.route("/api/appointments", methods=["GET"])
def get_appointments():
    with sqlite3.connect(DB_NAME) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute("SELECT * FROM appointments ORDER BY id DESC").fetchall()
        data = [dict(row) for row in rows]
    return jsonify(data)

# Yangi navbat qo'shish
@app.route("/api/appointments", methods=["POST"])
def create_appointment():
    data = request.get_json()
    if not data or not all(k in data for k in ("name", "phone", "doctor", "date", "time")):
        return jsonify({"error": "Barcha maydonlarni to'ldiring"}), 400

    with sqlite3.connect(DB_NAME) as conn:
        cursor = conn.execute(
            "INSERT INTO appointments (name, phone, doctor, visit_date, visit_time) VALUES (?, ?, ?, ?, ?)",
            (data["name"], data["phone"], data["doctor"], data["date"], data["time"]),
        )
        new_id = cursor.lastrowid

    return jsonify({"id": new_id, "message": "Navbat muvaffaqiyatli saqlandi"}), 201

# Navbatni o'chirish
@app.route("/api/appointments/<int:app_id>", methods=["DELETE"])
def delete_appointment(app_id):
    with sqlite3.connect(DB_NAME) as conn:
        conn.execute("DELETE FROM appointments WHERE id = ?", (app_id,))
    return jsonify({"message": "Navbat bekor qilindi"})

if __name__ == "__main__":
    init_db()
    print("Sayt:  http://127.0.0.1:5000")
    print("Admin: http://127.0.0")
    app.run(debug=True, port=5000)
