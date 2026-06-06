import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, Clock, Truck, Plus, Trash2, AlertTriangle } from 'lucide-react';
import L from 'leaflet';

const SEGMENT_COLORS = [
  '#3b82f6', // Azul (Tramo 1)
  '#8b5cf6', // Morado (Tramo 2)
  '#f59e0b', // Naranja/Amarillo (Tramo 3)
  '#ef4444', // Rojo (Tramo 4)
  '#10b981', // Verde (Tramo 5)
  '#ec4899', // Rosado (Tramo 6)
  '#14b8a6', // Turquesa (Tramo 7)
];

// Fix para los iconos de leaflet en react
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function RouteSimulator() {
  const [addresses, setAddresses] = useState([
    { id: 1, text: 'Cerro Sombrero 802-800, Maipú', coords: [-33.5328587, -70.7429661] },
    { id: 2, text: '', coords: null }
  ]);
  const [loading, setLoading] = useState(false);
  const [routeData, setRouteData] = useState(null);
  const [routeLineSegments, setRouteLineSegments] = useState([]);
  const [error, setError] = useState(null);

  const addStop = () => {
    setAddresses([...addresses, { id: Date.now(), text: '', coords: null }]);
  };

  const removeStop = (id) => {
    if (addresses.length <= 2) return;
    setAddresses(addresses.filter(a => a.id !== id));
  };

  const updateAddress = (id, text) => {
    setAddresses(addresses.map(a => a.id === id ? { ...a, text } : a));
  };

  const geocodeAddress = async (address) => {
    try {
      // Usamos Nominatim (OpenStreetMap) que es gratis
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ', Chile')}`);
      const data = await res.json();
      if (data && data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      }
      return null;
    } catch (e) {
      console.error(e);
      return null;
    }
  };

  const calculateRoute = async () => {
    setLoading(true);
    setError(null);
    setRouteData(null);
    setRouteLineSegments([]);

    try {
      // 1. Geocodificar todas las direcciones
      // IMPORTANTE: OpenStreetMap (Nominatim) bloquea si hacemos muchas peticiones al mismo tiempo.
      // Se evitan consultas innecesarias a la API si los puntos ya tienen coordenadas calculadas.
      let geocoded = [];
      for (let i = 0; i < addresses.length; i++) {
        const addr = addresses[i];
        if (!addr.text.trim()) {
          geocoded.push(addr);
          continue;
        }
        
        let coords = addr.coords;
        
        // Si el texto coincide con la central, usar coordenadas predeterminadas sin consultar la API
        if (addr.text.trim().toLowerCase().startsWith('cerro sombrero 802-800') ||
            addr.text.trim().toLowerCase() === 'cerro sombrero 802-800, maipú') {
          coords = [-33.5328587, -70.7429661];
        }
        
        if (!coords) {
          coords = await geocodeAddress(addr.text);
          // Esperar 1 segundo para no saturar la API gratuita de mapas
          if (i < addresses.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
        
        geocoded.push({ ...addr, coords });
      }
      
      // Validar si alguna dirección no se pudo geolocalizar
      const invalidPoints = geocoded.filter(g => g.text.trim() && !g.coords);
      if (invalidPoints.length > 0) {
        const names = invalidPoints.map(p => `"${p.text}"`).join(', ');
        setError(`No se pudo encontrar la ubicación de: ${names}. Por favor, verifica la dirección o sé más específico (ej. agrega la comuna).`);
        setLoading(false);
        return;
      }
      
      const validPoints = geocoded.filter(g => g && g.coords);
      
      if (validPoints.length < 2) {
        setError('No se pudieron encontrar suficientes direcciones. Sé más específico (ej. "Avenida Providencia 1234, Santiago").');
        setLoading(false);
        return;
      }

      // Actualizamos estado con coordenadas
      setAddresses(geocoded);

      // 2. Calcular ruta con OSRM (Open Source Routing Machine) - Gratis
      // Usamos el servicio "TRIP" en lugar de "ROUTE" para que OSRM reordene y optimice 
      // los clientes automáticamente buscando la ruta más corta, manteniendo fijo el inicio y fin.
      // Añadimos steps=true para poder graficar los segmentos individuales con diferentes colores.
      const coordinatesString = validPoints.map(p => `${p.coords[1]},${p.coords[0]}`).join(';');
      
      const osrmRes = await fetch(`https://router.project-osrm.org/trip/v1/driving/${coordinatesString}?overview=full&geometries=geojson&source=first&destination=last&steps=true`);
      const osrmData = await osrmRes.json();

      if (osrmData.code !== 'Ok' || !osrmData.trips || osrmData.trips.length === 0) {
        throw new Error('Error al optimizar la ruta con OSRM');
      }

      // El servicio Trip devuelve 'trips' en lugar de 'routes'
      const route = osrmData.trips[0];
      const distanceKm = route.distance / 1000;
      
      // OSRM Trip devuelve waypoints en orden arbitrario. Ordenamos por trips_index para obtener la secuencia óptima.
      const optimizedWps = [...osrmData.waypoints].sort((a, b) => a.trips_index - b.trips_index);
      const optimizedPoints = optimizedWps.map(wp => validPoints[wp.waypoint_index]);

      // Extraer las coordenadas por cada tramo (leg) para pintarlas de diferente color
      const segments = route.legs.map((leg, index) => {
        let coords = [];
        if (leg.steps && leg.steps.length > 0) {
          coords = leg.steps.flatMap(step => 
            step.geometry.coordinates.map(coord => [coord[1], coord[0]])
          );
        } else {
          // Fallback a línea recta entre los dos puntos optimizados
          const startPt = optimizedPoints[index].coords;
          const endPt = optimizedPoints[index + 1].coords;
          coords = [startPt, endPt];
        }
        return coords;
      });

      setRouteLineSegments(segments);

      // 3. Cálculos requeridos por Carito
      // Límite de velocidad camión: 80 km/h máximo, pero en ciudad es menor. 
      // OSRM ya da una estimación, pero aplicaremos la regla del cliente:
      // Tiempo Conducción = (Distancia / 80) horas, convertido a minutos. 
      // Tiempo de Servicio = 30 minutos por cada destino/parada de entrega (se descuenta solo el origen).
      
      const numDestinos = validPoints.length - 1; // Cada parada menos el origen (planta) cuenta como entrega
      const stopsToCount = Math.max(0, numDestinos);
      
      const tiempoConduccionHoras = distanceKm / 80;
      const tiempoConduccionMinutos = tiempoConduccionHoras * 60;
      
      const tiempoServicioMinutos = stopsToCount * 30; // 30 min de servicio por cada parada de entrega (incluyendo destino)
      
      const tiempoTotalMinutos = tiempoConduccionMinutos + tiempoServicioMinutos;

      setRouteData({
        distancia: distanceKm.toFixed(2),
        tiempoConduccion: Math.round(tiempoConduccionMinutos),
        tiempoServicio: tiempoServicioMinutos,
        tiempoTotal: Math.round(tiempoTotalMinutos),
        puntosValidos: validPoints,
        puntosOptimizados: optimizedPoints
      });

    } catch (err) {
      console.error(err);
      setError('Hubo un error al calcular la ruta. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
      
      {/* PANEL IZQUIERDO: FORMULARIO */}
      <div className="glass-card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
          <Navigation size={24} color="#3b82f6" /> 
          Simulador de Rutas de Camión
        </h2>
        
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
          Ingresa las direcciones para estimar el tiempo real de la ruta. 
          El sistema asume <strong>80 km/h máximo</strong> y <strong>30 minutos de servicio por cliente</strong>.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
          {addresses.map((addr, index) => (
            <div key={addr.id} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ background: index === 0 ? '#10b981' : index === addresses.length - 1 ? '#ef4444' : '#3b82f6', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'white', fontWeight: 'bold', fontSize: '12px' }}>
                {index === 0 ? 'P' : index === addresses.length - 1 ? 'D' : index}
              </div>
              <input
                type="text"
                value={addr.text}
                onChange={(e) => updateAddress(addr.id, e.target.value)}
                placeholder={index === 0 ? "Punto de Partida (Planta)" : index === addresses.length - 1 ? "Destino Final" : `Cliente ${index}`}
                style={{ flex: 1, padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-main)', color: 'var(--text-main)' }}
              />
              {addresses.length > 2 && (
                <button onClick={() => removeStop(addr.id)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                  <Trash2 size={20} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button 
            onClick={addStop}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'transparent', border: '1px dashed var(--border-color)', color: 'var(--text-main)', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer' }}
          >
            <Plus size={16} /> Agregar Cliente
          </button>

          <button 
            onClick={calculateRoute}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#3b82f6', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? 'Calculando...' : 'Calcular Tiempos'}
          </button>
        </div>

        {error && (
          <div style={{ marginTop: '24px', padding: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={20} /> {error}
          </div>
        )}

        {/* RESULTADOS */}
        {routeData && (
          <div style={{ marginTop: '32px', borderTop: '1px solid var(--border-color)', paddingTop: '24px' }}>
            <h3 style={{ marginBottom: '16px' }}>Estimación Real de la Ruta</h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  <MapPin size={18} /> Distancia Total
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{routeData.distancia} km</div>
              </div>
              
              <div style={{ background: 'rgba(59, 130, 246, 0.1)', padding: '16px', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#3b82f6', marginBottom: '8px' }}>
                  <Clock size={18} /> Tiempo Total
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#3b82f6' }}>
                  {Math.floor(routeData.tiempoTotal / 60)}h {routeData.tiempoTotal % 60}m
                </div>
              </div>
            </div>

            <div style={{ marginTop: '16px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              <p><strong>Desglose del Tiempo Estimado:</strong></p>
              <ul style={{ paddingLeft: '20px', margin: '8px 0' }}>
                <li>Tiempo de conducción (estimado a 80 km/h): {Math.floor(routeData.tiempoConduccion / 60)}h {routeData.tiempoConduccion % 60}m</li>
                <li>Tiempo de servicio ({routeData.puntosValidos.length - 1} destinos x 30 min): {Math.floor(routeData.tiempoServicio / 60)}h {routeData.tiempoServicio % 60}m</li>
              </ul>
            </div>

            {routeData.puntosOptimizados && (
              <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <p><strong>Secuencia Optimizada de Paradas:</strong></p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {routeData.puntosOptimizados.map((point, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem' }}>
                      <div style={{ 
                        background: idx === 0 ? '#10b981' : idx === routeData.puntosOptimizados.length - 1 ? '#ef4444' : '#3b82f6', 
                        width: '20px', 
                        height: '20px', 
                        borderRadius: '50%', 
                        display: 'flex', 
                        justifyContent: 'center', 
                        alignItems: 'center', 
                        color: 'white', 
                        fontWeight: 'bold', 
                        fontSize: '10px' 
                      }}>
                        {idx === 0 ? 'P' : idx === routeData.puntosOptimizados.length - 1 ? 'D' : idx}
                      </div>
                      <span style={{ fontWeight: 500, color: 'var(--text-main)' }}>{point.text}</span>
                      {idx < routeData.puntosOptimizados.length - 1 && (
                        <span style={{ 
                          fontSize: '0.75rem', 
                          padding: '2px 8px', 
                          borderRadius: '4px', 
                          background: `${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}15`, 
                          color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
                          border: `1px solid ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}30`,
                          marginLeft: 'auto'
                        }}>
                          Tramo {idx + 1}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: '8px' }}>
              <h4 style={{ color: '#10b981', margin: '0 0 8px 0' }}>Para la reunión:</h4>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Usa este tiempo total ({Math.floor(routeData.tiempoTotal / 60)}h {routeData.tiempoTotal % 60}m) para compararlo con el tiempo que exige la pauta de transporte.
              </p>
            </div>

          </div>
        )}

      </div>

      {/* PANEL DERECHO: MAPA */}
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden', height: '600px', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border-color)', fontWeight: 600 }}>
          Visualización de Ruta
        </div>
        <div style={{ flex: 1, position: 'relative' }}>
          <MapContainer 
            center={routeData && routeData.puntosValidos[0] ? routeData.puntosValidos[0].coords : [-33.5328587, -70.7429661]} 
            zoom={routeData ? 11 : 13} 
            style={{ width: '100%', height: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            />
            
            {addresses.map((addr, index) => {
              if (!addr.coords) return null;
              return (
                <Marker key={addr.id} position={addr.coords}>
                  <Popup>
                    {index === 0 ? "Punto de Partida" : index === addresses.length - 1 ? "Destino Final" : `Cliente ${index}`} <br />
                    {addr.text}
                  </Popup>
                </Marker>
              );
            })}

            {routeLineSegments.map((segmentCoords, index) => {
              // Aplicar un pequeño offset incremental para que no se superpongan exactamente en la misma calle
              const offset = index * 0.00004;
              const offsetCoords = segmentCoords.map(([lat, lon]) => [lat + offset, lon + offset]);
              const color = SEGMENT_COLORS[index % SEGMENT_COLORS.length];
              
              return (
                <Polyline 
                  key={index} 
                  positions={offsetCoords} 
                  color={color} 
                  weight={5} 
                  opacity={0.8} 
                />
              );
            })}
          </MapContainer>
        </div>
      </div>

    </div>
  );
}
