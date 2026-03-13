'use client'
import React, { useState } from 'react';
import { X, UserPlus, CheckCircle2 } from 'lucide-react';

export default function NewMemberModal({ isOpen, onClose, onAdd }) {
    const [formData, setFormData] = useState({
        name: '',
        role: 'Frontend Developer',
        email: '',
        skills: '',
    });

    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        setIsLoading(true);

        // Simulate API call
        setTimeout(() => {
            const newMember = {
                id: `u${Date.now()}`,
                name: formData.name,
                role: formData.role,
                email: formData.email,
                avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.name)}&background=random`,
                status: 'active',
                workload: 0,
                activeTasks: 0,
                completedTasks: 0,
                rating: 5.0,
                skills: formData.skills.split(',').map(s => s.trim()).filter(Boolean),
            };

            onAdd(newMember);
            setIsLoading(false);
            setIsSuccess(true);

            setTimeout(() => {
                setIsSuccess(false);
                setFormData({ name: '', role: 'Frontend Developer', email: '', skills: '' });
                onClose();
            }, 1500);
        }, 600);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={() => !isLoading && !isSuccess && onClose()}
            />

            <div className="relative bg-[#0d1321] rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-slate-700/50 flex justify-between items-center bg-slate-800/50">
                    <div className="flex items-center gap-2 text-lg font-bold text-slate-50">
                        <div className="p-1.5 bg-blue-500/10 text-blue-600 rounded-lg">
                            <UserPlus size={18} strokeWidth={2.5} />
                        </div>
                        Yeni Üye Ekle
                    </div>
                    <button
                        onClick={onClose}
                        disabled={isLoading || isSuccess}
                        className="p-2 text-slate-500 hover:text-slate-300 hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {isSuccess ? (
                    <div className="p-10 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95">
                        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4">
                            <CheckCircle2 size={32} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-bold text-slate-50 mb-2">Başarıyla Eklendi!</h3>
                        <p className="text-slate-400 text-sm">Takım üyesi sisteme başarıyla kaydedildi.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-5">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[13px] font-semibold text-slate-300 mb-1.5">Ad Soyad</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-3 py-2 bg-[#111827] border border-slate-700 rounded-lg text-sm text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-700 transition-all placeholder:text-slate-500"
                                    placeholder="Örn: Ali Yılmaz"
                                />
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-slate-300 mb-1.5">E-posta</label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full px-3 py-2 bg-[#111827] border border-slate-700 rounded-lg text-sm text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-700 transition-all placeholder:text-slate-500"
                                    placeholder="Örn: ali@sirket.com"
                                />
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-slate-300 mb-1.5">Rol</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                    className="w-full px-3 py-2 bg-[#111827] border border-slate-700 rounded-lg text-sm text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-700 transition-all"
                                >
                                    <option value="Frontend Developer">Frontend Developer</option>
                                    <option value="Backend Developer">Backend Developer</option>
                                    <option value="Full Stack Developer">Full Stack Developer</option>
                                    <option value="UI/UX Designer">UI/UX Designer</option>
                                    <option value="Product Manager">Product Manager</option>
                                    <option value="QA Engineer">QA Engineer</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-slate-300 mb-1.5">Yetenekler (Virgülle ayırın)</label>
                                <input
                                    type="text"
                                    value={formData.skills}
                                    onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                                    className="w-full px-3 py-2 bg-[#111827] border border-slate-700 rounded-lg text-sm text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-slate-700 transition-all placeholder:text-slate-500"
                                    placeholder="React, Node.js, TypeScript..."
                                />
                            </div>
                        </div>

                        <div className="pt-2 flex gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isLoading}
                                className="flex-1 px-4 py-2 border border-slate-700 text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50"
                            >
                                İptal
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-all shadow-sm ring-1 ring-blue-500/30 disabled:opacity-70"
                            >
                                {isLoading ? (
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>Ekle</>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
