import React from 'react';
import { Folder, Home, Search, Upload, User, HardDrive } from 'lucide-react';

export default function Sidebar({ activePath = 'myDrive', onNavigate }) {
  const navItems = [
    { id: 'myDrive', icon: Home, label: 'Il mio Drive' },
    { id: 'shared', icon: User, label: 'Condivisi' },
    { id: 'search', icon: Search, label: 'Ricerca' },
    { id: 'uploads', icon: Upload, label: 'Upload recenti' },
    { id: 'trash', icon: Folder, label: 'Cestino' }
  ];

  return (
    <aside className="h-full w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center gap-2 px-2 py-1 bg-blue-50 text-blue-700 rounded-lg">
          <HardDrive className="w-5 h-5" />
          <span className="font-semibold text-sm">OpenDrive</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        <ul className="space-y-1 px-2">
          {navItems.map(item => (
            <li key={item.id}>
              <button
                onClick={() => onNavigate && onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activePath === item.id ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'}`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="p-4 border-t border-gray-200">
        <div className="bg-white rounded-lg p-3 border border-gray-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Spazio di archiviazione</span>
            <span className="text-xs text-gray-500">2.3 GB / 10 GB</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full" style={{ width: '23%' }}></div>
          </div>
        </div>
      </div>
    </aside>
  );
}