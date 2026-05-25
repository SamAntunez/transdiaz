import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, Clock, Truck, Plus, Trash2 } from 'lucide-react';
import L from 'leaflet';

// Fix para los iconos de leaflet en react
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

export default function RouteSimulator() {
  const [addresses, setAddresses] = useState([{ id: 1, text: '', coords: null }, { id: 2, text: '', coords: null }]);
  const [loading, setLoading] = useState(false);
  const [routeData, setRouteData] = useState(null);
  const [routeLine, setRouteLine] = useState([]);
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
    setRouteLine([]);

    try {
      // 1. Geocodificar todas las direcciones
      const coordsPromises = addresses.map(async (addr) => {
        if (!addr.text.trim()) return null;
        const coords = await geocodeAddress(addr.text);
        return { ...addr, coords };
      });

      let geocoded = await Promise.all(coordsPromises);
      
      // Filtrar las que no se encontraron
      const validPoints = geocoded.filter(g => g && g.coords);
      
      if (validPoints.length < 2) {
        setError('No se pudieron encontrar suficientes direcciones. Sé más específico (ej. "Avenida Providencia 1234, Santiago").');
        setLoading(false);
        return;
      }

      // Actualizamos estado con coordenadas
      setAddresses(addresses.map(a => {
        const found = validPoints.find(v => v.id === a.id);
        return found ? found : a;
      }));

      // 2. Calcular ruta con OSRM (Open Source Routing Machine) - Gratis
      // Formato: lon,lat;lon,lat...
      const coordinatesString = validPoints.map(p => `${p.coords[1]},${p.coords[0]}`).join(';');
      
      const osrmRes = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinatesString}?overview=full&geometries=geojson`);
      const osrmData = await osrmRes.json();

      if (osrmData.code !== 'Ok') {
        throw new Error('Error al calcular ruta con OSRM');
      }

      const route = osrmData.routes[0];
      const distanceKm = route.distance / 1000;
      
      // Dibujar linea
      const lineCoords = route.geometry.coordinates.map(coord => [coord[1], coord[0]]); // Leaflet usa [lat, lon]
      setRouteLine(lineCoords);

      // 3. Cálculos requeridos por Carito
      // Límite de velocidad camión: 80 km/h máximo, pero en ciudad es menor. 
      // OSRM ya da una estimación, pero aplicaremos la regla del cliente:
      // Tiempo Conducción = (Distancia / 80) horas, convertido a minutos. Pero para ser realistas en ciudad, dejaremos un promedio o usaremos el de OSRM limitando.
      // Usemos la fórmula de Carito: (Distancia / 80kmh) + (Clientes * 30 min)
      
      const numClientes = validPoints.length - 2; // Descontamos origen y destino final
      const stopsToCount = Math.max(0, numClientes); // Solo clientes intermedios
      
      const tiempoConduccionHoras = distanceKm / 80;
      const tiempoConduccionMinutos = tiempoConduccionHoras * 60;
      
      const tiempoServicioMinutos = stopsToCount * 30; // 30 min echando gas por cliente
      
      const tiempoTotalMinutos = tiempoConduccionMinutos + tiempoServicioMinutos;

      setRouteData({
        distancia: distanceKm.toFixed(2),
        tiempoConduccion: Math.round(tiempoConduccionMinutos),
        tiempoServicio: tiempoServicioMinutos,
        tiempoTotal: Math.round(tiempoTotalMinutos),
        puntosValidos: validPoints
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
              <p><strong>Desglose:</strong></p>
              <ul style={{ paddingLeft: '20px', margin: '8px 0' }}>
                <li>Tiempo en conducción (estimado a 80km/h): {Math.floor(routeData.tiempoConduccion / 60)}h {routeData.tiempoConduccion % 60}m</li>
                <li>Tiempo de servicio ({routeData.puntosValidos.length - 2} clientes x 30m): {Math.floor(routeData.tiempoServicio / 60)}h {routeData.tiempoServicio % 60}m</li>
              </ul>
            </div>
            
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
            center={routeData && routeData.puntosValidos[0] ? routeData.puntosValidos[0].coords : [-33.4489, -70.6693]} 
            zoom={11} 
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

            {routeLine.length > 0 && (
              <Polyline positions={routeLine} color="#3b82f6" weight={4} opacity={0.7} />
            )}
          </MapContainer>
        </div>
      </div>

    </div>
  );
}
