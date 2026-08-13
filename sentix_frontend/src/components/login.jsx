import { useState } from 'react';
import axios from 'axios';
import { BarChart3, Lock, AlertTriangle } from 'lucide-react';

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      // Menembak ke FastAPI
      const response = await axios.post('http://localhost:8000/api/login', {
        username: username,
        password: password
      });

      if (response.data.status === 'success') {
        const loggedInUser = response.data.username.toLowerCase();
        
        // Hapus spasi dari username untuk pengecekan yang lebih tangguh (robust)
        const normalizedUser = loggedInUser.replace(/\s+/g, '');
        let kategoriKlien = response.data.username;
        
        // MAPPING SUPER LENGKAP: Mencocokkan dengan kategori MySQL
        if (normalizedUser === 'admin') {
          onLoginSuccess('admin', 'Semua');
          return; // Hentikan eksekusi, langsung masuk sbg admin
        } else if (normalizedUser === 'ayamkocak') {
          kategoriKlien = 'Ayam Kocak';
        } else if (normalizedUser === 'bakso') {
          kategoriKlien = 'Bakso';
        } else if (normalizedUser === 'bebekmadura') {
          kategoriKlien = 'Bebek Madura';
        } else if (normalizedUser === 'dubaichewy') {
          kategoriKlien = 'Dubai Chewy';
        } else if (normalizedUser === 'nasigoreng') {
          kategoriKlien = 'Nasi Goreng';
        } else if (normalizedUser === 'nasipadang') {
          kategoriKlien = 'Nasi Padang';
        } else if (normalizedUser === 'sate') {
          kategoriKlien = 'Sate';
        } else if (normalizedUser === 'soimay') {
          kategoriKlien = 'Soimay';
        }

        // Masuk sebagai Klien dengan Kategori yang sudah tepat huruf besar/kecilnya
        onLoginSuccess('klien', kategoriKlien);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Username atau password salah! Pastikan sudah dibuat di phpMyAdmin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col justify-center items-center px-4 font-sans text-gray-800">
      <div className="bg-white p-8 rounded-2xl shadow-xl border border-gray-200 w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold flex justify-center items-center gap-2 text-blue-600">
            <BarChart3 className="w-8 h-8" /> Sentix
          </h1>
          <p className="text-xs text-gray-500 mt-2">Protected Social Listening Area</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Username</label>
            <input 
              type="text" 
              className="w-full bg-gray-50 border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Contoh: nasigoreng"
              value={username} 
              onChange={(e) => setUsername(e.target.value)} 
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Password</label>
            <input 
              type="password" 
              className="w-full bg-gray-50 border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="••••••••"
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required
            />
          </div>
          {error && (
            <p className="text-red-600 text-xs font-semibold bg-red-50 p-2.5 rounded-lg border border-red-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> {error}
            </p>
          )}
          <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow flex justify-center items-center gap-2 transition-all">
            <Lock className="w-4 h-4" /> {loading ? 'Memverifikasi...' : 'Masuk Aplikasi'}
          </button>
        </form>
      </div>
    </div>
  );
}