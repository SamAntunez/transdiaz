import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FileText, AlertTriangle, Truck, CheckCircle } from 'lucide-react';

const COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#6b7280'];

export default function DashboardCharts({ data }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
        No hay datos para mostrar. Por favor, carga tu archivo Excel arriba.
      </div>
    );
  }

  // --- PROCESAMIENTO DE DATOS ---
  // Basado en la estructura real del Excel (Hojas: PdE y Litros devueltos)

  const estadoMap = {};
  const motivoMap = {};
  const camionMap = {};

  let totalLitrosProg = 0;
  let totalLitrosAbas = 0;
  let totalLitrosDev = 0;

  data.forEach(row => {
    // 1. ESTADO DE LA ORDEN (Cantidades)
    if (row.estado_de_la_orden) {
      const estado = row.estado_de_la_orden.toString().trim();
      estadoMap[estado] = (estadoMap[estado] || 0) + 1; // Contamos cantidad de órdenes
    }

    // 2. MOTIVOS (Unidades No Abastecidas)
    if (row.motivo) {
      const motivo = row.motivo.toString().trim();
      // Calculamos unidades no abastecidas si no viene explícito
      const uItem = Number(row.unidades_item) || 0;
      const uEntregadas = Number(row.unidades_entregadas_item) || 0;
      let noAbastecidas = Number(row.unidades_no_abastecidas);
      
      if (isNaN(noAbastecidas)) {
        noAbastecidas = Math.max(0, uItem - uEntregadas);
      }
      
      // Ignorar "Aprobado" para el gráfico de rechazos
      if (motivo.toLowerCase() !== 'aprobado' && motivo !== '') {
        motivoMap[motivo] = (motivoMap[motivo] || 0) + noAbastecidas;
      }
    }

    // 3. CAMIONES (Litros)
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
  
  // Tabla Dinámica 2: Estados
  const estadoData = Object.keys(estadoMap).map(key => ({
    name: key,
    Cantidad: estadoMap[key]
  })).sort((a, b) => b.Cantidad - a.Cantidad);

  // Tabla Dinámica 1: Motivos
  const motivosData = Object.keys(motivoMap).map(key => ({
    name: key,
    'Unidades No Abastecidas': motivoMap[key]
  })).sort((a, b) => b['Unidades No Abastecidas'] - a['Unidades No Abastecidas']);

  // Tabla Dinámica 3: Camiones
  const camionesData = Object.values(camionMap)
    .sort((a, b) => b.Programados - a.Programados); // Ordenar por mayor programación

  return (
    <div>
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
                      // Colores semánticos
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
                No hay datos de estados
              </div>
            )}
          </div>
          {/* Pequeña tabla resumen como en el Excel */}
          <table style={{ marginTop: '16px', fontSize: '0.9rem' }}>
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
                No hay motivos registrados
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
                No hay datos de camiones
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
