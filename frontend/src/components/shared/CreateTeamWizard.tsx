'use client'
import React, { useState } from 'react';
import {
    ChevronLeft, Bot, Activity, Target, CheckCircle,
    Rocket, Info, ArrowRight, AlertTriangle, Flame, Plus, Users,
    X, Trash2, ShieldCheck, User,
} from 'lucide-react';
import { teamsApi, Team } from '@/lib/api';

interface CreateTeamWizardProps {
    onClose: () => void;
    onCreated: (team: Team) => void;
}

interface InviteRow {
    id: number;
    email: string;
    role: 'member' | 'admin';
}

export default function CreateTeamWizard({ onClose, onCreated }: CreateTeamWizardProps) {
    const [step, setStep] = useState(1);
    const [isLaunching, setIsLaunching] = useState(false);
    const [launchError, setLaunchError] = useState('');

    // Step 1
    const [name, setName] = useState('');
    const [industry, setIndustry] = useState('');

    // Step 2
    const [invites, setInvites] = useState<InviteRow[]>([{ id: 1, email: '', role: 'member' }]);
    const [nextId, setNextId] = useState(2);

    // Step 3
    const [strictness, setStrictness] = useState<'Friendly' | 'Balanced' | 'Strict'>('Balanced');
    const [autoScoring, setAutoScoring] = useState(true);
    const [vagueDetection, setVagueDetection] = useState(true);
    const [weeklySummaries, setWeeklySummaries] = useState(false);

    // Step 4
    const [tasksPerDay, setTasksPerDay] = useState('3');
    const [publicLeaderboards, setPublicLeaderboards] = useState(true);
    const [badgeRewards, setBadgeRewards] = useState(true);

    const STEP_TITLES = ['Takım Kurulumu', 'Ekip Davet Et', 'AI Analizi Yapılandır', 'Gamification & Hedefler', 'İncele & Başlat'];

    const handleBack = () => { if (step > 1) setStep(s => s - 1); else onClose(); };
    const handleNext = () => { if (step === 1 && !name.trim()) return; if (step < 5) setStep(s => s + 1); };

    const addInviteRow = () => { setInvites(prev => [...prev, { id: nextId, email: '', role: 'member' }]); setNextId(n => n + 1); };
    const removeInviteRow = (id: number) => setInvites(prev => prev.filter(r => r.id !== id));
    const updateInvite = (id: number, field: 'email' | 'role', value: string) =>
        setInvites(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));

    const handleLaunch = async () => {
        if (!name.trim()) { setStep(1); return; }
        setIsLaunching(true);
        setLaunchError('');
        try {
            const created = await teamsApi.create({ name: name.trim(), industry: industry.trim() || undefined });
            const validInvites = invites.filter(r => r.email.trim());
            const results = await Promise.allSettled(
                validInvites.map(r => teamsApi.addMember(created.id, { email: r.email.trim(), role: r.role }))
            );
            const failed = results.filter(r => r.status === 'rejected');
            if (failed.length > 0) {
                const reasons = (failed as PromiseRejectedResult[])
                    .map(r => r.reason?.response?.data?.detail || r.reason?.message).filter(Boolean).join(', ');
                setLaunchError(`Takım oluşturuldu fakat bazı davetler başarısız: ${reasons}`);
            }
            onCreated(created);
        } catch (err: any) {
            setLaunchError(err?.response?.data?.detail || 'Takım oluşturulamadı.');
            setIsLaunching(false);
        }
    };

    const toggleStyle = (on: boolean) => `w-12 h-6 rounded-full transition-colors relative shrink-0 ${on ? 'bg-violet-600' : 'bg-slate-200'}`;
    const toggleKnob = (on: boolean) => `w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${on ? 'translate-x-6' : 'translate-x-0.5'}`;

    return (
        <div className="fixed inset-0 bg-slate-50 z-50 flex flex-col overflow-y-auto">
            <div className="max-w-5xl w-full mx-auto p-6 md:p-12 flex-1 flex flex-col">

                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div className="text-sm text-slate-400">ZenMode › Takımlar › Yeni Takım</div>
                    <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-white rounded-lg transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Progress bar */}
                <div className="mb-8">
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-sm font-medium text-slate-800">{step}. Adım / 5</span>
                        <span className="text-sm text-slate-500">{STEP_TITLES[step - 1]}</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="bg-violet-600 h-full transition-all duration-300" style={{ width: `${(step / 5) * 100}%` }} />
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col flex-1">
                    <div className="p-8 md:p-12 flex-1">

                        {/* ── Step 1 ── */}
                        {step === 1 && (
                            <div className="flex flex-col lg:flex-row gap-12">
                                <div className="flex-1 space-y-8">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Takımını Oluştur</h1>
                                        <p className="text-slate-500 text-lg leading-relaxed">Takımına bir isim ve kimlik ver. Ekip üyeleri giriş yaptığında bunu görecek.</p>
                                    </div>
                                    <div className="space-y-6">
                                        <div>
                                            <label className="block text-sm font-bold text-slate-800 mb-2">Takım Adı <span className="text-red-500">*</span></label>
                                            <input
                                                type="text"
                                                value={name}
                                                onChange={e => setName(e.target.value)}
                                                placeholder="örn. Ürün Ekibi, Pazarlama..."
                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800"
                                            />
                                            {!name.trim() && <p className="text-xs text-red-500 mt-1">Takım adı zorunludur.</p>}
                                        </div>
                                        <div>
                                            <label className="block text-sm font-bold text-slate-800 mb-2">Sektör</label>
                                            <select
                                                value={industry}
                                                onChange={e => setIndustry(e.target.value)}
                                                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-slate-800"
                                            >
                                                <option value="">Sektör seçin (opsiyonel)</option>
                                                <option>Teknoloji & Yazılım</option>
                                                <option>Tasarım & Kreatif</option>
                                                <option>Pazarlama & Satış</option>
                                                <option>Finans & Muhasebe</option>
                                                <option>İnsan Kaynakları</option>
                                                <option>Operasyon & Lojistik</option>
                                                <option>Müşteri Hizmetleri</option>
                                                <option>Diğer</option>
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div className="w-full lg:w-[380px] flex flex-col gap-4">
                                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">CANLI ÖNİZLEME</h3>
                                    <div className="bg-[#111827] rounded-2xl p-5 shadow-xl border border-slate-800 h-[240px] flex flex-col relative overflow-hidden">
                                        <div className="flex items-center gap-3 mb-6 relative z-10">
                                            <div className="w-10 h-10 bg-violet-500 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm">
                                                {name ? name.substring(0, 2).toUpperCase() : 'TK'}
                                            </div>
                                            <div className="flex-1">
                                                <div className="text-white font-bold text-sm truncate pr-4">{name || 'Takım Adı'}</div>
                                                {industry && <div className="text-slate-400 text-xs mt-0.5">{industry}</div>}
                                            </div>
                                        </div>
                                        <div className="space-y-3 relative z-10">
                                            {['Dashboard', 'Üyeler', 'Görevler'].map(label => (
                                                <div key={label} className="flex items-center gap-3 opacity-40">
                                                    <div className="w-5 h-5 rounded bg-slate-700" />
                                                    <div className="h-2 w-20 bg-slate-700 rounded" />
                                                </div>
                                            ))}
                                        </div>
                                        <div className="absolute top-14 left-16 bg-white text-slate-800 text-xs font-medium px-3 py-1.5 rounded-lg shadow-lg z-20">
                                            Takımın böyle görünecek
                                            <div className="absolute -top-1 left-4 w-2 h-2 bg-white rotate-45" />
                                        </div>
                                    </div>
                                    <div className="bg-blue-50 rounded-xl p-4 flex gap-3 text-sm text-slate-600">
                                        <Info className="text-blue-600 shrink-0 mt-0.5" size={16} />
                                        <p>Takım adını ve ayarlarını daha sonra değiştirebilirsin.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Step 2 ── */}
                        {step === 2 && (
                            <div className="flex flex-col lg:flex-row gap-12">
                                <div className="flex-1 space-y-8">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Ekibini Davet Et</h1>
                                        <p className="text-slate-500 text-lg leading-relaxed">Takım üyelerini ekle. Sonradan da üye ekleyebilirsin.</p>
                                    </div>
                                    <div className="space-y-3">
                                        {invites.map(row => (
                                            <div key={row.id} className="flex gap-2 items-center">
                                                <input
                                                    type="email"
                                                    value={row.email}
                                                    onChange={e => updateInvite(row.id, 'email', e.target.value)}
                                                    placeholder="ad@sirket.com"
                                                    className="flex-1 px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                                />
                                                <select
                                                    value={row.role}
                                                    onChange={e => updateInvite(row.id, 'role', e.target.value as 'member' | 'admin')}
                                                    className="px-3 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                                >
                                                    <option value="member">Üye</option>
                                                    <option value="admin">Yönetici</option>
                                                </select>
                                                {invites.length > 1 && (
                                                    <button onClick={() => removeInviteRow(row.id)} className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                        <button onClick={addInviteRow} className="flex items-center gap-2 text-blue-600 text-sm font-medium hover:text-blue-700 transition-colors mt-2">
                                            <Plus size={16} /> Başka birini ekle
                                        </button>
                                    </div>
                                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex gap-3 text-sm text-slate-600">
                                        <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" size={16} />
                                        <p>Sadece sisteme kayıtlı kullanıcılar davet edilebilir. Kayıtsız kullanıcılar atlanacak.</p>
                                    </div>
                                </div>
                                <div className="w-full lg:w-[380px]">
                                    <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
                                        <div className="flex items-center gap-2 font-bold text-slate-800 text-sm mb-4">
                                            <Users size={16} className="text-blue-600" /> Davet Listesi
                                        </div>
                                        {invites.filter(r => r.email.trim()).length === 0 ? (
                                            <p className="text-sm text-slate-400 text-center py-6">Henüz kimse eklenmedi</p>
                                        ) : (
                                            <div className="space-y-2">
                                                {invites.filter(r => r.email.trim()).map(row => (
                                                    <div key={row.id} className="flex items-center gap-3 bg-white rounded-lg p-3 border border-slate-100">
                                                        <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
                                                            {row.role === 'admin' ? <ShieldCheck size={14} /> : <User size={14} />}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="text-sm font-medium text-slate-800 truncate">{row.email}</div>
                                                            <div className="text-xs text-slate-400">{row.role === 'admin' ? 'Yönetici' : 'Üye'}</div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Step 3 ── */}
                        {step === 3 && (
                            <div className="flex flex-col lg:flex-row gap-12">
                                <div className="flex-1 space-y-8">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">AI Analizini Yapılandır</h1>
                                        <p className="text-slate-500 text-lg leading-relaxed">AI'nin ekip raporlarını nasıl değerlendireceğini özelleştir.</p>
                                    </div>
                                    <div className="space-y-8">
                                        <div>
                                            <div className="flex items-center justify-between mb-4">
                                                <h3 className="text-lg font-bold text-slate-800">Katılık Seviyesi</h3>
                                                <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold">{strictness}</span>
                                            </div>
                                            <div className="relative pt-2 pb-6">
                                                <div className="h-2 bg-slate-100 rounded-full w-full" />
                                                <div className="absolute top-2 left-0 h-2 bg-violet-500 rounded-full transition-all" style={{ width: strictness === 'Friendly' ? '0%' : strictness === 'Balanced' ? '50%' : '100%' }} />
                                                <div className="absolute top-0 w-full flex justify-between px-1">
                                                    {(['Friendly', 'Balanced', 'Strict'] as const).map((s, i) => (
                                                        <button key={s} onClick={() => setStrictness(s)}
                                                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${strictness === s ? 'bg-violet-600 shadow-md' : 'bg-slate-200'} ${i === 0 ? '-ml-3' : i === 2 ? '-mr-3' : ''}`}>
                                                            {strictness === s && <div className="w-2 h-2 bg-white rounded-full" />}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="flex justify-between text-xs text-slate-500 font-medium mt-4">
                                                    <span>Esnek</span><span>Dengeli</span><span>Katı</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Tespit Özellikleri</h3>
                                            <div className="space-y-5">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div>
                                                        <h4 className="font-bold text-slate-800 text-sm">Günlük Otomatik Puanlama</h4>
                                                        <p className="text-sm text-slate-500 mt-1">Her güncellemeye otomatik kalite puanı ata.</p>
                                                    </div>
                                                    <button onClick={() => setAutoScoring(v => !v)} className={toggleStyle(autoScoring)}>
                                                        <div className={toggleKnob(autoScoring)} />
                                                    </button>
                                                </div>
                                                <div className="flex items-start justify-between gap-4">
                                                    <div>
                                                        <h4 className="font-bold text-slate-800 text-sm">Muğlak Giriş Tespiti</h4>
                                                        <p className="text-sm text-slate-500 mt-1">"Bir şeyler yaptım" gibi girişleri işaretle.</p>
                                                    </div>
                                                    <button onClick={() => setVagueDetection(v => !v)} className={toggleStyle(vagueDetection)}>
                                                        <div className={toggleKnob(vagueDetection)} />
                                                    </button>
                                                </div>
                                                <div className="flex items-start justify-between gap-4">
                                                    <div>
                                                        <h4 className="font-bold text-slate-800 text-sm">Haftalık Özet</h4>
                                                        <p className="text-sm text-slate-500 mt-1">Her Cuma engelleyiciler ve başarılar özeti gönder.</p>
                                                    </div>
                                                    <button onClick={() => setWeeklySummaries(v => !v)} className={toggleStyle(weeklySummaries)}>
                                                        <div className={toggleKnob(weeklySummaries)} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="w-full lg:w-[380px]">
                                    <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 shadow-sm">
                                        <div className="flex items-center justify-between mb-6">
                                            <div className="flex items-center gap-2 font-bold text-slate-800 text-sm">
                                                <Bot className="text-blue-600" size={18} /> ANALİZ ÖNİZLEME
                                            </div>
                                            <span className="text-xs font-medium text-slate-500 border border-slate-200 px-2 py-1 rounded-md bg-white">{strictness} Modu</span>
                                        </div>
                                        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm relative overflow-hidden">
                                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />
                                            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-sm italic text-slate-600 mb-4">
                                                "Müşteri dosyalarını güncelledim."
                                            </div>
                                            {vagueDetection && (
                                                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 flex gap-3">
                                                    <AlertTriangle className="text-amber-500 shrink-0 mt-0.5" size={16} />
                                                    <div>
                                                        <h5 className="text-xs font-bold text-amber-800 mb-1">Muğlak Giriş Tespit Edildi</h5>
                                                        <p className="text-xs text-amber-700 leading-relaxed">Hangi müşteri? Hangi dosyalar değiştirildi?</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Step 4 ── */}
                        {step === 4 && (
                            <div className="flex flex-col lg:flex-row gap-12">
                                <div className="flex-1 space-y-8">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">Gamification & Hedefler</h1>
                                        <p className="text-slate-500 text-lg leading-relaxed">Seriler, rozetler ve rekabet ile ekibini motive et.</p>
                                    </div>
                                    <div className="space-y-8">
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 mb-4">
                                                <Flame className="text-orange-500" size={20} /> Seri Yapılandırması
                                            </h3>
                                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
                                                <p className="font-bold text-slate-800 text-sm mb-4">"Aktif Gün" ne sayılır?</p>
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="number" min="1" max="20"
                                                        value={tasksPerDay}
                                                        onChange={e => setTasksPerDay(e.target.value)}
                                                        className="w-16 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-center focus:outline-none focus:border-blue-500"
                                                    />
                                                    <span className="text-sm text-slate-600">minimum görev/gün tamamlamak</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-800 mb-4">Ödüller & Görünürlük</h3>
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between p-4 border border-slate-200 rounded-2xl bg-white">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-50 text-blue-600"><Activity size={20} /></div>
                                                        <div>
                                                            <h4 className="font-bold text-slate-800 text-sm">Genel Liderlik Tablosu</h4>
                                                            <p className="text-xs text-slate-500 mt-0.5">En iyi performansçıları tüm takıma göster</p>
                                                        </div>
                                                    </div>
                                                    <button onClick={() => setPublicLeaderboards(v => !v)} className={toggleStyle(publicLeaderboards)}>
                                                        <div className={toggleKnob(publicLeaderboards)} />
                                                    </button>
                                                </div>
                                                <div className="flex items-center justify-between p-4 border border-slate-200 rounded-2xl bg-white">
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-50 text-amber-500"><Target size={20} /></div>
                                                        <div>
                                                            <h4 className="font-bold text-slate-800 text-sm">Rozet Ödülleri</h4>
                                                            <p className="text-xs text-slate-500 mt-0.5">Dönüm noktaları için otomatik rozet ver</p>
                                                        </div>
                                                    </div>
                                                    <button onClick={() => setBadgeRewards(v => !v)} className={toggleStyle(badgeRewards)}>
                                                        <div className={toggleKnob(badgeRewards)} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="w-full lg:w-[380px]">
                                    <div className="bg-blue-50 rounded-xl p-4 flex gap-3 text-sm text-slate-600">
                                        <Bot className="text-blue-600 shrink-0 mt-0.5" size={16} />
                                        <p>Gamification katılımı %40'a kadar artırır. Bu eşikleri daha sonra Ayarlar'dan düzenleyebilirsin.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Step 5 ── */}
                        {step === 5 && (
                            <div className="flex flex-col lg:flex-row gap-12">
                                <div className="flex-1 space-y-8">
                                    <div>
                                        <h1 className="text-4xl font-black text-slate-900 tracking-tight mb-3">İncele & Başlat</h1>
                                        <p className="text-slate-500 text-lg leading-relaxed">Neredeyse hazır! Ayarlarını gözden geçir ve yeni takımını başlat.</p>
                                    </div>
                                    {launchError && (
                                        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm">
                                            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                                            {launchError}
                                        </div>
                                    )}
                                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2 space-y-2">
                                        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between">
                                            <div className="flex gap-4">
                                                <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0"><Activity size={20} /></div>
                                                <div>
                                                    <p className="text-xs text-slate-500 font-medium mb-0.5">Takım Adı</p>
                                                    <h4 className="font-bold text-slate-800 text-lg">{name}</h4>
                                                    {industry && <p className="text-xs text-slate-400 mt-1">{industry}</p>}
                                                </div>
                                            </div>
                                            <button onClick={() => setStep(1)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Düzenle</button>
                                        </div>
                                        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between">
                                            <div className="flex gap-4">
                                                <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0"><Users size={20} /></div>
                                                <div>
                                                    <p className="text-xs text-slate-500 font-medium mb-0.5">Davet Edilenler</p>
                                                    <h4 className="font-bold text-slate-800 text-lg">{invites.filter(r => r.email.trim()).length} kişi</h4>
                                                    {invites.filter(r => r.email.trim()).length > 0 && (
                                                        <div className="flex flex-wrap gap-1 mt-2">
                                                            {invites.filter(r => r.email.trim()).slice(0, 3).map(r => (
                                                                <span key={r.id} className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{r.email}</span>
                                                            ))}
                                                            {invites.filter(r => r.email.trim()).length > 3 && (
                                                                <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">+{invites.filter(r => r.email.trim()).length - 3}</span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <button onClick={() => setStep(2)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Düzenle</button>
                                        </div>
                                        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm flex items-start justify-between">
                                            <div className="flex gap-4">
                                                <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center shrink-0"><Bot size={20} /></div>
                                                <div>
                                                    <p className="text-xs text-slate-500 font-medium mb-0.5">AI & Gamification</p>
                                                    <div className="flex flex-wrap gap-2 mt-1.5">
                                                        <span className="px-2 py-1 bg-purple-100 text-purple-700 text-[10px] font-bold rounded uppercase tracking-wider">AI {strictness}</span>
                                                        {publicLeaderboards && <span className="px-2 py-1 bg-amber-100 text-amber-700 text-[10px] font-bold rounded uppercase tracking-wider">Liderlik Tablosu</span>}
                                                        {badgeRewards && <span className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded uppercase tracking-wider">Rozetler Aktif</span>}
                                                    </div>
                                                </div>
                                            </div>
                                            <button onClick={() => setStep(3)} className="text-sm font-medium text-blue-600 hover:text-blue-700">Düzenle</button>
                                        </div>
                                    </div>
                                </div>
                                <div className="w-full lg:w-[380px]">
                                    <div className="bg-blue-50 rounded-2xl p-8 border border-blue-100 h-full flex flex-col items-center justify-center text-center">
                                        <div className="w-24 h-24 bg-white rounded-2xl shadow-sm flex items-center justify-center mb-6">
                                            <Rocket size={48} className="text-blue-600" />
                                        </div>
                                        <h2 className="text-2xl font-bold text-slate-900 mb-3">Fırlatmaya hazır!</h2>
                                        <p className="text-slate-600">Takım ortamın yapılandırıldı ve başlatılmaya hazır.</p>
                                    </div>
                                </div>
                            </div>
                        )}

                    </div>

                    {/* Footer */}
                    <div className="px-8 py-6 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-b-xl">
                        <button onClick={handleBack} disabled={isLaunching}
                            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-medium transition-colors disabled:opacity-50">
                            <ChevronLeft size={20} /> Geri
                        </button>
                        {step < 5 ? (
                            <button onClick={handleNext} disabled={step === 1 && !name.trim()}
                                className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                                Devam Et <ArrowRight size={18} />
                            </button>
                        ) : (
                            <button onClick={handleLaunch} disabled={isLaunching}
                                className="px-6 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg font-bold transition-colors shadow-sm flex items-center gap-2 disabled:opacity-70">
                                {isLaunching
                                    ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Başlatılıyor...</>
                                    : <><Rocket size={18} /> Takımı Başlat</>}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
