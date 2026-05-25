import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { UploadCloud, FileType, CheckCircle } from 'lucide-react';

export default function ExcelUploader({ onDataLoaded }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState(null);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setFileName(file.name);
    setLoading(true);
    setError(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        // Recorremos todas las hojas y combinamos los datos
        let data = [];
        wb.SheetNames.forEach(sheetName => {
          const ws = wb.Sheets[sheetName];
          const sheetData = XLSX.utils.sheet_to_json(ws, { defval: '' });
          data = data.concat(sheetData);
        });
        
        // Limpiar/Normalizar los datos leídos
        const normalizedData = data.map(row => {
          // Normalizar llaves para hacer más fácil su uso (quitar acentos, minusculas, espacios por guiones bajos)
          const newRow = {};
          for (let key in row) {
            const normalizedKey = key.toLowerCase()
                                      .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // quita acentos
                                      .trim()
                                      .replace(/\s+/g, '_');
            newRow[normalizedKey] = row[key];
          }
          return newRow;
        });

        onDataLoaded(normalizedData);
      } catch (err) {
        console.error("Error parsing excel:", err);
        setError("Error al procesar el archivo. Asegúrate de que sea un Excel válido.");
      } finally {
        setLoading(false);
      }
    };

    reader.onerror = () => {
      setError("Error al leer el archivo.");
      setLoading(false);
    };

    reader.readAsBinaryString(file);
  };

  return (
    <div className="glass-card" style={{ textAlign: 'center', padding: '40px 20px', border: '2px dashed var(--border-color)', marginBottom: '24px' }}>
      {fileName ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <CheckCircle size={48} color="#10b981" />
          <h3 style={{ margin: 0 }}>Archivo Cargado</h3>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>{fileName}</p>
          <button 
            onClick={() => { setFileName(null); onDataLoaded([]); }}
            style={{ marginTop: '12px', padding: '8px 16px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '6px', cursor: 'pointer' }}
          >
            Cargar otro archivo
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'rgba(255,255,255,0.05)', padding: '16px', borderRadius: '50%' }}>
            <UploadCloud size={48} color="var(--text-main)" />
          </div>
          <div>
            <h3 style={{ margin: '0 0 8px 0' }}>Carga tu base de datos</h3>
            <p style={{ color: 'var(--text-muted)', margin: 0, maxWidth: '400px' }}>
              Sube el archivo Excel. El sistema analizará <strong>todas las hojas</strong> buscando las columnas de despachos, litros y motivos.
            </p>
          </div>
          <div style={{ position: 'relative', marginTop: '8px' }}>
            <input 
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileUpload}
              style={{ opacity: 0, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', cursor: 'pointer' }}
            />
            <button style={{ 
              background: 'var(--brand-color)', 
              color: '#ffffff', 
              border: 'none', 
              padding: '12px 24px', 
              borderRadius: '8px', 
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer'
            }}>
              <FileType size={20} />
              Seleccionar Archivo Excel
            </button>
          </div>
          {loading && <p style={{ color: '#3b82f6', marginTop: '12px' }}>Procesando archivo...</p>}
          {error && <p style={{ color: '#ef4444', marginTop: '12px' }}>{error}</p>}
        </div>
      )}
    </div>
  );
}
