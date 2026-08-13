import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  AreaChart, Area
} from 'recharts';
import { 
  Settings, Database, Users, LogOut, Play, RefreshCw, CheckCircle, 
  AlertTriangle, PlusCircle, Trash2, X, Activity, PieChart as PieIcon, 
  BarChart2, List, UploadCloud, FileSpreadsheet, Filter 
} from 'lucide-react';

export default function AdminDashboard({ onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [globalData, setGlobalData] = useState([]);
  const [statsData, setStatsData] = useState({ total_ulasan: 0, grafik_sentimen: [] });
  const [isLoadingDB, setIsLoadingDB] = useState(true);
  const [errorApi, setErrorApi] = useState(null);

  // State Filter Kategori di Global DB
  const [selectedKategori, setSelectedKategori] = useState('Semua');

  // State Uji NLP
  const [teksUji, setTeksUji] = useState('');
  const [kategoriUji, setKategoriUji] = useState('Ayam Kocak');
  const [hasilUji, setHasilUji] = useState(null);
  const [isTesting, setIsTesting] = useState(false);

  // State Manajemen Klien
  const [usersData, setUsersData] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // State Upload CSV
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const fetchAllData = async () => {
    setIsLoadingDB(true);
    setErrorApi(null);
    try {
      const [resStats, resAllData, resUsers] = await Promise.all([
        axios.get('http://localhost:8000/api/dashboard'),
        axios.get('http://localhost:8000/api/ulasan?kategori=Semua'),
        axios.get('http://localhost:8000/api/users')
      ]);
      setStatsData(resStats.data);
      setGlobalData(resAllData.data);
      setUsersData(resUsers.data);
    } catch (err) {
      console.error("Gagal menarik data", err);
      setErrorApi(err.message + (err.response ? ` - ${JSON.stringify(err.response.data)}` : ' (FastAPI mati atau terblokir)'));
    } finally {
      setIsLoadingDB(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleTestNLP = async (e) => {
    e.preventDefault();
    setIsTesting(true);
    setHasilUji(null);
    try {
      const payload = { teks_opini: teksUji, kategori_makanan: kategoriUji };
      const response = await axios.post('http://localhost:8000/predict', payload);
      setHasilUji(response.data);
      fetchAllData(); 
    } catch (err) {
      alert('Gagal memproses NLP. Pastikan server FastAPI menyala.');
    } finally {
      setIsTesting(false);
      setTeksUji('');
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await axios.post('http://localhost:8000/api/users', newUser);
      alert(`Klien ${newUser.username} berhasil dibuat!`);
      setShowAddModal(false);
      setNewUser({ username: '', password: '' });
      fetchAllData(); 
    } catch (err) {
      alert(err.response?.data?.detail || 'Gagal menambahkan klien.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (id, username) => {
    if (window.confirm(`PERINGATAN: Apakah Anda yakin ingin menghapus akses untuk klien "${username}"?`)) {
      try {
        await axios.delete(`http://localhost:8000/api/users/${id}`);
        fetchAllData(); 
      } catch (err) {
        alert(err.response?.data?.detail || 'Gagal menghapus klien.');
      }
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) return alert('Pilih file CSV terlebih dahulu!');
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await axios.post('http://localhost:8000/api/upload-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert(res.data.message);
      setShowUploadModal(false);
      setSelectedFile(null);
      fetchAllData(); 
    } catch (err) {
      alert(err.response?.data?.detail || 'Gagal mengunggah file CSV.');
    } finally {
      setIsUploading(false);
    }
  };

  const WARNA = { Positif: '#22c55e', Negatif: '#ef4444', Netral: '#9ca3af' };
  const getWarna = (sentimen) => WARNA[sentimen?.charAt(0).toUpperCase() + sentimen?.slice(1).toLowerCase()] || '#9ca3af';

  // Filter data tabel Global DB berdasarkan kategori yang dipilih
  const filteredGlobalData = useMemo(() => {
    if (!globalData) return [];
    if (selectedKategori === 'Semua') return globalData;
    return globalData.filter(item => item.kategori_makanan?.toLowerCase() === selectedKategori.toLowerCase());
  }, [globalData, selectedKategori]);

  const { globalPie, globalBar, globalLine, recentLogs } = useMemo(() => {
    if (!globalData || globalData.length === 0) return { globalPie: [], globalBar: [], globalLine: [], recentLogs: [] };

    let pos = 0, net = 0, neg = 0;
    let catMap = {};
    let trenMap = {};
    const namaBulanIndo = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

    globalData.forEach(item => {
      const s = item.sentimen?.toLowerCase();
      if (s === 'positif') pos++;
      else if (s === 'negatif') neg++;
      else net++;

      const cat = item.kategori_makanan || 'Lainnya';
      if (cat !== 'kategori_makanan') { 
        catMap[cat] = (catMap[cat] || 0) + 1;
      }

      if (item.tanggal) {
        const d = new Date(item.tanggal);
        if (!isNaN(d)) {
          const y = d.getFullYear();
          const m = d.getMonth();
          const key = `${y}-${String(m + 1).padStart(2, '0')}`;
          const label = `${namaBulanIndo[m]} ${y}`;
          if (!trenMap[key]) trenMap[key] = { name: label, Total: 0 };
          trenMap[key].Total += 1;
        }
      }
    });

    const pie = [
      { name: 'Positif', value: pos },
      { name: 'Netral', value: net },
      { name: 'Negatif', value: neg }
    ];

    const bar = Object.keys(catMap).map(k => ({ name: k, Total: catMap[k] })).sort((a, b) => b.Total - a.Total);
    const line = Object.keys(trenMap).sort().map(k => trenMap[k]);
    const logs = [...globalData].sort((a, b) => b.id - a.id).slice(0, 5);

    return { globalPie: pie, globalBar: bar, globalLine: line, recentLogs: logs };
  }, [globalData]);

  return (
    <div className="min-h-screen bg-gray-100 font-sans relative pb-10">
      <nav className="bg-blue-800 text-white p-4 px-6 flex justify-between items-center shadow-md sticky top-0 z-20">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><Settings /> Sentix Admin</h1>
          <p className="text-xs text-blue-200">Global SaaS Control Panel</p>
        </div>
        <div className="flex bg-blue-900 p-1 rounded-xl">
          <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-white text-blue-800 shadow-sm' : 'hover:bg-blue-700'}`}>Metrics</button>
          <button onClick={() => setActiveTab('database')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'database' ? 'bg-white text-blue-800 shadow-sm' : 'hover:bg-blue-700'}`}>Global DB</button>
          <button onClick={() => setActiveTab('klien')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'klien' ? 'bg-white text-blue-800 shadow-sm' : 'hover:bg-blue-700'}`}>Klien</button>
          <button onClick={() => setActiveTab('tools')} className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${activeTab === 'tools' ? 'bg-white text-blue-800 shadow-sm' : 'hover:bg-blue-700'}`}>NLP Tools</button>
        </div>
        <button onClick={onLogout} className="bg-red-500 hover:bg-red-600 p-2 px-4 rounded-lg font-bold text-xs flex items-center gap-2 shadow"><LogOut className="w-4 h-4"/> Logout</button>
      </nav>

      {errorApi && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 m-6 mb-0 font-bold flex items-center gap-2 max-w-7xl mx-auto rounded-r-lg">
          <AlertTriangle className="w-5 h-5"/> Error Database: {errorApi}
        </div>
      )}

      <div className="p-6 max-w-7xl mx-auto space-y-6">
        
        {/* TAB 1: METRICS */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <p className="text-sm font-bold text-gray-500 uppercase">Total Seluruh Ulasan Sistem</p>
                <h3 className="text-3xl font-bold mt-2 text-gray-900">{statsData.total_ulasan?.toLocaleString('id-ID')}</h3>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <p className="text-sm font-bold text-gray-500 uppercase">Akurasi Model (SVM V2)</p>
                <h3 className="text-3xl font-bold mt-2 text-green-600 flex items-center gap-2">92.4% <CheckCircle className="w-6 h-6"/></h3>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <p className="text-sm font-bold text-gray-500 uppercase">Server Status</p>
                <h3 className={`text-xl font-bold mt-3 flex items-center gap-2 ${errorApi ? 'text-red-600' : 'text-blue-600'}`}>
                  {errorApi ? 'Koneksi Terputus' : 'Terhubung ke MySQL'}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><PieIcon className="w-5 h-5 text-blue-600"/> Sentimen Global Sistem</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={globalPie} cx="50%" cy="50%" outerRadius={90} dataKey="value" innerRadius={50} paddingAngle={3}>
                        {globalPie.map((e, i) => <Cell key={i} fill={getWarna(e.name)} />)}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value.toLocaleString('id-ID')} Ulasan`, 'Jumlah']} />
                      <Legend iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-blue-600"/> Volume Data Per Kategori Klien</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={globalBar} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e5e7eb" />
                      <XAxis type="number" tick={{fontSize: 12}} axisLine={false} tickLine={false} />
                      <YAxis dataKey="name" type="category" tick={{fontSize: 12, fontWeight: 'bold'}} axisLine={false} tickLine={false} width={100} />
                      <Tooltip cursor={{fill: '#f3f4f6'}} formatter={(value) => [value.toLocaleString('id-ID'), 'Total Data']} />
                      <Bar dataKey="Total" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 lg:col-span-2">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Activity className="w-5 h-5 text-blue-600"/> Lalu Lintas API (Review Masuk per Bulan)</h2>
                <div className="h-72 mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={globalLine} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                      <XAxis dataKey="name" tick={{fontSize: 12, fontWeight: 500}} axisLine={false} tickLine={false} />
                      <YAxis tick={{fontSize: 12, fontWeight: 500}} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      <Area type="monotone" dataKey="Total" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorTotal)" activeDot={{ r: 6 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><List className="w-5 h-5 text-blue-600"/> Live Prediction Feed</h2>
                <div className="flex-1 overflow-y-auto pr-2 space-y-3">
                  {recentLogs.length > 0 ? recentLogs.map((log) => (
                    <div key={log.id} className="p-3 bg-gray-50 border border-gray-100 rounded-lg">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">{log.kategori_makanan}</span>
                        <span className="text-[10px] font-mono text-gray-400">ID:{log.id}</span>
                      </div>
                      <p className="text-sm text-gray-800 line-clamp-2 italic mb-2">"{log.teks_asli}"</p>
                      <div className="flex justify-end">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold text-white uppercase" style={{backgroundColor: getWarna(log.sentimen)}}>{log.sentimen}</span>
                      </div>
                    </div>
                  )) : (
                    <p className="text-sm text-gray-400 italic text-center mt-10">Belum ada aktivitas</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: GLOBAL DATABASE DENGAN DROPDOWN FILTER */}
        {activeTab === 'database' && (
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row justify-between items-center p-6 bg-gray-50 border-b gap-4">
              <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2"><Database className="w-5 h-5 text-blue-600"/> Database Ulasan Global</h2>
              
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                {/* DROPDOWN FILTER KATEGORI */}
                <div className="flex items-center gap-2 bg-white border border-gray-300 px-3 py-1.5 rounded-lg shadow-sm">
                  <Filter className="w-4 h-4 text-blue-600" />
                  <select 
                    className="bg-transparent text-sm font-bold text-gray-700 focus:outline-none cursor-pointer"
                    value={selectedKategori}
                    onChange={(e) => setSelectedKategori(e.target.value)}
                  >
                    <option value="Semua">Semua Kategori (UMKM)</option>
                    <option value="Ayam Kocak">Ayam Kocak</option>
                    <option value="Bakso">Bakso</option>
                    <option value="Bebek Madura">Bebek Madura</option>
                    <option value="Dubai Chewy">Dubai Chewy</option>
                    <option value="Nasi Goreng">Nasi Goreng</option>
                    <option value="Nasi Padang">Nasi Padang</option>
                    <option value="Sate">Sate</option>
                    <option value="Soimay">Soimay</option>
                  </select>
                </div>

                <button onClick={() => setShowUploadModal(true)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm transition-all whitespace-nowrap">
                  <UploadCloud className="w-4 h-4"/> Unggah Dataset (CSV)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[600px]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-100 sticky top-0 text-gray-600 text-xs font-bold uppercase shadow-sm z-10">
                  <tr>
                    <th className="py-4 px-6 w-20 text-center">ID</th>
                    <th className="py-4 px-6 w-36">Kategori UMKM</th>
                    <th className="py-4 px-6">Teks Ulasan (Bersih)</th>
                    <th className="py-4 px-6 w-36 text-center">Label AI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {isLoadingDB ? (
                    <tr><td colSpan="4" className="py-12 text-center text-blue-600 font-bold"><RefreshCw className="animate-spin inline w-5 h-5 mr-2" /> Menarik semua data...</td></tr>
                  ) : filteredGlobalData.length > 0 ? (
                    filteredGlobalData.map(item => (
                      <tr key={item.id} className="hover:bg-blue-50/40">
                        <td className="py-4 px-6 text-gray-400 font-mono text-center">#{item.id}</td>
                        <td className="py-4 px-6 font-bold text-gray-700">{item.kategori_makanan}</td>
                        <td className="py-4 px-6 text-gray-600 italic leading-relaxed">{item.teks_bersih || item.teks_asli}</td>
                        <td className="py-4 px-6 text-center"><span className="px-3 py-1.5 rounded-full text-xs font-extrabold text-white uppercase shadow-sm" style={{backgroundColor: getWarna(item.sentimen)}}>{item.sentimen}</span></td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="4" className="py-12 text-center text-gray-400 font-bold">Tidak ada ulasan untuk kategori "{selectedKategori}".</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: MANAJEMEN KLIEN */}
        {activeTab === 'klien' && (
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden animate-in fade-in duration-300">
            <div className="flex justify-between items-center p-6 bg-gray-50 border-b">
              <div>
                <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2"><Users className="w-5 h-5 text-blue-600"/> Manajemen Klien (SaaS)</h2>
                <p className="text-xs text-gray-500 mt-1 font-medium">Kelola akses akun UMKM ke dashboard klien.</p>
              </div>
              <button onClick={() => setShowAddModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm transition-all"><PlusCircle className="w-4 h-4"/> Tambah Klien</button>
            </div>
            
            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-gray-100 font-bold uppercase text-gray-600 sticky top-0 shadow-sm">
                  <tr>
                    <th className="p-4 px-6">ID Pengguna</th>
                    <th className="p-4">Username Klien</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4 text-right px-6">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {usersData.map(user => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="p-4 px-6 text-gray-400 font-mono font-bold">#{user.id}</td>
                      <td className="p-4 font-bold text-gray-800 text-base">{user.username}</td>
                      <td className="p-4 text-center"><span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">Aktif</span></td>
                      <td className="p-4 px-6 flex justify-end gap-3">
                        {user.username.toLowerCase() !== 'admin' && (
                          <button onClick={() => handleDeleteUser(user.id, user.username)} className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-2 rounded-lg transition-colors" title="Hapus Klien">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: NLP TOOLS */}
        {activeTab === 'tools' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in duration-300">
            <div className="bg-white p-6 rounded-xl shadow-sm border">
              <h2 className="font-bold mb-4 flex items-center gap-2"><Play className="w-5 h-5 text-blue-600"/> Uji Model NLP (Real-time)</h2>
              <form onSubmit={handleTestNLP} className="space-y-4">
                <select className="w-full border rounded-lg p-3 text-sm bg-gray-50 font-bold focus:outline-none" value={kategoriUji} onChange={(e) => setKategoriUji(e.target.value)}>
                  <option value="Ayam Kocak">Ayam Kocak</option><option value="Bakso">Bakso</option><option value="Bebek Madura">Bebek Madura</option><option value="Dubai Chewy">Dubai Chewy</option><option value="Nasi Goreng">Nasi Goreng</option><option value="Nasi Padang">Nasi Padang</option><option value="Sate">Sate</option><option value="Soimay">Soimay</option>
                </select>
                <textarea className="w-full border rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none" rows="4" placeholder="Ketik kalimat untuk diuji (Otomatis masuk ke DB)..." value={teksUji} onChange={(e) => setTeksUji(e.target.value)} required />
                <button type="submit" disabled={isTesting} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold p-3 rounded-lg shadow-sm transition-all">
                  {isTesting ? 'Mengeksekusi SVM V2...' : 'Analisis Sentimen'}
                </button>
              </form>
              
              {hasilUji && (
                 <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <p className="text-xs text-gray-500 font-bold uppercase mb-1">Hasil Prediksi (ID: #{hasilUji.id_database})</p>
                    <div className="flex justify-between items-center mt-2">
                      <p className="text-sm italic text-gray-700">"{hasilUji.teks_asli}"</p>
                      <span className="px-3 py-1 rounded-full text-xs font-bold text-white uppercase shadow-sm" style={{backgroundColor: getWarna(hasilUji.sentimen)}}>{hasilUji.sentimen}</span>
                    </div>
                 </div>
              )}
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-sm border flex flex-col justify-between">
              <div>
                <h2 className="font-bold mb-2 flex items-center gap-2"><UploadCloud className="w-5 h-5 text-green-600"/> Unggah Database Massal</h2>
                <p className="text-sm text-gray-600 mb-4">Tambahkan ribuan ulasan sekaligus ke MySQL dengan mengunggah file berformat .csv.</p>
              </div>
              <button onClick={() => setShowUploadModal(true)} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 shadow-sm transition-all">
                <FileSpreadsheet className="w-5 h-5" /> Pilih & Upload File CSV
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL TAMBAH KLIEN */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 bg-gray-50 border-b">
              <h3 className="font-bold text-lg text-gray-900 flex items-center gap-2"><PlusCircle className="w-5 h-5 text-blue-600"/> Buat Akun Klien Baru</h3>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-red-500 transition-colors"><X className="w-5 h-5"/></button>
            </div>
            <form onSubmit={handleAddUser} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Username Klien</label>
                <input type="text" className="w-full bg-gray-50 border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Contoh: nasigoreng" value={newUser.username} onChange={(e) => setNewUser({...newUser, username: e.target.value.replace(/\s/g, '')})} required />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Password</label>
                <input type="password" className="w-full bg-gray-50 border border-gray-300 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="••••••••" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} required />
              </div>
              <div className="pt-2">
                <button type="submit" disabled={isSubmitting} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg shadow-sm transition-all">
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Klien'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UPLOAD CSV */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 bg-gray-50 border-b">
              <h3 className="font-bold text-lg text-gray-900 flex items-center gap-2"><UploadCloud className="w-5 h-5 text-green-600"/> Unggah File CSV</h3>
              <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-red-500 transition-colors"><X className="w-5 h-5"/></button>
            </div>
            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer">
                <input 
                  type="file" 
                  accept=".csv" 
                  onChange={(e) => setSelectedFile(e.target.files[0])} 
                  className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                  required
                />
                <p className="text-xs text-gray-400 mt-2">Pilih file .csv untuk dimasukkan otomatis ke MySQL</p>
              </div>
              <div className="pt-2">
                <button type="submit" disabled={isUploading} className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-lg shadow-sm flex justify-center items-center gap-2 transition-all">
                  {isUploading ? 'Mengunggah & Memproses AI...' : 'Mulai Proses Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}