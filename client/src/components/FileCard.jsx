import React from 'react';
import { Folder, FileText, Image, File as FileIcon, Video, Music, Archive } from 'lucide-react';

export default function FileCard({ file, size = 'normal', onClick, onContextMenu }) {
  const getFileIcon = () => {
    if (file.isFolder) {
      return <Folder className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-blue-600`} />;
    }

    const mime = file.mimeType || '';
    if (mime.startsWith('image/')) return <Image className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-green-600`} />;
    if (mime.startsWith('video/')) return <Video className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-purple-600`} />;
    if (mime.startsWith('audio/')) return <Music className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-yellow-600`} />;
    if (mime.includes('zip') || mime.includes('rar') || mime.includes('tar') || mime.includes('archive')) return <Archive className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-orange-600`} />;
    if (mime.includes('pdf')) return <FileText className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-red-600`} />;
    return <FileIcon className={`${size === 'small' ? 'w-5 h-5' : 'w-8 h-8'} text-gray-600`} />;
  };

  const handleClick = (e) => {
    e.stopPropagation();
    onClick && onClick();
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    onContextMenu && onContextMenu(e, file);
  };

  return (
    <div
      className="group relative bg-white rounded-lg border border-gray-200 p-3 hover:bg-gray-50 transition-colors cursor-pointer"
      onClick={handleClick}
      onContextMenu={handleContextMenu}
    >
      <div className="flex flex-col items-center text-center space-y-2">
        {getFileIcon()}
        <div className="w-full">
          <p className="text-sm font-medium text-gray-900 truncate" title={file.name}>{file.name}</p>
          <p className="text-xs text-gray-500 mt-1">
            {file.isFolder ? 'Cartella' : new Date(file.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button className="p-1 bg-white rounded shadow hover:bg-gray-100">⋮</button>
      </div>
    </div>
  );
}