import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Grid, List, Upload, Folder } from 'lucide-react';
import Sidebar from './components/Sidebar';
import FileGrid from './components/FileGrid';

export default function App() {
  const [currentPath, setCurrentPath] = useState('myDrive');
  const [viewMode, setViewMode] = useState('grid');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    fetchFiles();
  }, [currentPath]);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const parentId = currentPath === 'myDrive' ? null : currentPath;
      const res = await fetch(`/api/files?parentId=${encodeURIComponent(parentId || '')}`);
      const data = await res.json();
      setFiles(data);
    } catch (err) {
      console.error('Error fetching files:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileClick = (file) => {
    if (file.isFolder) {
      setCurrentPath(file.id);
    } else {
      window.open(`/api/files/${file.id}/download`, '_blank');
    }
  };

  const handleCreateFolder = async () => {
    const name = prompt('Inserisci il nome della nuova cartella:');
    if (!name) return;
    await fetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, parentId: currentPath === 'myDrive' ? null : currentPath })
    });
    fetchFiles();
  };

  const handleUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('parentId', currentPath === 'myDrive' ? '' : currentPath);

    await fetch('/api/files/upload', {
      method: 'POST',
      body: formData
    });
    fetchFiles();
  };

  return (
    <div className="h-screen flex overflow-hidden bg-white">
      <Sidebar activePath={currentPath} onNavigate={setCurrentPath} />

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              {currentPath !== 'myDrive' && (
                <button onClick={() => setCurrentPath('myDrive')} className="text-blue-600 hover:text-blue-800">← Indietro</button>
              )}
              <h1 className="text-xl font-semibold text-gray-900">
                {currentPath === 'myDrive' ? 'Il mio Drive' : `Cartella ID: ${currentPath}`}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded ${viewMode === 'grid' ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                <Grid className="w-5 h-5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded ${viewMode === 'list' ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:bg-gray-100'}`}
              >
                <List className="w-5 h-5" />
              </button>

              <div className="relative">
                <input
                  type="file"
                  onChange={handleUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  id="upload-input"
                />
                <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2">
                  <Upload className="w-4 h-4" /> Carica
                </button>
              </div>

              <button onClick={handleCreateFolder} className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700">
                + Nuova cartella
              </button>
            </div>
          </div>

          <div className="text-sm text-gray-500">
            {files.length} elementi • {files.filter(f => f.isFolder).length} cartelle
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : files.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <Folder className="w-12 h-12 mb-2" />
              <p>Questa cartella è vuota</p>
              <p className="text-sm">Carica un file o crea una cartella</p>
            </div>
          ) : (
            <FileGrid files={files} viewMode={viewMode} onFileClick={handleFileClick} />
          )}
        </div>
      </main>
    </div>
  );
}