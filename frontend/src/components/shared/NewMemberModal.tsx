'use client'
import React, { useState } from 'react';
import { X, UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';

interface NewMemberModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (email: string, role: string) => Promise<void>;
}

interface FormData {
    email: string;
    role: string;
}

export default function NewMemberModal({ isOpen, onClose, onAdd }: NewMemberModalProps) {
    const [formData, setFormData] = useState<FormData>({ email: '', role: 'member' });
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        try {
            await onAdd(formData.email, formData.role);
            setIsSuccess(true);
            setTimeout(() => {
                setIsSuccess(false);
                setFormData({ email: '', role: 'member' });
                onClose();
            }, 1200);
        } catch (err: any) {
            setError(err?.response?.data?.detail || err?.message || 'Üye eklenirken hata oluştu.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !isLoading && !isSuccess && onClose()} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                    <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
                        <div className="p-1.5 bg-violet-500/10 text-violet-600 rounded-lg">
                            <UserPlus size={18} strokeWidth={2.5} />
                        </div>
                        Yeni Üye Ekle
                    </div>
                    <button onClick={onClose} disabled={isLoading || isSuccess} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50">
                        <X size={18} />
                    </button>
                </div>

                {isSuccess ? (
                    <div className="p-10 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95">
                        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4">
                            <CheckCircle2 size={32} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-2">Başarıyla Eklendi!</h3>
                        <p className="text-slate-500 text-sm">Üye takıma eklendi.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-5">
                        {error && (
                            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                                <AlertCircle size={16} className="shrink-0" />
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">E-posta Adresi</label>
                            <input
                                type="email"
                                required
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all placeholder:text-slate-400"
                                placeholder="takim@sirket.com"
                            />
                            <p className="text-[11px] text-slate-400 mt-1">Kullanıcının sisteme kayıtlı e-posta adresi olmalıdır.</p>
                        </div>
                        <div>
                            <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">Takım Rolü</label>
                            <select
                                value={formData.role}
                                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all"
                            >
                                <option value="member">Üye</option>
                                <option value="admin">Yönetici</option>
                            </select>
                        </div>
                        <div className="pt-2 flex gap-3">
                            <button type="button" onClick={onClose} disabled={isLoading} className="flex-1 px-4 py-2 border border-slate-300 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors disabled:opacity-50">
                                İptal
                            </button>
                            <button type="submit" disabled={isLoading} className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium hover:bg-violet-700 transition-all shadow-sm disabled:opacity-70">
                                {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Ekle'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
