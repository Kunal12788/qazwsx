import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, Truck, ScanLine } from 'lucide-react';
import socket from '../socket';

interface DeliveryScannerProps {
  packageId: string;
}

const DeliveryScanner: React.FC<DeliveryScannerProps> = ({ packageId }) => {
  const [scannedItems, setScannedItems] = useState<string[]>([]);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [status, setStatus] = useState<'scanning' | 'completed'>('scanning');
  const [scanResult, setScanResult] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (packageId) {
      socket.emit('join_delivery', packageId);

      socket.on('delivery_state', (state: any) => {
        setScannedItems(state.scannedItems || []);
        setTotalItems(state.totalItems || 0);
        if (state.status === 'delivered') {
          setStatus('completed');
        }
      });

      socket.on('delivery_started', (state: any) => {
         setTotalItems(state.totalItems || 0);
      });

      socket.on('item_scanned', (data: { itemId: string, scannedItems: string[] }) => {
        setScannedItems(data.scannedItems);
      });

      socket.on('delivery_completed', () => {
        setStatus('completed');
      });

      return () => {
        socket.off('delivery_state');
        socket.off('delivery_started');
        socket.off('item_scanned');
        socket.off('delivery_completed');
      };
    }
  }, [packageId]);

  const handleScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (scanResult && packageId) {
      // Simulate scanning logic
      socket.emit('scan_item', { packageId, itemId: scanResult });
      setScanResult('');
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center justify-center">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center"
      >
        <div className="mb-6 flex justify-center">
          <div className="p-4 bg-blue-100 rounded-full">
            <Truck className="w-12 h-12 text-blue-600" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 mb-2">Delivery Scanner</h1>
        <p className="text-slate-500 mb-8">Scan items to verify delivery for Package #{packageId}</p>

        {status === 'completed' ? (
          <div className="bg-green-50 border border-green-200 rounded-xl p-6 mb-6">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-green-800">Delivery Verified</h3>
            <p className="text-green-600">All items have been successfully scanned and verified.</p>
          </div>
        ) : (
          <>
            <form onSubmit={handleScan} className="mb-8">
              <div className="relative">
                <ScanLine className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={scanResult || ''}
                  onChange={(e) => setScanResult(e.target.value)}
                  placeholder="Scan item barcode..."
                  className="w-full pl-12 pr-4 py-4 bg-slate-100 border-2 border-slate-200 rounded-xl focus:border-blue-500 focus:ring-0 outline-none transition-all text-lg"
                  autoFocus
                />
              </div>
              <button 
                type="submit"
                className="mt-4 w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors shadow-lg shadow-blue-200"
              >
                Submit Scan
              </button>
            </form>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider text-left">
                Scanned Items ({scannedItems.length} / {totalItems > 0 ? totalItems : '?'})
              </h3>
              <div className="bg-slate-50 rounded-xl border border-slate-100 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {scannedItems.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 italic">
                    No items scanned yet
                  </div>
                ) : (
                  scannedItems.map((item, index) => (
                    <div key={index} className="p-4 flex items-center gap-3">
                      <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                      <span className="font-mono text-slate-700">{item}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default DeliveryScanner;
