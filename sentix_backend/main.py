import pickle
import re
import io
import csv
import codecs
from fastapi import UploadFile, File
from fastapi import FastAPI, Depends
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, Integer, String, Text, func
from sqlalchemy.orm import sessionmaker, declarative_base, Session
from sqlalchemy import Column, Integer, String
from fastapi import HTTPException, Response
from pydantic import BaseModel
from datetime import datetime

# ==========================================
# 1. KONFIGURASI DATABASE MYSQL
# ==========================================
SQLALCHEMY_DATABASE_URL = "mysql+pymysql://root:@localhost:3306/db_sentix"

engine = create_engine(SQLALCHEMY_DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Membuat kerangka tabel di MySQL
class TabelUlasan(Base):
    __tablename__ = "riwayat_ulasan"
    id = Column(Integer, primary_key=True, index=True)
    tanggal = Column(String(50)) # <-- Pastikan baris ini ada
    kategori_makanan = Column(String(100))
    teks_asli = Column(Text)
    teks_bersih = Column(Text)
    sentimen = Column(String(50))

# Perintah otomatis membuat tabel jika belum ada
Base.metadata.create_all(bind=engine)

# Fungsi untuk membuka dan menutup koneksi database setiap kali ada request
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ==========================================
# 2. INISIALISASI FASTAPI & LOAD MODEL V2
# ==========================================
app = FastAPI(title="Sentix NLP Engine API V2")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

try:
    with open("sentix_model_v2.pkl", "rb") as f_model:
        model = pickle.load(f_model)
    with open("sentix_tfidf_v2.pkl", "rb") as f_tfidf:
        tfidf = pickle.load(f_tfidf)
    print("Model SVM V2 dan TF-IDF V2 berhasil dimuat!")
except Exception as e:
    print(f"Gagal memuat model: {e}")

class UlasanInput(BaseModel):
    teks_opini: str
    kategori_makanan: str

# Kita tambahkan juga fungsi pembersih teks bawaan dari Colab untuk berjaga-jaga
def cleansing_input(teks: str) -> str:
    teks = teks.lower()
    teks = re.sub(r'http\S+|www\S+|https\S+', '', teks) 
    teks = re.sub(r'\@\w+|\#\w+', '', teks) 
    teks = re.sub(r'[^a-z\s]', ' ', teks) 
    teks = re.sub(r'\s+', ' ', teks).strip()
    return teks

# ==========================================
# 3. ENDPOINT API
# ==========================================
@app.get("/")
def read_root():
    return {"status": "Online", "version": "2.0", "message": "Sentix API connected to MySQL"}

@app.post("/predict")
def prediksi_sentimen(data: UlasanInput, db: Session = Depends(get_db)):
    # Bersihkan teks
    teks_bersih = cleansing_input(data.teks_opini)
    
    if not teks_bersih:
        hasil_prediksi = "Netral"
    else:
        # Ekstrak fitur & Prediksi dengan V2
        teks_tfidf = tfidf.transform([teks_bersih])
        hasil_prediksi = model.predict(teks_tfidf)[0]
        waktu_sekarang = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    # Simpan hasil ke Database MySQL
    ulasan_baru = TabelUlasan(
        tanggal=waktu_sekarang,
        kategori_makanan=data.kategori_makanan,
        teks_asli=data.teks_opini,
        teks_bersih=teks_bersih,
        sentimen=hasil_prediksi
    )
    db.add(ulasan_baru)
    db.commit()
    db.refresh(ulasan_baru)
    
    return {
        "id_database": ulasan_baru.id,
        "teks_asli": data.teks_opini,
        "sentimen": hasil_prediksi,
        "kategori": data.kategori_makanan,
        "tanggal": waktu_sekarang,
        "status": "Tersimpan di MySQL"
    }

@app.get("/api/dashboard")
def ambil_data_dashboard(db: Session = Depends(get_db)):
    # 1. Menghitung total ulasan
    total_ulasan = db.query(TabelUlasan).count()

    # 2. Menghitung jumlah per sentimen (Positif, Negatif, Netral)
    hitung_sentimen = db.query(
        TabelUlasan.sentimen, 
        func.count(TabelUlasan.id)
    ).group_by(TabelUlasan.sentimen).all()

    grafik_sentimen = [{"name": s[0], "value": s[1]} for s in hitung_sentimen]

    # 3. Mengambil 5 ulasan terbaru untuk tabel riwayat
    ulasan_terbaru = db.query(TabelUlasan).order_by(TabelUlasan.id.desc()).limit(5).all()

    return {
        "total_ulasan": total_ulasan,
        "grafik_sentimen": grafik_sentimen,
        "riwayat_terbaru": ulasan_terbaru
    }

@app.get("/api/download")
def unduh_laporan(kategori: str = "Semua", db: Session = Depends(get_db)):
    # 1. Filter data berdasarkan pilihan pengguna
    if kategori == "Semua":
        data_laporan = db.query(TabelUlasan).all()
    else:
        data_laporan = db.query(TabelUlasan).filter(TabelUlasan.kategori_makanan == kategori).all()

    # 2. Buat file CSV di dalam memori komputer
    output = io.StringIO()
    writer = csv.writer(output)

    # Menulis Baris Judul (Header)
    writer.writerow(["ID Ulasan", "Kategori UMKM", "Teks Ulasan Asli", "Label Sentimen"])

    # Menulis isi datanya baris demi baris
    for baris in data_laporan:
        writer.writerow([baris.id, baris.kategori_makanan, baris.teks_asli, baris.sentimen])

    output.seek(0)

    # 3. Kirimkan file tersebut ke browser pengguna
    nama_file = f"Laporan_Sentix_{kategori}.csv"
    return StreamingResponse(
        iter([output.getvalue()]), 
        media_type="text/csv", 
        headers={"Content-Disposition": f"attachment; filename={nama_file}"}
    )

@app.get("/api/ulasan")
def ambil_semua_ulasan(kategori: str = "Semua", db: Session = Depends(get_db)):
    # Jika memilih 'Semua', ambil seluruh data tanpa terkecuali
    if kategori == "Semua":
        daftar_ulasan = db.query(TabelUlasan).order_by(TabelUlasan.id.desc()).all()
    # Jika memilih kategori tertentu, lakukan penyaringan di level MySQL
    else:
        daftar_ulasan = db.query(TabelUlasan).filter(TabelUlasan.kategori_makanan == kategori).order_by(TabelUlasan.id.desc()).all()
    
    return daftar_ulasan

class TabelUser(Base):
    __tablename__ = "pengguna"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True)
    password = Column(String(100))

Base.metadata.create_all(bind=engine)

class LoginRequest(BaseModel):
    username: str
    password: str

@app.post("/api/login")
def proses_login(data: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.query(TabelUser).filter(TabelUser.username == data.username).first()

    if not user or user.password != data.password:
        raise HTTPException(status_code=401, detail="Username atau password salah!")

    # Set cookie sederhana sebagai tanda berhasil masuk (Session dummy)
    response.set_cookie(key="session_user", value=user.username, httponly=True, max_age=3600)
    return {"status": "success", "username": user.username}

@app.post("/api/logout")
def proses_logout(response: Response):
    response.delete_cookie("session_user")
    return {"status": "logout_success"}

# ==========================================
# 4. ENDPOINT MANAJEMEN KLIEN (ADMIN)
# ==========================================

class UserCreate(BaseModel):
    username: str
    password: str

# Mengambil semua daftar pengguna
@app.get("/api/users")
def dapatkan_semua_pengguna(db: Session = Depends(get_db)):
    users = db.query(TabelUser).all()
    return users

# Menambahkan pengguna (klien) baru
@app.post("/api/users")
def tambah_pengguna_baru(data: UserCreate, db: Session = Depends(get_db)):
    # Cek apakah username sudah ada
    user_lama = db.query(TabelUser).filter(TabelUser.username == data.username).first()
    if user_lama:
        raise HTTPException(status_code=400, detail="Username sudah dipakai, gunakan yang lain!")
    
    # Masukkan ke database
    user_baru = TabelUser(username=data.username, password=data.password)
    db.add(user_baru)
    db.commit()
    return {"status": "success", "message": f"Klien {data.username} berhasil ditambahkan!"}

# Menghapus pengguna (klien)
@app.delete("/api/users/{user_id}")
def hapus_pengguna(user_id: int, db: Session = Depends(get_db)):
    user = db.query(TabelUser).filter(TabelUser.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Klien tidak ditemukan!")
    
    # Cegah admin menghapus dirinya sendiri secara tidak sengaja (opsional tapi disarankan)
    if user.username.lower() == 'admin':
         raise HTTPException(status_code=403, detail="Akun Admin tidak boleh dihapus!")

    db.delete(user)
    db.commit()
    return {"status": "success", "message": "Klien berhasil dihapus permanen!"}

# ==========================================
# 5. ENDPOINT UPLOAD DATASET CSV (ADMIN)
# ==========================================
@app.post("/api/upload-csv")
async def upload_csv_database(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Format file harus .csv!")
    
    try:
        # Membaca file CSV yang diunggah
        contents = await file.read()
        decoded = contents.decode('utf-8')
        io_string = io.StringIO(decoded)
        reader = csv.reader(io_string)
        
        header = next(reader) # Lewati baris judul (header)
        
        count_berhasil = 0
        for row in reader:
            if len(row) >= 3:
                # Asumsi urutan kolom CSV: [tanggal, kategori_makanan, teks_asli, sentimen (opsional)]
                # Jika file CSV kamu hanya berisi (kategori, teks), sesuaikan di sini:
                tgl = row[0] if len(row) > 3 else "2026-07-23"
                kategori = row[1] if len(row) > 3 else row[0]
                teks = row[2] if len(row) > 3 else row[1]
                
                # Bersihkan teks
                teks_bersih = cleansing_input(teks)
                
                # Prediksi sentimen otomatis dengan model SVM jika belum ada labelnya
                if len(row) > 3 and row[3]:
                    sentimen = row[3]
                else:
                    if not teks_bersih:
                        sentimen = "Netral"
                    else:
                        teks_tfidf = tfidf.transform([teks_bersih])
                        sentimen = model.predict(teks_tfidf)[0]

                # Simpan ke MySQL
                ulasan_baru = TabelUlasan(
                    tanggal=tgl,
                    kategori_makanan=kategori,
                    teks_asli=teks,
                    teks_bersih=teks_bersih,
                    sentimen=sentimen
                )
                db.add(ulasan_baru)
                count_berhasil += 1
                
        db.commit()
        return {"status": "success", "message": f"Berhasil mengimpor {count_berhasil} data ulasan baru ke database!"}
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Gagal memproses file CSV: {str(e)}")