import React from 'react';
import { Grid, List } from 'lucide-react';
import FileCard from './FileCard';

export default function FileGrid({ files, viewMode = 'grid', onFileClick, onContextMenu }) {
  if (viewMode === 'list') {
    return (
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-4 py-3 bg-gray-50 border-b border-gray-200 text-sm font-medium text-gray-700">
          <div className="col-span-6">Nome</div>
          <div className="col-span-2">Data ultima modifica</div>
          <div className="col-span-2">Dimensione</div>
          <div className="col-span-2"></div>
        </div>
        <div className="divide-y divide-gray-200">
          {files.map(item => (
            <div key={item.id} className="grid grid-cols-12 gap-4 px-4 py-3 hover:bg-gray-50 items-center">
              <div className="col-span-6 flex items-center gap-3">
                <FileCard file={item} size="small" onClick={() => onFileClick && onFileClick(item)} onContextMenu={e => onContextMenu && onContextMenu(e, item)} />
                <span className="text-sm text-gray-900 truncate">{item.name}</span>
              {item.isFolder && (
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">Cartella</span>
              )}
              </div>
              <div className="col-span-2 text-sm text-gray-500">
                {new Date(item.updatedAt).toLocaleDateString()}
              </div>
              <div className="col-span-2 text-sm text-gray-500">
                {item.isFolder ? '—' : formatFileSize(item.size || 0)}
              </div>
              <div className="col-span-2 flex justify-end">
                <button className="p-1 hover:bg-gray-200 rounded" onClick={e => onContextMenu && onContextMenu(e, item)}>⋮</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
      {files.map(item => (
        <FileCard
          key={item.id}
          file={item}
          onClick={() => onFileClick && onFileClick(item)}
          onContextMenu={e => onContextMenu && onContextMenu(e, item)}
        />
      ))}
    </div>
  );
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}