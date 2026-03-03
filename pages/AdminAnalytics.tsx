
import React, { useState, useMemo } from 'react';
import { useAppStore } from '../store';
import { Card, Button, Badge } from '../components/UI';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { UserRole, ProductStatus, User } from '../types';
import { Users, TrendingUp, Scale, Package, Calendar, Activity, ChevronRight, FileText } from 'lucide-react';

export const AdminAnalytics: React.FC = () => {
  const { users, products, auditLogs, billingRecords, selectedMaterial, selectedTaxMode } = useAppStore();
  const [timeRange, setTimeRange] = useState<'WEEKLY' | 'MONTHLY'>('WEEKLY');
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);

  const activeAdmins = users.filter(u => u.role !== UserRole.SUPER_ADMIN && u.role !== UserRole.CUSTOMER && u.verified);

  // Filter context-specific data
  const contextProducts = products.filter(p => 
    (selectedMaterial ? p.material === selectedMaterial : true) &&
    (selectedTaxMode ? p.taxMode === selectedTaxMode : true)
  );
  const contextBillingRecords = billingRecords.filter(b => 
    (selectedMaterial ? b.material === selectedMaterial : true) &&
    (selectedTaxMode ? b.taxMode === selectedTaxMode : true)
  );

  // Helper to extract numeric weight from log details if possible (e.g. for Collection)
  const extractWeightFromLog = (details: string): number => {
    const match = details.match(/(\d+(\.\d+)?)g/);
    return match ? parseFloat(match[1]) : 0;
  };

  // --- Aggregated Stats Calculation ---
  const adminStats = useMemo(() => {
    const now = new Date();
    const rangeStart = new Date();
    if (timeRange === 'WEEKLY') {
      rangeStart.setDate(now.getDate() - 7);
    } else {
      rangeStart.setDate(now.getDate() - 30);
    }

    return activeAdmins.map(admin => {
      let totalItems = 0;
      let totalWeight = 0;
      let pendingItems = 0;
      
      // Filter logs by time range
      const allMyLogs = auditLogs.filter(l => l.performedBy === admin.name);
      const myLogs = allMyLogs.filter(l => new Date(l.timestamp) >= rangeStart);
      
      // --- Performance Scoring Logic ---
      let score = 100;
      const flags: string[] = [];
      
      // 1. Accuracy & Error Rate
      const deletions = myLogs.filter(l => l.action.includes('DELETE') || l.action.includes('CANCEL') || l.action.includes('REJECT')).length;
      const edits = myLogs.filter(l => l.action.includes('EDIT') || l.details.toLowerCase().includes('correction')).length;
      
      if (deletions > 0) {
        score -= (deletions * 5); // Heavy penalty for deletions
        flags.push(`${deletions} Deletions Detected`);
      }
      if (edits > 2) {
        score -= (edits * 2);
        flags.push(`Frequent Edits/Corrections (${edits})`);
      }

      // 2. Late Night Activity (Discipline)
      const lateNightLogs = myLogs.filter(l => {
        const hour = new Date(l.timestamp).getHours();
        return hour < 6 || hour > 22;
      });
      if (lateNightLogs.length > 0) {
        score -= (lateNightLogs.length * 5);
        flags.push(`${lateNightLogs.length} Late Night Actions (Suspicious)`);
      }

      // 3. Manipulation Checks
      const manipulationLogs = myLogs.filter(l => 
        l.action.includes('MANUAL') || 
        l.action.includes('OVERRIDE') || 
        l.details.toLowerCase().includes('force')
      );
      if (manipulationLogs.length > 0) {
        score -= 20;
        flags.push('Potential Manipulation Detected');
      }

      // 4. Efficiency / Time Wasting
      // If active days exist but actions are very low
      const uniqueDays = new Set(myLogs.map(l => new Date(l.timestamp).toDateString())).size;
      const actionsPerDay = uniqueDays > 0 ? myLogs.length / uniqueDays : 0;
      
      if (uniqueDays > 0 && actionsPerDay < 5) {
        score -= 10;
        flags.push('Low Efficiency / Time Wasting');
      }

      // 5. Fake Login (Inferred)
      // If user has logged in recently but has 0 logs in the period
      if (myLogs.length === 0 && admin.lastLoginAt && new Date(admin.lastLoginAt) >= rangeStart) {
        score -= 15;
        flags.push('Fake Login / No Work Recorded');
      }

      // Cap Score
      score = Math.max(0, Math.min(100, score));

      // Determine Grade
      let grade = 'A';
      if (score < 60) grade = 'F';
      else if (score < 70) grade = 'D';
      else if (score < 80) grade = 'C';
      else if (score < 90) grade = 'B';


      // --- Role Specific Stats (Using Context Filtered Data where possible) ---
      if (admin.role === UserRole.STOCK_INTAKE_ADMIN) {
        // For intake, we count logs as "Actions", but we can't easily filter logs by material.
        // However, pending items CAN be filtered.
        myLogs.filter(l => l.action === 'STOCK_INTAKE').forEach(l => {
          totalItems++;
          totalWeight += extractWeightFromLog(l.details);
        });
        pendingItems = contextProducts.filter(p => p.status === ProductStatus.TAGGED).length;

      } else if (admin.role === UserRole.ALLOTMENT_ADMIN) {
        const allotmentLogs = myLogs.filter(l => l.action === 'ALLOTMENT');
        totalItems = allotmentLogs.length;
        
        pendingItems = contextProducts.filter(p => p.status === ProductStatus.IN_ADMIN_STOCK).length;

      } else if (admin.role === UserRole.BILLING_ADMIN) {
         const myBillLogs = myLogs.filter(l => l.action === 'BILLING_CREATE');
         totalItems += myBillLogs.length;

         // Filter for specific material collection logs
         const collectionAction = selectedMaterial === 'SILVER' ? 'SILVER_RECEIVED' : 'GOLD_RECEIVED';
         const myCollectionLogs = myLogs.filter(l => l.action === collectionAction);
         myCollectionLogs.forEach(l => {
           totalWeight += extractWeightFromLog(l.details);
         });

         pendingItems = contextProducts.filter(p => p.status === ProductStatus.CONFIRMED_BY_CUSTOMER).length;

      } else if (admin.role === UserRole.DELIVERY_ADMIN) {
          const myDispatchLogs = myLogs.filter(l => l.action === 'DISPATCH_PACKAGE');
          totalItems = myDispatchLogs.length;
          
          pendingItems = contextProducts.filter(p => p.status === ProductStatus.BILLED).length;
      }

      return {
        ...admin,
        totalItems,
        totalWeight,
        pendingItems,
        errorCount: deletions + edits, // Simplified error count for display
        score,
        grade,
        flags,
        logCount: myLogs.length,
        lastActive: myLogs.length > 0 ? myLogs[0].timestamp : null
      };
    });
  }, [activeAdmins, products, auditLogs, billingRecords, timeRange, selectedMaterial, contextProducts]);

  const selectedAdmin = selectedAdminId ? adminStats.find(a => a.id === selectedAdminId) : null;
  const selectedAdminLogs = selectedAdmin ? auditLogs.filter(l => l.performedBy === selectedAdmin.name) : []; // Show ALL logs for dossier, or filtered? Let's show filtered to match stats.
  const displayedLogs = selectedAdmin ? selectedAdminLogs.filter(l => {
     const now = new Date();
     const rangeStart = new Date();
     if (timeRange === 'WEEKLY') rangeStart.setDate(now.getDate() - 7);
     else rangeStart.setDate(now.getDate() - 30);
     return new Date(l.timestamp) >= rangeStart;
  }) : [];

  const chartData = adminStats.map(a => ({
    name: a.name.split(' ')[0],
    Items: a.totalItems,
    Score: a.score,
    Pending: a.pendingItems
  }));

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center pb-6 border-b border-slate-200">
         <div>
            <h2 className="text-3xl font-serif font-bold text-slate-900">Master Analytics</h2>
            <p className="text-slate-500 mt-1">Workforce performance, accuracy tracking, and operational efficiency.</p>
         </div>
         <div className="flex bg-slate-100 p-1 rounded-lg">
           <button 
             onClick={() => setTimeRange('WEEKLY')}
             className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${timeRange === 'WEEKLY' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
           >
             Weekly Report
           </button>
           <button 
             onClick={() => setTimeRange('MONTHLY')}
             className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${timeRange === 'MONTHLY' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
           >
             Monthly Report
           </button>
         </div>
      </div>

      {/* High Level Overview */}
      <div className="grid md:grid-cols-3 gap-8">
        <Card title="Operational Output (Units)" className="h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
              <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} />
              <Bar dataKey="Items" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Performance Score (0-100)" className="h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
              <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
              <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} />
              <Bar dataKey="Score" fill="#10b981" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Pending Workload" className="h-[350px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
              <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} />
              <Bar dataKey="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Sidebar Selector */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Users size={20} className="text-slate-500" />
            <h3 className="font-bold text-slate-900">Admin Roster</h3>
          </div>
          <div className="space-y-3">
            {adminStats.map(admin => (
              <button
                key={admin.id}
                onClick={() => setSelectedAdminId(admin.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 group relative overflow-hidden ${
                  selectedAdminId === admin.id 
                    ? 'bg-slate-900 border-slate-900 text-white shadow-lg' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:shadow-md'
                }`}
              >
                <div className="flex justify-between items-start relative z-10">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold ${
                      selectedAdminId === admin.id ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {admin.name.charAt(0)}
                    </div>
                    <div>
                      <p className={`font-bold text-sm ${selectedAdminId === admin.id ? 'text-white' : 'text-slate-900'}`}>{admin.name}</p>
                      <p className={`text-[10px] uppercase tracking-wider font-bold ${selectedAdminId === admin.id ? 'text-slate-400' : 'text-slate-400'}`}>
                        {admin.role.replace('_ADMIN', '').replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={16} className={`transition-transform ${selectedAdminId === admin.id ? 'text-gold-400' : 'text-slate-300'}`} />
                </div>
                
                {/* Mini Stats in card */}
                <div className="mt-4 grid grid-cols-2 gap-4 text-xs relative z-10">
                   <div>
                     <span className={`block opacity-60 ${selectedAdminId === admin.id ? 'text-slate-300' : 'text-slate-400'}`}>Items</span>
                     <span className="font-bold text-lg">{admin.totalItems}</span>
                   </div>
                   <div>
                     <span className={`block opacity-60 ${selectedAdminId === admin.id ? 'text-slate-300' : 'text-slate-400'}`}>Grade</span>
                     <span className={`font-bold text-lg ${admin.score < 70 ? 'text-red-400' : 'text-emerald-400'}`}>{admin.grade} ({admin.score})</span>
                   </div>
                   <div>
                     <span className={`block opacity-60 ${selectedAdminId === admin.id ? 'text-slate-300' : 'text-slate-400'}`}>Pending</span>
                     <span className="font-bold text-lg">{admin.pendingItems}</span>
                   </div>
                   <div>
                     <span className={`block opacity-60 ${selectedAdminId === admin.id ? 'text-slate-300' : 'text-slate-400'}`}>Errors</span>
                     <span className="font-bold text-lg">{admin.errorCount}</span>
                   </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Detail Panel */}
        <div className="lg:col-span-8">
           {selectedAdmin ? (
             <div className="space-y-6 animate-fade-in">
                {/* Header Stats */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                     <div className="flex items-center gap-2 mb-2 text-indigo-600">
                       <Package size={18} />
                       <span className="text-xs font-bold uppercase tracking-widest">Total Output</span>
                     </div>
                     <p className="text-3xl font-serif font-bold text-slate-900">{selectedAdmin.totalItems}</p>
                     <p className="text-xs text-slate-400 mt-1">Processed Units</p>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                     <div className="flex items-center gap-2 mb-2 text-emerald-600">
                       <Activity size={18} />
                       <span className="text-xs font-bold uppercase tracking-widest">Performance Grade</span>
                     </div>
                     <div className="flex items-baseline gap-2">
                        <p className={`text-3xl font-serif font-bold ${selectedAdmin.score >= 90 ? 'text-emerald-600' : selectedAdmin.score >= 70 ? 'text-amber-500' : 'text-red-500'}`}>
                            {selectedAdmin.grade}
                        </p>
                        <span className="text-sm text-slate-400">/ {selectedAdmin.score} pts</span>
                     </div>
                     <p className="text-xs text-slate-400 mt-1">{selectedAdmin.flags.length} Issues Detected</p>
                  </div>
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                     <div className="flex items-center gap-2 mb-2 text-amber-600">
                       <Calendar size={18} />
                       <span className="text-xs font-bold uppercase tracking-widest">Pending Work</span>
                     </div>
                     <p className="text-3xl font-serif font-bold text-slate-900">{selectedAdmin.pendingItems}</p>
                     <p className="text-xs text-slate-400 mt-1">Items in Queue</p>
                  </div>
                </div>

                {/* Performance Report Flags */}
                {selectedAdmin.flags.length > 0 && (
                   <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                       <h4 className="text-red-800 font-bold flex items-center gap-2 mb-2">
                           <Activity size={16} /> Attention Required
                       </h4>
                       <ul className="list-disc list-inside space-y-1">
                           {selectedAdmin.flags.map((flag, idx) => (
                               <li key={idx} className="text-sm text-red-700 font-medium">{flag}</li>
                           ))}
                       </ul>
                   </div>
                )}

                {/* Detailed Logs */}
                <Card title={`Operational Dossier (${timeRange === 'WEEKLY' ? 'Last 7 Days' : 'Last 30 Days'})`} className="min-h-[500px]">
                   <div className="overflow-hidden rounded-xl border border-slate-100">
                     <table className="w-full text-left text-sm">
                       <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-xs">
                         <tr>
                           <th className="p-4">Timestamp</th>
                           <th className="p-4">Action Type</th>
                           <th className="p-4">Detailed Description</th>
                         </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-100">
                         {displayedLogs.length === 0 ? (
                           <tr>
                             <td colSpan={3} className="p-8 text-center text-slate-400 italic">No activity recorded for this period.</td>
                           </tr>
                         ) : (
                           displayedLogs.map(log => (
                             <tr key={log.id} className="hover:bg-slate-50/50 transition-colors">
                               <td className="p-4 whitespace-nowrap text-slate-500 font-mono text-xs">
                                 {new Date(log.timestamp).toLocaleString()}
                               </td>
                               <td className="p-4">
                                 <Badge status={log.action} />
                               </td>
                               <td className="p-4 text-slate-700 max-w-md truncate">
                                 {log.details}
                               </td>
                             </tr>
                           ))
                         )}
                       </tbody>
                     </table>
                   </div>
                </Card>
             </div>
           ) : (
             <div className="h-full bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 p-12">
                <Users size={48} className="mb-4 opacity-50" />
                <p className="font-bold text-lg">Select an Administrator</p>
                <p className="text-sm">Click on an admin from the roster to view their full operational dossier.</p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};
