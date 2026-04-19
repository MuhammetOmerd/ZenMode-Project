import React, { useState } from 'react';
import { Modal } from './Modal';
import { Sparkles, Target, TrendingUp, Users, Bot, CheckCircle2 } from 'lucide-react';

export function AIFeedbackModal({ isOpen, onClose, data }: { isOpen: boolean, onClose: () => void, data: any }) {
  const [draft, setDraft] = useState(data?.draft || "I worked on the Q3 Marketing Dashboard backend API today. I specifically optimized the user fetch query, reducing load time by 150ms. Collaborated with @Sarah on the schema design.");
  const [isSmartFilling, setIsSmartFilling] = useState(false);

  const handleSmartFill = async () => {
    setIsSmartFilling(true);
    try {
      const response = await fetch('http://localhost:8000/api/daily-reports/smart-fill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: draft })
      });
      const respData = await response.json();
      if (respData.enhanced_draft) {
        setDraft(respData.enhanced_draft);
      }
    } catch (err) {
      console.error("Smart fill failed", err);
    } finally {
      setIsSmartFilling(false);
    }
  };

  const handleUpdate = async () => {
    try {
      const payload = {
        report_date: new Date().toISOString().split('T')[0],
        summary: draft,
        team_id: "default_team",
        tasks_completed: {}
      };
      const response = await fetch('http://localhost:8000/api/daily-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (response.ok) {
        if (data?.onUpdate) {
          data.onUpdate(draft);
        }
        onClose();
      }
    } catch (err) {
      console.error("Update report failed", err);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="AI Feedback: Improve Your Report" className="max-w-2xl">
      <div className="space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3">
          <Sparkles className="text-amber-500 shrink-0" />
          <div>
            <h4 className="font-bold text-amber-800 text-sm">Your entry is a bit vague. Let's make it impactful.</h4>
            <p className="text-sm text-amber-700 mt-1">"{data?.original || 'I worked on stuff today and fixed some bugs.'}"</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <Target className="text-indigo-500 mb-2" size={20} />
            <h5 className="font-bold text-slate-800 text-sm mb-1">Project Name</h5>
            <p className="text-xs text-slate-500">Mention specific project (e.g., Alpha Launch)</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <TrendingUp className="text-emerald-500 mb-2" size={20} />
            <h5 className="font-bold text-slate-800 text-sm mb-1">Key Metrics</h5>
            <p className="text-xs text-slate-500">Quantify achievements (e.g., Reduced latency by 20%)</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <Users className="text-purple-500 mb-2" size={20} />
            <h5 className="font-bold text-slate-800 text-sm mb-1">Collaborators</h5>
            <p className="text-xs text-slate-500">Who did you work with? (e.g., @Salih)</p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-bold text-slate-700">YOUR DRAFT</label>
            <button onClick={handleSmartFill} disabled={isSmartFilling} className="text-xs font-bold text-indigo-600 flex items-center gap-1 hover:text-indigo-700 disabled:opacity-50 transition-opacity">
              <Sparkles size={14} /> {isSmartFilling ? 'Rewriting...' : 'Rewrite with AI'}
            </button>
          </div>
          <textarea
            rows={4}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800 font-medium resize-none leading-relaxed"
          />
        </div>

        <div className="pt-4 flex items-center justify-between border-t border-slate-100">
          <button onClick={onClose} className="text-sm font-semibold text-slate-500 hover:text-slate-700 transition-colors">
            Skip and submit anyway
          </button>
          <div className="flex gap-3">
            <button onClick={handleSmartFill} disabled={isSmartFilling} className="px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-sm font-semibold hover:bg-indigo-100 transition-colors flex items-center gap-2 disabled:opacity-50">
              <Bot size={16} /> {isSmartFilling ? 'Filling...' : 'Smart Fill'}
            </button>
            <button onClick={handleUpdate} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-colors shadow-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> Update Report
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
