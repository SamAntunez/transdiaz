import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Map as MapIcon, Settings, Truck } from 'lucide-react';
import './index.css';
import ExcelUploader from './components/ExcelUploader';
import DashboardCharts from './components/DashboardCharts';
import RouteSimulator from './components/RouteSimulator';

function Sidebar({ activeTab, setActiveTab }) {
  return (
    <div className="sidebar">
      <div className="sidebar-header" style={{ padding: '16px 24px', background: 'white' }}>
        <img src="/trans.jpeg" alt="transDíaz" style={{ maxWidth: '100%', height: 'auto', maxHeight: '50px' }} />
      </div>
      <ul className="sidebar-menu">
        <li className={`sidebar-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
          <LayoutDashboard size={20} />
          <span>Dashboard Operativo</span>
        </li>
        <li className={`sidebar-item ${activeTab === 'rutas' ? 'active' : ''}`} onClick={() => setActiveTab('rutas')}>
          <MapIcon size={20} />
          <span>Simulador de Rutas</span>
        </li>
        <li className={`sidebar-item ${activeTab === 'configuracion' ? 'active' : ''}`} onClick={() => setActiveTab('configuracion')}>
          <Settings size={20} />
          <span>Configuración</span>
        </li>
      </ul>
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [excelData, setExcelData] = useState([]);

  // Intentar cargar datos previos del localStorage al iniciar
  useEffect(() => {
    const savedData = localStorage.getItem('dashboardExcelData');
    if (savedData) {
      try {
        setExcelData(JSON.parse(savedData));
      } catch (e) {
        console.error("Error cargando datos locales:", e);
      }
    }
  }, []);

  const handleDataLoaded = (data) => {
    setExcelData(data);
    if (data.length > 0) {
      // Guardar en localStorage para persistencia básica
      localStorage.setItem('dashboardExcelData', JSON.stringify(data));
    } else {
      localStorage.removeItem('dashboardExcelData');
    }
  };

  return (
    <div className="app-container">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="main-content">
        <header className="header">
          <h1 className="header-title">
            {activeTab === 'dashboard' && 'Dashboard Operativo (KPIs)'}
            {activeTab === 'rutas' && 'Simulador de Tiempos Reales'}
            {activeTab === 'configuracion' && 'Configuración del Sistema'}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--brand-color)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'white', fontWeight: 'bold' }}>
              TD
            </div>
            <div>
              <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>Admin. Carito</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>transDíaz</div>
            </div>
          </div>
        </header>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {activeTab === 'dashboard' && (
            <>
              {/* Ocultar el uploader si ya hay datos, o mostrar un botón sutil para cambiarlo */}
              {excelData.length === 0 ? (
                <ExcelUploader onDataLoaded={handleDataLoaded} />
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.05)', padding: '12px 24px', borderRadius: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{excelData.length} registros cargados.</span>
                  <button onClick={() => { setExcelData([]); localStorage.removeItem('dashboardExcelData'); }} style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer' }}>
                    Cargar otro archivo
                  </button>
                </div>
              )}

              <DashboardCharts data={excelData} />
            </>
          )}

          {activeTab === 'rutas' && (
            <RouteSimulator />
          )}

          {activeTab === 'configuracion' && (
            <div className="glass-card">
              <h2 style={{ marginBottom: '16px' }}>Configuración</h2>
              <p style={{ color: 'var(--text-muted)' }}>Módulo en construcción. Aquí podrás cambiar las variables como "velocidad máxima" o "tiempo por cliente" del simulador.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
