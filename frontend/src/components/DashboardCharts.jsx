import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Droplet, XCircle, CheckCircle, AlertTriangle } from 'lucide-react';

const COLORS = ['#10b981', '#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#6b7280'];

export default function DashboardCharts({ data }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
        No hay datos para mostrar. Por favor, carga tu archivo Excel arriba.
      </div>
    );
  }

  // --- PROCESAMIENTO DE DATOS ---

  // 1. KPIs Generales
  let totalProgramados = 0;
  let totalAbastecidos = 0;
  let totalDevueltos = 0;
  let totalAprobadas = 0;
  let totalRechazadas = 0;

  // 2. Agrupaciones para gráficos
  const motivosRechazoMap = {};
  const dataPorFechaMap = {};

  data.forEach(row => {
    // Buscar columnas clave (pueden variar un poco según el excel, intentamos ser flexibles)
    const litrosProg = Number(row.litros_programados) || Number(row.programados) || 0;
    const litrosAbas = Number(row.litros_abastecidos) || Number(row.abastecidos) || 0;
    const litrosDev = Number(row.litros_devueltos) || Number(row.devueltos) || 0;
    
    totalProgramados += litrosProg;
    totalAbastecidos += litrosAbas;
    totalDevueltos += litrosDev;

    const estado = (row.estado_de_orden || row.estado || '').toString().toLowerCase();
    const esAprobado = estado.includes('aprob') || estado.includes('abasteci') || estado.includes('si');
    const esRechazado = estado.includes('rechaz') || estado.includes('no');

    if (esAprobado) totalAprobadas++;
    if (esRechazado) {
      totalRechazadas++;
      const motivo = row.motivo || row.motivo_rechazo || 'Sin especificar';
      if (!motivosRechazoMap[motivo]) motivosRechazoMap[motivo] = 0;
      motivosRechazoMap[motivo]++;
    }

    // Para el gráfico de comparativa a lo largo del tiempo
    const fecha = row.fecha ? String(row.fecha).substring(0, 10) : 'Sin fecha';
    if (!dataPorFechaMap[fecha]) {
      dataPorFechaMap[fecha] = { name: fecha, Programados: 0, Abastecidos: 0, Devueltos: 0 };
    }
    dataPorFechaMap[fecha].Programados += litrosProg;
    dataPorFechaMap[fecha].Abastecidos += litrosAbas;
    dataPorFechaMap[fecha].Devueltos += litrosDev;
  });

  // Preparar datos para Recharts
  const pieData = [
    { name: 'Aprobadas', value: totalAprobadas },
    { name: 'Rechazadas', value: totalRechazadas }
  ].filter(d => d.value > 0);

  const motivosData = Object.keys(motivosRechazoMap).map(key => ({
    name: key,
    Cantidad: motivosRechazoMap[key]
  })).sort((a, b) => b.Cantidad - a.Cantidad);

  const barChartFechas = Object.values(dataPorFechaMap)
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(-15); // Mostrar últimos 15 días

  // Si no se detectaron estados claros, al menos mostrar los litros
  const mostrarPie = pieData.length > 0;

  return (
    <div>
      {/* TARJETAS KPI */}
      <div className="metrics-grid">
        <div className="glass-card">
          <div className="metric-icon" style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6' }}>
            <Droplet size={24} />
          </div>
          <div className="metric-title">Litros Programados</div>
          <div className="metric-value">{totalProgramados.toLocaleString('es-CL')} L</div>
        </div>
        
        <div className="glass-card">
          <div className="metric-icon" style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#10b981' }}>
            <CheckCircle size={24} />
          </div>
          <div className="metric-title">Litros Abastecidos</div>
          <div className="metric-value">{totalAbastecidos.toLocaleString('es-CL')} L</div>
        </div>

        <div className="glass-card">
          <div className="metric-icon" style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444' }}>
            <AlertTriangle size={24} />
          </div>
          <div className="metric-title">Litros Devueltos</div>
          <div className="metric-value">{totalDevueltos.toLocaleString('es-CL')} L</div>
        </div>
        
        <div className="glass-card">
          <div className="metric-icon" style={{ background: 'rgba(245, 158, 11, 0.2)', color: '#f59e0b' }}>
            <XCircle size={24} />
          </div>
          <div className="metric-title">Tasa de Rechazo</div>
          <div className="metric-value">
            {totalAprobadas + totalRechazadas > 0 
              ? Math.round((totalRechazadas / (totalAprobadas + totalRechazadas)) * 100) 
              : 0}%
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px', marginBottom: '32px' }}>
        
        {/* GRÁFICO 1: Aprobadas vs Rechazadas */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', color: 'var(--text-muted)', fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 600 }}>Estado de Órdenes</h3>
          <div style={{ width: '100%', height: 300 }}>
            {mostrarPie ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={5} dataKey="value" label>
                    <Cell fill="#10b981" />
                    <Cell fill="#ef4444" />
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', background: 'var(--bg-main)', color: 'var(--text-main)', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.5)' }} />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                No se encontraron columnas de "Estado" claras
              </div>
            )}
          </div>
        </div>

        {/* GRÁFICO 2: Motivos de Rechazo */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', color: 'var(--text-muted)', fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 600 }}>Motivos de Devolución/Rechazo</h3>
          <div style={{ width: '100%', height: 300 }}>
            {motivosData.length > 0 ? (
              <ResponsiveContainer>
                <BarChart data={motivosData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="rgba(255,255,255,0.1)" />
                  <XAxis type="number" tick={{ fill: 'var(--text-muted)' }} />
                  <YAxis dataKey="name" type="category" width={150} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
                  <RechartsTooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{ borderRadius: '8px', border: 'none', background: 'var(--bg-main)', color: 'var(--text-main)' }} />
                  <Bar dataKey="Cantidad" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                No hay rechazos registrados
              </div>
            )}
          </div>
        </div>

        {/* GRÁFICO 3: Comparativa de Litros a lo largo del tiempo */}
        <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
          <h3 style={{ marginBottom: '16px', color: 'var(--text-muted)', fontSize: '0.9rem', textTransform: 'uppercase', fontWeight: 600 }}>Historial de Litros (Programados vs Abastecidos)</h3>
          <div style={{ width: '100%', height: 350 }}>
            <ResponsiveContainer>
              <BarChart data={barChartFechas} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                <RechartsTooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{ borderRadius: '8px', border: 'none', background: 'var(--bg-main)', color: 'var(--text-main)' }} />
                <Legend />
                <Bar dataKey="Programados" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Abastecidos" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Devueltos" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* TABLA DE REGISTROS RECIENTES */}
      <div className="table-container">
        <div className="table-header">Detalle de Registros (Vista Previa)</div>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente / Comuna</th>
                <th>Camión</th>
                <th>Estado</th>
                <th>Motivo</th>
                <th>Litros (Abas. / Prog.)</th>
              </tr>
            </thead>
            <tbody>
              {data.slice(0, 15).map((row, index) => {
                const estado = (row.estado_de_orden || row.estado || 'Desconocido').toString();
                const esAprob = estado.toLowerCase().includes('aprob') || estado.toLowerCase().includes('si');
                const statusClass = esAprob ? 'status-pagado' : 'status-pendiente'; // Reutilizamos clases CSS existentes o creamos nuevas
                
                return (
                  <tr key={index}>
                    <td>{row.fecha || '-'}</td>
                    <td>
                      <div>{row.clientes || row.cliente || '-'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{row.comuna || row.direccion || ''}</div>
                    </td>
                    <td>{row.camiones || row.camion || '-'}</td>
                    <td>
                      <span className={`status-badge ${esAprob ? 'status-pagado' : 'status-pendiente'}`} style={{ backgroundColor: esAprob ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: esAprob ? '#10b981' : '#ef4444' }}>
                        {estado}
                      </span>
                    </td>
                    <td>{row.motivo || row.motivo_rechazo || '-'}</td>
                    <td>
                      <strong>{row.litros_abastecidos || 0} L</strong> / {row.litros_programados || 0} L
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
