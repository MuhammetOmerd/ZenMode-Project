import React, { useState } from 'react';
import { X, UserPlus, CheckCircle2 } from 'lucide-react';

interface NewMemberModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (member: any) => void;
}

export default function NewMemberModal({ isOpen, onClose, onAdd }: NewMemberModalProps) {
    const [formData, setFormData] = useState({
        name: '',
        role: 'Frontend Developer',
        email: '',
        skills: '',
    });

    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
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
                className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                onClick={() => !isLoading && !isSuccess && onClose()}
            />

            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50/50">
                    <div className="flex items-center gap-2 text-lg font-bold text-zinc-900">
                        <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                            <UserPlus size={18} strokeWidth={2.5} />
                        </div>
                        Yeni Üye Ekle
                    </div>
                    <button
                        onClick={onClose}
                        disabled={isLoading || isSuccess}
                        className="p-2 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/50 rounded-xl transition-colors disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {isSuccess ? (
                    <div className="p-10 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95">
                        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4">
                            <CheckCircle2 size={32} strokeWidth={2.5} />
                        </div>
                        <h3 className="text-xl font-bold text-zinc-900 mb-2">Başarıyla Eklendi!</h3>
                        <p className="text-zinc-500 text-sm">Takım üyesi sisteme başarıyla kaydedildi.</p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-6 space-y-5">
                        <div className="space-y-4">
                            <div>
                                <label className="block text-[13px] font-semibold text-zinc-700 mb-1.5">Ad Soyad</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 transition-all placeholder:text-zinc-400"
                                    placeholder="Örn: Ali Yılmaz"
                                />
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-zinc-700 mb-1.5">E-posta</label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 transition-all placeholder:text-zinc-400"
                                    placeholder="Örn: ali@sirket.com"
                                />
                            </div>

                            <div>
                                <label className="block text-[13px] font-semibold text-zinc-700 mb-1.5">Rol</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 transition-all"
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
                                <label className="block text-[13px] font-semibold text-zinc-700 mb-1.5">Yetenekler (Virgülle ayırın)</label>
                                <input
                                    type="text"
                                    value={formData.skills}
                                    onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                                    className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 focus:border-zinc-300 transition-all placeholder:text-zinc-400"
                                    placeholder="React, Node.js, TypeScript..."
                                />
                            </div>
                        </div>

                        <div className="pt-2 flex gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isLoading}
                                className="flex-1 px-4 py-2 border border-zinc-200 text-zinc-700 rounded-lg text-sm font-medium hover:bg-zinc-50 transition-colors disabled:opacity-50"
                            >
                                İptal
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 text-white rounded-lg text-sm font-medium hover:bg-zinc-800 transition-all shadow-sm ring-1 ring-zinc-900/5 disabled:opacity-70"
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
