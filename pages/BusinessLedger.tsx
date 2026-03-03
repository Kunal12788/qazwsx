
import React, { useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { Card, Badge, Input, Select } from '../components/UI';
import { 
  IndianRupee, 
  TrendingUp, 
  Scale, 
  Search, 
  Filter, 
  Download,
  ArrowRight,
  Gem,
  Settings,
  Save,
  Calendar
} from 'lucide-react';
import { ProductStatus } from '../types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

export const BusinessLedger: React.FC = () => {
  const { products, customers, billingRecords, settings, updateMakingCostSettings, selectedMaterial, selectedTaxMode } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [ledgerMaterial, setLedgerMaterial] = useState<string>('ALL');
  const [ledgerTaxMode, setLedgerTaxMode] = useState<string>('ALL');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [effectiveDate, setEffectiveDate] = useState<string>(new Date().toISOString().slice(0, 16));
  
  // Local state for settings inputs
  const [plainRate, setPlainRate] = useState(settings.standardMakingRatePlain || 0);
  const [stoneRate, setStoneRate] = useState(settings.standardMakingRateStone || 0);
  const [costGstPercent, setCostGstPercent] = useState(settings.costGstPercent || 0);
  const [showSettings, setShowSettings] = useState(false);

  const handleSaveRates = () => {
    updateMakingCostSettings(plainRate, stoneRate, costGstPercent, effectiveDate);
    setShowSettings(false);
  };

  // --- History Stats Calculation ---
  const historyStats = useMemo(() => {
      const history = settings.costHistory || [];
      // Sort descending for display
      const sortedHistory = [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      return sortedHistory.map((entry, index) => {
          // Calculate range for this entry
          const startDate = new Date(entry.date).getTime();
          const nextEntry = index > 0 ? sortedHistory[index - 1] : null;
          const endDate = nextEntry ? new Date(nextEntry.date).getTime() : Infinity;
          
          const matchingProducts = products.filter(p => {
              const pDate = new Date(p.createdAt).getTime();
              return pDate >= startDate && pDate < endDate && 
                     p.material === selectedMaterial && 
                     p.taxMode === selectedTaxMode;
          });
          
          const count = matchingProducts.length;
          const totalWeight = matchingProducts.reduce((sum, p) => sum + p.totalWeight, 0);
          
          return {
              ...entry,
              count,
              totalWeight
          };
      });
  }, [settings.costHistory, products, selectedMaterial, selectedTaxMode]);

  // --- Data Processing Engine ---
  const ledgerData = useMemo(() => {
    // We filter products that have at least reached ALLOTTED status as "Transactions"
    // AND match the current session context (if set)
    const activeTransactions = products.filter(p => 
        p.status !== ProductStatus.IN_ADMIN_STOCK && 
        p.status !== ProductStatus.SUSPENDED &&
        (selectedMaterial ? p.material === selectedMaterial : true) &&
        (selectedTaxMode ? p.taxMode === selectedTaxMode : true) &&
        (ledgerMaterial !== 'ALL' ? p.material === ledgerMaterial : true) &&
        (ledgerTaxMode !== 'ALL' ? p.taxMode === ledgerTaxMode : true)
    );

    return activeTransactions.map(product => {
      const customer = customers.find(c => c.id === product.customerId);
      // Find the bill that contains this product item
      const bill = billingRecords.find(b => b.items.some(i => i.productId === product.id));
      const billItem = bill ? bill.items.find(i => i.productId === product.id) : null;
      
      // Calculate Financials
      // If billed, use bill item data. If not, estimate.
      // EXCEPTION: If Delivered but NOT Billed, do not show values (User Request)
      const isDelivered = product.status === ProductStatus.DELIVERED;
      const isBilled = !!bill;
      
      // Use product's material to determine rate, falling back to session if needed (though product.material should always exist)
      const itemMaterial = product.material || selectedMaterial || 'GOLD';
      const currentRate = itemMaterial === 'SILVER' ? (settings.silverRatePer10Gm || 0) : settings.goldRatePer10Gm;

      let appliedRate = 0;
      let goldRevenue = 0;
      let makingRevenue = 0;
      let makingPercentage = 0;
      let totalTurnover = 0;
      let taxAmount = 0;

      if (isDelivered && !isBilled) {
         // Zero values for Delivered & Unbilled
         appliedRate = currentRate; // Show current rate for reference
         goldRevenue = 0;
         makingRevenue = 0;
         makingPercentage = 0;
         totalTurnover = 0;
         taxAmount = 0;
      } else {
         appliedRate = billItem ? billItem.appliedRate : currentRate;
         goldRevenue = billItem ? billItem.goldValue : (product.goldWeight * (currentRate / 10));
         
         if (billItem) {
            makingRevenue = billItem.makingChargeAmount;
            makingPercentage = billItem.makingChargePercent;
            taxAmount = billItem.taxAmount || 0;
         } else {
            // Estimated making charge (e.g. default 12%) for projection
            makingPercentage = 12; 
            makingRevenue = (goldRevenue * 12) / 100;
            // Estimated Tax (e.g. 3% on total) - Optional, but let's keep it 0 for unbilled to be safe or estimate it?
            // Request asked for "gst collected", which implies actuals. So 0 for unbilled.
            taxAmount = 0;
         }
         totalTurnover = goldRevenue + makingRevenue;
      }

      // --- NEW COST LOGIC ---
      // Helper for historical rates
      const getHistoricalRates = (dateStr: string) => {
          const targetDate = new Date(dateStr).getTime();
          const history = settings.costHistory || [];
          
          // If no history, use current settings as fallback
          if (history.length === 0) {
               return {
                   plainRate: settings.standardMakingRatePlain || 0,
                   stoneRate: settings.standardMakingRateStone || 0,
                   gstPercent: settings.costGstPercent || 0
               };
          }

          const sortedHistory = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          let applicable = sortedHistory[0];
          
          for (const entry of sortedHistory) {
              if (new Date(entry.date).getTime() <= targetDate) {
                  applicable = entry;
              } else {
                  break;
              }
          }
          return {
              plainRate: applicable.plainRate,
              stoneRate: applicable.stoneRate,
              gstPercent: applicable.gstPercent
          };
      };

      const rates = getHistoricalRates(product.createdAt);
      
      // Category 1: No stones (Plain)
      // Category 2: With stones (Studded)
      const hasStones = product.stoneWeight > 0;
      const applicableRate = hasStones ? rates.stoneRate : rates.plainRate;
      const applicableGst = rates.gstPercent;
      
      // Cost is Rate * Gross Weight (Total Weight) usually, or Gold Weight? 
      // Usually making charges are on Gross Weight for studded items or Gold Weight for plain. 
      // Let's assume Total Weight for simplicity as it represents the "piece".
      const makingCost = applicableRate * product.totalWeight;
      const costWithGst = makingCost + (makingCost * applicableGst / 100);
      
      const profit = makingRevenue - makingCost;

      return {
        id: product.id,
        date: product.createdAt,
        productName: product.type,
        barcode: product.barcodeId,
        purity: product.purity,
        weight: product.goldWeight,
        totalWeight: product.totalWeight,
        stoneWeight: product.stoneWeight,
        material: product.material,
        taxMode: product.taxMode,
        hasStones,
        customerName: customer ? customer.legalName : 'Unknown',
        adminName: product.allottedBy || 'System',
        status: product.status,
        rateApplied: appliedRate,
        makingPercent: makingPercentage,
        goldRevenue,
        makingRevenue,
        makingCost,
        costWithGst,
        profit,
        totalTurnover,
        taxAmount,
        valueWithGst: totalTurnover + taxAmount,
        isBilled: !!bill,
        isPaid: bill?.status === 'COMPLETED' // Bill level status
      };
    });
  }, [products, customers, billingRecords, settings, selectedMaterial, selectedTaxMode, ledgerMaterial, ledgerTaxMode]);

  // --- Aggregate Totals ---
  const totals = useMemo(() => {
    return ledgerData.reduce((acc, item) => {
      // Only count actual turnover if billed, otherwise it's projected
      if (item.isBilled) {
        acc.realizedTurnover += item.totalTurnover;
        acc.realizedProfit += item.profit;
        acc.goldRevenue += item.goldRevenue;
        acc.totalGstCollected += item.taxAmount;
      } else {
        acc.projectedTurnover += item.totalTurnover;
      }
      acc.totalWeight += item.weight;
      return acc;
    }, { realizedTurnover: 0, realizedProfit: 0, goldRevenue: 0, projectedTurnover: 0, totalWeight: 0, totalGstCollected: 0 });
  }, [ledgerData]);

  // --- Chart Data ---
  const typeDistribution = useMemo(() => {
    const dist: Record<string, number> = {};
    ledgerData.forEach(item => {
      dist[item.productName] = (dist[item.productName] || 0) + item.totalTurnover;
    });
    return Object.keys(dist).map(key => ({ name: key, value: dist[key] }));
  }, [ledgerData]);

  const filteredLedger = ledgerData.filter(item => {
    const matchesSearch = 
      item.customerName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      item.barcode.includes(searchTerm) ||
      item.adminName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'ALL' ? true : item.status === filterStatus;
    
    const matchesDate = selectedDate ? new Date(item.date).toISOString().split('T')[0] === selectedDate : true;
    
    // Only show items that are billed and have a known customer
    const isBilled = item.isBilled;
    const isKnownCustomer = item.customerName !== 'Unknown';

    return matchesSearch && matchesStatus && matchesDate && isBilled && isKnownCustomer;
  });

  const COLORS = ['#0f172a', '#334155', '#475569', '#64748b', '#94a3b8', '#d97706'];

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center pb-6 border-b border-slate-200">
         <div>
            <h2 className="text-3xl font-serif font-bold text-slate-900">Business Ledger</h2>
            <p className="text-slate-500 mt-1">Financial intelligence, transaction lifecycle, and profit analysis.</p>
         </div>
         <div className="flex gap-2">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-2 px-4 py-2 border rounded-xl font-bold text-xs uppercase tracking-wide shadow-sm transition-colors ${showSettings ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
               <Settings size={16} /> Cost Configuration
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 font-bold text-xs uppercase tracking-wide hover:bg-slate-50 shadow-sm">
               <Download size={16} /> Export Report
            </button>
         </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-indigo-50/50 border border-indigo-100 p-6 rounded-2xl animate-in fade-in slide-in-from-top-4">
           <div className="flex items-center gap-2 mb-4">
              <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
                 <Scale size={18} />
              </div>
              <div>
                 <h3 className="font-bold text-slate-900">Making Cost Configuration</h3>
                 <p className="text-xs text-slate-500">Set the standard cost incurred by the business for manufacturing.</p>
              </div>
           </div>
           
           <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-end">
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Effective Date</label>
                 <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400"><Calendar size={14} /></span>
                    <input 
                       type="datetime-local" 
                       value={effectiveDate}
                       onChange={(e) => setEffectiveDate(e.target.value)}
                       className="w-full pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                    />
                 </div>
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Plain Jewelry Cost (Per Gram)</label>
                 <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-serif">₹</span>
                    <input 
                       type="number" 
                       value={plainRate}
                       onChange={(e) => setPlainRate(Number(e.target.value))}
                       className="w-full pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                       placeholder="0"
                    />
                 </div>
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Stone/Studded Cost (Per Gram)</label>
                 <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-serif">₹</span>
                    <input 
                       type="number" 
                       value={stoneRate}
                       onChange={(e) => setStoneRate(Number(e.target.value))}
                       className="w-full pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                       placeholder="0"
                    />
                 </div>
              </div>
              <div>
                 <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">My Cost GST (%)</label>
                 <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-serif">%</span>
                    <input 
                       type="number" 
                       value={costGstPercent}
                       onChange={(e) => setCostGstPercent(Number(e.target.value))}
                       className="w-full pl-8 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                       placeholder="0"
                    />
                 </div>
              </div>
              <button 
                 onClick={handleSaveRates}
                 className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
              >
                 <Save size={16} /> Save Rates
              </button>
           </div>

           {/* History Table */}
           <div className="mt-8 border-t border-indigo-200 pt-6">
              <h4 className="font-bold text-slate-900 mb-4 text-sm uppercase tracking-wide">Cost History & Impact</h4>
              <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                      <thead>
                          <tr className="text-xs text-slate-500 border-b border-indigo-200">
                              <th className="py-2 font-bold uppercase tracking-wider">Effective From</th>
                              <th className="py-2 font-bold uppercase tracking-wider">Plain Rate</th>
                              <th className="py-2 font-bold uppercase tracking-wider">Stone Rate</th>
                              <th className="py-2 font-bold uppercase tracking-wider">GST %</th>
                              <th className="py-2 font-bold uppercase tracking-wider text-right">Pieces</th>
                              <th className="py-2 font-bold uppercase tracking-wider text-right">Total Weight</th>
                          </tr>
                      </thead>
                      <tbody>
                          {historyStats.map((entry, idx) => (
                              <tr key={idx} className="text-sm border-b border-indigo-100 last:border-0 hover:bg-indigo-100/50 transition-colors">
                                  <td className="py-3 font-mono text-slate-600">{new Date(entry.date).toLocaleString()}</td>
                                  <td className="py-3 font-mono text-slate-900">₹{entry.plainRate}</td>
                                  <td className="py-3 font-mono text-slate-900">₹{entry.stoneRate}</td>
                                  <td className="py-3 font-mono text-slate-900">{entry.gstPercent}%</td>
                                  <td className="py-3 font-mono text-slate-600 text-right">{entry.count}</td>
                                  <td className="py-3 font-mono text-slate-600 text-right">{entry.totalWeight.toFixed(3)}g</td>
                              </tr>
                          ))}
                          {historyStats.length === 0 && (
                              <tr>
                                  <td colSpan={6} className="py-4 text-center text-slate-400 text-xs italic">No history recorded yet.</td>
                              </tr>
                          )}
                      </tbody>
                  </table>
              </div>
           </div>
        </div>
      )}

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-slate-900 p-6 rounded-2xl shadow-lg shadow-slate-900/20 text-white relative overflow-hidden">
           <div className="relative z-10">
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Total Turnover (Realized)</p>
              <p className="text-3xl font-serif font-bold text-white">₹{totals.realizedTurnover.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                <span className="text-emerald-400 font-bold">+₹{totals.projectedTurnover.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                <span>in pipeline</span>
              </div>
           </div>
           <IndianRupee className="absolute -bottom-4 -right-4 text-white/5 w-32 h-32" />
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-soft relative overflow-hidden">
           <div className="relative z-10">
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-2">Net Profit (After Cost)</p>
              <p className="text-3xl font-serif font-bold text-indigo-600">₹{totals.realizedProfit.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                 <TrendingUp size={14} className="text-emerald-500" />
                 <span>Revenue - Making Cost</span>
              </div>
           </div>
           <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-[100px] -mr-4 -mt-4 opacity-50"></div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-soft relative overflow-hidden">
           <div className="relative z-10">
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-2">GST Collected</p>
              <p className="text-3xl font-serif font-bold text-slate-800">₹{totals.totalGstCollected.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                 <Scale size={14} className="text-purple-500" />
                 <span>Total Tax Revenue</span>
              </div>
           </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-soft relative overflow-hidden">
           <div className="relative z-10">
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-2">Total {selectedMaterial === 'SILVER' ? 'Silver' : 'Gold'} Sold</p>
              <p className="text-3xl font-serif font-bold text-slate-800">{totals.totalWeight.toFixed(2)} <span className="text-lg text-slate-400">g</span></p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                 <Gem size={14} className="text-blue-400" />
                 <span>Across all types</span>
              </div>
           </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
         {/* Chart */}
         <Card title="Revenue Distribution" className="lg:col-span-1 h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
               <PieChart>
                  <Pie
                    data={typeDistribution}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {typeDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                     contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                     formatter={(value: number) => `₹${value.toLocaleString()}`}
                  />
               </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-2 justify-center mt-4">
               {typeDistribution.map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-1 text-[10px] uppercase font-bold text-slate-500">
                     <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                     {entry.name}
                  </div>
               ))}
            </div>
         </Card>

         {/* Ledger Table */}
         <Card title="Master Transaction Ledger" className="lg:col-span-2 h-[600px] flex flex-col">
            <div className="flex flex-wrap gap-4 mb-4">
               <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-3 text-slate-400" size={16} />
                  <input 
                     type="text" 
                     placeholder="Search customer, admin, barcode..." 
                     className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200"
                     value={searchTerm}
                     onChange={e => setSearchTerm(e.target.value)}
                  />
               </div>
               <div className="relative w-40">
                  <Calendar className="absolute left-3 top-3 text-slate-400" size={16} />
                  <input 
                     type="date" 
                     className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 text-slate-600"
                     value={selectedDate}
                     onChange={e => setSelectedDate(e.target.value)}
                  />
               </div>
               <div className="relative w-36">
                  <Filter className="absolute left-3 top-3 text-slate-400" size={16} />
                  <select 
                     className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 appearance-none"
                     value={ledgerMaterial}
                     onChange={e => setLedgerMaterial(e.target.value)}
                  >
                     <option value="ALL">All Materials</option>
                     <option value="GOLD">Gold</option>
                     <option value="SILVER">Silver</option>
                  </select>
               </div>
               <div className="relative w-36">
                  <Filter className="absolute left-3 top-3 text-slate-400" size={16} />
                  <select 
                     className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 appearance-none"
                     value={ledgerTaxMode}
                     onChange={e => setLedgerTaxMode(e.target.value)}
                  >
                     <option value="ALL">All Tax Modes</option>
                     <option value="GST">GST</option>
                     <option value="NON_GST">Non-GST</option>
                  </select>
               </div>
               <div className="relative w-40">
                  <Filter className="absolute left-3 top-3 text-slate-400" size={16} />
                  <select 
                     className="w-full pl-10 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-slate-200 appearance-none"
                     value={filterStatus}
                     onChange={e => setFilterStatus(e.target.value)}
                  >
                     <option value="ALL">All Statuses</option>
                     <option value={ProductStatus.BILLED}>Billed</option>
                     <option value={ProductStatus.COMPLETED}>Paid & Complete</option>
                  </select>
               </div>
            </div>

            <div className="overflow-auto flex-1 rounded-xl border border-slate-100">
               <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-xs sticky top-0 z-10">
                     <tr>
                        <th className="p-4 bg-slate-50">Customer / Item</th>
                        <th className="p-4 bg-slate-50">Progress</th>
                        <th className="p-4 bg-slate-50">My Cost (Inc. GST)</th>
                        <th className="p-4 bg-slate-50">Profit (Excl. GST)</th>
                        <th className="p-4 bg-slate-50 text-right">Value (Excl. GST)</th>
                        <th className="p-4 bg-slate-50 text-right">Value (Inc. GST)</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {filteredLedger.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                           <td className="p-4">
                              <div className="flex flex-col">
                                 <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900">{item.customerName}</span>
                                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${item.material === 'SILVER' ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-700'}`}>
                                       {item.material}
                                    </span>
                                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${item.taxMode === 'GST' ? 'bg-indigo-100 text-indigo-700' : 'bg-rose-100 text-rose-700'}`}>
                                       {item.taxMode === 'GST' ? 'GST' : 'Non-GST'}
                                    </span>
                                 </div>
                                 <span className="text-xs text-slate-500 mt-1">{item.productName} • {item.weight}g • {item.purity}</span>
                                 <span className="text-[10px] text-slate-400 font-mono mt-1">{item.barcode}</span>
                              </div>
                           </td>
                           <td className="p-4">
                              <div className="space-y-2">
                                 <Badge status={item.status} />
                                 <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                                    <span>By: {item.adminName}</span>
                                 </div>
                              </div>
                           </td>
                           <td className="p-4">
                              <div className="flex flex-col gap-1">
                                 <span className="font-mono text-slate-700">₹{Math.round(item.costWithGst).toLocaleString()}</span>
                                 <div className="flex items-center gap-2">
                                    <span className={`w-fit text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase ${item.hasStones ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-700'}`}>
                                       {item.hasStones ? 'Stone' : 'Plain'}
                                    </span>
                                    <span className="text-[9px] text-slate-400">Base: ₹{Math.round(item.makingCost).toLocaleString()}</span>
                                 </div>
                              </div>
                           </td>
                           <td className="p-4">
                              <div className={`font-mono font-bold ${item.profit >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                 {item.profit >= 0 ? '+' : ''}₹{Math.round(item.profit).toLocaleString()}
                              </div>
                           </td>
                           <td className="p-4 text-right">
                              <span className="font-mono font-bold text-slate-700">₹{Math.round(item.totalTurnover).toLocaleString()}</span>
                           </td>
                           <td className="p-4 text-right">
                              <span className={`text-lg font-serif font-bold ${item.isPaid ? 'text-slate-900' : 'text-slate-400'}`}>
                                 ₹{Math.round(item.valueWithGst).toLocaleString()}
                              </span>
                              {item.isPaid && <div className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider flex justify-end items-center gap-1"><ArrowRight size={10} /> Paid</div>}
                           </td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </Card>
      </div>
    </div>
  );
};
