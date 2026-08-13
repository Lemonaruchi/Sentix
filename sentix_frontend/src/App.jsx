import { useState } from 'react';
import Login from './components/login';
import AdminDashboard from './Pages/AdminDashboard';
import ClientDashboard from './Pages/ClientDashboard';

function App() {
  const [user, setUser] = useState({ role: null, username: null });

  const handleLoginSuccess = (role, username) => {
    setUser({ role, username });
  };

  const handleLogout = () => {
    setUser({ role: null, username: null });
  };

  if (!user.role) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  if (user.role === 'admin') {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  if (user.role === 'klien') {
    return <ClientDashboard clientName={user.username} onLogout={handleLogout} />;
  }

  return <div>Error Sistem Routing</div>;
}

export default App;