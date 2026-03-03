import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store';
import { Card, Button, Badge } from '../components/UI';
import { Truck, CheckCircle2, Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { DeliveryPackage } from '../types';
import socket from '../socket';

export const DeliveryManagement: React.FC = () => {
  const { products, customers, deliverPackage, markPackageCollected, deliveryPackages, addNotification, selectedMaterial, selectedTaxMode } = useAppStore();
  const [activeTab, setActiveTab] = useState<'TRANSIT' | 'DELIVERED'>('TRANSIT');

  // --- Delivery / Verification State ---
  const [liveProgress, setLiveProgress] = useState<Record<string, { scanned: number, total: number }>>({});

  // Filter packages based on session context
  const filteredPackages = deliveryPackages.filter(pkg => {
     // Find the first product in the package to check its material/tax mode
     // We assume all items in a package share the same context (safe assumption for this workflow)
     if (pkg.productIds.length === 0) return false;
     const firstProduct = products.find(p => p.id === pkg.productIds[0]);
     if (!firstProduct) return false;

     return (!selectedMaterial || firstProduct.material === selectedMaterial) && 
            (!selectedTaxMode || firstProduct.taxMode === selectedTaxMode);
  });

  const inTransitPackages = filteredPackages.filter(p => p.status === 'DISPATCHED');
  const deliveredPackages = filteredPackages.filter(p => p.status === 'DELIVERED');

  useEffect(() => {
    // Initialize active deliveries on server for all in-transit packages
    // This ensures the server has the correct totalItems count for progress tracking
    inTransitPackages.forEach(pkg => {
       socket.emit('start_delivery', {
          packageId: pkg.packageQrId,
          totalItems: pkg.productIds.length
       });
    });
  }, [inTransitPackages]);

  useEffect(() => {
    // Listen for real-time updates
    socket.on('item_scanned', (data: { itemId: string, scannedItems: string[] }) => {
       // Find which package this item belongs to
       const pkg = deliveryPackages.find(p => p.productIds.includes(data.itemId));
       if (pkg) {
          setLiveProgress(prev => ({
             ...prev,
             [pkg.packageQrId]: {
                scanned: data.scannedItems.length,
                total: pkg.productIds.length
             }
          }));

          // Also update local verification state if modal is open

       }
    });

    socket.on('delivery_completed', (data: any) => {
       // Auto-mark as delivered when customer completes scanning
       deliverPackage(data.packageQrId, 'CUSTOMER');
       addNotification('Delivery Verified', `Customer fully scanned Package ${data.packageQrId}. Marked as Delivered.`, 'success');
    });

    return () => {
       socket.off('item_scanned');
       socket.off('delivery_completed');
    };
  }, [deliveryPackages, addNotification, deliverPackage]);



  // --- Delivery Actions ---
  const exportDeliveryPDF = () => {
    if (!window.html2pdf) return;
    const element = document.getElementById('delivery-content-area');
    const opt = {
      margin: 10,
      filename: `Delivery_Report_${activeTab}_${new Date().toISOString().split('T')[0]}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };
    window.html2pdf().set(opt).from(element).save().then(() => {
      addNotification('Delivery Report Exported', 'Delivery logistics report downloaded.', 'success');
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center pb-6 border-b border-slate-200">
         <div>
            <h2 className="text-3xl font-serif font-bold text-slate-900">Delivery Logistics</h2>
            <p className="text-slate-500 mt-1">Group, Dispatch, and Verify Deliveries.</p>
         </div>
         <div className="flex items-center gap-4">
            <Button size="sm" variant="outline" onClick={exportDeliveryPDF}>
               <Download size={16} /> Export Report
            </Button>
            <div className="flex bg-slate-100 p-1 rounded-xl">
               <button 
                 onClick={() => setActiveTab('TRANSIT')}
                 className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeTab === 'TRANSIT' ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}
               >
                  <Truck size={16} /> In Transit
               </button>
               <button 
                 onClick={() => setActiveTab('DELIVERED')}
                 className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeTab === 'DELIVERED' ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}
               >
                  <CheckCircle2 size={16} /> Delivered
               </button>
            </div>
         </div>
      </div>

      <div id="delivery-content-area">
         {activeTab === 'TRANSIT' && (
            <div className="space-y-4">
               <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest">In Transit / Out for Delivery ({inTransitPackages.length})</h3>
               </div>
                  
                  {inTransitPackages.length === 0 ? (
                     <div className="p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                        No packages currently in transit.
                     </div>
                  ) : (
                     inTransitPackages.map(pkg => {
                        const cust = customers.find(c => c.id === pkg.customerId);
                        const progress = liveProgress[pkg.packageQrId];
                        const isScanning = progress && progress.scanned > 0;
                        
                        return (
                           <div key={pkg.packageQrId} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4 group hover:border-indigo-300 transition-colors">
                              <div className="flex items-center gap-4 flex-1">
                                 <div className="w-14 h-14 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 shrink-0 relative">
                                    <Truck size={24} />
                                    {isScanning && (
                                       <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                                       </span>
                                    )}
                                 </div>
                                 <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                       <span className="text-xs font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">{pkg.packageQrId}</span>
                                       {pkg.collectedAt ? (
                                          <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-bold uppercase flex items-center gap-1">
                                             <Truck size={10} /> Collected & Gone for Delivery
                                          </span>
                                       ) : (
                                          <span className="text-[10px] text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-bold uppercase">Ready for Dispatch</span>
                                       )}
                                    </div>
                                    <p className="font-bold text-slate-900 mt-1">{cust?.legalName}</p>
                                    <p className="text-xs text-slate-500 mb-1">{pkg.productIds.length} Items • Dispatched: {new Date(pkg.dispatchedAt).toLocaleTimeString()}</p>
                                    
                                    {/* Real-time Progress Bar */}
                                    {progress && (
                                       <div className="max-w-[200px] mt-2">
                                          <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 mb-1">
                                             <span className={isScanning ? "text-emerald-600 animate-pulse" : ""}>
                                                {isScanning ? "Customer Scanning..." : "Ready to Verify"}
                                             </span>
                                             <span>{progress.scanned} / {progress.total}</span>
                                          </div>
                                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                             <div 
                                                className="h-full bg-emerald-500 transition-all duration-500 ease-out" 
                                                style={{ width: `${(progress.scanned / progress.total) * 100}%` }}
                                             />
                                          </div>
                                       </div>
                                    )}
                                 </div>
                              </div>
                              <div className="flex items-center gap-4">
                                 <div className="flex items-center gap-2">
                                    {!pkg.collectedAt && (
                                       <Button 
                                          size="sm" 
                                          variant="secondary" 
                                          onClick={() => markPackageCollected(pkg.packageQrId)}
                                          className="border-slate-200 hover:bg-slate-100 text-slate-700"
                                       >
                                          <Truck size={16} /> Mark Collected
                                       </Button>
                                    )}
                                    <Button 
                                       size="sm" 
                                       variant="success" 
                                       onClick={() => deliverPackage(pkg.packageQrId, 'ADMIN')}
                                    >
                                       <CheckCircle2 size={16} /> Mark Delivered
                                    </Button>
                                 </div>
                              </div>
                           </div>
                        )
                     })
                  )}
            </div>
         )}

         {activeTab === 'DELIVERED' && (
            <Card className="overflow-hidden p-0">
               <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                     <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-xs border-b border-slate-200">
                        <tr>
                           <th className="p-4">Package Ref</th>
                           <th className="p-4">Customer</th>
                           <th className="p-4">Dispatched At</th>
                           <th className="p-4">In Transit At</th>
                           <th className="p-4">Delivered At</th>
                           <th className="p-4">Verified By</th>
                           <th className="p-4 text-right">Status</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {deliveredPackages.map(pkg => {
                           const cust = customers.find(c => c.id === pkg.customerId);
                           return (
                              <tr key={pkg.packageQrId} className="hover:bg-slate-50/50">
                                 <td className="p-4 font-mono font-bold text-indigo-600">{pkg.packageQrId}</td>
                                 <td className="p-4">
                                    <p className="font-bold text-slate-900">{cust?.legalName}</p>
                                    <p className="text-xs text-slate-500">{cust?.city}</p>
                                 </td>
                                 <td className="p-4 text-xs text-slate-600">
                                    {new Date(pkg.dispatchedAt).toLocaleString()}
                                 </td>
                                 <td className="p-4 text-xs text-slate-600">
                                    {new Date(pkg.dispatchedAt).toLocaleString()}
                                 </td>
                                 <td className="p-4 text-xs text-emerald-600 font-bold">
                                    {pkg.deliveredAt ? new Date(pkg.deliveredAt).toLocaleString() : '-'}
                                 </td>
                                 <td className="p-4">
                                    <div className="flex flex-col gap-2">
                                       {/* Admin Verification */}
                                       <div className={`flex items-center gap-2 text-xs ${pkg.adminVerifiedAt ? 'text-slate-700' : 'text-slate-400'}`}>
                                          <ShieldCheck size={14} className={pkg.adminVerifiedAt ? 'text-blue-600' : 'text-slate-300'} />
                                          <span className="font-medium">Admin:</span>
                                          {pkg.adminVerifiedAt ? (
                                             <div className="flex flex-col items-start">
                                                <span className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-bold">Verified</span>
                                                <span className="text-[10px] text-slate-500 mt-0.5">by {pkg.adminVerifiedBy || 'Admin'}</span>
                                             </div>
                                          ) : (
                                             <span>Pending</span>
                                          )}
                                       </div>

                                       {/* Customer Verification */}
                                       <div className={`flex items-center gap-2 text-xs ${pkg.customerVerifiedAt ? 'text-emerald-700' : 'text-slate-400'}`}>
                                          <CheckCircle2 size={14} className={pkg.customerVerifiedAt ? 'text-emerald-600' : 'text-slate-300'} />
                                          <span className="font-medium">Customer:</span>
                                          {pkg.customerVerifiedAt ? (
                                             <span className="text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-bold">Verified</span>
                                          ) : (
                                             <span>Pending</span>
                                          )}
                                       </div>
                                    </div>
                                 </td>
                                 <td className="p-4 text-right">
                                    <Badge status="DELIVERED" />
                                 </td>
                              </tr>
                           )
                        })}
                     </tbody>
                  </table>
               </div>
            </Card>
         )}
      </div>
    </div>
  );
};
