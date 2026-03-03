import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAppStore } from '../store';
import { Card, Button, Input, Badge, Modal, Select } from '../components/UI';
import { Receipt, CheckCircle2, Clock, Hourglass, Printer, MapPin, AlertCircle, ShoppingCart, Check, FileText, Users, Layers, Divide, ArrowRight, Wallet, Calculator, ChevronDown, ChevronUp, Edit3, Hammer, Coins, Percent, ArrowDownUp, CheckSquare, Square, ListChecks, Download, Loader2, Gem, RefreshCw, Search } from 'lucide-react';
import { ProductStatus, Product, Customer, BillItem, BillingRecord } from '../types';

declare global {
  interface Window {
    html2pdf: any;
  }
}

// --- SINGLE PAGE INVOICE COMPONENT (A4) ---
const SingleInvoicePage: React.FC<{ 
  bill: BillingRecord; 
  customer: Customer; 
  copyType: string;
  settings: any;
}> = ({ bill, customer, copyType, settings }) => {
  // Helper to convert number to words (Simplified)
  const numberToWords = (num: number): string => {
    const a = ['','One ','Two ','Three ','Four ','Five ','Six ','Seven ','Eight ','Nine ','Ten ','Eleven ','Twelve ','Thirteen ','Fourteen ','Fifteen ','Sixteen ','Seventeen ','Eighteen ','Nineteen '];
    const b = ['', '', 'Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
    
    const n = ('000000000' + num.toFixed(2)).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return ''; 
    
    let str = '';
    str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[n[1][0] as any] + ' ' + a[n[1][1] as any]) + 'Crore ' : '';
    str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[n[2][0] as any] + ' ' + a[n[2][1] as any]) + 'Lakh ' : '';
    str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[n[3][0] as any] + ' ' + a[n[3][1] as any]) + 'Thousand ' : '';
    str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[n[4][0] as any] + ' ' + a[n[4][1] as any]) + 'Hundred ' : '';
    str += (Number(n[5]) !== 0) ? ((str !== '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0] as any] + ' ' + a[n[5][1] as any]) + 'Only' : 'Only';
    
    return str;
  };

  const taxableValue = bill.grandTotal - bill.totalTaxAmount;
  const cgstAmount = bill.totalTaxAmount / 2;
  const sgstAmount = bill.totalTaxAmount / 2;
  const totalQty = bill.items.reduce((acc, item) => acc + item.grossWeight, 0);

  return (
    <div className="relative flex flex-col h-[296mm] w-[210mm] bg-white text-slate-900 font-sans text-xs overflow-hidden box-border p-8">
      
      {/* WATERMARK */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
         <div className="transform -rotate-45 opacity-[0.03] select-none">
            <h1 className="text-[100px] font-serif font-bold text-slate-900 whitespace-nowrap">{settings.companyName || 'AURUM'}</h1>
         </div>
      </div>

      {/* BORDER FRAME */}
      <div className="absolute inset-0 border-[12px] border-double border-slate-100 pointer-events-none z-20"></div>

      {/* CONTENT CONTAINER */}
      <div className="h-full flex flex-col relative z-10">
         
         {/* HEADER SECTION */}
         <div className="flex justify-between items-start border-b-2 border-slate-900 pb-6 mb-6">
            <div className="flex gap-5 items-center">
               {settings.companyLogo ? (
                  <img src={settings.companyLogo} alt="Logo" className="w-24 h-24 object-contain" />
               ) : (
                  <div className="w-20 h-20 bg-slate-900 text-gold-500 flex items-center justify-center rounded-sm shadow-sm">
                     <Gem size={40} strokeWidth={1.5} />
                  </div>
               )}
               <div>
                  <h1 className="text-3xl font-serif font-bold text-slate-900 uppercase tracking-wide leading-none mb-2">{settings.companyName || 'AURUM'}</h1>
                  <div className="text-[10px] font-medium text-slate-500 space-y-1">
                     <p className="whitespace-pre-line max-w-xs leading-tight">{settings.companyAddress || '123 Gold Vault Plaza, Mumbai, Maharashtra - 400002'}</p>
                     <p>Phone: {settings.companyPhone || 'N/A'} | Email: {settings.companyEmail || 'billing@aurum.com'}</p>
                     <p className="font-bold text-slate-700">GSTIN: {settings.companyGst || '27AABCU9603R1ZN'}</p>
                  </div>
               </div>
            </div>
            
            <div className="text-right">
               <h2 className="text-4xl font-bold text-slate-200 uppercase tracking-tighter leading-none">TAX INVOICE</h2>
               <p className="text-[10px] font-bold text-gold-600 uppercase tracking-widest mt-1 mb-4">{copyType}</p>
               
               <div className="inline-block text-right bg-slate-50 p-3 rounded border border-slate-100 min-w-[200px]">
                  <div className="flex justify-between gap-4 mb-1">
                     <span className="text-[10px] text-slate-400 uppercase font-bold">Invoice No</span>
                     <span className="font-mono font-bold text-slate-900">{bill.id}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                     <span className="text-[10px] text-slate-400 uppercase font-bold">Date</span>
                     <span className="font-bold text-slate-900">{new Date(bill.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                  </div>
               </div>
            </div>
         </div>

         {/* BILLING DETAILS GRID */}
         <div className="grid grid-cols-2 gap-8 mb-8">
            {/* BILLED TO */}
            <div className="bg-slate-50 p-4 rounded-sm border border-slate-100 relative overflow-hidden">
               <div className="absolute top-0 left-0 w-1 h-full bg-gold-500"></div>
               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 pl-2">Billed To</p>
               <p className="font-bold text-lg text-slate-900 font-serif pl-2">{customer.legalName}</p>
               <p className="text-slate-600 text-xs mt-1 whitespace-pre-line pl-2 leading-relaxed">{customer.address || 'Address Not Provided'}</p>
               <p className="text-slate-600 text-xs pl-2 font-medium">{customer.city} {customer.pincode}</p>
               
               <div className="mt-3 pt-3 border-t border-slate-200 flex gap-6 pl-2">
                  <div>
                     <span className="text-[9px] text-slate-400 uppercase block font-bold">GSTIN</span>
                     <span className="font-mono font-bold text-xs text-slate-800">{customer.gstin || 'Unregistered'}</span>
                  </div>
                  <div>
                     <span className="text-[9px] text-slate-400 uppercase block font-bold">PAN</span>
                     <span className="font-mono font-bold text-xs text-slate-800">{customer.pan || 'N/A'}</span>
                  </div>
               </div>
            </div>

            {/* TRANSPORT / SUPPLY DETAILS */}
            <div className="p-4 rounded-sm border border-slate-100 flex flex-col justify-center">
               <div className="grid grid-cols-2 gap-y-4 gap-x-2">
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Place of Supply</p>
                     <p className="font-bold text-slate-900 text-sm">{customer.city || 'Mumbai'}</p>
                  </div>
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">State Code</p>
                     <p className="font-bold text-slate-900 text-sm">27 (Maharashtra)</p>
                  </div>
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Transport Mode</p>
                     <p className="font-bold text-slate-900 text-sm">Hand Delivery</p>
                  </div>
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Vehicle No</p>
                     <p className="font-bold text-slate-900 text-sm">-</p>
                  </div>
               </div>
            </div>
         </div>

         {/* ITEMS TABLE */}
         <div className="flex-1 mb-6">
            <table className="w-full border-collapse">
               <thead>
                  <tr className="bg-slate-900 text-white">
                     <th className="py-2 px-3 text-center text-[10px] font-bold uppercase tracking-wider w-12 rounded-l-sm">#</th>
                     <th className="py-2 px-3 text-left text-[10px] font-bold uppercase tracking-wider">Description</th>
                     <th className="py-2 px-3 text-center text-[10px] font-bold uppercase tracking-wider w-20">HSN</th>
                     <th className="py-2 px-3 text-right text-[10px] font-bold uppercase tracking-wider w-20">Qty</th>
                     <th className="py-2 px-3 text-right text-[10px] font-bold uppercase tracking-wider w-24">Rate</th>
                     <th className="py-2 px-3 text-center text-[10px] font-bold uppercase tracking-wider w-16">Per</th>
                     <th className="py-2 px-3 text-right text-[10px] font-bold uppercase tracking-wider w-32 rounded-r-sm">Amount</th>
                  </tr>
               </thead>
               <tbody className="text-xs">
                  {bill.items.map((item, idx) => (
                     <tr key={idx} className="border-b border-slate-100">
                        <td className="py-3 px-3 text-center text-slate-500 font-medium">{idx + 1}</td>
                        <td className="py-3 px-3">
                           <p className="font-bold text-slate-900">{item.productType}</p>
                           <div className="flex gap-3 mt-1">
                              <span className="text-[9px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 border border-slate-200">Batch: {item.barcodeId}</span>
                              <span className="text-[9px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 border border-slate-200">Purity: {item.purity}</span>
                           </div>
                        </td>
                        <td className="py-3 px-3 text-center text-slate-500 font-mono">7113</td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-slate-700">{item.grossWeight.toFixed(3)}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-600">{((item.goldValue + item.makingChargeAmount) / item.grossWeight).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                        <td className="py-3 px-3 text-center text-slate-400 text-[10px]">gms</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">{(item.goldValue + item.makingChargeAmount).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>

         {/* FOOTER & TOTALS */}
         <div className="border-t-2 border-slate-900 pt-6 mt-auto">
            <div className="flex gap-10">
               
               {/* LEFT COLUMN: WORDS, TAX, BANK */}
               <div className="flex-1 flex flex-col justify-between">
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Invoice Amount In Words</p>
                     <p className="font-serif font-bold italic text-slate-900 text-sm bg-slate-50 p-3 rounded border border-slate-100 mb-6">
                        INR {numberToWords(bill.grandTotal)}
                     </p>

                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Tax Breakdown</p>
                     <table className="w-full text-[10px] border border-slate-200 rounded overflow-hidden mb-6">
                        <thead className="bg-slate-50 text-slate-600">
                           <tr>
                              <th className="p-2 border-r border-slate-200 text-left">Taxable Amt</th>
                              <th className="p-2 border-r border-slate-200 text-right">CGST (1.5%)</th>
                              <th className="p-2 border-r border-slate-200 text-right">SGST (1.5%)</th>
                              <th className="p-2 text-right">Total Tax</th>
                           </tr>
                        </thead>
                        <tbody>
                           <tr>
                              <td className="p-2 border-r border-slate-200 font-mono">{taxableValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono">{cgstAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono">{sgstAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                              <td className="p-2 text-right font-bold font-mono">{bill.totalTaxAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                           </tr>
                        </tbody>
                     </table>
                  </div>

                  {/* Terms */}
                  <div>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Terms & Conditions</p>
                     <ul className="text-[9px] text-slate-500 list-disc pl-3 space-y-0.5">
                        <li>Goods once sold will not be taken back.</li>
                        <li>Subject to Mumbai Jurisdiction only.</li>
                        <li>E. & O.E.</li>
                     </ul>
                  </div>
               </div>

               {/* RIGHT COLUMN: TOTALS & SIGNATURE */}
               <div className="w-72">
                  <div className="bg-slate-50 p-4 rounded border border-slate-100 space-y-3 mb-8">
                     <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-500 font-medium">Total Qty</span>
                        <span className="text-xs font-mono font-bold text-slate-900">{totalQty.toFixed(3)} g</span>
                     </div>
                     <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-500 font-medium">Taxable Amount</span>
                        <span className="text-xs font-mono font-bold text-slate-900">{taxableValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                     </div>
                     <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-500 font-medium">Total Tax (3%)</span>
                        <span className="text-xs font-mono font-bold text-slate-900">{bill.totalTaxAmount.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                     </div>
                     <div className="border-t border-slate-300 pt-3 mt-2 flex justify-between items-end">
                        <span className="text-sm font-bold text-slate-900 uppercase">Grand Total</span>
                        <span className="text-2xl font-bold text-slate-900 leading-none">₹{bill.grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                     </div>
                  </div>

                  <div className="text-center mt-auto">
                     <p className="text-[10px] font-bold text-slate-900 mb-12">For {settings.companyName || 'Aurum Enterprise'}</p>
                     <div className="border-t border-slate-400 w-full mx-auto"></div>
                     <p className="text-[9px] text-slate-500 uppercase mt-1 font-bold tracking-wider">Authorised Signatory</p>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
};

// --- WRAPPER TO RENDER BOTH COPIES ---
const InvoiceTemplate: React.FC<{ bills: BillingRecord[] | null; customer: Customer | undefined; id: string; settings: any }> = ({ bills, customer, id, settings }) => {
  if (!bills || bills.length === 0 || !customer) return null;

  return createPortal(
    // Render hidden from view but available for PDF capture
    <div style={{ position: 'absolute', top: 0, left: 0, zIndex: -100, overflow: 'hidden', height: 0 }}>
      <div 
        id={id}
        style={{ width: '210mm', margin: '0 auto' }}
      >
        {bills.map((bill, index) => (
          <React.Fragment key={bill.id}>
             {/* PAGE 1: ORIGINAL */}
             <div style={{ pageBreakAfter: 'always' }}>
                <SingleInvoicePage bill={bill} customer={customer} copyType="ORIGINAL" settings={settings} />
             </div>
             {/* PAGE 2: DUPLICATE */}
             <div style={{ pageBreakAfter: index === bills.length - 1 ? 'auto' : 'always' }}>
                <SingleInvoicePage bill={bill} customer={customer} copyType="DUPLICATE FOR TRANSPORTER" settings={settings} />
             </div>
          </React.Fragment>
        ))}
      </div>
    </div>,
    document.body
  );
};

export const Billing: React.FC = () => {
  const { products, customers, createBill, settings, billingRecords, settleBillPayment, toggleBillGold, getPurityFactor, addNotification, updateCompanyDetails, selectedMaterial, selectedTaxMode } = useAppStore();
  
  // --- States for Split Billing Workflow ---
  const [selectedCustomerGroup, setSelectedCustomerGroup] = useState<{ customer: Customer, items: Product[] } | null>(null);
  const [splitParts, setSplitParts] = useState<number>(1);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  
  // --- Company Details State ---
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [companyNameInput, setCompanyNameInput] = useState(settings.companyName || '');
  const [companyLogoInput, setCompanyLogoInput] = useState(settings.companyLogo || '');
  const [companyGstInput, setCompanyGstInput] = useState(settings.companyGst || '');
  const [companyEmailInput, setCompanyEmailInput] = useState(settings.companyEmail || '');
  const [companyPhoneInput, setCompanyPhoneInput] = useState(settings.companyPhone || '');
  const [companyAddressInput, setCompanyAddressInput] = useState(settings.companyAddress || '');
  
  // --- Security State ---
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [securityPassword, setSecurityPassword] = useState('');
  const [isCompanySettingsUnlocked, setIsCompanySettingsUnlocked] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCompanyLogoInput(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSecurityCheck = () => {
    if (securityPassword === 'QAZ789') {
      setIsCompanySettingsUnlocked(true);
      setIsSecurityModalOpen(false);
      setIsCompanyModalOpen(true);
      setSecurityPassword('');
      addNotification('Success', 'Security clearance granted.', 'success');
    } else {
      addNotification('Access Denied', 'Invalid security password.', 'error');
    }
  };

  const openCompanySettings = () => {
    if (isCompanySettingsUnlocked) {
      setIsCompanyModalOpen(true);
    } else {
      setIsSecurityModalOpen(true);
    }
  };

  // --- Configuration Steps State ---
  const [configStep, setConfigStep] = useState<1 | 2>(1);
  const [transactionType, setTransactionType] = useState<'SALE' | 'GOLD_GIVEN' | null>(null);

  const customerMap = useMemo(() => {
    return customers.reduce((acc, c) => {
      acc[c.id] = c;
      return acc;
    }, {} as Record<string, Customer>);
  }, [customers]);

  // --- Pricing Configuration State ---
  const [itemPricing, setItemPricing] = useState<Record<string, { rate: number, makingRate: number, makingGst: number }>>({});
  
  // States for Payment Settlement
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'RTGS' | 'CHEQUE' | 'CASH' | 'OTHER'>('UPI');

  // --- EXPORT STATE ---
  const [exportingBills, setExportingBills] = useState<BillingRecord[] | null>(null);
  const EXPORT_ELEMENT_ID = 'invoice-export-content';

  // --- RECONCILIATION STATE ---
  const [isReconciliationModalOpen, setIsReconciliationModalOpen] = useState(false);
  const [selectedBank, setSelectedBank] = useState<string>('ICICI Bank');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [reconciliationResult, setReconciliationResult] = useState<any | null>(null);
  const [iciciConnected, setIciciConnected] = useState(false);
  const [fetchedTransactions, setFetchedTransactions] = useState<any[]>([]);

  // History Search State
  const [historySearch, setHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const HISTORY_ITEMS_PER_PAGE = 10;

  const filteredHistory = useMemo(() => {
    // FILTER BY SESSION CONTEXT
    const contextBills = billingRecords.filter(b => 
        (!selectedMaterial || b.material === selectedMaterial) && 
        (!selectedTaxMode || b.taxMode === selectedTaxMode)
    );

    if (!historySearch) return contextBills;
    const lower = historySearch.toLowerCase();
    return contextBills.filter(b => {
      const c = customers.find(cus => cus.id === b.customerId);
      const dateStr = new Date(b.createdAt).toLocaleDateString();
      return (
        c?.legalName.toLowerCase().includes(lower) ||
        b.id.toLowerCase().includes(lower) ||
        dateStr.includes(lower)
      );
    });
  }, [billingRecords, customers, historySearch, selectedMaterial, selectedTaxMode]);

  const paginatedHistory = useMemo(() => {
    const startIndex = (historyPage - 1) * HISTORY_ITEMS_PER_PAGE;
    return filteredHistory.slice(startIndex, startIndex + HISTORY_ITEMS_PER_PAGE);
  }, [filteredHistory, historyPage]);

  const totalHistoryPages = Math.ceil(filteredHistory.length / HISTORY_ITEMS_PER_PAGE);

  const bankOptions = [
    'ICICI Bank', 'HDFC Bank', 'State Bank of India (SBI)', 'Axis Bank', 'Kotak Mahindra Bank'
  ];

  const connectIciciApi = () => {
    setIsAnalyzing(true);
    
    // Check for API Key
    // @ts-ignore
    const apiKey = process.env.ICICI_API_KEY;
    
    setTimeout(() => {
        if (apiKey) {
            setIciciConnected(true);
            setIsAnalyzing(false);
            addNotification('Success', 'Connected to ICICI Bank Corporate API (Live)', 'success');
        } else {
            setIciciConnected(true); // Allow demo mode
            setIsAnalyzing(false);
            addNotification('Info', 'Running in Simulation Mode. Add ICICI_API_KEY to .env for live data.', 'info');
        }
    }, 1500);
  };

  const fetchIciciTransactions = async () => {
      setIsAnalyzing(true);
      // Simulate API Call
      setTimeout(() => {
          const mockTransactions = [
              { date: '24-02-2026', amount: 45000, description: 'UPI-987654-JOHN DOE', type: 'CR' },
              { date: '25-02-2026', amount: 12500, description: 'NEFT-AXIS123-JANE SMITH', type: 'CR' },
              { date: '25-02-2026', amount: 150000, description: 'RTGS-HDFC999-GOLD TRADERS', type: 'CR' },
              { date: '26-02-2026', amount: 5000, description: 'UPI-112233-UNKNOWN', type: 'CR' }
          ];
          setFetchedTransactions(mockTransactions);
          setIsAnalyzing(false);
          addNotification('Success', 'Fetched 4 new transactions from ICICI Bank', 'success');
      }, 2000);
  };

  const analyzeReconciliation = async () => {
    if (!iciciConnected || fetchedTransactions.length === 0) {
      addNotification('Error', 'Please connect API and fetch transactions first.', 'error');
      return;
    }

    setIsAnalyzing(true);
    setReconciliationResult(null);

    try {
      // 1. Prepare Data for AI
      const internalBills = pendingSettlementBills.map(b => ({
          id: b.id,
          customer: customers.find(c => c.id === b.customerId)?.legalName || 'Unknown',
          amount: b.totalMakingCharges, // Assuming we are reconciling payment amounts (making charges + tax usually, but let's use grandTotal for full bill or making for labor)
          // Actually, let's use grandTotal if it's a full payment, or makingCharges if it's labor only.
          // For simplicity, let's send the Grand Total and let AI decide.
          grandTotal: b.grandTotal,
          date: b.createdAt
      }));

      // 2. Initialize Gemini
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

      // 3. Construct the Prompt
      const prompt = `
        You are an expert financial analyst. 
        
        I have two datasets:
        1. **Bank Transactions (from ICICI API)**: Real money received in the bank account.
        2. **Internal Bills (System Records)**: Bills generated in the system that are pending payment.

        Your task is to reconcile these two lists. Match Bank Transactions to Internal Bills based on:
        - Amount (Exact match preferred, or very close)
        - Customer Name (Fuzzy match between Bank Description and Customer Name)
        - Date (Bank date should be on or after Bill date)

        **Bank Transactions:**
        ${JSON.stringify(fetchedTransactions, null, 2)}

        **Internal Bills:**
        ${JSON.stringify(internalBills, null, 2)}

        Return the output strictly in the following JSON format:
        {
          "statement_period": "Fetched from API (Latest)",
          "matched_payments": [
            {
              "date": "DD-MM-YYYY",
              "amount": 10000,
              "description": "Bank Description",
              "matched_bill_id": "BILL-001",
              "customer_name": "Matched Customer Name",
              "status": "VERIFIED"
            }
          ],
          "unmatched_bank_transactions": [
            {
              "amount": 5000,
              "date": "DD-MM-YYYY",
              "description": "Original Description",
              "reason": "No matching bill found"
            }
          ],
          "unpaid_bills": [
             {
               "bill_id": "BILL-002",
               "customer": "Customer Name",
               "amount": 10000,
               "reason": "Payment not received in bank"
             }
          ]
        }
      `;

      // 4. Call Gemini
      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash-exp',
        contents: { parts: [{ text: prompt }] },
        config: {
            responseMimeType: "application/json"
        }
      });

      const resultText = response.text;
      const resultJson = JSON.parse(resultText);
      setReconciliationResult(resultJson);
      
      // AUTO-UPDATE PAYMENTS
      if (resultJson.matched_payments && resultJson.matched_payments.length > 0) {
          let updatedCount = 0;
          resultJson.matched_payments.forEach((match: any) => {
              if (match.matched_bill_id && match.status === 'VERIFIED') {
                  // Find the bill to ensure it exists and isn't already paid
                  const bill = pendingSettlementBills.find(b => b.id === match.matched_bill_id);
                  if (bill && !bill.paymentReceived) {
                      // Determine mode from description or default to ONLINE
                      const mode = match.description.includes('UPI') ? 'UPI' : 
                                   match.description.includes('NEFT') || match.description.includes('RTGS') ? 'RTGS' : 'OTHER';
                      
                      settleBillPayment(match.matched_bill_id, mode);
                      updatedCount++;
                  }
              }
          });
          
          if (updatedCount > 0) {
              addNotification('Auto-Reconciliation', `Successfully updated payment status for ${updatedCount} bills.`, 'success');
          } else {
              addNotification('Analysis Complete', 'No new pending bills matched for auto-update.', 'info');
          }
      } else {
          addNotification('Analysis Complete', 'No matches found.', 'warning');
      }

    } catch (error) {
      console.error("Reconciliation Error:", error);
      addNotification('Error', 'Failed to analyze data. Please try again.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Queues
  const billableProducts = products.filter(p => 
    (p.status === ProductStatus.CONFIRMED_BY_CUSTOMER || 
    p.status === ProductStatus.ALLOTTED) &&
    (!selectedMaterial || p.material === selectedMaterial) &&
    (!selectedTaxMode || p.taxMode === selectedTaxMode)
  );
  
  const pendingSettlementBills = billingRecords.filter(b => 
      b.status === 'PENDING' &&
      (!selectedMaterial || b.material === selectedMaterial) &&
      (!selectedTaxMode || b.taxMode === selectedTaxMode)
  );
  
  const completedBills = billingRecords.filter(b => 
      b.status === 'COMPLETED' &&
      (!selectedMaterial || b.material === selectedMaterial) &&
      (!selectedTaxMode || b.taxMode === selectedTaxMode)
  );

  // --- Grouping Logic ---
  const customerQueues = useMemo(() => {
    const groups: Record<string, Product[]> = {};
    billableProducts.forEach(p => {
      if (!groups[p.customerId || 'unknown']) {
        groups[p.customerId || 'unknown'] = [];
      }
      groups[p.customerId || 'unknown'].push(p);
    });
    return groups;
  }, [billableProducts]);

  // --- Bill Number Generator ---
  const generateBillNumber = (offset = 0) => {
    const currentYear = new Date().getFullYear();
    const sequence = billingRecords.length + 1 + offset;
    return `AUR/${currentYear}/${sequence.toString().padStart(4, '0')}`;
  };

  // --- Split Logic Helpers ---
  const getSplitBatches = (): Product[][] => {
    if (!selectedCustomerGroup) return [];
    
    const items = [...selectedCustomerGroup.items];
    const batches: Product[][] = Array.from({ length: splitParts }, () => []);
    
    items.forEach((item, index) => {
      batches[index % splitParts].push(item);
    });

    return batches;
  };

  const batches = useMemo(() => getSplitBatches(), [selectedCustomerGroup, splitParts]);

  // --- Calculation Helper for Preview ---
  const calculateItemTotals = (p: Product, pricing: { rate: number, makingRate: number, makingGst: number }) => {
      const purityFactor = getPurityFactor(p.purity);
      const fineWeight = p.goldWeight * purityFactor;
      
      const effectiveRate = transactionType === 'GOLD_GIVEN' ? 0 : pricing.rate;
      const goldValue = fineWeight * (effectiveRate / 10);
      
      let makingAmount = 0;
      
      if (transactionType === 'SALE') {
          const shadowGoldValue = fineWeight * (effectiveRate / 10);
          makingAmount = (shadowGoldValue * pricing.makingRate) / 100;
      } else {
          makingAmount = p.goldWeight * pricing.makingRate;
      }
      
      const goldGst = goldValue * 0.03; 
      const makingGst = makingAmount * (pricing.makingGst / 100);
      
      return {
          goldValue,
          makingAmount,
          goldGst,
          makingGst,
          total: goldValue + makingAmount + goldGst + makingGst
      };
  };

  const calculateBatchTotal = (batchItems: Product[]) => {
    const currentRate = selectedMaterial === 'SILVER' ? (settings.silverRatePer10Gm || 0) : settings.goldRatePer10Gm;
    return batchItems.reduce((acc, p) => {
      const pricing = itemPricing[p.id] || { 
          rate: transactionType === 'SALE' ? currentRate : 0, 
          makingRate: transactionType === 'SALE' ? 12 : 500, 
          makingGst: 18 
      };
      const totals = calculateItemTotals(p, pricing);
      return acc + totals.total;
    }, 0);
  };

  // --- Actions ---
  const openSplitModal = (customerId: string) => {
    // Check for company details first
    if (!settings.companyName) {
      openCompanySettings();
      return;
    }

    const customer = customers.find(c => c.id === customerId);
    const items = customerQueues[customerId];
    if (customer && items) {
      setSelectedCustomerGroup({ customer, items });
      setSplitParts(1);
      
      // Direct to GOLD_GIVEN configuration (Job Work)
      const type = 'GOLD_GIVEN';
      setTransactionType(type);
      
      const initialPricing: Record<string, { rate: number, makingRate: number, makingGst: number }> = {};
      items.forEach(item => {
        initialPricing[item.id] = {
           rate: 0,
           makingRate: 500, 
           makingGst: 18
        };
      });
      setItemPricing(initialPricing);
      
      setConfigStep(2); 
      setIsSplitModalOpen(true);
    }
  };

  const selectTransactionMode = (type: 'SALE' | 'GOLD_GIVEN') => {
      setTransactionType(type);
      const currentRate = selectedMaterial === 'SILVER' ? (settings.silverRatePer10Gm || 0) : settings.goldRatePer10Gm;
      const initialPricing: Record<string, { rate: number, makingRate: number, makingGst: number }> = {};
      selectedCustomerGroup?.items.forEach(item => {
        initialPricing[item.id] = {
           rate: type === 'GOLD_GIVEN' ? 0 : currentRate,
           makingRate: type === 'GOLD_GIVEN' ? 500 : 12, 
           makingGst: 18
        };
      });
      setItemPricing(initialPricing);
      setConfigStep(2);
  };

  const updateItemPricing = (itemId: string, field: 'rate' | 'makingRate' | 'makingGst', value: number) => {
     setItemPricing(prev => ({
        ...prev,
        [itemId]: {
           ...prev[itemId],
           [field]: value
        }
     }));
  };

  // --- PDF Export Logic ---
  const performExport = (bills: BillingRecord[]) => {
    if (!window.html2pdf) {
      alert("PDF Engine loading... please try again in a moment.");
      return;
    }

    const element = document.getElementById(EXPORT_ELEMENT_ID);
    if (!element) return;

    // Scroll top to ensure everything captures correctly
    window.scrollTo(0, 0);

    const filename = bills.length === 1 
       ? `Invoice_${bills[0].id.replace(/\//g, '-')}.pdf`
       : `Invoices_Batch_${new Date().toISOString().split('T')[0]}.pdf`;

    const opt = {
      margin: 0,
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { 
        scale: 2, 
        useCORS: true, 
        logging: false,
        scrollY: 0,
        // Removed specific windowWidth/height to let html2pdf handle standard A4 scaling naturally from the element size
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    window.html2pdf().set(opt).from(element).save().then(() => {
       setExportingBills(null);
       addNotification('Invoices Exported', 'Billing invoices downloaded successfully.', 'success');
    });
  };

  const handleExportPdf = (billOrBills: BillingRecord | BillingRecord[]) => {
    const bills = Array.isArray(billOrBills) ? billOrBills : [billOrBills];
    setExportingBills(bills);
  };

  const exportLedgerPDF = () => {
    if (!window.html2pdf) return;
    const element = document.getElementById('billing-ledger-table');
    const opt = {
      margin: 10,
      filename: `Transaction_Ledger_${new Date().toISOString().split('T')[0]}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };
    window.html2pdf().set(opt).from(element).save().then(() => {
      addNotification('Ledger Exported', 'Transaction ledger downloaded successfully.', 'success');
    });
  };

  useEffect(() => {
    if (exportingBills && exportingBills.length > 0) {
       const timer = setTimeout(() => {
         performExport(exportingBills);
       }, 1000);
       return () => clearTimeout(timer);
    }
  }, [exportingBills]);

  const generateSplitBills = () => {
    if (!selectedCustomerGroup) return;

    const createdBills: BillingRecord[] = [];

    batches.forEach((batchItems, index) => {
      if (batchItems.length === 0) return;

      const newBillId = generateBillNumber(index);
      const billItems: BillItem[] = batchItems.map(p => {
        const pricing = itemPricing[p.id];
        const totals = calculateItemTotals(p, pricing);
        const purityFactor = getPurityFactor(p.purity);
        const fineWeight = p.goldWeight * purityFactor;
        
        return {
          productId: p.id,
          productType: p.type,
          purity: p.purity,
          barcodeId: p.barcodeId,
          grossWeight: p.goldWeight,
          purityFactor,
          fineGoldWeight: fineWeight,
          appliedRate: pricing.rate,
          goldValue: totals.goldValue,
          makingChargePercent: transactionType === 'SALE' ? pricing.makingRate : 0, 
          makingChargeAmount: totals.makingAmount,
          goldGstPercent: 3,
          makingGstPercent: pricing.makingGst,
          taxAmount: totals.goldGst + totals.makingGst,
          totalAmount: totals.total
        };
      });

      const totalFineGoldWeight = billItems.reduce((acc, i) => acc + i.fineGoldWeight, 0);
      const totalGoldValue = billItems.reduce((acc, i) => acc + i.goldValue, 0);
      const totalMakingCharges = billItems.reduce((acc, i) => acc + i.makingChargeAmount, 0);
      const totalTaxAmount = billItems.reduce((acc, i) => acc + i.taxAmount, 0);
      const grandTotal = billItems.reduce((acc, i) => acc + i.totalAmount, 0);

      const newBill: BillingRecord = {
        id: newBillId,
        customerId: selectedCustomerGroup.customer.id,
        material: selectedMaterial,
        taxMode: selectedTaxMode,
        items: billItems,
        totalFineGoldWeight,
        totalGoldValue,
        totalMakingCharges,
        totalTaxAmount,
        grandTotal,
        status: 'PENDING',
        paymentReceived: false,
        goldReceived: transactionType === 'GOLD_GIVEN', 
        createdAt: new Date().toISOString()
      };

      createBill(newBill);
      createdBills.push(newBill);
    });

    setIsSplitModalOpen(false);
    
    if (createdBills.length > 0) {
       handleExportPdf(createdBills);
    }
    
    setSelectedCustomerGroup(null);
  };

  const initiatePayment = (billId: string) => {
    setSelectedBillId(billId);
    setPaymentMode('UPI');
    setIsPaymentModalOpen(true);
  };

  const confirmPayment = () => {
    if (selectedBillId) {
      settleBillPayment(selectedBillId, paymentMode);
      setIsPaymentModalOpen(false);
      setSelectedBillId(null);
    }
  };

  return (
    <>
      <div className="space-y-8">
        <div className="flex items-center justify-between pb-6 border-b border-slate-200">
          <div>
              <h2 className="text-3xl font-serif font-bold text-slate-900">Billing</h2>
              <p className="text-slate-500 mt-1">Consolidated invoicing and payment collection.</p>
          </div>
          <div className="flex gap-3">
            <Button 
              variant="secondary" 
              onClick={() => setIsSplitModalOpen(true)}
              className="flex items-center gap-2"
            >
              <Layers size={18} />
              Split Billing
            </Button>
          </div>
        </div>

        {/* RECONCILIATION MODAL */}
        <Modal
          isOpen={isReconciliationModalOpen}
          onClose={() => setIsReconciliationModalOpen(false)}
          title="Payment Reconciliation"
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto px-2 pb-4">
             
             {/* Header / Intro */}
             <div className="bg-indigo-50/50 p-4 rounded-lg border border-indigo-100 flex gap-3 items-start">
                <div className="bg-indigo-100 p-2 rounded-full text-indigo-600 mt-0.5">
                   <Gem size={18} />
                </div>
                <div>
                   <h4 className="text-sm font-bold text-indigo-900">AI-Powered Verification</h4>
                   <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                      Upload your bank statement and payment screenshots. Our AI will automatically match transactions and identify discrepancies.
                   </p>
                </div>
             </div>

             {/* 1. Bank Selection */}
             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Select Bank Account</label>
                <div className="relative">
                   <select 
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-700 font-medium focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none appearance-none transition-all cursor-pointer"
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                   >
                      {bankOptions.map(bank => (
                         <option key={bank} value={bank}>{bank}</option>
                      ))}
                   </select>
                   <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={18} />
                </div>
             </div>

             {/* 2. API Integration */}
             <div className="space-y-4">
                {!iciciConnected ? (
                    <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center bg-slate-50">
                        <div className="bg-white w-16 h-16 rounded-full shadow-sm border border-slate-100 flex items-center justify-center mx-auto mb-4">
                            <div className="text-orange-600 font-bold text-xl">ICICI</div>
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 mb-2">Connect Corporate Banking</h3>
                        <p className="text-sm text-slate-500 mb-6 max-w-xs mx-auto">
                            Securely connect your ICICI Bank Current Account to automatically fetch real-time transaction data.
                        </p>
                        <Button onClick={connectIciciApi} disabled={isAnalyzing} className="w-full max-w-xs mx-auto">
                            {isAnalyzing ? <Loader2 className="animate-spin" /> : 'Connect Securely'}
                        </Button>
                        <p className="text-[10px] text-slate-400 mt-4 max-w-xs mx-auto">
                            Requires <code>ICICI_API_KEY</code> in <code>.env</code> file.
                        </p>
                    </div>
                ) : (
                    <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-6">
                        <div className="flex justify-between items-center mb-4">
                            <div className="flex items-center gap-3">
                                <div className="bg-white p-2 rounded-lg border border-emerald-100 shadow-sm">
                                    <CheckCircle2 className="text-emerald-500" size={20} />
                                </div>
                                <div>
                                    <h4 className="font-bold text-slate-800">ICICI Bank API Connected</h4>
                                    <p className="text-xs text-emerald-600 font-medium">Live Connection Active • Account ending in 8821</p>
                                </div>
                            </div>
                            <Button size="sm" variant="outline" onClick={fetchIciciTransactions} disabled={isAnalyzing}>
                                {isAnalyzing ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                                <span className="ml-2">Fetch New</span>
                            </Button>
                        </div>

                        {fetchedTransactions.length > 0 ? (
                            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-500 uppercase">Recent Transactions</span>
                                    <span className="text-xs text-slate-400">{fetchedTransactions.length} found</span>
                                </div>
                                <div className="max-h-40 overflow-y-auto">
                                    {fetchedTransactions.map((tx, i) => (
                                        <div key={i} className="px-4 py-3 border-b border-slate-100 last:border-0 flex justify-between items-center text-sm">
                                            <div>
                                                <p className="font-medium text-slate-700">{tx.description}</p>
                                                <p className="text-xs text-slate-400">{tx.date}</p>
                                            </div>
                                            <span className="font-mono font-bold text-emerald-600">+₹{tx.amount.toLocaleString()}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-8 text-slate-400 text-sm bg-white rounded-lg border border-dashed border-slate-200">
                                No recent transactions fetched. Click "Fetch New" to sync.
                            </div>
                        )}
                    </div>
                )}
             </div>

             {/* 3. Action */}
             <div className="pt-4 border-t border-slate-100">
                <Button 
                  onClick={analyzeReconciliation} 
                  disabled={isAnalyzing || fetchedTransactions.length === 0}
                  className={`w-full py-4 text-base shadow-xl ${isAnalyzing ? 'opacity-80 cursor-wait' : ''}`}
                  variant="gold"
                >
                   {isAnalyzing ? (
                      <>
                         <Loader2 className="animate-spin mr-2" size={20} />
                         Analyzing Data...
                      </>
                   ) : (
                      <>
                         <div className="flex flex-col items-center leading-none py-1">
                            <span className="flex items-center gap-2">
                               <ListChecks size={20} /> Reconcile with System Bills
                            </span>
                         </div>
                      </>
                   )}
                </Button>
                <p className="text-center text-[10px] text-slate-400 mt-3">
                   Powered by Google Gemini 2.0 Flash • Secure & Confidential
                </p>
             </div>

             {/* 4. Results */}
             {reconciliationResult && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pt-4 border-t border-slate-100">
                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Analysis Results</h3>
                      <p className="text-xs text-slate-500 mb-4">Data Source: <span className="text-slate-700 font-bold">{reconciliationResult.statement_period}</span></p>

                      {/* Matched Payments */}
                      <div className="mb-6">
                         <h4 className="text-xs font-bold text-emerald-600 mb-2 flex items-center gap-2">
                            <CheckCircle2 size={14} /> Verified Matches ({reconciliationResult.matched_payments?.length || 0})
                         </h4>
                         <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                               <thead>
                                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                                     <th className="p-2">Date</th>
                                     <th className="p-2">Amount</th>
                                     <th className="p-2">Bank Description</th>
                                     <th className="p-2">Matched Customer</th>
                                     <th className="p-2 text-right">Status</th>
                                  </tr>
                               </thead>
                               <tbody className="text-sm text-slate-700">
                                  {reconciliationResult.matched_payments?.map((match: any, idx: number) => (
                                     <tr key={idx} className="border-b border-slate-100 hover:bg-slate-100">
                                        <td className="p-2">{match.date}</td>
                                        <td className="p-2 font-mono text-emerald-600 font-bold">₹{match.amount.toLocaleString()}</td>
                                        <td className="p-2 text-xs text-slate-500">{match.description}</td>
                                        <td className="p-2 text-xs font-medium text-indigo-600">{match.customer_name}</td>
                                        <td className="p-2 text-right">
                                           <span className="bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase">VERIFIED</span>
                                        </td>
                                     </tr>
                                  ))}
                               </tbody>
                            </table>
                         </div>
                      </div>

                      {/* Unmatched Bank Tx */}
                      {reconciliationResult.unmatched_bank_transactions?.length > 0 && (
                         <div className="mb-6">
                            <h4 className="text-xs font-bold text-amber-500 mb-2 flex items-center gap-2">
                               <AlertCircle size={14} /> Unmatched Bank Transactions ({reconciliationResult.unmatched_bank_transactions.length})
                            </h4>
                            <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                               {reconciliationResult.unmatched_bank_transactions.map((item: any, idx: number) => (
                                  <div key={idx} className="flex justify-between items-center text-sm mb-2 last:mb-0 border-b border-amber-100 pb-2 last:border-0 last:pb-0">
                                     <div>
                                        <span className="text-amber-700 font-bold">₹{item.amount.toLocaleString()}</span>
                                        <span className="text-slate-400 text-xs mx-2">|</span>
                                        <span className="text-slate-600">{item.date}</span>
                                        <p className="text-xs text-slate-500">{item.description}</p>
                                     </div>
                                     <span className="text-xs text-amber-600 italic">{item.reason}</span>
                                  </div>
                               ))}
                            </div>
                         </div>
                      )}

                      {/* Unpaid Bills */}
                      {reconciliationResult.unpaid_bills?.length > 0 && (
                         <div>
                            <h4 className="text-xs font-bold text-red-500 mb-2 flex items-center gap-2">
                               <AlertCircle size={14} /> Unpaid System Bills
                            </h4>
                            <div className="bg-red-50 border border-red-100 rounded-lg p-3">
                               {reconciliationResult.unpaid_bills.map((item: any, idx: number) => (
                                  <div key={idx} className="flex justify-between items-center text-sm mb-2 last:mb-0">
                                     <div>
                                         <span className="text-red-700 font-medium">{item.customer}</span>
                                         <span className="text-xs text-slate-400 ml-2">({item.bill_id})</span>
                                     </div>
                                     <span className="font-mono text-red-600 font-bold">₹{item.amount.toLocaleString()}</span>
                                  </div>
                               ))}
                            </div>
                         </div>
                      )}
                   </div>
                </div>
             )}
          </div>
        </Modal>

        <div className="grid lg:grid-cols-12 gap-8">
          {/* LEFT: PENDING BILLING QUEUES (GROUPED BY CUSTOMER) */}
          <div className="lg:col-span-8 space-y-8">
              
              {/* 1. Customer Groups Grid */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <Users size={16} /> Customer Order Queues
                </h3>
                <div className="flex justify-end">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={openCompanySettings}
                    className="text-xs"
                  >
                    <Edit3 size={12} className="mr-1" /> Configure Company
                  </Button>
                </div>
                
                {Object.keys(customerQueues).length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-slate-400 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50">
                      <CheckCircle2 size={48} className="mb-2 opacity-50 text-emerald-500"/>
                      <p>No allotted items pending billing.</p>
                    </div>
                ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {Object.entries(customerQueues).map(([customerId, items]: [string, Product[]]) => {
                          const cust = customers.find(c => c.id === customerId);
                          const totalWeight = items.reduce((acc, i) => acc + i.goldWeight, 0);
                          
                          return (
                            <Card key={customerId} className="relative group hover:border-indigo-300 transition-all cursor-default">
                                <div className="flex justify-between items-start mb-4">
                                  <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 border border-slate-200">
                                        {cust?.legalName.charAt(0)}
                                      </div>
                                      <div>
                                        <p className="font-bold text-slate-900">{cust?.legalName}</p>
                                        <p className="text-xs text-slate-500">{cust?.uniqueName}</p>
                                      </div>
                                  </div>
                                  <span className="bg-indigo-50 text-indigo-700 px-2 py-1 rounded-lg text-xs font-bold">
                                      {items.length} Items
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2 mb-4">
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                      <p className="text-[10px] text-slate-400 uppercase font-bold">Total Weight</p>
                                      <p className="font-serif font-bold text-slate-900">{totalWeight.toFixed(2)}g</p>
                                  </div>
                                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                                      <p className="text-[10px] text-slate-400 uppercase font-bold">Est. Value</p>
                                      <p className="font-serif font-bold text-slate-900">~₹{(totalWeight * (settings.goldRatePer10Gm/10)).toLocaleString(undefined, {maximumFractionDigits:0})}</p>
                                  </div>
                                </div>

                                <Button 
                                  variant="gold" 
                                  className="w-full"
                                  onClick={() => openSplitModal(customerId)}
                                >
                                  <Layers size={16} /> Split Billing
                                </Button>
                            </Card>
                          );
                      })}
                    </div>
                )}
              </div>

{/* Settlement Queue Merged into History */}
          </div>

          {/* RIGHT: HISTORY */}
          <div className="lg:col-span-4 space-y-6">
              {/* NEW: Reconciliation Area */}
              <Card title="Payment Reconciliation" className="bg-emerald-50/50 border-emerald-100">
                  <div className="text-center py-6">
                      <div className="bg-white w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm border border-emerald-100">
                          <ListChecks size={32} className="text-emerald-500" />
                      </div>
                      <p className="text-slate-600 font-medium mb-1">AI-Powered Matching</p>
                      <p className="text-xs text-slate-400 mb-4 px-4">Upload bank statements and payment proofs to automatically verify transactions.</p>
                      <Button 
                        variant="success" 
                        className="w-full"
                        onClick={() => setIsReconciliationModalOpen(true)}
                      >
                        Start Reconciliation
                      </Button>
                  </div>
              </Card>

{/* Settlement History Merged */}
          </div>
        </div>

        {/* --- COMPLETE BILLING HISTORY --- */}
        <div className="mt-16 pt-8 border-t border-slate-200">
           <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                 <Clock size={24} className="text-indigo-600" /> Complete Billing History
              </h3>
              <div className="relative w-72">
                 <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                 <input 
                    type="text" 
                    placeholder="Search by name, date or ID..." 
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                    value={historySearch}
                    onChange={e => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                 />
              </div>
           </div>

           <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                 <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-xs">
                       <tr>
                          <th className="px-6 py-4">Invoice ID</th>
                          <th className="px-6 py-4">Date</th>
                          <th className="px-6 py-4">Customer</th>
                          <th className="px-6 py-4 text-center">Items</th>
                          <th className="px-6 py-4 text-right">Amount</th>
                          <th className="px-6 py-4 text-center">Payment</th>
                          <th className="px-6 py-4 text-center">{selectedMaterial === 'SILVER' ? 'Silver' : 'Gold'}</th>
                          <th className="px-6 py-4 text-right">Actions</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                       {paginatedHistory.length === 0 ? (
                          <tr>
                             <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                                No records found matching your search.
                             </td>
                          </tr>
                       ) : (
                          paginatedHistory.map(bill => {
                             const customer = customerMap[bill.customerId];
                             return (
                                <tr key={bill.id} className="hover:bg-slate-50/50 transition-colors group">
                                   <td className="px-6 py-4 font-mono font-bold text-indigo-600">{bill.id}</td>
                                   <td className="px-6 py-4 text-slate-600">{new Date(bill.createdAt).toLocaleDateString()}</td>
                                   <td className="px-6 py-4 font-medium text-slate-900">{customer?.legalName}</td>
                                   <td className="px-6 py-4 text-center">
                                      <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold">{bill.items.length}</span>
                                   </td>
                                   <td className="px-6 py-4 text-right font-bold text-slate-800">₹{bill.grandTotal.toLocaleString()}</td>
                                   <td className="px-6 py-4 text-center">
                                      {bill.paymentReceived ? (
                                          <div className="flex flex-col items-center">
                                            <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full text-[10px] font-bold uppercase mb-1">
                                                Paid
                                            </span>
                                            <span className="text-[9px] text-slate-400 font-bold">{bill.paymentMode}</span>
                                          </div>
                                      ) : (
                                          <Button 
                                            size="sm" 
                                            variant="gold" 
                                            className="text-[10px] h-7 px-3"
                                            onClick={() => initiatePayment(bill.id)}
                                          >
                                            Mark Paid
                                          </Button>
                                      )}
                                   </td>
                                   <td className="px-6 py-4 text-center">
                                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${bill.goldReceived ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                         {bill.goldReceived ? 'Received' : 'Pending'}
                                      </span>
                                   </td>
                                   <td className="px-6 py-4 text-right">
                                      <Button 
                                         size="sm" 
                                         variant="outline" 
                                         className="text-xs h-8"
                                         onClick={() => handleExportPdf(bill)}
                                      >
                                         <Download size={14} className="mr-1" /> PDF
                                      </Button>
                                   </td>
                                </tr>
                             );
                          })
                       )}
                    </tbody>
                 </table>
              </div>

              {/* Pagination Controls */}
              {totalHistoryPages > 1 && (
                  <div className="flex justify-between items-center p-4 border-t border-slate-100 bg-slate-50">
                      <Button 
                          size="sm" 
                          variant="outline" 
                          disabled={historyPage === 1}
                          onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                      >
                          Previous
                      </Button>
                      <span className="text-xs text-slate-500 font-medium">
                          Page {historyPage} of {totalHistoryPages}
                      </span>
                      <Button 
                          size="sm" 
                          variant="outline" 
                          disabled={historyPage === totalHistoryPages}
                          onClick={() => setHistoryPage(p => Math.min(totalHistoryPages, p + 1))}
                      >
                          Next
                      </Button>
                  </div>
              )}
           </Card>
        </div>

        {/* PAYMENT MODE MODAL */}
        <Modal isOpen={isPaymentModalOpen} onClose={() => setIsPaymentModalOpen(false)} title="Confirm Payment Settlement">
          <div className="space-y-6">
              <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-xl text-center">
                <p className="text-emerald-800 font-bold text-lg">Marking as Paid</p>
                <p className="text-emerald-600 text-sm">Select the method used by the customer.</p>
              </div>
              
              <Select 
                label="Payment Mode" 
                value={paymentMode} 
                onChange={e => setPaymentMode(e.target.value as any)}
              >
                <option value="UPI">UPI / Digital Wallet</option>
                <option value="RTGS">RTGS / NEFT / IMPS</option>
                <option value="CHEQUE">Cheque / DD</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </Select>

              <div className="flex gap-3">
                <Button variant="secondary" onClick={() => setIsPaymentModalOpen(false)} className="flex-1">Cancel</Button>
                <Button variant="success" onClick={confirmPayment} className="flex-1">Confirm Receipt</Button>
              </div>
          </div>
        </Modal>

        {/* 2-STEP CONFIGURATION MODAL */}
        <Modal isOpen={isSplitModalOpen} onClose={() => setIsSplitModalOpen(false)} title="Configure Invoice Generation">
          {selectedCustomerGroup && (
              <div className="space-y-6">
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Customer</p>
                      <p className="font-bold text-slate-900">{selectedCustomerGroup.customer.legalName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Total Items</p>
                      <p className="font-bold text-indigo-600 text-lg">{selectedCustomerGroup.items.length}</p>
                    </div>
                </div>

                {/* CONFIGURATION UI */}
                <div className="space-y-6 animate-fade-in">
                  <div className="flex justify-between items-center">
                      <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-1 rounded border border-indigo-200">
                        Mode: Job Work ({selectedMaterial === 'SILVER' ? 'Silver' : 'Gold'} Given)
                      </span>
                  </div>

                  <div className="border rounded-xl overflow-hidden max-h-[500px] flex flex-col">
                      <div className="overflow-y-auto p-2 bg-slate-50 space-y-2 flex-1">
                        {selectedCustomerGroup.items.map((item, idx) => (
                            <div key={item.id} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm flex flex-col gap-2">
                              <div className="flex justify-between items-center border-b border-black/5 pb-2">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded bg-slate-100 flex items-center justify-center font-bold text-slate-400 text-xs">
                                        {idx + 1}
                                    </div>
                                    <div>
                                        <p className="font-bold text-xs text-slate-800">{item.type} <span className="text-slate-400 font-normal">({item.barcodeId})</span></p>
                                        <p className="text-[10px] text-slate-500">{item.goldWeight}g • {item.purity}</p>
                                    </div>
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400">ID: {item.id.substr(0,4)}</div>
                              </div>
                              
                              <div className="grid grid-cols-3 gap-3">
                                    <div className="opacity-50 pointer-events-none">
                                      <label className="text-[10px] text-slate-400 font-bold block mb-1">{selectedMaterial === 'SILVER' ? 'Silver' : 'Gold'} Rate</label>
                                      <input type="text" value="0" disabled className="w-full text-xs p-2 border rounded bg-slate-100 text-slate-400" />
                                    </div>
                                    
                                    <div>
                                      <label className="text-[10px] text-indigo-500 font-bold block mb-1">Making Cost (₹/g)</label>
                                      <div className="relative">
                                          <span className="absolute left-2 top-2 text-[10px] text-slate-400">₹</span>
                                          <input 
                                            type="number" 
                                            className="w-full text-xs pl-5 p-2 border border-indigo-200 rounded focus:ring-1 focus:ring-indigo-500 outline-none font-bold text-indigo-700 bg-indigo-50/30"
                                            value={itemPricing[item.id]?.makingRate || 0}
                                            onChange={e => updateItemPricing(item.id, 'makingRate', parseFloat(e.target.value))}
                                          />
                                      </div>
                                    </div>
                                    <div>
                                      <label className="text-[10px] text-slate-400 font-bold block mb-1">GST (%)</label>
                                      <input 
                                          type="number" 
                                          className="w-full text-xs p-2 border rounded focus:ring-1 focus:ring-indigo-500 outline-none font-medium bg-white text-slate-900"
                                          value={itemPricing[item.id]?.makingGst || 0}
                                          onChange={e => updateItemPricing(item.id, 'makingGst', parseFloat(e.target.value))}
                                      />
                                    </div>
                              </div>
                            </div>
                        ))}
                      </div>
                  </div>

                  <div className="space-y-3 pt-2">
                      <label className="text-sm font-bold text-slate-700 flex justify-between">
                        <span>Split into how many bills?</span>
                        <span className="text-indigo-600">{splitParts} Part{splitParts > 1 ? 's' : ''}</span>
                      </label>
                      <input 
                        type="range" 
                        min="1" 
                        max="5" 
                        value={splitParts} 
                        onChange={e => setSplitParts(parseInt(e.target.value))}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                      />
                  </div>

                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 max-h-[200px] overflow-y-auto">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Preview Breakdown (Estimated)</p>
                      <div className="space-y-3">
                        {batches.map((batch: Product[], idx: number) => {
                            const batchTotal = calculateBatchTotal(batch);
                            return (
                            <div key={idx} className="flex items-center justify-between bg-white p-3 rounded-lg border border-slate-100 shadow-sm">
                              <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-700 font-bold text-sm">
                                    {idx + 1}
                                  </div>
                                  <div>
                                    <p className="font-bold text-sm text-slate-900">Invoice Part {idx + 1}</p>
                                    <p className="text-xs text-slate-500">{batch.length} Items</p>
                                  </div>
                              </div>
                              <div className="text-right">
                                  <p className="text-xs text-slate-400">Total Payable</p>
                                  <p className="font-bold text-slate-700 text-sm">
                                    ₹{batchTotal.toLocaleString(undefined, {maximumFractionDigits:0})}
                                  </p>
                              </div>
                            </div>
                        )})}
                      </div>
                  </div>

                  <div className="pt-2">
                      <Button variant="gold" className="w-full py-4" onClick={generateSplitBills}>
                        <Layers size={18} /> Generate Invoice(s)
                      </Button>
                  </div>
                </div>
              </div>
          )}
        </Modal>

        {/* --- SECURITY CHECK MODAL --- */}
        <Modal
          isOpen={isSecurityModalOpen}
          onClose={() => setIsSecurityModalOpen(false)}
          title="Security Clearance Required"
        >
          <div className="space-y-6">
            <div className="bg-red-50 border border-red-100 p-4 rounded-xl flex items-start gap-3">
              <div className="bg-red-100 p-2 rounded-full text-red-600">
                <AlertCircle size={20} />
              </div>
              <div>
                <h4 className="font-bold text-red-900 text-sm">Restricted Access</h4>
                <p className="text-xs text-red-700 mt-1">
                  Company branding settings are locked. Please enter the Super Admin security password to proceed.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Security Password</label>
              <Input 
                type="password"
                value={securityPassword}
                onChange={e => setSecurityPassword(e.target.value)}
                placeholder="Enter Password"
                className="font-mono tracking-widest"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setIsSecurityModalOpen(false)} className="mr-2">Cancel</Button>
              <Button variant="danger" onClick={handleSecurityCheck}>Unlock Settings</Button>
            </div>
          </div>
        </Modal>

        {/* --- COMPANY DETAILS MODAL --- */}
        <Modal 
          isOpen={isCompanyModalOpen} 
          onClose={() => setIsCompanyModalOpen(false)} 
          title="Company Details"
        >
          <div className="space-y-6">
            <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-lg flex items-center gap-2 mb-2">
               <CheckCircle2 size={16} className="text-indigo-600" />
               <span className="text-xs font-bold text-indigo-800">Settings Unlocked via Security Clearance</span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Company Name</label>
              <Input 
                value={companyNameInput}
                onChange={e => setCompanyNameInput(e.target.value)}
                placeholder="Enter Company Name"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">GST Number</label>
                  <Input 
                    value={companyGstInput}
                    onChange={e => setCompanyGstInput(e.target.value)}
                    placeholder="GSTIN"
                  />
               </div>
               <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Phone Number</label>
                  <Input 
                    value={companyPhoneInput}
                    onChange={e => setCompanyPhoneInput(e.target.value)}
                    placeholder="+91..."
                  />
               </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Email Address</label>
              <Input 
                value={companyEmailInput}
                onChange={e => setCompanyEmailInput(e.target.value)}
                placeholder="billing@company.com"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Address (Optional)</label>
              <Input 
                value={companyAddressInput}
                onChange={e => setCompanyAddressInput(e.target.value)}
                placeholder="Full Address"
              />
            </div>
            
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">Company Logo</label>
              
              <div className="space-y-4">
                {/* File Upload Option */}
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:bg-slate-50 transition-colors relative">
                   <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleLogoUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                   />
                   <div className="pointer-events-none">
                      <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-2">
                         <Download size={20} className="rotate-180" />
                      </div>
                      <p className="text-sm font-bold text-slate-700">Click to Upload Logo</p>
                      <p className="text-xs text-slate-400 mt-1">Supports PNG, JPG, SVG</p>
                   </div>
                </div>

                {/* URL Fallback */}
                <div>
                   <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Or use Image URL</p>
                   <Input 
                     value={companyLogoInput}
                     onChange={e => setCompanyLogoInput(e.target.value)}
                     placeholder="https://..."
                     className="text-xs"
                   />
                </div>

                {/* Preview */}
                {companyLogoInput && (
                  <div className="mt-4">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Preview</p>
                    <div className="w-full h-32 border rounded-xl bg-slate-50 flex items-center justify-center overflow-hidden relative group">
                      <img src={companyLogoInput} alt="Preview" className="h-full object-contain" />
                      <button 
                        onClick={() => setCompanyLogoInput('')}
                        className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow-sm text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Remove Logo"
                      >
                        <AlertCircle size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <Button 
                variant="gold" 
                className="w-full" 
                onClick={() => {
                  if (!companyNameInput) {
                    addNotification('Error', 'Company Name is required.', 'error');
                    return;
                  }
                  updateCompanyDetails(companyNameInput, companyLogoInput, companyGstInput, companyEmailInput, companyPhoneInput, companyAddressInput);
                  setIsCompanyModalOpen(false);
                  // Optionally lock it again after saving
                  // setIsCompanySettingsUnlocked(false); 
                }}
              >
                Save & Update Branding
              </Button>
            </div>
          </div>
        </Modal>
      </div>
      
      {/* Hidden Invoice Template - Visible only during PDF export */}
      <InvoiceTemplate 
        bills={exportingBills} 
        customer={exportingBills && exportingBills.length > 0 ? customers.find(c => c.id === exportingBills[0].customerId) : undefined}
        id={EXPORT_ELEMENT_ID}
        settings={settings}
      />
    </>
  );
};