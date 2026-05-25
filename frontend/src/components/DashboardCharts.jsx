import React, { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FileText, AlertTriangle, Truck, Calendar } from 'lucide-react';

const COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#6b7280'];

export default function DashboardCharts({ data }) {
  const [selectedDate, setSelectedDate] = useState('Todas');

  if (!data || data.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
        No hay datos para mostrar. Por favor, carga tu archivo Excel arriba.
      </div>
    );
  }

  // --- NORMALIZADOR DE FECHAS ---
  // Unifica "2026-05-02" (texto), "02-05-2026" (texto) y 46144 (Número de serie Excel)
  const normalizeDate = (raw) => {
    if (!raw) return null;

    // 1. Si es un número de serie de Excel (ej. 46144 para 02-05-2026)
    if (!isNaN(raw) && Number(raw) > 30000 && Number(raw) < 60000) {
      // 25569 es la diferencia de días entre 1900-01-01 (Excel) y 1970-01-01 (JS)
      const jsDate = new Date((Number(raw) - 25569) * 86400 * 1000);
      const d = String(jsDate.getUTCDate()).padStart(2, '0');
      const m = String(jsDate.getUTCMonth() + 1).padStart(2, '0');
      const y = jsDate.getUTCFullYear();
      return `${d}-${m}-${y}`;
    }

    // 2. Si es texto
    const str = String(raw).split(' ')[0].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      const [y, m, d] = str.split('-');
      return `${d}-${m}-${y}`;
    }
    return str;
  };

  // --- OBTENER TODAS LAS FECHAS ÚNICAS ---
  const fechasSet = new Set();
  data.forEach(row => {
    const d1 = normalizeDate(row.dia);
    const d2 = normalizeDate(row.hora_de_entrega);
    if (d1) fechasSet.add(d1);
    if (d2) fechasSet.add(d2);
  });
  
  // Ordenar fechas
  const fechasUnicas = Array.from(fechasSet).sort((a, b) => {
    // Para que se ordenen bien, las transformamos a YYYY-MM-DD temporalmente si son DD-MM-YYYY
    const toIso = (str) => str.split('-').reverse().join('-');
    return toIso(a).localeCompare(toIso(b));
  });

  // --- FILTRAR DATOS POR FECHA ---
  const dataFiltrada = selectedDate === 'Todas' 
    ? data 
    : data.filter(row => {
        const d1 = normalizeDate(row.dia);
        const d2 = normalizeDate(row.hora_de_entrega);
        return d1 === selectedDate || d2 === selectedDate;
      });

  // --- PROCESAMIENTO DE DATOS ---
  const estadoMap = {};
  const motivoMap = {};
  const camionMap = {};

  let totalLitrosProg = 0;
  let totalLitrosAbas = 0;
  let totalLitrosDev = 0;

  dataFiltrada.forEach(row => {
    // 1. ESTADO DE LA ORDEN
    if (row.estado_de_la_orden) {
      const estado = row.estado_de_la_orden.toString().trim();
      estadoMap[estado] = (estadoMap[estado] || 0) + 1; 
    }

    // 2. MOTIVOS
    if (row.motivo) {
      const motivo = row.motivo.toString().trim();
      const uItem = Number(row.unidades_item) || 0;
      const uEntregadas = Number(row.unidades_entregadas_item) || 0;
      let noAbastecidas = Number(row.unidades_no_abastecidas);
      
      if (isNaN(noAbastecidas)) {
        noAbastecidas = Math.max(0, uItem - uEntregadas);
      }
      
      if (motivo.toLowerCase() !== 'aprobado' && motivo !== '') {
        motivoMap[motivo] = (motivoMap[motivo] || 0) + noAbastecidas;
      }
    }

    // 3. CAMIONES
    if (row.camion) {
      const camion = row.camion.toString().trim();
      const prog = Number(row.litros_programados) || 0;
      const abas = Number(row.litros_abastecidos) || 0;
      const dev = Number(row.litros_devueltos) || 0;

      if (!camionMap[camion]) {
        camionMap[camion] = { name: camion, Programados: 0, Abastecidos: 0, Devueltos: 0 };
      }
      
      camionMap[camion].Programados += prog;
      camionMap[camion].Abastecidos += abas;
      camionMap[camion].Devueltos += dev;

      totalLitrosProg += prog;
      totalLitrosAbas += abas;
      totalLitrosDev += dev;
    }
  });

  // --- PREPARAR DATOS PARA RECHARTS ---
  const estadoData = Object.keys(estadoMap).map(key => ({
    name: key,
    Cantidad: estadoMap[key]
  })).sort((a, b) => b.Cantidad - a.Cantidad);

  const motivosData = Object.keys(motivoMap).map(key => ({
    name: key,
    'Unidades No Abastecidas': motivoMap[key]
  })).sort((a, b) => b['Unidades No Abastecidas'] - a['Unidades No Abastecidas']);

  const camionesData = Object.values(camionMap)
    .sort((a, b) => b.Programados - a.Programados);

  return (
    <div>
      {/* FILTRO DE FECHA */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--card-bg)', padding: '12px 24px', borderRadius: '12px', border: '1px solid var(--card-border)', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
          <Calendar size={20} color="var(--brand-color)" />
          <span style={{ fontWeight: 600 }}>Filtrar por Fecha:</span>
          <select 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--card-border)', background: 'var(--bg-color)', color: 'var(--text-main)', cursor: 'pointer', outline: 'none' }}
          >
            <option value="Todas">Todas las fechas (Historico Total)</option>
            {fechasUnicas.map(f => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>
      </div>

      {/* TARJETAS KPI GLOBALES */}
      <div className="metrics-grid">
        <div className="glass-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <div className="metric-title">Total Programado</div>
          <div className="metric-value">{totalLitrosProg.toLocaleString('es-CL')} L</div>
        </div>
        
        <div className="glass-card" style={{ borderLeft: '4px solid #10b981' }}>
          <div className="metric-title">Total Abastecido</div>
          <div className="metric-value">{totalLitrosAbas.toLocaleString('es-CL')} L</div>
        </div>

        <div className="glass-card" style={{ borderLeft: '4px solid #ef4444' }}>
          <div className="metric-title">Total Devuelto</div>
          <div className="metric-value">{totalLitrosDev.toLocaleString('es-CL')} L</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '32px' }}>
        
        {/* GRÁFICO: ESTADO DE LA ORDEN */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} color="var(--brand-color)" /> Estado de la Orden
          </h3>
          <div style={{ width: '100%', height: 300 }}>
            {estadoData.length > 0 ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={estadoData} cx="50%" cy="50%" innerRadius={70} outerRadius={110} paddingAngle={5} dataKey="Cantidad" label={({name, percent}) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                    {estadoData.map((entry, index) => {
                      let color = COLORS[index % COLORS.length];
                      if (entry.name.toLowerCase().includes('aprob')) color = '#10b981';
                      if (entry.name.toLowerCase().includes('rechaz')) color = '#ef4444';
                      if (entry.name.toLowerCase().includes('pendi')) color = '#f59e0b';
                      return <Cell key={`cell-${index}`} fill={color} />;
                    })}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: '1px solid var(--card-border)', background: 'var(--card-bg)' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                No hay datos de estados para esta fecha
              </div>
            )}
          </div>
          <table style={{ marginTop: '16px', fontSize: '0.9rem', width: '100%' }}>
            <tbody>
              {estadoData.map(e => (
                <tr key={e.name}>
                  <td style={{ padding: '4px 0' }}>{e.name}</td>
                  <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{e.Cantidad.toLocaleString('es-CL')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* GRÁFICO: MOTIVOS DE RECHAZO */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={20} color="#f59e0b" /> Unidades No Abastecidas por Motivo
          </h3>
          <div style={{ width: '100%', height: 350 }}>
            {motivosData.length > 0 ? (
              <ResponsiveContainer>
                <BarChart data={motivosData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="rgba(0,0,0,0.05)" />
                  <XAxis type="number" tick={{ fill: 'var(--text-muted)' }} />
                  <YAxis dataKey="name" type="category" width={180} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <RechartsTooltip cursor={{fill: 'rgba(0,0,0,0.02)'}} contentStyle={{ borderRadius: '8px', border: '1px solid var(--card-border)', background: 'var(--card-bg)' }} />
                  <Bar dataKey="Unidades No Abastecidas" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                No hay motivos registrados en esta fecha
              </div>
            )}
          </div>
        </div>

        {/* GRÁFICO: RENDIMIENTO POR CAMIÓN */}
        <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
          <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Truck size={20} color="#3b82f6" /> Control de Litros por Camión
          </h3>
          <div style={{ width: '100%', height: 400 }}>
            {camionesData.length > 0 ? (
              <ResponsiveContainer>
                <BarChart data={camionesData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} interval={0} />
                  <YAxis tick={{ fill: 'var(--text-muted)' }} />
                  <RechartsTooltip cursor={{fill: 'rgba(0,0,0,0.02)'}} contentStyle={{ borderRadius: '8px', border: '1px solid var(--card-border)', background: 'var(--card-bg)' }} />
                  <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '20px' }} />
                  <Bar dataKey="Programados" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Abastecidos" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Devueltos" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                No hay datos de camiones en esta fecha
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
