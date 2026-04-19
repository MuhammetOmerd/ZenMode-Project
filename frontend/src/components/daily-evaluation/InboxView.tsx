import React from 'react';
import Image from 'next/image';
import { Mail, MessageSquare, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useAppContext } from '@/components/daily-evaluation/context/AppContext';

export function InboxView() {
  const { notifications, markAllNotificationsRead, markNotificationRead } = useAppContext();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">Inbox</h2>
        <div className="flex gap-2">
          <button 
            onClick={markAllNotificationsRead}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors"
          >
            Mark all as read
          </button>
          <button className="text-sm font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors">Filter</button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="divide-y divide-slate-100">
          {notifications.map((notification) => (
            <div key={notification.id} className={`p-6 flex gap-4 transition-colors hover:bg-slate-50 cursor-pointer ${!notification.read ? 'bg-indigo-50/30' : ''}`}>
              <div className="flex-shrink-0 mt-1">
                {notification.avatar ? (
                  <Image src={notification.avatar} alt={notification.sender} width={40} height={40} className="rounded-full border-2 border-white shadow-sm object-cover" unoptimized />
                ) : (
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shadow-sm ${notification.type === 'alert' || notification.type === 'reminder' ? 'bg-amber-100' : 'bg-emerald-100'}`}>
                    {notification.type === 'alert' || notification.type === 'reminder' ? <AlertCircle className="text-amber-500" size={20} /> : <CheckCircle2 className="text-emerald-500" size={20} />}
                  </div>
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <h4 className={`text-sm font-bold ${!notification.read ? 'text-slate-900' : 'text-slate-700'}`}>
                    {notification.sender}
                  </h4>
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1">
                    <Clock size={12} />
                    {notification.time}
                  </span>
                </div>
                <p className={`text-sm ${!notification.read ? 'text-slate-800 font-medium' : 'text-slate-500'}`}>
                  {notification.content}
                </p>
                
                <div className="mt-3 flex gap-2">
                  {notification.type === 'message' && (
                    <button className="text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors shadow-sm">Reply</button>
                  )}
                  {notification.action && (
                    <button className="text-xs font-semibold bg-indigo-600 border border-indigo-600 text-white hover:bg-indigo-700 px-3 py-1.5 rounded-lg transition-colors shadow-sm">{notification.action}</button>
                  )}
                  {!notification.read && (
                    <button 
                      onClick={() => markNotificationRead(notification.id)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
              
              {!notification.read && (
                <div className="flex-shrink-0 flex items-center">
                  <div className="w-2.5 h-2.5 bg-indigo-600 rounded-full"></div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
