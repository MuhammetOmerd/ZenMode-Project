import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Download, Play, BrainCircuit, AlertTriangle, ArrowRight, MoreHorizontal, ZoomIn, ZoomOut, Maximize, Activity, X, Users, ListTodo, Lightbulb, Loader2, CheckCircle2, Clock, Zap, Sparkles, Plus, Trash2, MousePointer, Pen, StickyNote, Link2, GripVertical, Save, Edit3 } from 'lucide-react';
import { useMultiApi } from '../hooks/useApi';
import { workflowApi, dashboardApi, tasksApi, type WorkflowNode, type WorkflowDependency } from '../lib/api';
import { useCanvas } from '../hooks/useCanvas';

type TabId = 'dependency-map' | 'gantt' | 'bottleneck-list' | 'ai-insights';

export default function WorkflowIntelligence() {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dependency-map');
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationResult, setSimulationResult] = useState<string | null>(null);
  const canvas = useCanvas();

  // Interactive states
  const [localNodes, setLocalNodes] = useState<WorkflowNode[]>([]);
  const [localDeps, setLocalDeps] = useState<WorkflowDependency[]>([]);
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', team: '', progress: 0, status: '', note: '' });
  const [arrowMode, setArrowMode] = useState(false);
  const [arrowSource, setArrowSource] = useState<string | null>(null);
  const [arrowMouse, setArrowMouse] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId?: string; depId?: number } | null>(null);
  const [showNewNodeDialog, setShowNewNodeDialog] = useState(false);
  const [newNodePos, setNewNodePos] = useState({ x: 200, y: 200 });
  const [newNodeForm, setNewNodeForm] = useState({ name: '', team: '', phase: 1 });
  const transformRef = useRef<HTMLDivElement>(null);

  const { data, loading, error } = useMultiApi({
    nodes: workflowApi.getNodes,
    dependencies: workflowApi.getDependencies,
    bottlenecks: workflowApi.getBottlenecks,
    stats: workflowApi.getStats,
    velocity: workflowApi.getVelocity,
    aiInsights: workflowApi.getAiInsights,
    aiSuggestions: workflowApi.getAiSuggestions,
    summary: dashboardApi.getSummary,
    tasks: tasksApi.getAll,
  });

  const nodes = data.nodes || [];
  const dependencies = data.dependencies || [];
  const bottlenecks = data.bottlenecks || [];
  const stats = data.stats || [];
  const velocity = data.velocity || [];
  const aiInsights = data.aiInsights || [];
  const aiSuggestions = data.aiSuggestions || [];
  const allTasks = data.tasks || [];
  const mainInsight = aiInsights[0];

  // Sync local nodes/deps from server data (must be before early returns)
  useEffect(() => { if (nodes.length) setLocalNodes(nodes); }, [JSON.stringify(nodes)]);
  useEffect(() => { if (dependencies.length) setLocalDeps(dependencies); }, [JSON.stringify(dependencies)]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-zinc-400" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle size={32} className="text-red-400 mx-auto mb-2" />
          <p className="text-zinc-500 text-sm">Veriler yüklenirken hata oluştu</p>
          <p className="text-zinc-400 text-xs mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const NODE_W = 220, NODE_H = 120;

  // Port positions for a node (top, right, bottom, left)
  const getPorts = (n: WorkflowNode) => ({
    top: { x: n.position_x + NODE_W / 2, y: n.position_y },
    right: { x: n.position_x + NODE_W, y: n.position_y + NODE_H / 2 },
    bottom: { x: n.position_x + NODE_W / 2, y: n.position_y + NODE_H },
    left: { x: n.position_x, y: n.position_y + NODE_H / 2 },
  });

  // Find the closest port pair between two nodes
  const bestPorts = (from: WorkflowNode, to: WorkflowNode) => {
    const fp = getPorts(from), tp = getPorts(to);
    const sides = ['top', 'right', 'bottom', 'left'] as const;
    let best = { from: fp.right, to: tp.left, fromSide: 'right' as string, toSide: 'left' as string, dist: Infinity };
    for (const fs of sides) {
      for (const ts of sides) {
        const d = Math.hypot(fp[fs].x - tp[ts].x, fp[fs].y - tp[ts].y);
        if (d < best.dist) best = { from: fp[fs], to: tp[ts], fromSide: fs, toSide: ts, dist: d };
      }
    }
    return best;
  };

  // Smart SVG path with control points that follow port direction
  const computePath = (from: WorkflowNode, to: WorkflowNode) => {
    const b = bestPorts(from, to);
    const OFFSET = 50;
    const dirOffset: Record<string, { x: number; y: number }> = {
      top: { x: 0, y: -OFFSET }, right: { x: OFFSET, y: 0 },
      bottom: { x: 0, y: OFFSET }, left: { x: -OFFSET, y: 0 },
    };
    const c1 = { x: b.from.x + dirOffset[b.fromSide].x, y: b.from.y + dirOffset[b.fromSide].y };
    const c2 = { x: b.to.x + dirOffset[b.toSide].x, y: b.to.y + dirOffset[b.toSide].y };
    return `M ${b.from.x} ${b.from.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.to.x} ${b.to.y}`;
  };

  // Drag handlers
  const handleNodePointerDown = (e: React.PointerEvent, nodeId: string) => {
    if (arrowMode) { handleArrowClick(nodeId); return; }
    if (e.button !== 0) return;
    e.stopPropagation();
    const node = localNodes.find(n => n.id === nodeId);
    if (!node) return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left) / canvas.zoom;
    const my = (e.clientY - rect.top) / canvas.zoom;
    setDragOffset({ x: mx - node.position_x, y: my - node.position_y });
    setDragNodeId(nodeId);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (arrowMode && arrowSource) {
      const rect = transformRef.current?.getBoundingClientRect();
      if (rect) setArrowMouse({ x: (e.clientX - rect.left) / canvas.zoom, y: (e.clientY - rect.top) / canvas.zoom });
    }
    if (!dragNodeId) return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = (e.clientX - rect.left) / canvas.zoom;
    const my = (e.clientY - rect.top) / canvas.zoom;
    const nx = Math.max(0, mx - dragOffset.x);
    const ny = Math.max(0, my - dragOffset.y);
    setLocalNodes(prev => prev.map(n => n.id === dragNodeId ? { ...n, position_x: nx, position_y: ny } : n));
  };

  const handleCanvasPointerUp = () => {
    if (dragNodeId) {
      const node = localNodes.find(n => n.id === dragNodeId);
      if (node) workflowApi.updateNode(dragNodeId, { position_x: Math.round(node.position_x), position_y: Math.round(node.position_y) }).catch(console.error);
      setDragNodeId(null);
    }
  };

  // Arrow drawing
  const handleArrowClick = async (nodeId: string) => {
    if (!arrowSource) { setArrowSource(nodeId); return; }
    if (arrowSource === nodeId) { setArrowSource(null); return; }
    try {
      const from = localNodes.find(n => n.id === arrowSource);
      const to = localNodes.find(n => n.id === nodeId);
      if (from && to) {
        const pathData = computePath(from, to);
        const dep = await workflowApi.createDependency({ from_node_id: arrowSource, to_node_id: nodeId, stroke_color: '#3b82f6', path_data: pathData });
        setLocalDeps(prev => [...prev, dep]);
      }
    } catch (err) { console.error('Bağımlılık oluşturulamadı:', err); }
    setArrowSource(null);
  };

  // Inline editing
  const startEditing = (node: WorkflowNode) => {
    setEditingNodeId(node.id);
    setEditForm({ name: node.name, team: node.team || '', progress: node.progress, status: node.status, note: (node as any).note || '' });
  };

  const saveEditing = async () => {
    if (!editingNodeId) return;
    try {
      const updated = await workflowApi.updateNode(editingNodeId, editForm as any);
      setLocalNodes(prev => prev.map(n => n.id === editingNodeId ? { ...n, ...updated } : n));
    } catch (err) { console.error(err); }
    setEditingNodeId(null);
  };

  // Create new node
  const createNode = async () => {
    const id = 'node-' + Date.now();
    try {
      const node = await workflowApi.createNode({ id, name: newNodeForm.name || 'Yeni Node', phase: newNodeForm.phase, phase_label: `Faz ${newNodeForm.phase}`, team: newNodeForm.team || 'Atanmamış', position_x: Math.round(newNodePos.x), position_y: Math.round(newNodePos.y), status: 'pending', progress: 0 });
      setLocalNodes(prev => [...prev, node]);
    } catch (err) { console.error(err); }
    setShowNewNodeDialog(false);
    setNewNodeForm({ name: '', team: '', phase: 1 });
  };

  // Delete node or dependency
  const deleteNode = async (nodeId: string) => {
    try {
      await workflowApi.deleteNode(nodeId);
      setLocalNodes(prev => prev.filter(n => n.id !== nodeId));
      setLocalDeps(prev => prev.filter(d => d.from_node_id !== nodeId && d.to_node_id !== nodeId));
    } catch (err) { console.error(err); }
    setContextMenu(null);
  };

  const deleteDep = async (depId: number) => {
    try {
      await workflowApi.deleteDependency(depId);
      setLocalDeps(prev => prev.filter(d => d.id !== depId));
    } catch (err) { console.error(err); }
    setContextMenu(null);
  };

  // Context menu
  const handleNodeContextMenu = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault(); e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId });
  };

  const handleDepClick = (e: React.MouseEvent, depId: number) => {
    e.preventDefault(); e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, depId });
  };

  // Double-click on canvas to add new node
  const handleCanvasDblClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).dataset.canvasBg !== 'true') return;
    const rect = transformRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / canvas.zoom;
    const y = (e.clientY - rect.top) / canvas.zoom;
    setNewNodePos({ x, y });
    setShowNewNodeDialog(true);
  };

  const getNodeBorderColor = (status: string) => {
    switch (status) {
      case 'completed': return 'border-emerald-500';
      case 'in-progress': return 'border-blue-500';
      case 'blocked': return 'border-red-500';
      default: return 'border-zinc-200';
    }
  };

  const getNodeBarColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-500';
      case 'in-progress': return 'bg-blue-500';
      case 'blocked': return 'bg-red-500';
      default: return 'bg-zinc-300';
    }
  };

  const getPhaseTextColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-emerald-600';
      case 'in-progress': return 'text-blue-600';
      case 'blocked': return 'text-red-600';
      default: return 'text-zinc-400';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'completed': return 'Tamamlandı';
      case 'in-progress': return 'Devam Ediyor';
      case 'blocked': return 'Engellendi';
      default: return 'Bekliyor';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'in-progress': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'blocked': return 'bg-red-50 text-red-700 border-red-200';
      default: return 'bg-zinc-50 text-zinc-600 border-zinc-200';
    }
  };

  const runSimulation = () => {
    setSimulationRunning(true);
    setSimulationResult(null);
    setTimeout(() => {
      const blocked = nodes.filter(n => n.status === 'blocked').length;
      const avgProgress = Math.round(nodes.reduce((s, n) => s + n.progress, 0) / nodes.length);
      setSimulationResult(
        `Simülasyon tamamlandı: ${blocked} engelli node, ortalama ilerleme %${avgProgress}. ` +
        `Proje tahmini tamamlanma: ${blocked > 0 ? '~3 hafta gecikme riski' : 'Hedef içinde'}.`
      );
      setSimulationRunning(false);
    }, 2000);
  };

  const TABS: { id: TabId; label: string; badge?: string }[] = [
    { id: 'dependency-map', label: 'Bağımlılık Haritası' },
    { id: 'gantt', label: 'Gantt Görünümü' },
    { id: 'bottleneck-list', label: 'Darboğaz Listesi' },
    { id: 'ai-insights', label: 'YZ İçgörüleri', badge: 'Yeni' },
  ];

  // ─────────────────────────────────────────────────
  // Tab Content Renderers
  // ─────────────────────────────────────────────────

  const renderDependencyMap = () => (
    <div
      ref={canvas.containerRef}
      className="flex-1 relative bg-[#FBFBFD] overflow-hidden select-none"
      style={{ cursor: arrowMode ? 'crosshair' : dragNodeId ? 'grabbing' : 'grab' }}
      {...canvas.handlers}
      onPointerMove={(e) => { canvas.handlers.onPointerMove(e); handleCanvasPointerMove(e); }}
      onPointerUp={(e) => { canvas.handlers.onPointerUp(e); handleCanvasPointerUp(); }}
      onContextMenu={e => e.preventDefault()}
      onDoubleClick={handleCanvasDblClick}
      onClick={() => setContextMenu(null)}
    >
      {/* Background Grid — draw.io style */}
      <div
        className="absolute pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(0,0,0,0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0,0,0,0.04) 1px, transparent 1px)
          `,
          backgroundSize: `${20 * canvas.zoom}px ${20 * canvas.zoom}px`,
          backgroundPosition: `${canvas.panX % (20 * canvas.zoom)}px ${canvas.panY % (20 * canvas.zoom)}px`,
          inset: 0,
        }}
      />

      {/* Pan target */}
      <div data-canvas-bg="true" className="absolute inset-0" style={{ zIndex: 0 }} />

      {/* Toolbar */}
      <div className="absolute top-4 left-4 flex items-center gap-0.5 z-20 bg-white/95 backdrop-blur-md border border-zinc-200/80 rounded-xl shadow-lg p-1.5">
        <button
          onClick={() => { setArrowMode(false); setArrowSource(null); }}
          className={`flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-semibold transition-all ${!arrowMode ? 'bg-zinc-900 text-white shadow-sm' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700'}`}
          title="Seç & Taşı"
        >
          <MousePointer size={13} />
          Seç
        </button>
        <button
          onClick={() => setArrowMode(!arrowMode)}
          className={`flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-semibold transition-all ${arrowMode ? 'bg-blue-600 text-white shadow-sm' : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700'}`}
          title="Bağlantı Çiz"
        >
          <Link2 size={13} />
          Bağla
        </button>
        <div className="w-px h-6 bg-zinc-200 mx-1" />
        <button
          onClick={() => { setNewNodePos({ x: (-canvas.panX + 400) / canvas.zoom, y: (-canvas.panY + 300) / canvas.zoom }); setShowNewNodeDialog(true); }}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-semibold text-zinc-500 hover:bg-emerald-50 hover:text-emerald-600 transition-all"
          title="Yeni Node Ekle"
        >
          <Plus size={13} />
          Ekle
        </button>
        <div className="w-px h-6 bg-zinc-200 mx-1" />
        <button
          onClick={canvas.resetView}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-semibold text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700 transition-all"
          title="Sığdır"
        >
          <Maximize size={13} />
        </button>
      </div>

      {/* Arrow mode indicator */}
      {arrowMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-blue-600 text-white text-[11px] font-semibold px-4 py-2 rounded-xl shadow-lg flex items-center gap-2.5 backdrop-blur-md">
          <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
          {arrowSource ? 'Hedef node\'un portuna tıklayın' : 'Kaynak node\'un portuna tıklayın'}
          <button onClick={() => { setArrowMode(false); setArrowSource(null); }} className="ml-1 hover:bg-blue-700 rounded-lg p-1 transition-colors"><X size={12} /></button>
        </div>
      )}

      {/* Transform container */}
      <div
        ref={transformRef}
        className="absolute origin-top-left pointer-events-none"
        style={{
          transform: `translate(${canvas.panX}px, ${canvas.panY}px) scale(${canvas.zoom})`,
          width: '2000px',
          height: '1200px',
        }}
      >
        {/* SVG dependency lines */}
        <svg className="absolute inset-0 w-full h-full" style={{ zIndex: 5 }}>
          <defs>
            <marker id="arrowhead" markerWidth="12" markerHeight="8" refX="11" refY="4" orient="auto">
              <path d="M 0 0 L 12 4 L 0 8 Z" fill="#3b82f6" />
            </marker>
            <marker id="arrowhead-red" markerWidth="12" markerHeight="8" refX="11" refY="4" orient="auto">
              <path d="M 0 0 L 12 4 L 0 8 Z" fill="#ef4444" />
            </marker>
          </defs>
          {localDeps.map(dep => {
            const from = localNodes.find(n => n.id === dep.from_node_id);
            const to = localNodes.find(n => n.id === dep.to_node_id);
            if (!from || !to) return null;
            const pathD = computePath(from, to);
            return (
              <path
                key={dep.id}
                d={pathD}
                fill="none"
                stroke={dep.stroke_color || '#3b82f6'}
                strokeWidth="2.5"
                strokeDasharray={dep.is_dashed ? '6 4' : undefined}
                markerEnd={dep.stroke_color === '#ef4444' ? 'url(#arrowhead-red)' : 'url(#arrowhead)'}
                className="pointer-events-auto cursor-pointer hover:stroke-[4] transition-all"
                onClick={(e) => handleDepClick(e, dep.id)}
                style={{ pointerEvents: 'stroke' }}
              />
            );
          })}
          {/* Temp arrow while drawing */}
          {arrowMode && arrowSource && (() => {
            const src = localNodes.find(n => n.id === arrowSource);
            if (!src) return null;
            const ports = getPorts(src);
            const sx = ports.right.x, sy = ports.right.y;
            return <line x1={sx} y1={sy} x2={arrowMouse.x} y2={arrowMouse.y} stroke="#3b82f6" strokeWidth="2" strokeDasharray="6 4" markerEnd="url(#arrowhead)" />;
          })()}
        </svg>

        {/* Nodes */}
        {localNodes.map(node => {
          const isBlocked = node.status === 'blocked';
          const isInProgress = node.status === 'in-progress';
          const isPending = node.status === 'pending';
          const isEditing = editingNodeId === node.id;
          const isArrowSrc = arrowSource === node.id;
          return (
            <div
              key={node.id}
              onPointerDown={(e) => handleNodePointerDown(e, node.id)}
              onDoubleClick={(e) => { e.stopPropagation(); startEditing(node); }}
              onContextMenu={(e) => handleNodeContextMenu(e, node.id)}
              className={`absolute group bg-white border-2 ${getNodeBorderColor(node.status)} rounded-2xl shadow-sm pointer-events-auto
                ${isBlocked ? 'ring-4 ring-red-500/10' : ''}
                ${isInProgress ? 'ring-4 ring-blue-500/10' : ''}
                ${isPending ? 'opacity-70' : ''}
                ${isArrowSrc ? 'ring-4 ring-blue-500/30 border-blue-500' : ''}
                ${dragNodeId === node.id ? 'shadow-2xl scale-[1.03] z-50' : 'hover:shadow-lg hover:-translate-y-0.5'}
                transition-all duration-200 cursor-grab active:cursor-grabbing
              `}
              style={{ top: `${node.position_y}px`, left: `${node.position_x}px`, width: `${NODE_W}px`, zIndex: dragNodeId === node.id ? 50 : 10 }}
            >
              {/* Connection Ports */}
              {(['top', 'right', 'bottom', 'left'] as const).map(side => {
                const pos: Record<string, React.CSSProperties> = {
                  top: { top: -5, left: '50%', transform: 'translateX(-50%)' },
                  right: { top: '50%', right: -5, transform: 'translateY(-50%)' },
                  bottom: { bottom: -5, left: '50%', transform: 'translateX(-50%)' },
                  left: { top: '50%', left: -5, transform: 'translateY(-50%)' },
                };
                return (
                  <div
                    key={side}
                    className={`absolute w-[10px] h-[10px] rounded-full border-2 border-blue-400 bg-white z-20
                      opacity-0 group-hover:opacity-100 hover:!opacity-100 hover:scale-150 hover:bg-blue-500 hover:border-blue-500
                      transition-all duration-150 ${arrowMode ? '!opacity-100 cursor-crosshair' : 'cursor-pointer'}
                      ${isArrowSrc ? '!opacity-100 bg-blue-400' : ''}
                    `}
                    style={pos[side]}
                    onClick={(e) => { e.stopPropagation(); handleArrowClick(node.id); }}
                  />
                );
              })}

              <div className="p-4">
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 opacity-0 hover:opacity-50 transition-opacity">
                  <GripVertical size={12} className="text-zinc-400" />
                </div>

                {isEditing ? (
                  /* Inline Edit Form */
                  <div className="space-y-2" onClick={e => e.stopPropagation()}>
                    <input value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} className="w-full text-[13px] font-semibold text-zinc-900 border border-zinc-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="İsim" />
                    <input value={editForm.team} onChange={e => setEditForm(p => ({ ...p, team: e.target.value }))} className="w-full text-[11px] text-zinc-600 border border-zinc-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ekip" />
                    <div className="flex gap-1">
                      <input type="number" min={0} max={100} value={editForm.progress} onChange={e => setEditForm(p => ({ ...p, progress: +e.target.value }))} className="w-16 text-[11px] border border-zinc-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      <select value={editForm.status} onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))} className="flex-1 text-[11px] border border-zinc-200 rounded-lg px-1 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500">
                        <option value="pending">Bekliyor</option>
                        <option value="in-progress">Devam Ediyor</option>
                        <option value="completed">Tamamlandı</option>
                        <option value="blocked">Engellendi</option>
                      </select>
                    </div>
                    <textarea value={editForm.note} onChange={e => setEditForm(p => ({ ...p, note: e.target.value }))} className="w-full text-[11px] text-zinc-600 border border-zinc-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" rows={2} placeholder="Not ekle..." />
                    <div className="flex gap-1">
                      <button onClick={saveEditing} className="flex-1 py-1 bg-blue-600 text-white text-[10px] font-semibold rounded-lg hover:bg-blue-700 flex items-center justify-center gap-1"><Save size={10} /> Kaydet</button>
                      <button onClick={() => setEditingNodeId(null)} className="px-2 py-1 bg-zinc-100 text-zinc-600 text-[10px] font-semibold rounded-lg hover:bg-zinc-200"><X size={10} /></button>
                    </div>
                  </div>
                ) : (
                  /* Normal display */
                  <>
                    <div className="flex justify-between items-start mb-2">
                      <span className={`text-[10px] font-bold ${getPhaseTextColor(node.status)} uppercase tracking-wider`}>{node.phase_label}</span>
                      <button onClick={(e) => { e.stopPropagation(); startEditing(node); }} className="p-1 rounded hover:bg-zinc-100 transition-colors opacity-0 group-hover:opacity-100"><Edit3 size={12} className="text-zinc-400" /></button>
                    </div>
                    <h4 className="text-[14px] font-semibold text-zinc-900 mb-1">{node.name}</h4>
                    <p className="text-[11px] text-zinc-500 mb-3">{node.team} &bull; {node.progress}%</p>
                    <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <div className={`h-full ${getNodeBarColor(node.status)} rounded-full transition-all`} style={{ width: `${node.progress}%` }} />
                    </div>
                    {(node as any).note && (
                      <div className="mt-2 p-1.5 bg-amber-50 border border-amber-100 rounded-md">
                        <p className="text-[10px] text-amber-700 leading-snug flex items-start gap-1"><StickyNote size={10} className="shrink-0 mt-0.5" /> {(node as any).note}</p>
                      </div>
                    )}
                    {isBlocked && (
                      <p className="text-[10px] font-semibold text-red-600 flex items-center gap-1 mt-2">
                        <AlertTriangle size={10} /> Güvenlik tarafından engellendi
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div className="fixed z-50 bg-white border border-zinc-200 rounded-xl shadow-2xl py-1 min-w-[160px]" style={{ left: contextMenu.x, top: contextMenu.y }}>
          {contextMenu.nodeId && (
            <>
              <button onClick={() => { const n = localNodes.find(nd => nd.id === contextMenu.nodeId); if (n) startEditing(n); setContextMenu(null); }} className="w-full px-3 py-2 text-left text-[12px] font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"><Edit3 size={12} /> Düzenle</button>
              <button onClick={() => deleteNode(contextMenu.nodeId!)} className="w-full px-3 py-2 text-left text-[12px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"><Trash2 size={12} /> Sil</button>
            </>
          )}
          {contextMenu.depId && (
            <button onClick={() => deleteDep(contextMenu.depId!)} className="w-full px-3 py-2 text-left text-[12px] font-medium text-red-600 hover:bg-red-50 flex items-center gap-2"><Trash2 size={12} /> Bağlantıyı Sil</button>
          )}
        </div>
      )}

      {/* New Node Dialog */}
      {showNewNodeDialog && (
        <>
          <div className="absolute inset-0 bg-zinc-900/20 z-30" onClick={() => setShowNewNodeDialog(false)} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 bg-white border border-zinc-200 rounded-2xl shadow-2xl p-5 w-[280px]">
            <h3 className="text-[14px] font-semibold text-zinc-900 mb-3 flex items-center gap-2"><Plus size={14} className="text-blue-500" /> Yeni Node Oluştur</h3>
            <div className="space-y-2">
              <input value={newNodeForm.name} onChange={e => setNewNodeForm(p => ({ ...p, name: e.target.value }))} className="w-full text-[12px] border border-zinc-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Node adı" autoFocus />
              <input value={newNodeForm.team} onChange={e => setNewNodeForm(p => ({ ...p, team: e.target.value }))} className="w-full text-[12px] border border-zinc-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Ekip adı" />
              <select value={newNodeForm.phase} onChange={e => setNewNodeForm(p => ({ ...p, phase: +e.target.value }))} className="w-full text-[12px] border border-zinc-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value={1}>Faz 1</option><option value={2}>Faz 2</option><option value={3}>Faz 3</option><option value={4}>Faz 4</option>
              </select>
              <div className="flex gap-2 pt-1">
                <button onClick={createNode} className="flex-1 py-2 bg-blue-600 text-white text-[12px] font-semibold rounded-lg hover:bg-blue-700">Oluştur</button>
                <button onClick={() => setShowNewNodeDialog(false)} className="px-4 py-2 bg-zinc-100 text-zinc-600 text-[12px] font-semibold rounded-lg hover:bg-zinc-200">İptal</button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Inline Edit Panel - clicking blocked node */}
      {selectedNode && (() => {
        const node = localNodes.find(n => n.id === selectedNode);
        if (!node) return null;
        return (
          <>
            <div className="absolute inset-0 bg-zinc-900/20 backdrop-blur-[2px] z-30 transition-opacity" onClick={() => setSelectedNode(null)} />
            <div className="absolute top-0 right-0 bottom-0 w-[400px] bg-white border-l border-zinc-200/80 shadow-2xl z-40 animate-in slide-in-from-right-8 duration-300 flex flex-col">
              <div className="flex justify-between items-center p-5 border-b border-zinc-100">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="bg-red-50 text-red-600 border border-red-100 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider">Kritik Darboğaz</span>
                    <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">{node.phase_label}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-zinc-900">{node.name}</h3>
                </div>
                <button onClick={() => setSelectedNode(null)} className="p-2 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors">
                  <X size={18} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-zinc-900 mb-3 uppercase tracking-wider">
                    <Users size={14} className="text-blue-500" /> Atanan Ekipler
                  </h4>
                  <div className="flex gap-2 flex-wrap">
                    <span className="px-2.5 py-1.5 bg-zinc-50 border border-zinc-200/80 rounded-lg text-[12px] font-medium text-zinc-700">{node.team}</span>
                  </div>
                </div>
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-zinc-900 mb-3 uppercase tracking-wider">
                    <ListTodo size={14} className="text-amber-500" /> Etkilenen Görevler
                  </h4>
                  <div className="space-y-2">
                    {allTasks.filter((t: any) => t.priority === 'high' && t.column_id !== 'done').map((task: any) => (
                      <div key={task.id} className="p-3 bg-white border border-zinc-200/80 rounded-xl shadow-sm">
                        <p className="text-[13px] font-medium text-zinc-900 mb-1">{task.title}</p>
                        <p className="text-[11px] text-red-500 font-medium flex items-center gap-1"><AlertTriangle size={10} /> Yüksek öncelik</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="flex items-center gap-2 text-[12px] font-semibold text-zinc-900 mb-3 uppercase tracking-wider">
                    <Lightbulb size={14} className="text-emerald-500" /> YZ Çözüm Önerileri
                  </h4>
                  <div className="space-y-3">
                    {aiSuggestions.map((sug, i) => (
                      <div key={sug.id} className={`p-4 ${i === 0 ? 'bg-emerald-50/50 border-emerald-100' : 'bg-blue-50/50 border-blue-100'} border rounded-xl`}>
                        <p className={`text-[12px] ${i === 0 ? 'text-emerald-800' : 'text-blue-800'} leading-relaxed mb-3`}>
                          <strong className={`font-semibold ${i === 0 ? 'text-emerald-900' : 'text-blue-900'}`}>{sug.title}:</strong> {sug.description}
                        </p>
                        {sug.recommendation && (
                          <button className={`w-full py-2 bg-white border ${i === 0 ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-blue-200 text-blue-700 hover:bg-blue-50'} rounded-lg text-[12px] font-semibold transition-colors shadow-sm`}>
                            {sug.recommendation.startsWith('Tahmini') ? `Uygula (${sug.recommendation})` : sug.recommendation}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        );
      })()}

      {/* Legend */}
      <div className="absolute bottom-6 right-6 bg-white/95 backdrop-blur-md border border-zinc-200/80 p-4 rounded-xl shadow-lg z-20">
        <h5 className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3">Harita Lejantı</h5>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Tamamlandı</div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-700"><span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Devam Ediyor</div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-700"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Engellendi</div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-700"><div className="w-[10px] h-[10px] rounded-full border-2 border-blue-400 bg-white" /> Bağlantı Portu</div>
        </div>
        <div className="mt-3 pt-3 border-t border-zinc-100">
          <p className="text-[10px] text-zinc-400 leading-relaxed">Çift tık: Düzenle<br />Sağ tık: Sil<br />Port tıkla: Bağla</p>
        </div>
      </div>

      {/* Zoom Controls */}
      <div className="absolute bottom-6 right-[200px] flex items-center gap-1 z-20 bg-white/95 backdrop-blur-md border border-zinc-200/80 rounded-xl shadow-lg p-1.5">
        <button onClick={canvas.zoomOut} className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors">
          <ZoomOut size={15} />
        </button>
        <span className="text-[11px] font-bold text-zinc-700 w-12 text-center tabular-nums">{canvas.zoomPercent}%</span>
        <button onClick={canvas.zoomIn} className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors">
          <ZoomIn size={15} />
        </button>
      </div>
    </div>
  );

  const renderGantt = () => {
    const sortedNodes = [...nodes].sort((a, b) => a.phase - b.phase);
    const maxPhase = Math.max(...nodes.map(n => n.phase), 4);
    const phaseLabels = Array.from({ length: maxPhase }, (_, i) => `Faz ${i + 1}`);

    return (
      <div className="flex-1 overflow-auto p-6 bg-[#FBFBFD]">
        {/* Timeline header */}
        <div className="flex mb-1">
          <div className="w-[220px] shrink-0"></div>
          <div className="flex-1 flex">
            {phaseLabels.map((label, i) => (
              <div key={i} className="flex-1 text-center text-[10px] font-bold text-zinc-400 uppercase tracking-widest border-b border-zinc-200 pb-2">
                {label}
              </div>
            ))}
          </div>
        </div>

        {/* Gantt rows */}
        <div className="space-y-2 mt-3">
          {sortedNodes.map((node) => (
            <div key={node.id} className="flex items-center group hover:bg-white/50 rounded-xl p-2 transition-colors">
              {/* Node name */}
              <div className="w-[220px] shrink-0 pr-4">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${getNodeBarColor(node.status)}`}></span>
                  <span className="text-[13px] font-semibold text-zinc-900 truncate">{node.name}</span>
                </div>
                <p className="text-[11px] text-zinc-500 ml-4">{node.team}</p>
              </div>

              {/* Gantt bar area */}
              <div className="flex-1 flex relative h-10">
                {phaseLabels.map((_, i) => (
                  <div key={i} className="flex-1 border-l border-zinc-200/50 first:border-l-0"></div>
                ))}
                {/* Bar */}
                <div
                  className={`absolute top-1 h-8 ${getNodeBarColor(node.status)} rounded-lg flex items-center px-3 shadow-sm transition-all`}
                  style={{
                    left: `${((node.phase - 1) / maxPhase) * 100}%`,
                    width: `${Math.max((node.progress / 100) * (100 / maxPhase), 3)}%`,
                  }}
                >
                  <span className="text-[10px] font-bold text-white whitespace-nowrap">
                    {node.progress}%
                  </span>
                </div>
              </div>

              {/* Status badge */}
              <div className="w-[120px] shrink-0 pl-3">
                <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${getStatusBadge(node.status)}`}>
                  {getStatusLabel(node.status)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-8 flex gap-4">
          <div className="bg-white border border-zinc-200/80 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Toplam İlerleme</p>
            <p className="text-xl font-bold text-zinc-900">{Math.round(nodes.reduce((s, n) => s + n.progress, 0) / nodes.length)}%</p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Tamamlanan</p>
            <p className="text-xl font-bold text-emerald-600">{nodes.filter(n => n.status === 'completed').length} / {nodes.length}</p>
          </div>
          <div className="bg-white border border-zinc-200/80 rounded-xl p-4 flex-1">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">Engellenen</p>
            <p className="text-xl font-bold text-red-600">{nodes.filter(n => n.status === 'blocked').length}</p>
          </div>
        </div>
      </div>
    );
  };

  const renderBottleneckList = () => (
    <div className="flex-1 overflow-auto p-6 bg-[#FBFBFD]">
      <div className="max-w-3xl mx-auto space-y-4">
        {bottlenecks.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle2 size={40} className="text-emerald-400 mx-auto mb-3" />
            <p className="text-zinc-500 text-[14px] font-medium">Aktif darboğaz yok — harika iş!</p>
          </div>
        ) : (
          bottlenecks.map(bn => (
            <div key={bn.id} className={`bg-white border-2 ${bn.severity === 'critical' ? 'border-red-200' : 'border-amber-200'} rounded-2xl p-6 shadow-sm`}>
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bn.severity === 'critical' ? 'bg-red-50' : 'bg-amber-50'}`}>
                    <AlertTriangle size={20} className={bn.severity === 'critical' ? 'text-red-500' : 'text-amber-500'} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-zinc-900">{bn.name}</h3>
                    <p className="text-[12px] text-zinc-500">{bn.team} Ekibi</p>
                  </div>
                </div>
                <span className={`${bn.severity === 'critical' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-600 border-amber-100'} border text-[10px] font-bold px-2.5 py-1 rounded-lg uppercase tracking-wider`}>
                  {bn.severity === 'critical' ? 'Kritik' : 'Gecikmeli'}
                </span>
              </div>

              <p className="text-[13px] text-zinc-600 leading-relaxed mb-4">{bn.description}</p>

              {/* Affected tasks */}
              <div className="mb-4">
                <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-2">Etkilenen Görevler</p>
                <div className="flex gap-2 flex-wrap">
                  {allTasks.filter((t: any) => t.priority === 'high' && t.column_id !== 'done').slice(0, 3).map((task: any) => (
                    <span key={task.id} className="px-2.5 py-1 bg-zinc-50 border border-zinc-200 rounded-lg text-[11px] font-medium text-zinc-700">
                      {task.title}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button className={`flex-1 py-2.5 ${bn.severity === 'critical' ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'} rounded-xl text-[12px] font-semibold transition-colors shadow-sm`}>
                  {bn.severity === 'critical' ? 'Kaynakları Yeniden Ata' : 'Azaltma Planını Gör'}
                </button>
                <button className="px-4 py-2.5 bg-white border border-zinc-200 rounded-xl text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors shadow-sm">
                  Detaylar
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderAiInsights = () => (
    <div className="flex-1 overflow-auto p-6 bg-[#FBFBFD]">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* AI Insights */}
        <div>
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900 mb-4">
            <BrainCircuit size={16} className="text-blue-500" /> Yapay Zeka İçgörüleri
          </h3>
          <div className="space-y-3">
            {aiInsights.length === 0 ? (
              <div className="text-center py-8">
                <Sparkles size={32} className="text-zinc-300 mx-auto mb-2" />
                <p className="text-zinc-400 text-[13px]">Henüz YZ içgörüsü yok</p>
              </div>
            ) : (
              aiInsights.map(insight => (
                <div key={insight.id} className="bg-blue-50/80 border border-blue-100 p-5 rounded-2xl">
                  <div className="flex items-center gap-2 text-blue-600 mb-2">
                    <BrainCircuit size={14} strokeWidth={2} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">YZ İçgörüsü</span>
                    <span className="text-[10px] text-blue-400 ml-auto">{insight.created_at ? new Date(insight.created_at).toLocaleDateString('tr-TR') : ''}</span>
                  </div>
                  {insight.title && (
                    <h4 className="text-[14px] font-semibold text-blue-900 mb-1">{insight.title}</h4>
                  )}
                  <p className="text-[12px] text-blue-700/80 leading-relaxed">{insight.description}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AI Suggestions */}
        <div>
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900 mb-4">
            <Lightbulb size={16} className="text-emerald-500" /> YZ Çözüm Önerileri
          </h3>
          <div className="space-y-3">
            {aiSuggestions.length === 0 ? (
              <div className="text-center py-8">
                <Lightbulb size={32} className="text-zinc-300 mx-auto mb-2" />
                <p className="text-zinc-400 text-[13px]">Henüz öneri yok</p>
              </div>
            ) : (
              aiSuggestions.map((sug, i) => (
                <div key={sug.id} className={`p-5 border rounded-2xl ${i % 2 === 0 ? 'bg-emerald-50/50 border-emerald-100' : 'bg-blue-50/50 border-blue-100'}`}>
                  <div className="flex items-start justify-between mb-2">
                    <h4 className={`text-[14px] font-semibold ${i % 2 === 0 ? 'text-emerald-900' : 'text-blue-900'}`}>{sug.title}</h4>
                    {sug.impact && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${sug.impact.includes('Yüksek') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-600 border-amber-100'}`}>
                        {sug.impact}
                      </span>
                    )}
                  </div>
                  <p className={`text-[12px] ${i % 2 === 0 ? 'text-emerald-700' : 'text-blue-700'} leading-relaxed mb-3`}>{sug.description}</p>
                  {sug.recommendation && (
                    <button className={`w-full py-2.5 bg-white border ${i % 2 === 0 ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-blue-200 text-blue-700 hover:bg-blue-50'} rounded-xl text-[12px] font-semibold transition-colors shadow-sm flex items-center justify-center gap-2`}>
                      <Zap size={12} /> {sug.recommendation}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-5 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 mb-1">Gelişmiş İş Akışı ve Bağımlılık Zekası</h1>
          <p className="text-zinc-500 text-[13px]">Departmanlar arası gerçek zamanlı darboğaz analizi ve YZ destekli risk azaltımı</p>
        </div>
        <div className="flex gap-4 items-center">
          <div className="text-right">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">Global Sağlık Skoru</p>
            <div className="flex items-baseline gap-1.5 justify-end">
              <span className="text-2xl font-bold text-zinc-900">{data.summary?.global?.healthScore ?? '—'}</span>
              <span className="text-[11px] font-medium text-emerald-500 flex items-center gap-0.5"><ArrowRight size={10} className="-rotate-45" /> {data.summary?.global?.healthTrend ?? '—'}</span>
            </div>
          </div>
          <div className="h-10 w-px bg-zinc-200/80 mx-2"></div>
          <button className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200/80 rounded-lg text-[13px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-all shadow-sm">
            <Download size={14} strokeWidth={2} /> Raporu Dışa Aktar
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex gap-6 min-h-0">

        {/* Left Sidebar */}
        <div className="w-80 flex flex-col gap-6 shrink-0 overflow-y-auto pr-2 custom-scrollbar">
          <div>
            <h2 className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest mb-4">Akıllı Risk Değerlendirmesi</h2>

            {mainInsight && (
              <div className="bg-blue-50/80 border border-blue-100 p-4 rounded-2xl mb-6">
                <div className="flex items-center gap-2 text-blue-600 mb-3">
                  <BrainCircuit size={16} strokeWidth={2} />
                  <span className="text-[11px] font-bold uppercase tracking-widest">YZ İçgörüleri</span>
                </div>
                <h3 className="text-[14px] font-semibold text-blue-900 mb-2 leading-snug">{mainInsight.title}</h3>
                <p className="text-[12px] text-blue-700/80 leading-relaxed">{mainInsight.description}</p>
              </div>
            )}

            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900 mb-3">
              <AlertTriangle size={16} className="text-amber-500" /> Kritik Darboğazlar
            </h3>

            <div className="space-y-3 mb-6">
              {bottlenecks.map(bn => (
                <div key={bn.id} className={`bg-white border ${bn.severity === 'critical' ? 'border-red-200' : 'border-zinc-200/80'} p-4 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.02)]`}>
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="text-[13px] font-semibold text-zinc-900">{bn.name}</h4>
                    <span className={`${bn.severity === 'critical' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-amber-50 text-amber-600 border-amber-100'} border text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider`}>
                      {bn.severity === 'critical' ? 'Kritik' : 'Gecikmeli'}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 mb-4">{bn.team}'a Atandı</p>
                  <button
                    onClick={() => setActiveTab('bottleneck-list')}
                    className={`w-full py-2 ${bn.severity === 'critical' ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50'} rounded-lg text-[12px] font-semibold transition-colors shadow-sm`}
                  >
                    {bn.severity === 'critical' ? 'Kaynakları Yeniden Ata' : 'Azaltma Planını Gör'}
                  </button>
                </div>
              ))}
            </div>

            <h3 className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900 mb-4">
              <Activity size={16} className="text-blue-500" /> Proje Hızı
            </h3>
            <div className="h-24 flex items-end gap-2 mb-6">
              {velocity.map((v, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full bg-blue-500 rounded-t-sm opacity-80 hover:opacity-100 transition-opacity" style={{ height: `${v.value}%` }}></div>
                  <span className="text-[9px] font-medium text-zinc-400">{v.period}</span>
                </div>
              ))}
            </div>

            <button
              onClick={runSimulation}
              disabled={simulationRunning}
              className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 text-white rounded-xl text-[13px] font-semibold hover:bg-blue-700 transition-all shadow-sm shadow-blue-600/20 disabled:opacity-60"
            >
              {simulationRunning ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Play size={14} fill="currentColor" />
              )}
              {simulationRunning ? 'Simülasyon Çalışıyor...' : 'Simülasyonu Çalıştır'}
            </button>

            {simulationResult && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                <p className="text-[11px] text-emerald-800 leading-relaxed">{simulationResult}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Area */}
        <div className="flex-1 bg-white border border-zinc-200/80 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden">
          {/* Tabs */}
          <div className="flex items-center gap-6 px-6 border-b border-zinc-100 shrink-0">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 text-[13px] font-medium transition-colors flex items-center gap-2 ${activeTab === tab.id
                  ? 'font-semibold text-blue-600 border-b-2 border-blue-600'
                  : 'text-zinc-500 hover:text-zinc-900'
                  }`}
              >
                {tab.label}
                {tab.badge && (
                  <span className="bg-blue-100 text-blue-700 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">{tab.badge}</span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {activeTab === 'dependency-map' && renderDependencyMap()}
          {activeTab === 'gantt' && renderGantt()}
          {activeTab === 'bottleneck-list' && renderBottleneckList()}
          {activeTab === 'ai-insights' && renderAiInsights()}

          {/* Bottom Stats (only for dependency-map and gantt) */}
          {(activeTab === 'dependency-map' || activeTab === 'gantt') && (
            <div className="grid grid-cols-4 gap-4 p-6 border-t border-zinc-100 bg-white shrink-0">
              {stats.map(stat => (
                <div key={stat.key}>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">{stat.label}</p>
                  <div className="text-xl font-bold text-zinc-900 mb-0.5">{stat.value}</div>
                  <p className={`text-[11px] font-medium ${stat.sub_color || 'text-zinc-500'}`}>{stat.sub_text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
