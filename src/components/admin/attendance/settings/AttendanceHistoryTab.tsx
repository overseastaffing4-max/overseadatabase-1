// src/components/admin/attendance/settings/AttendanceHistoryTab.tsx
import React, { useState, useEffect } from 'react';
import { History, RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '../../../../lib/supabase';

interface HistoryItem {
  id: string;
  admin_email: string;
  action: string;
  details: any;
  created_at: string;
}

export default function AttendanceHistoryTab() {
  const [logs, setLogs] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('audit_logs')
        .select('*')
        .or('action.ilike.%attendance%,action.ilike.%pointage%')
        .order('created_at', { ascending: false })
        .limit(200);
      setLogs(data || []);
    } catch (err) {
      console.error('Error loading attendance history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <History className="w-5 h-5 text-[#FC9905]" />
          Historique Attendance
        </h2>
        <button
          onClick={load}
          disabled={loading}
          className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-xs font-bold cursor-pointer disabled:opacity-50"
          title="Actualiser"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#FC9905]" />
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-500">
            Aucun événement enregistré.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4 text-left">Date</th>
                  <th className="py-3 px-4 text-left">Admin</th>
                  <th className="py-3 px-4 text-left">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="py-3 px-4 text-xs font-mono text-gray-600 dark:text-gray-400">
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-gray-900 dark:text-white">
                      {log.admin_email}
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-700 dark:text-gray-300">{log.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
