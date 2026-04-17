import React, { useState, useRef, useEffect } from 'react';
import { Image as ImageIcon, Download, RotateCw, ZoomIn, Sliders, Upload, RefreshCw, Send, X, Undo, Redo, Pen, Eraser, Move } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

interface Point { x: number; y: number; }
interface Path {
  tool: 'brush' | 'eraser';
  color: string;
  size: number;
  points: Point[];
}

interface EditorState {
  rotation: number;
  scale: number;
  filters: {
    brightness: number;
    contrast: number;
    grayscale: number;
    sepia: number;
    blur: number;
  };
  paths: Path[];
}

export function ImageEditorView() {
  const { workspaces, addWorkspaceMessage, user, setCurrentView, imageToEdit, setImageToEdit, setActiveWorkspaceId, setActiveWorkspaceTab } = useAppContext();
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(1);
  const [filters, setFilters] = useState({
    brightness: 100,
    contrast: 100,
    grayscale: 0,
    sepia: 0,
    blur: 0
  });
  
  const [paths, setPaths] = useState<Path[]>([]);
  const [currentPath, setCurrentPath] = useState<Path | null>(null);
  
  const [history, setHistory] = useState<EditorState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [drawingTool, setDrawingTool] = useState<'brush' | 'eraser'>('brush');
  const [brushColor, setBrushColor] = useState('#3b82f6');
  const [brushSize, setBrushSize] = useState(5);
  
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | ''>('');
  const [selectedChannel, setSelectedChannel] = useState('project-alpha');
  const [exportMessage, setExportMessage] = useState('');
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const saveStateToHistory = (state: EditorState) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(state);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      applyState(prevState);
      setHistoryIndex(historyIndex - 1);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      applyState(nextState);
      setHistoryIndex(historyIndex + 1);
    }
  };

  const applyState = (state: EditorState) => {
    setRotation(state.rotation);
    setScale(state.scale);
    setFilters(state.filters);
    setPaths(state.paths);
  };

  const initHistory = () => {
    const initialState = {
      rotation: 0,
      scale: 1,
      filters: { brightness: 100, contrast: 100, grayscale: 0, sepia: 0, blur: 0 },
      paths: []
    };
    applyState(initialState);
    setHistory([initialState]);
    setHistoryIndex(0);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImageSrc(event.target?.result as string);
        initHistory();
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    if (imageToEdit) {
      setImageSrc(imageToEdit);
      initHistory();
      setImageToEdit(null); // Clear it so we don't reload it if we navigate away and back
    }
  }, [imageToEdit, setImageToEdit]);

  useEffect(() => {
    if (!imageSrc || !canvasRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      // Calculate bounding box for rotated image to prevent clipping
      const rad = (rotation * Math.PI) / 180;
      const sin = Math.abs(Math.sin(rad));
      const cos = Math.abs(Math.cos(rad));
      
      const newWidth = img.width * cos + img.height * sin;
      const newHeight = img.width * sin + img.height * cos;

      canvas.width = newWidth;
      canvas.height = newHeight;

      // Apply filters
      ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) grayscale(${filters.grayscale}%) sepia(${filters.sepia}%) blur(${filters.blur}px)`;

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Save context state
      ctx.save();

      // Move to center, rotate, scale, move back
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.scale(scale, scale);
      
      // Draw image centered
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      // Draw paths
      ctx.filter = 'none'; // Reset filter for drawing
      
      const drawPath = (path: Path) => {
        if (path.points.length === 0) return;
        ctx.beginPath();
        ctx.strokeStyle = path.tool === 'eraser' ? 'rgba(0,0,0,1)' : path.color;
        ctx.globalCompositeOperation = path.tool === 'eraser' ? 'destination-out' : 'source-over';
        ctx.lineWidth = path.size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        path.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      };

      paths.forEach(drawPath);
      if (currentPath) drawPath(currentPath);

      // Restore context
      ctx.restore();
    };
  }, [imageSrc, rotation, scale, filters, paths, currentPath]);

  const getCanvasCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const canvasX = x * scaleX;
    const canvasY = y * scaleY;
    
    const rad = (rotation * Math.PI) / 180;
    
    const tx = canvasX - canvas.width / 2;
    const ty = canvasY - canvas.height / 2;
    
    const rx = tx * Math.cos(-rad) - ty * Math.sin(-rad);
    const ry = tx * Math.sin(-rad) + ty * Math.cos(-rad);
    
    const ix = rx / scale;
    const iy = ry / scale;
    
    return { x: ix, y: iy };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode) return;
    e.preventDefault();
    const pos = getCanvasCoordinates(e);
    setCurrentPath({
      tool: drawingTool,
      color: brushColor,
      size: brushSize,
      points: [pos]
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode || !currentPath) return;
    e.preventDefault();
    const pos = getCanvasCoordinates(e);
    setCurrentPath(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        points: [...prev.points, pos]
      };
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode || !currentPath) return;
    e.preventDefault();
    const newPaths = [...paths, currentPath];
    setPaths(newPaths);
    setCurrentPath(null);
    saveStateToHistory({ rotation, scale, filters, paths: newPaths });
  };

  const handleSave = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = 'edited-image.png';
    link.href = dataUrl;
    link.click();
  };

  const handleFilterChange = (filterName: keyof typeof filters, value: number) => {
    setFilters(prev => ({ ...prev, [filterName]: value }));
  };

  const handleFilterCommit = (filterName: keyof typeof filters, value: number) => {
    const newFilters = { ...filters, [filterName]: value };
    saveStateToHistory({ rotation, scale, filters: newFilters, paths });
  };

  const handleExportToChat = () => {
    if (!canvasRef.current || selectedWorkspaceId === '') return;
    
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const wsId = Number(selectedWorkspaceId);
    
    addWorkspaceMessage(wsId, {
      senderId: user.id,
      text: exportMessage || 'Shared an edited image',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      imageUrl: dataUrl,
      channel: selectedChannel
    });
    
    setShowExportModal(false);
    setExportMessage('');
    setSelectedWorkspaceId('');
    setSelectedChannel('project-alpha');
    
    // Navigate to workspaces view
    setActiveWorkspaceId(wsId);
    setActiveWorkspaceTab('Chat');
    setCurrentView('workspaces');
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto relative">
      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Send size={20} className="text-blue-600" />
                Export to Workspace Chat
              </h3>
              <button 
                onClick={() => setShowExportModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Select Workspace</label>
                <select 
                  value={selectedWorkspaceId}
                  onChange={(e) => setSelectedWorkspaceId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                >
                  <option value="">-- Choose a workspace --</option>
                  {workspaces.map(ws => (
                    <option key={ws.id} value={ws.id}>{ws.name}</option>
                  ))}
                </select>
              </div>
              {selectedWorkspaceId !== '' && (
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Select Channel</label>
                  <select 
                    value={selectedChannel}
                    onChange={(e) => setSelectedChannel(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                  >
                    <option value="general"># general</option>
                    <option value="daily-updates"># daily-updates</option>
                    <option value="project-alpha"># project-alpha</option>
                    <option value="announcements"># announcements</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Message (Optional)</label>
                <textarea 
                  value={exportMessage}
                  onChange={(e) => setExportMessage(e.target.value)}
                  placeholder="Add a comment about this image..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none resize-none h-24"
                ></textarea>
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button 
                onClick={() => setShowExportModal(false)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleExportToChat}
                disabled={selectedWorkspaceId === ''}
                className="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Send size={16} />
                Send to Chat
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ImageIcon className="text-blue-600" /> Image Editor
          </h1>
          <p className="text-slate-500 text-sm">Upload, resize, rotate, and apply filters to your images.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <input 
            type="file" 
            accept="image/*" 
            className="hidden" 
            ref={fileInputRef}
            onChange={handleImageUpload}
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <Upload size={16} />
            Upload Image
          </button>
          
          {imageSrc && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 mr-2 border-r border-slate-200 pr-3">
                <button 
                  onClick={undo}
                  disabled={historyIndex <= 0}
                  className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Undo"
                >
                  <Undo size={18} />
                </button>
                <button 
                  onClick={redo}
                  disabled={historyIndex >= history.length - 1}
                  className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Redo"
                >
                  <Redo size={18} />
                </button>
              </div>
              <button 
                onClick={handleSave}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 transition-colors shadow-sm"
              >
                <Download size={16} />
                Download
              </button>
              <button 
                onClick={() => setShowExportModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 transition-colors shadow-sm"
              >
                <Send size={16} />
                Export to Chat
              </button>
            </div>
          )}
        </div>
      </div>

      {imageSrc ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Canvas Area */}
          <div className="lg:col-span-2 bg-slate-100 rounded-2xl border border-slate-200 overflow-hidden flex items-center justify-center min-h-[500px] p-4 relative">
            <div className="absolute inset-0 pattern-dots text-slate-300 opacity-50"></div>
            <canvas 
              ref={canvasRef} 
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerOut={handlePointerUp}
              className={`max-w-full max-h-full object-contain shadow-lg rounded z-10 bg-transparent ${isDrawingMode ? 'cursor-crosshair touch-none' : ''}`}
            />
          </div>

          {/* Controls Sidebar */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-8 h-fit">
            
            {/* Transform Controls */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4 uppercase tracking-wider">
                <RefreshCw size={16} className="text-blue-500" /> Transform
              </h3>
              
              <div className="space-y-5">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium flex items-center gap-1.5"><ZoomIn size={14} /> Scale</span>
                    <span className="text-slate-400 font-bold">{scale.toFixed(1)}x</span>
                  </div>
                  <input 
                    type="range" 
                    min="0.1" max="3" step="0.1" 
                    value={scale} 
                    onChange={(e) => setScale(parseFloat(e.target.value))}
                    onPointerUp={(e) => saveStateToHistory({ rotation, scale: parseFloat(e.currentTarget.value), filters, paths })}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium flex items-center gap-1.5"><RotateCw size={14} /> Rotation</span>
                    <span className="text-slate-400 font-bold">{rotation}°</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" max="360" 
                    value={rotation} 
                    onChange={(e) => setRotation(parseInt(e.target.value))}
                    onPointerUp={(e) => saveStateToHistory({ rotation: parseInt(e.currentTarget.value), scale, filters, paths })}
                    className="w-full accent-blue-600"
                  />
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => {
                      const newRotation = (rotation - 90 + 360) % 360;
                      setRotation(newRotation);
                      saveStateToHistory({ rotation: newRotation, scale, filters, paths });
                    }} className="flex-1 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">-90°</button>
                    <button onClick={() => {
                      setRotation(0);
                      saveStateToHistory({ rotation: 0, scale, filters, paths });
                    }} className="flex-1 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">Reset</button>
                    <button onClick={() => {
                      const newRotation = (rotation + 90) % 360;
                      setRotation(newRotation);
                      saveStateToHistory({ rotation: newRotation, scale, filters, paths });
                    }} className="flex-1 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">+90°</button>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Filter Controls */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4 uppercase tracking-wider">
                <Sliders size={16} className="text-blue-500" /> Filters
              </h3>
              
              <div className="space-y-5">
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium">Brightness</span>
                    <span className="text-slate-400 font-bold">{filters.brightness}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" 
                    value={filters.brightness} 
                    onChange={(e) => handleFilterChange('brightness', parseInt(e.target.value))}
                    onPointerUp={(e) => handleFilterCommit('brightness', parseInt(e.currentTarget.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium">Contrast</span>
                    <span className="text-slate-400 font-bold">{filters.contrast}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" 
                    value={filters.contrast} 
                    onChange={(e) => handleFilterChange('contrast', parseInt(e.target.value))}
                    onPointerUp={(e) => handleFilterCommit('contrast', parseInt(e.currentTarget.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium">Grayscale</span>
                    <span className="text-slate-400 font-bold">{filters.grayscale}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" 
                    value={filters.grayscale} 
                    onChange={(e) => handleFilterChange('grayscale', parseInt(e.target.value))}
                    onPointerUp={(e) => handleFilterCommit('grayscale', parseInt(e.currentTarget.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium">Sepia</span>
                    <span className="text-slate-400 font-bold">{filters.sepia}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" 
                    value={filters.sepia} 
                    onChange={(e) => handleFilterChange('sepia', parseInt(e.target.value))}
                    onPointerUp={(e) => handleFilterCommit('sepia', parseInt(e.currentTarget.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-600 font-medium">Blur</span>
                    <span className="text-slate-400 font-bold">{filters.blur}px</span>
                  </div>
                  <input 
                    type="range" min="0" max="20" step="0.5"
                    value={filters.blur} 
                    onChange={(e) => handleFilterChange('blur', parseFloat(e.target.value))}
                    onPointerUp={(e) => handleFilterCommit('blur', parseFloat(e.currentTarget.value))}
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>
            </div>

            <div className="h-px bg-slate-100 w-full"></div>

            {/* Drawing Controls */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4 uppercase tracking-wider">
                <Pen size={16} className="text-blue-500" /> Drawing
              </h3>
              
              <div className="space-y-4">
                <div className="flex gap-2">
                  <button 
                    onClick={() => { setIsDrawingMode(true); setDrawingTool('brush'); }}
                    className={`flex-1 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${isDrawingMode && drawingTool === 'brush' ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'}`}
                  >
                    <Pen size={16} /> Brush
                  </button>
                  <button 
                    onClick={() => { setIsDrawingMode(true); setDrawingTool('eraser'); }}
                    className={`flex-1 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${isDrawingMode && drawingTool === 'eraser' ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'}`}
                  >
                    <Eraser size={16} /> Eraser
                  </button>
                  <button 
                    onClick={() => setIsDrawingMode(false)}
                    className={`flex-1 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${!isDrawingMode ? 'bg-blue-100 text-blue-700 border border-blue-200' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'}`}
                  >
                    <Move size={16} /> Move
                  </button>
                </div>

                {isDrawingMode && (
                  <>
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-slate-600 font-medium">Size</span>
                        <span className="text-slate-400 font-bold">{brushSize}px</span>
                      </div>
                      <input 
                        type="range" min="1" max="50" 
                        value={brushSize} 
                        onChange={(e) => setBrushSize(parseInt(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </div>
                    
                    {drawingTool === 'brush' && (
                      <div>
                        <div className="flex justify-between text-sm mb-2">
                          <span className="text-slate-600 font-medium">Color</span>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          {['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#000000', '#ffffff'].map(c => (
                            <button 
                              key={c}
                              onClick={() => setBrushColor(c)}
                              className={`w-8 h-8 rounded-full border-2 ${brushColor === c ? 'border-blue-500 scale-110' : 'border-transparent hover:scale-110'} transition-transform shadow-sm`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 border-dashed p-12 text-center flex flex-col items-center justify-center min-h-[400px]">
          <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-4">
            <ImageIcon size={32} />
          </div>
          <h3 className="text-lg font-bold text-slate-800 mb-2">No Image Selected</h3>
          <p className="text-slate-500 max-w-md mb-6">Upload an image from your computer to start editing. You can resize, rotate, and apply various filters.</p>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="px-6 py-3 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700 transition-colors shadow-sm"
          >
            Select Image
          </button>
        </div>
      )}
    </div>
  );
}
