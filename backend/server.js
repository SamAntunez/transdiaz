const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const port = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Endpoint to get data from preliquidacion table
app.get('/api/preliquidacion', async (req, res) => {
  try {
    const query = `
      SELECT 
        id, 
        fecha_plan AS fecha, 
        nombre_cliente AS cliente, 
        codigo_del_vehiculo AS patente, 
        unidades AS kilos_transportados, 
        descripcion_item AS tipo_carga, 
        estado_de_la_orden AS estado 
      FROM preliquidacion 
      WHERE unidades IS NOT NULL AND codigo_del_vehiculo IS NOT NULL
      LIMIT 100
    `;
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching data:', error);
    // Return a 500 error, but also return some mock data so the frontend doesn't break if the DB connection fails.
    res.status(500).json({ error: 'Failed to fetch data from database', details: error.message, isMock: true, data: getMockData() });
  }
});

function getMockData() {
    return [
        { id: 1, fecha: '2023-10-01', cliente: 'Abastible Planta A', monto: 150000, estado: 'Pagado', patente: 'AB-CD-12', kilos_transportados: 5000, tipo_carga: 'Granel' },
        { id: 2, fecha: '2023-10-02', cliente: 'Distribuidor Centro', monto: 85000, estado: 'Pendiente', patente: 'EF-GH-34', kilos_transportados: 2500, tipo_carga: 'Envasado' },
        { id: 3, fecha: '2023-10-03', cliente: 'Cliente Industrial', monto: 200000, estado: 'Pagado', patente: 'AB-CD-12', kilos_transportados: 6000, tipo_carga: 'Granel' },
        { id: 4, fecha: '2023-10-04', cliente: 'Abastible Sur', monto: 120000, estado: 'En Proceso', patente: 'IJ-KL-56', kilos_transportados: 4000, tipo_carga: 'Envasado' },
        { id: 5, fecha: '2023-10-05', cliente: 'Distribuidor Norte', monto: 95000, estado: 'Pendiente', patente: 'EF-GH-34', kilos_transportados: 3000, tipo_carga: 'Envasado' },
        { id: 6, fecha: '2023-10-06', cliente: 'Cliente Industrial 2', monto: 250000, estado: 'Pagado', patente: 'IJ-KL-56', kilos_transportados: 8000, tipo_carga: 'Granel' },
        { id: 7, fecha: '2023-10-07', cliente: 'Abastible Planta A', monto: 160000, estado: 'Pagado', patente: 'AB-CD-12', kilos_transportados: 5500, tipo_carga: 'Granel' },
        { id: 8, fecha: '2023-10-08', cliente: 'Distribuidor Centro', monto: 80000, estado: 'Pendiente', patente: 'EF-GH-34', kilos_transportados: 2200, tipo_carga: 'Envasado' },
    ];
}

app.listen(port, () => {
  console.log(`Backend server running on http://localhost:${port}`);
});
