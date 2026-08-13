import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, 
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis 
} from 'recharts';
import { 
  BarChart3, LogOut, DownloadCloud, Database, MessageSquare, CheckCircle, 
  TrendingUp, TrendingDown, Minus, Filter, AlertTriangle, Activity, Target, RefreshCw, Calendar 
} from 'lucide-react';

export default function ClientDashboard({ clientName, onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [dataUlasan, setDataUlasan] = useState([]);
  const [filterSentimen, setFilterSentimen] = useState('Semua');
  const [isLoading, setIsLoading] = useState(true);
  const [errorApi, setErrorApi] = useState(null);

  useEffect(() => {
    const fetchTokoData = async () => {
      setIsLoading(true);
      setErrorApi(null);
      try {
        const response = await axios.get(`http://localhost:8000/api/ulasan?kategori=${clientName}`);
        setDataUlasan(response.data);
      } catch (error) {
        console.error("Gagal menarik data", error);
        setErrorApi(error.message + (error.response ? ` - ${JSON.stringify(error.response.data)}` : ' (FastAPI mungkin mati)'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchTokoData();
  }, [clientName]);

  const handleUnduhLaporan = () => {
    window.location.href = `http://localhost:8000/api/download?kategori=${clientName}`;
  };

  const WARNA = { Positif: '#22c55e', Negatif: '#ef4444', Netral: '#9ca3af' };
  const getWarna = (sentimen) => WARNA[sentimen?.charAt(0).toUpperCase() + sentimen?.slice(1).toLowerCase()] || '#9ca3af';

  // =========================================================
  // INTEGRASI DATA OTOMATIS DARI MYSQL 
  // =========================================================
  const { totalUlasanMasuk, persentasePositif, dataPie, dataLineBulanan, dataRadar, indikatorTren } = useMemo(() => {
    const total = dataUlasan.length;
    if (total === 0) return { 
      totalUlasanMasuk: 0, persentasePositif: 0, dataPie: [], dataLineBulanan: [], dataRadar: [], 
      indikatorTren: { teks: "Belum Ada Data", arah: "netral" } 
    };

    // --- KALKULASI PIE CHART ---
    const pos = dataUlasan.filter(u => u.sentimen?.toLowerCase() === 'positif').length;
    const net = dataUlasan.filter(u => u.sentimen?.toLowerCase() === 'netral').length;
    const neg = dataUlasan.filter(u => u.sentimen?.toLowerCase() === 'negatif').length;
    
    // --- KALKULASI LINE CHART (MENGELOMPOKKAN BULAN & TAHUN) ---
    const trenMap = {};
    const namaBulanIndo = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

    dataUlasan.forEach((ulasan) => {
      if (ulasan.tanggal) {
        const dateObj = new Date(ulasan.tanggal);
        if (!isNaN(dateObj)) {
          const year = dateObj.getFullYear(); 
          const monthIndex = dateObj.getMonth(); 
          
          const sortKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
          const displayLabel = `${namaBulanIndo[monthIndex]} ${year}`;

          if (!trenMap[sortKey]) {
            trenMap[sortKey] = { name: displayLabel, Positif: 0, Negatif: 0 };
          }

          if (ulasan.sentimen?.toLowerCase() === 'positif') trenMap[sortKey].Positif += 1;
          if (ulasan.sentimen?.toLowerCase() === 'negatif') trenMap[sortKey].Negatif += 1;
        }
      }
    });

    const trenBulanan = Object.keys(trenMap).sort().map(key => trenMap[key]);

    // --- KALKULASI INDIKATOR TREN OTOMATIS ---
    let kalkulasiTren = { teks: "Data Kurang", arah: "netral" };
    
    if (trenBulanan.length >= 2) {
      // Mengambil data bulan paling akhir (bulan ini) dan sebelumnya (bulan lalu)
      const bulanIni = trenBulanan[trenBulanan.length - 1];
      const bulanLalu = trenBulanan[trenBulanan.length - 2];
      
      const totalIni = bulanIni.Positif + bulanIni.Negatif;
      const totalLalu = bulanLalu.Positif + bulanLalu.Negatif;
      
      if (totalLalu > 0) {
        const selisih = ((totalIni - totalLalu) / totalLalu) * 100;
        const persenBulat = Math.abs(Math.round(selisih));
        
        kalkulasiTren.arah = selisih > 0 ? "naik" : (selisih < 0 ? "turun" : "stabil");
        kalkulasiTren.teks = selisih > 0 ? `Naik ${persenBulat}%` : (selisih < 0 ? `Turun ${persenBulat}%` : "Stabil 0%");
      } else if (totalIni > 0) {
        kalkulasiTren.teks = "Naik 100%";
        kalkulasiTren.arah = "naik";
      }
    }

    // --- KALKULASI RADAR CHART (ASPECT-BASED SENTIMENT) ---
    let skorAspek = {
      'Rasa Makanan': { total: 0, penalty: 0 },
      'Kebersihan': { total: 0, penalty: 0 },
      'Harga': { total: 0, penalty: 0 },
      'Pelayanan': { total: 0, penalty: 0 },
      'Suasana': { total: 0, penalty: 0 }
    };

    const kamusAspek = {
      'Rasa Makanan': ['rasa', 'enak', 'lezat', 'asin', 'manis', 'hambar', 'pahit', 'bumbu', 'pedas', 'kuah', 'sumsum'],
      'Kebersihan': ['kotor', 'bersih', 'rapi', 'jorok', 'lalat', 'debu', 'bau', 'dekil'],
      'Harga': ['mahal', 'murah', 'harga', 'kantong', 'worth', 'promo', 'diskon', 'porsi'],
      'Pelayanan': ['lama', 'pelayan', 'ramah', 'kasir', 'cepat', 'nunggu', 'antri', 'jutek'],
      'Suasana': ['panas', 'ac', 'nyaman', 'berisik', 'parkir', 'sempit', 'luas', 'musik', 'tempat']
    };

    dataUlasan.forEach(ulasan => {
      const teks = (ulasan.teks_bersih || ulasan.teks_asli || "").toLowerCase();
      const isNegatif = ulasan.sentimen?.toLowerCase() === 'negatif';
      const isPositif = ulasan.sentimen?.toLowerCase() === 'positif';

      Object.keys(kamusAspek).forEach(aspek => {
        const keywords = kamusAspek[aspek];
        const match = keywords.some(kw => teks.includes(kw));
        
        if (match) {
          skorAspek[aspek].total += 1;
          if (isNegatif) skorAspek[aspek].penalty += 1; 
          if (isPositif) skorAspek[aspek].penalty -= 0.5; 
        }
      });
    });

    const dataRadarFinal = Object.keys(skorAspek).map(aspek => {
      const data = skorAspek[aspek];
      let skorAkhir = 85; 
      if (data.total > 0) {
        const rasioKeluhan = Math.max(0, data.penalty) / data.total;
        skorAkhir = Math.max(10, Math.min(100, Math.round(100 - (rasioKeluhan * 100))));
      }
      return { aspect: aspek, skor: skorAkhir, fullMark: 100 };
    });

    return {
      totalUlasanMasuk: total,
      persentasePositif: Math.round((pos / total) * 100),
      dataPie: [{ name: 'Positif', value: pos }, { name: 'Netral', value: net }, { name: 'Negatif', value: neg }],
      dataLineBulanan: trenBulanan,
      dataRadar: dataRadarFinal,
      indikatorTren: kalkulasiTren // <-- Variabel tren otomatis dilempar ke UI
    };
  }, [dataUlasan]);

  const filteredTabel = dataUlasan.filter(item => filterSentimen === 'Semua' || item.sentimen?.toLowerCase() === filterSentimen.toLowerCase());

  return (
    <div className="min-h-screen bg-gray-100 font-sans">
      <nav className="bg-white border-b shadow-sm p-4 px-6 flex justify-between items-center sticky top-0 z-10">
        <div>
          <h1 className="text-xl font-bold text-blue-600 flex items-center gap-2"><BarChart3 /> Sentix</h1>
          <p className="text-sm font-bold text-gray-800 bg-gray-100 px-3 py-1 rounded-full mt-1 inline-block">Toko: {clientName}</p>
        </div>
        <div className="flex bg-gray-100 p-1 rounded-xl">
          <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 text-sm font-bold rounded-lg ${activeTab === 'dashboard' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>Ringkasan Bisnis</button>
          <button onClick={() => setActiveTab('database')} className={`px-4 py-2 text-sm font-bold rounded-lg ${activeTab === 'database' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500'}`}>Daftar Ulasan</button>
        </div>
        <div className="flex gap-3">
          <button onClick={handleUnduhLaporan} className="bg-blue-50 border border-blue-200 text-blue-600 hover:bg-blue-600 hover:text-white p-2 px-4 rounded-lg font-bold text-xs flex items-center gap-2"><DownloadCloud className="w-4 h-4"/> Unduh Laporan</button>
          <button onClick={onLogout} className="bg-red-50 text-red-600 hover:bg-red-500 hover:text-white p-2 px-4 rounded-lg font-bold text-xs flex items-center gap-2"><LogOut className="w-4 h-4"/> Logout</button>
        </div>
      </nav>

      {errorApi && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 m-6 mb-0 font-bold flex items-center gap-2 max-w-7xl mx-auto rounded-r-lg">
          <AlertTriangle className="w-5 h-5"/> Error Sistem: {errorApi}
        </div>
      )}

      <div className="p-6 max-w-7xl mx-auto">
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            
            {/* KARTU RINGKASAN METRIK */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center hover:shadow-md transition-shadow">
                <div><p className="text-sm font-bold text-gray-500 uppercase">Ulasan Terdata (Total)</p><h3 className="text-3xl font-bold mt-1 text-gray-900">{totalUlasanMasuk}</h3></div>
                <div className="p-3 bg-blue-50 text-blue-600 rounded-lg"><MessageSquare className="w-6 h-6" /></div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center hover:shadow-md transition-shadow">
                <div><p className="text-sm font-bold text-gray-500 uppercase">Skor Kepuasan F&B</p><h3 className="text-3xl font-bold mt-1 text-green-600">{persentasePositif}% <span className="text-sm text-gray-400">Positif</span></h3></div>
                <div className="p-3 bg-green-50 text-green-600 rounded-lg"><CheckCircle className="w-6 h-6" /></div>
              </div>
              
              {/* INDIKATOR TREN DINAMIS */}
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center hover:shadow-md transition-shadow">
                <div>
                  <p className="text-sm font-bold text-gray-500 uppercase">Tren Vol. Ulasan</p>
                  <h3 className={`text-xl font-bold mt-2 flex gap-2 items-center ${
                    indikatorTren?.arah === 'naik' ? 'text-green-600' : 
                    indikatorTren?.arah === 'turun' ? 'text-red-500' : 'text-gray-600'
                  }`}>
                    {indikatorTren?.arah === 'naik' && <TrendingUp className="w-5 h-5"/>}
                    {indikatorTren?.arah === 'turun' && <TrendingDown className="w-5 h-5"/>}
                    {indikatorTren?.arah === 'stabil' && <Minus className="w-5 h-5"/>}
                    {indikatorTren?.teks}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1 font-medium">Bulan ini vs Bulan lalu</p>
                </div>
              </div>
            </div>

            {/* BARIS GRAFIK 1: PIE & RADAR */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><PieChart className="w-5 h-5 text-blue-600"/> Proporsi Sentimen Pelanggan</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={dataPie} cx="50%" cy="50%" outerRadius={90} dataKey="value" innerRadius={40} paddingAngle={2}>
                        {dataPie.map((e, i) => <Cell key={i} fill={getWarna(e.name)} />)}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} Ulasan`, 'Jumlah']} />
                      <Legend iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Target className="w-5 h-5 text-blue-600"/> Analisis Berbasis Aspek (Spider Web)</h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart cx="50%" cy="50%" outerRadius="75%" data={dataRadar}>
                      <PolarGrid stroke="#e5e7eb" />
                      <PolarAngleAxis dataKey="aspect" tick={{ fill: '#374151', fontSize: 12, fontWeight: 'bold' }} />
                      <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                      <Radar name="Skor Kepuasan" dataKey="skor" stroke="#3b82f6" strokeWidth={2} fill="#3b82f6" fillOpacity={0.4} />
                      <Tooltip formatter={(value) => [`${value} / 100`, 'Skor (Otomatis dari NLP)']} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* BARIS GRAFIK 2: LINE CHART TIME SERIES (FULL WIDTH) */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Activity className="w-5 h-5 text-blue-600"/> Tren Keluhan & Pujian (Sepanjang Tahun)</h2>
              <div className="h-72 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dataLineBulanan} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{fontSize: 12, fontWeight: 500}} tickLine={false} axisLine={false} />
                    <YAxis tick={{fontSize: 12, fontWeight: 500}} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{fontSize: '12px', fontWeight: 'bold'}} />
                    <Line type="monotone" dataKey="Positif" name="Sentimen Positif" stroke="#22c55e" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="Negatif" name="Sentimen Negatif" stroke="#ef4444" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        )}

        {activeTab === 'database' && (
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="flex justify-between items-center p-6 bg-gray-50 border-b">
              <h2 className="font-bold text-lg text-gray-900"><Database className="w-5 h-5 inline mr-2 text-blue-600"/> Data Ulasan: {clientName}</h2>
              <select className="bg-white border text-sm font-bold focus:outline-none p-2 rounded-lg text-gray-700 shadow-sm" value={filterSentimen} onChange={(e) => setFilterSentimen(e.target.value)}>
                <option value="Semua">Semua Sentimen</option>
                <option value="Positif">Filter: Positif</option>
                <option value="Negatif">Filter: Negatif</option>
                <option value="Netral">Filter: Netral</option>
              </select>
            </div>
            <div className="overflow-x-auto max-h-[600px]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-100 sticky top-0 text-gray-600 text-xs font-bold uppercase shadow-sm z-10">
                  <tr>
                    <th className="py-4 px-6 w-20 text-center">ID</th>
                    <th className="py-4 px-6 w-32">Tanggal</th>
                    <th className="py-4 px-6">Teks Ulasan (Bersih)</th>
                    <th className="py-4 px-6 w-36 text-center">Analisis AI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-sm">
                  {isLoading ? (
                    <tr><td colSpan="4" className="py-12 text-center text-blue-600 font-bold flex items-center justify-center gap-2"><RefreshCw className="animate-spin w-5 h-5" /> Mengekstrak data dari Database MySQL...</td></tr>
                  ) : filteredTabel.length > 0 ? (
                    filteredTabel.map(item => (
                      <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                        <td className="py-4 px-6 text-center font-mono text-gray-400">#{item.id}</td>
                        <td className="py-4 px-6 text-gray-600 whitespace-nowrap"><Calendar className="w-3 h-3 inline mr-1 text-gray-400"/> {item.tanggal ? item.tanggal : '-'}</td>
                        <td className="py-4 px-6 text-gray-700 leading-relaxed italic">{item.teks_bersih || item.teks_asli}</td>
                        <td className="py-4 px-6 text-center"><span className="px-3 py-1.5 rounded-full text-xs font-extrabold text-white uppercase tracking-wider shadow-sm" style={{backgroundColor: getWarna(item.sentimen)}}>{item.sentimen}</span></td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="4" className="py-12 text-center text-gray-400 font-bold">Tidak ada ulasan ditemukan untuk kategori "{clientName}".</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}