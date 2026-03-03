import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Product, Customer, AuditLog, BillingRecord, GlobalSettings, UserRole, ProductStatus, DeliveryPackage, AppNotification, TagItem, CostRateHistory, MaterialType, TaxMode, PasswordResetRequest } from './types';
import { MOCK_USERS, MOCK_CUSTOMERS, INITIAL_PRODUCTS } from './constants';
import { supabase } from './src/lib/supabase';

interface AppState {
  currentUser: User | null;
  selectedMaterial: MaterialType | null;
  selectedTaxMode: TaxMode | null;
  users: User[];
  products: Product[];
  customers: Customer[];
  auditLogs: AuditLog[];
  billingRecords: BillingRecord[];
  deliveryPackages: DeliveryPackage[];
  settings: GlobalSettings;
  notifications: AppNotification[];
  tagBatch: TagItem[]; // Finalized tags ready for print
  draftTags: TagItem[]; // Draft tags from Entry Admin
  generatedTagsHistory: TagItem[];
  passwordResetRequests: PasswordResetRequest[]; // New State
}

interface CustomerRegistrationData {
  address?: string;
  phone?: string;
  city?: string;
}

interface AppContextType extends AppState {
  login: (email: string, deviceInfo: string) => Promise<{ success: boolean; message?: string }>;
  verifyCredentials: (email: string, passwordInput: string) => Promise<{ success: boolean; message?: string; user?: User }>;
  verifySupabaseOtp: (email: string, token: string) => Promise<{ success: boolean; message?: string }>;
  signUp: (name: string, email: string, passwordInput: string, role: UserRole) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  setSessionContext: (material: MaterialType, taxMode: TaxMode) => void;
  setSelectedMaterial: (material: MaterialType | null) => void;
  setSelectedTaxMode: (mode: TaxMode | null) => void;
  changePassword: (newPassword: string) => void;
  updateUserCredentials: (userId: string, newEmail: string, newPassword?: string) => void; // New Action
  requestPasswordReset: (email: string) => { success: boolean; message: string; otp?: string }; // New Action
  submitPasswordReset: (email: string, otp: string, enteredOtp: string, newPassword: string) => { success: boolean; message: string }; // New Action
  handleResetRequest: (requestId: string, approve: boolean) => void; // New Action
  registerUser: (name: string, email: string, role: UserRole, details?: CustomerRegistrationData) => void; 
  addAdmin: (name: string, email: string, role: UserRole, taxMode?: 'GST' | 'NON_GST' | 'BOTH') => void; 
  addCustomer: (name: string, email: string, phone: string, address: string, city: string, pincode: string, landmark: string, gstin: string, pan: string) => void; 
  verifyUser: (userId: string) => void;
  deleteUser: (userId: string) => void;
  transferAdminData: (oldAdminId: string, newAdminId: string) => void;
  addProduct: (product: Product) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  allotProduct: (productId: string, customerId: string, adminName: string) => void;
  bulkAllotProducts: (productIds: string[], customerId: string, adminName: string) => void;
  verifyAllotment: (productId: string) => void;
  customerConfirmProduct: (productId: string, match: boolean) => void;
  createBill: (record: BillingRecord) => void;
  settleBillPayment: (billId: string, mode: 'UPI' | 'RTGS' | 'CHEQUE' | 'CASH' | 'OTHER') => void;
  toggleBillGold: (billId: string) => void;
  updateGoldRate: (rate: number) => void;
  updateCompanyDetails: (name: string, logo: string, gst?: string, email?: string, phone?: string, address?: string) => void;
  updateMakingCostSettings: (plainRate: number, stoneRate: number, gstPercent: number, effectiveDate?: string) => void;
  logAction: (action: string, details: string) => void;
  resolveIncident: (logId: string) => void; // New Action
  // Super Admin Workflow Actions
  bulkUpdateProductStatus: (productIds: string[], status: ProductStatus) => void;
  injectProduct: (product: Product) => void;
  // Delivery Actions
  deliverPackage: (packageQrId: string, verifiedBy?: 'CUSTOMER' | 'ADMIN') => { success: boolean; message?: string };
  markPackageCollected: (packageQrId: string) => void;
  // Workforce Ops
  toggleWorkingHours: (isActive: boolean) => void;
  toggleAccessControl: (role: 'GOLD' | 'SILVER', enabled: boolean) => void;
  recordUnauthorizedAttempt: (email: string, deviceInfo: string) => void; // New Security Action
  // Utilities
  getPurityFactor: (purity: string) => number;
  // Notifications
  addNotification: (title: string, message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  removeNotification: (id: string) => void;
  // Tag Management
  createDraftTag: (tag: TagItem) => void;
  finalizeTag: (id: string, totalWeight: number) => void;
  addToBatch: (tag: TagItem) => void; // Deprecated/Legacy direct add
  removeFromBatch: (id: string) => void;
  clearBatch: () => void;
  saveBatchToHistory: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useAppStore = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppStore must be used within an AppProvider');
  }
  return context;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialType | null>(null);
  const [selectedTaxMode, setSelectedTaxMode] = useState<TaxMode | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Initialize state with empty arrays, will be populated from Supabase
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [billingRecords, setBillingRecords] = useState<BillingRecord[]>([]);
  const [deliveryPackages, setDeliveryPackages] = useState<DeliveryPackage[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [tagBatch, setTagBatch] = useState<TagItem[]>([]);
  const [draftTags, setDraftTags] = useState<TagItem[]>([]);
  const [generatedTagsHistory, setGeneratedTagsHistory] = useState<TagItem[]>([]);
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>([]);
  
  const defaultSettings: GlobalSettings = { 
    goldRatePer10Gm: 72000,
    silverRatePer10Gm: 900,
    isWorkingHoursActive: false,
    accessControl: {
      goldAdminEnabled: true,
      silverAdminEnabled: true
    },
    standardMakingRatePlain: 0,
    standardMakingRateStone: 0,
    costGstPercent: 0,
    costHistory: []
  };

  const [settings, setSettings] = useState<GlobalSettings>(defaultSettings);

  // Fetch data from Supabase on mount
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [
          { data: usersData },
          { data: productsData },
          { data: customersData },
          { data: logsData },
          { data: billsData },
          { data: packagesData },
          { data: resetRequestsData },
          { data: settingsData }
        ] = await Promise.all([
          supabase.from('users').select('*'),
          supabase.from('products').select('*'),
          supabase.from('customers').select('*'),
          supabase.from('audit_logs').select('*'),
          supabase.from('billing_records').select('*'),
          supabase.from('delivery_packages').select('*'),
          supabase.from('password_reset_requests').select('*'),
          supabase.from('settings').select('*').single()
        ]);

        if (usersData) setUsers(usersData);
        if (productsData) setProducts(productsData);
        else setProducts(INITIAL_PRODUCTS);
        if (customersData) setCustomers(customersData);
        else setCustomers(MOCK_CUSTOMERS);

        if (logsData) setAuditLogs(logsData);
        if (billsData) setBillingRecords(billsData);
        if (packagesData) setDeliveryPackages(packagesData);
        if (resetRequestsData) setPasswordResetRequests(resetRequestsData);
        if (settingsData) setSettings(settingsData);
        
        // If no settings found, initialize with defaults
        if (!settingsData) {
          const { data: newSettings, error: settingsError } = await supabase.from('settings').insert([defaultSettings]).select().single();
          if (newSettings) {
            setSettings(newSettings);
          } else {
            console.warn('Failed to insert settings into Supabase, falling back to local state.', settingsError);
          }
        }

        // If no users found, seed with mock users (optional, but helpful for first run)
        if (!usersData || usersData.length === 0) {
          const seededUsers = MOCK_USERS.map(u => ({
            ...u,
            password: u.role === UserRole.SUPER_ADMIN ? 'qaz@123' : 'password123',
            verified: true,
            joinedAt: new Date().toISOString()
          }));
          // Add the specific user requested by the user
          if (!seededUsers.find(u => u.email === 'k7574750@gmail.com')) {
            seededUsers.push({
              id: 'user-' + Date.now(),
              name: 'Primary Admin',
              email: 'k7574750@gmail.com',
              role: UserRole.SUPER_ADMIN,
              password: 'qaz@123',
              verified: true,
              joinedAt: new Date().toISOString()
            });
          }
          const { data: newUsers, error: insertError } = await supabase.from('users').insert(seededUsers).select();
          if (newUsers) {
            setUsers(newUsers);
          } else {
            console.warn('Failed to insert users into Supabase, falling back to local state.', insertError);
            setUsers(seededUsers);
          }
        } else {
          // Ensure k7574750@gmail.com exists even if database is already populated
          const hasSuperAdmin = usersData.find(u => u.email === 'k7574750@gmail.com');
          if (!hasSuperAdmin) {
            const superAdmin = {
              id: 'user-' + Date.now(),
              name: 'Primary Admin',
              email: 'k7574750@gmail.com',
              role: UserRole.SUPER_ADMIN,
              password: 'qaz@123',
              verified: true,
              joinedAt: new Date().toISOString()
            };
            const { data: newAdmin, error } = await supabase.from('users').insert([superAdmin]).select();
            if (newAdmin) {
               setUsers([...usersData, ...newAdmin]);
            } else {
               setUsers([...usersData, superAdmin]);
            }
          } else if (hasSuperAdmin.password !== 'qaz@123') {
             // Update password in DB if it's different
             await supabase.from('users').update({ password: 'qaz@123' }).eq('email', 'k7574750@gmail.com');
             setUsers(usersData.map(u => u.email === 'k7574750@gmail.com' ? { ...u, password: 'qaz@123' } : u));
          }
        }

      } catch (error) {
        console.error('Error fetching data from Supabase:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // Set up real-time subscriptions
    const productsSubscription = supabase.channel('products-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setProducts(prev => [...prev, payload.new as Product]);
        } else if (payload.eventType === 'UPDATE') {
          setProducts(prev => prev.map(p => p.id === payload.new.id ? payload.new as Product : p));
        } else if (payload.eventType === 'DELETE') {
          setProducts(prev => prev.filter(p => p.id === payload.old.id));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(productsSubscription);
    };
  }, []);

  // ... (existing effects)

  // ... (existing actions)
  
  const updateMakingCostSettings = (plainRate: number, stoneRate: number, gstPercent: number, effectiveDate?: string) => {
    const dateToUse = effectiveDate || new Date().toISOString();
    
    setSettings(prev => {
       const history = prev.costHistory || [];
       let newHistory = [...history];
       
       // If history is empty, we assume the CURRENT settings (before this update) apply to everything in the past.
       // So we add a "beginning of time" entry with the PREVIOUS settings.
       if (newHistory.length === 0) {
          newHistory.push({
             date: new Date(0).toISOString(), // 1970-01-01
             plainRate: prev.standardMakingRatePlain || 0,
             stoneRate: prev.standardMakingRateStone || 0,
             gstPercent: prev.costGstPercent || 0
          });
       }
       
       // Now add the NEW setting
       newHistory.push({
          date: dateToUse,
          plainRate,
          stoneRate,
          gstPercent
       });

       // Sort by date
       newHistory.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

       // Get latest for current settings
       const latest = newHistory[newHistory.length - 1];
       
       return {
          ...prev,
          standardMakingRatePlain: latest.plainRate,
          standardMakingRateStone: latest.stoneRate,
          costGstPercent: latest.gstPercent,
          costHistory: newHistory
       };
    });
    logAction('SETTINGS_UPDATE', `Updated Making Cost Rates - Plain: ₹${plainRate}/g, Stone: ₹${stoneRate}/g, GST: ${gstPercent}%`);
    addNotification('Rates Updated', 'Making cost rates updated successfully.', 'success');
  };

  // Initial Log & Permission Request
  useEffect(() => {
    if (auditLogs.length === 0) {
      setAuditLogs([{
        id: 'init',
        action: 'SYSTEM_START',
        performedBy: 'SYSTEM',
        role: UserRole.SUPER_ADMIN,
        timestamp: new Date().toISOString(),
        details: 'System initialized.',
        status: 'RESOLVED'
      }]);
    }

    // Request Notification Permission
    if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- AUTOMATIC LOGOUT EFFECT ---
  // If working hours are turned OFF, log out anyone who isn't a Super Admin
  useEffect(() => {
    if (!settings.isWorkingHoursActive && currentUser) {
      if (currentUser.role !== UserRole.SUPER_ADMIN && currentUser.role !== UserRole.CUSTOMER) {
        // We exclude CUSTOMER here if we want customers to access portal anytime, 
        // OR include them if the "Store" is closed. 
        // Prompt says "other admins will be able to login... all the admins will be automatically sign out".
        // So we strictly target admins.
        
        setCurrentUser(null);
        // We can't use 'alert' cleanly inside useEffect in some React strict modes, but we can log it.
        console.warn("Force logout: Working hours ended.");
      }
    }
  }, [settings.isWorkingHoursActive, currentUser]);

  const addNotification = (title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const newNotification: AppNotification = {
      id: Math.random().toString(36).substr(2, 9),
      title,
      message,
      type,
      timestamp: new Date().toISOString(),
      read: false
    };
    setNotifications(prev => [newNotification, ...prev]);

    // Browser Notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Aurum Enterprise', { 
        body: `${title}: ${message}`
      });
    }

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== newNotification.id));
    }, 5000);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const getPurityFactor = (purity: string): number => {
    const p = purity.toLowerCase();
    if (p.includes('24k') || p.includes('999')) return 1.0;
    if (p.includes('22k') || p.includes('916')) return 0.916;
    if (p.includes('18k') || p.includes('750')) return 0.750;
    if (p.includes('14k') || p.includes('585')) return 0.585;
    return 1.0; // Default fallback
  };

  const logAction = async (action: string, details: string) => {
    const performer = currentUser ? currentUser.name : 'SYSTEM';
    const role = currentUser ? currentUser.role : UserRole.SUPER_ADMIN;
    
    // Auto-detect if this action needs resolution
    const requiresResolution = ['SECURITY_ALERT', 'CUSTOMER_MISMATCH', 'USER_REMOVED', 'BULK_STATUS_CHANGE'].includes(action);

    const newLog: AuditLog = {
      id: Math.random().toString(36).substr(2, 9),
      action,
      performedBy: performer,
      role: role,
      timestamp: new Date().toISOString(),
      details,
      status: requiresResolution ? 'OPEN' : 'RESOLVED' // Set initial status
    };
    
    await supabase.from('audit_logs').insert([newLog]);
    setAuditLogs(prev => [newLog, ...prev]);
  };

  const resolveIncident = (logId: string) => {
    setAuditLogs(prev => prev.map(log => 
      log.id === logId 
        ? { ...log, status: 'RESOLVED', resolvedAt: new Date().toISOString() } 
        : log
    ));
    addNotification('Incident Resolved', 'Security concern has been marked as resolved.', 'success');
  };

  const verifyCredentials = async (email: string, passwordInput: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: passwordInput });
    
    let userExists = users.find(u => u.email === email);

    if (error) {
      // Auto-signup mock users if they exist in public.users
      if (userExists && userExists.password === passwordInput) {
         const { data: signUpData, error: signUpError } = await supabase.auth.signUp({ email, password: passwordInput });
         if (signUpError) {
            if (signUpError.message.includes('already registered')) {
               return { success: false, message: error.message }; // Return original sign in error
            }
            return { success: false, message: signUpError.message };
         }
         // Try signing in again
         const { error: retryError } = await supabase.auth.signInWithPassword({ email, password: passwordInput });
         if (retryError) {
             // If signup successful but requires email confirmation, session might be null
             // We bypass for demo purposes if we know they are a mock user
             return { success: true, user: userExists };
         }
         return { success: true, user: userExists };
      }
      return { success: false, message: error.message };
    }
    
    if (!userExists) {
       return { success: false, message: 'User profile not found.' };
    }

    // Send OTP for 2FA
    const { error: otpError } = await supabase.auth.signInWithOtp({ email });
    if (otpError) {
       console.error('Failed to send OTP:', otpError);
       // We still return success so they can try the fallback or if they already have an OTP
    }

    return { success: true, user: userExists };
  };

  const verifySupabaseOtp = async (email: string, token: string) => {
    // Try to verify as a login OTP first
    let { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    
    // If that fails, it might be a signup confirmation OTP
    if (error) {
      const { data: signupData, error: signupError } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
      if (signupError) {
         return { success: false, message: error.message }; // Return original error
      }
      data = signupData;
    }
    
    return { success: true };
  };

  const signUp = async (name: string, email: string, passwordInput: string, role: UserRole) => {
    // 1. Check if user already exists in local state
    if (users.find(u => u.email === email)) {
      return { success: false, message: 'User with this email already exists.' };
    }

    // 2. Sign up with Supabase Auth
    const { data, error } = await supabase.auth.signUp({ email, password: passwordInput });
    
    if (error) {
      return { success: false, message: error.message };
    }

    // 3. Create user profile in public.users
    const newUser: User = {
      id: data.user?.id || 'user-' + Date.now(), // Fallback to local ID if auth fails but we still want to proceed locally
      name,
      email,
      role,
      password: passwordInput, // Store password for mock compatibility, though not recommended in real apps
      verified: false, // Require admin approval
      joinedAt: new Date().toISOString()
    };

    const { data: insertedUser, error: insertError } = await supabase.from('users').insert([newUser]).select().single();

    if (insertError) {
      console.error('Failed to insert user into Supabase:', insertError);
      // Fallback to local state
      setUsers(prev => [...prev, newUser]);
    } else if (insertedUser) {
      setUsers(prev => [...prev, insertedUser]);
    }

    addNotification('Registration Successful', 'Your account has been created and is pending admin approval.', 'success');
    return { success: true, message: 'Registration successful. Please wait for admin approval.' };
  };

  const login = async (email: string, deviceInfo: string) => {
    const userIndex = users.findIndex(u => u.email === email);
    const user = users[userIndex];

    if (user) {
      // 1. Check Verification
      if (!user.verified) {
        return { success: false, message: 'Account pending approval by Super Admin.' };
      }

      // 2. Check Working Hours (Admins Only)
      if (user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.CUSTOMER) {
         if (!settings.isWorkingHoursActive) {
            // Note: Login.tsx handles the unauthorized tracking call separately before calling this
            return { success: false, message: 'Operations Closed. Working Time has not started.' };
         }
      }

      // 3. Emergency Access Control Check
      if (user.role === UserRole.ADMIN_GOLD && settings.accessControl && !settings.accessControl.goldAdminEnabled) {
          return { success: false, message: 'Invalid credentials.' }; // Generic error as requested
      }
      if (user.role === UserRole.ADMIN_SILVER && settings.accessControl && !settings.accessControl.silverAdminEnabled) {
          return { success: false, message: 'Invalid credentials.' }; // Generic error as requested
      }
      
      // 4. Handle Restricted Admin Context
      let autoMaterial: MaterialType | null = null;
      let autoTaxMode: TaxMode | null = null;

      if (user.role === UserRole.ADMIN_GOLD) {
        autoMaterial = 'GOLD';
        // TaxMode is null (ALL)
      } else if (user.role === UserRole.ADMIN_SILVER) {
        autoMaterial = 'SILVER';
        // TaxMode is null (ALL)
      }

      // Update User Stats
      const updatedUser = {
        ...user,
        lastDevice: deviceInfo,
        lastLoginAt: new Date().toISOString(),
        loginCount: (user.loginCount || 0) + 1,
        unauthorizedAttempts: 0 // Reset security alerts on successful login
      };

      // Update User in Supabase
      await supabase.from('users').update(updatedUser).eq('id', user.id);

      // Update Users Array
      const newUsers = [...users];
      newUsers[userIndex] = updatedUser;
      setUsers(newUsers);

      setCurrentUser(updatedUser);
      
      // Set Context if Restricted
      if (autoMaterial) {
        setSelectedMaterial(autoMaterial);
        // If tax mode is null, we set it to null (ALL), unless we want to force a default?
        // For Gold/Silver admins, they see ALL tax modes, so null is correct.
        setSelectedTaxMode(autoTaxMode); 
      }

      logAction('LOGIN', `User logged in from ${deviceInfo}`);
      return { success: true };
    }
    return { success: false, message: 'Invalid credentials.' };
  };

  const setSessionContext = (material: MaterialType, taxMode: TaxMode) => {
    setSelectedMaterial(material);
    setSelectedTaxMode(taxMode);
    logAction('SESSION_CONTEXT', `User session set to ${material} - ${taxMode}`);
  };

  const logout = () => {
    setCurrentUser(null);
    setSelectedMaterial(null);
    setSelectedTaxMode(null);
  };

  const changePassword = (newPassword: string) => {
    if (currentUser) {
        const updatedUser = { ...currentUser, password: newPassword };
        setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
        setCurrentUser(updatedUser);
        logAction('PASSWORD_CHANGE', `User ${currentUser.name} changed their password.`);
    }
  };

  const updateUserCredentials = (userId: string, newEmail: string, newPassword?: string) => {
    setUsers(prev => prev.map(u => {
      if (u.id === userId) {
        return { 
          ...u, 
          email: newEmail,
          ...(newPassword ? { password: newPassword } : {})
        };
      }
      return u;
    }));
    const user = users.find(u => u.id === userId);
    logAction('CREDENTIALS_UPDATE', `Super Admin updated credentials for ${user?.name || userId}`);
    addNotification('Credentials Updated', 'User login details updated successfully.', 'success');
  };

  const requestPasswordReset = (email: string) => {
    const user = users.find(u => u.email === email);
    if (!user) {
      return { success: false, message: 'Email not found.' };
    }
    // Simulate OTP generation
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(`[DEV] OTP for ${email}: ${otp}`); // For testing in dev console
    // In a real app, send email here
    return { success: true, message: 'Verification code sent to email.', otp }; 
  };

  const submitPasswordReset = (email: string, otp: string, enteredOtp: string, newPassword: string) => {
    if (otp !== enteredOtp) {
      return { success: false, message: 'Invalid verification code.' };
    }
    
    const user = users.find(u => u.email === email);
    if (!user) return { success: false, message: 'User not found.' };

    const newRequest: PasswordResetRequest = {
      id: Math.random().toString(36).substr(2, 9),
      userId: user.id,
      userName: user.name,
      userEmail: email,
      newPassword: newPassword,
      timestamp: new Date().toISOString(),
      status: 'PENDING'
    };

    setPasswordResetRequests(prev => [...prev, newRequest]);
    addNotification('Request Submitted', 'Password reset request sent to Super Admin for approval.', 'info');
    return { success: true, message: 'Request submitted for approval.' };
  };

  const handleResetRequest = (requestId: string, approve: boolean) => {
    const request = passwordResetRequests.find(r => r.id === requestId);
    if (!request) return;

    if (approve) {
      updateUserCredentials(request.userId, request.userEmail, request.newPassword);
      setPasswordResetRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'APPROVED' } : r));
      logAction('PASSWORD_RESET_APPROVE', `Super Admin approved password reset for ${request.userEmail}`);
    } else {
      setPasswordResetRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'REJECTED' } : r));
      logAction('PASSWORD_RESET_REJECT', `Super Admin rejected password reset for ${request.userEmail}`);
    }
  };

  const registerUser = (name: string, email: string, role: UserRole, details?: CustomerRegistrationData) => {
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      role,
      password: 'password123', // Default for self-register
      verified: false, // Default to unverified for self-signup
      joinedAt: new Date().toISOString(),
      loginCount: 0
    };
    setUsers(prev => [...prev, newUser]);
    
    if (role === UserRole.CUSTOMER) {
      const newCustomer: Customer = {
        id: newUser.id,
        uniqueName: `CUST-${Math.floor(Math.random() * 10000)}`,
        legalName: name,
        email: email,
        phone: details?.phone || '',
        address: details?.address || '',
        city: details?.city || '',
        gstin: '',
        pan: '',
        status: 'PENDING',
        joinedAt: new Date().toISOString(),
        totalGoldInventory: 0
      };
      setCustomers(prev => [...prev, newCustomer]);
    }
    
    logAction('USER_SIGNUP', `New user signup: ${name} (${role}) - Pending Verification`);
  };

  const addAdmin = async (name: string, email: string, role: UserRole, taxMode: 'GST' | 'NON_GST' | 'BOTH' = 'BOTH') => {
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      role,
      taxMode, // Assign Tax Mode
      password: 'password123',
      verified: true, // Auto-verified since added by Super Admin
      joinedAt: new Date().toISOString(),
      loginCount: 0
    };
    
    await supabase.from('users').insert([newUser]);
    setUsers(prev => [...prev, newUser]);
    logAction('ADMIN_ADDED', `Super Admin created new user: ${name} as ${role} (${taxMode})`);
  };

  const addCustomer = async (name: string, email: string, phone: string, address: string, city: string, pincode: string, landmark: string, gstin: string, pan: string) => {
    const newId = Math.random().toString(36).substr(2, 9);
    
    const newUser: User = {
      id: newId,
      name,
      email,
      role: UserRole.CUSTOMER,
      password: '1234', // DEFAULT PASSWORD FOR NEW CUSTOMERS
      verified: true,
      joinedAt: new Date().toISOString(),
      loginCount: 0
    };
    
    const newCustomer: Customer = {
      id: newId,
      uniqueName: `CUST-${Math.floor(Math.random() * 10000)}`,
      legalName: name,
      email: email,
      phone: phone,
      address: address,
      city: city,
      pincode: pincode,
      landmark: landmark,
      gstin: gstin,
      pan: pan,
      status: 'ACTIVE', 
      joinedAt: new Date().toISOString(),
      totalGoldInventory: 0
    };

    await Promise.all([
      supabase.from('users').insert([newUser]),
      supabase.from('customers').insert([newCustomer])
    ]);

    setUsers(prev => [...prev, newUser]);
    setCustomers(prev => [...prev, newCustomer]);
    logAction('CUSTOMER_ADDED', `Super Admin manually added customer: ${name}. Default password set to '1234'.`);
    addNotification('Customer Added', `${name} has been added to the registry.`, 'success');
  };

  const verifyUser = (userId: string) => {
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, verified: true } : u));
    setCustomers(prev => prev.map(c => c.id === userId ? { ...c, status: 'ACTIVE' } : c));
    const user = users.find(u => u.id === userId);
    logAction('USER_VERIFIED', `User ${user?.name} (${user?.role}) approved by Super Admin`);
    addNotification('User Verified', `${user?.name} is now active.`, 'success');
  };

  const deleteUser = (userId: string) => {
    const user = users.find(u => u.id === userId);
    setUsers(prev => prev.filter(u => u.id !== userId));
    if (user?.role === UserRole.CUSTOMER) {
      setCustomers(prev => prev.filter(c => c.id !== userId));
    }
    logAction('USER_REMOVED', `User ${user?.name} removed by Super Admin`);
    addNotification('User Removed', `${user?.name} has been deleted.`, 'warning');
  };

  const transferAdminData = (oldAdminId: string, newAdminId: string) => {
    const oldAdmin = users.find(u => u.id === oldAdminId);
    const newAdmin = users.find(u => u.id === newAdminId);
    if (!oldAdmin || !newAdmin) return;
    setProducts(prev => prev.map(p => {
      if (p.allottedBy === oldAdmin.name) return { ...p, allottedBy: newAdmin.name };
      return p;
    }));
    setAuditLogs(prev => prev.map(l => {
      if (l.performedBy === oldAdmin.name) return { ...l, performedBy: newAdmin.name };
      return l;
    }));
    setUsers(prev => prev.filter(u => u.id !== oldAdminId));
    logAction('ADMIN_TRANSFER', `Transferred active work and history from ${oldAdmin.name} to ${newAdmin.name}.`);
  };

  const addProduct = async (product: Product) => {
    await supabase.from('products').insert([product]);
    setProducts(prev => [product, ...prev]);
    logAction('STOCK_INTAKE', `Added product Barcode: ${product.barcodeId}, Weight: ${product.goldWeight}g`);
    addNotification('Stock Added', `Product ${product.barcodeId} added to inventory.`, 'success');
  };

  const updateProduct = async (id: string, updates: Partial<Product>) => {
    await supabase.from('products').update(updates).eq('id', id);
    setProducts(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  };

  const allotProduct = (productId: string, customerId: string, adminName: string) => {
    updateProduct(productId, { status: ProductStatus.ALLOTTED, customerId, allottedBy: adminName, doubleVerifiedAllotment: false });
    logAction('ALLOTMENT_INIT', `Product ${productId} allotted to Customer ${customerId} by ${adminName}`);
    addNotification('Product Allotted', `Item allotted to customer. Pending verification.`, 'info');
  };

  const bulkAllotProducts = (productIds: string[], customerId: string, adminName: string) => {
    setProducts(prev => prev.map(p => {
      if (productIds.includes(p.id)) {
        return { ...p, status: ProductStatus.ALLOTTED, customerId, allottedBy: adminName, doubleVerifiedAllotment: false };
      }
      return p;
    }));
    logAction('BULK_ALLOTMENT', `Bulk allotted ${productIds.length} items to Customer ${customerId} by ${adminName}`);
  };

  const verifyAllotment = (productId: string) => {
    updateProduct(productId, { doubleVerifiedAllotment: true });
    logAction('ALLOTMENT_VERIFY', `Double verification complete for Product ${productId}`);
    addNotification('Allotment Verified', `Double verification successful for ${productId}.`, 'success');
  };

  const customerConfirmProduct = (productId: string, match: boolean) => {
    if (match) {
      const prod = products.find(p => p.id === productId);
      if (prod && prod.customerId) {
        updateProduct(productId, { status: ProductStatus.CONFIRMED_BY_CUSTOMER });
        logAction('CUSTOMER_MATCH', `Customer confirmed product ${productId}. Ready for billing.`);
        addNotification('Customer Confirmed', `Product ${productId} confirmed by customer.`, 'success');
      }
    } else {
      logAction('CUSTOMER_MISMATCH', `CRITICAL: Customer reported mismatch on product ${productId}`);
      addNotification('Mismatch Reported', `Customer reported issue with product ${productId}!`, 'error');
    }
  };

  const createBill = async (record: BillingRecord) => {
    const itemIds = record.items.map(i => i.productId);
    
    // Auto-dispatch logic
    const groupQrId = `PKG-${Math.floor(Math.random() * 900000) + 100000}`;
    const newPackage: DeliveryPackage = {
        packageQrId: groupQrId,
        billId: record.id,
        customerId: record.customerId,
        productIds: itemIds,
        status: 'DISPATCHED',
        dispatchedAt: new Date().toISOString(),
        dispatchedBy: currentUser?.name || 'System'
    };

    await Promise.all([
      supabase.from('billing_records').insert([record]),
      supabase.from('delivery_packages').insert([newPackage]),
      supabase.from('products').update({ status: ProductStatus.DISPATCHED }).in('id', itemIds)
    ]);

    setBillingRecords(prev => [record, ...prev]);
    setDeliveryPackages(prev => [newPackage, ...prev]);

    // Update all items in this bill to DISPATCHED status (skip BILLED)
    setProducts(prev => prev.map(p => itemIds.includes(p.id) ? { ...p, status: ProductStatus.DISPATCHED } : p));
    
    const materialLabel = record.material === 'SILVER' ? 'Silver' : 'Gold';
    logAction('BILLING_CREATE', `Bill Generated for ${record.items.length} items. Fine ${materialLabel}: ${record.totalFineGoldWeight.toFixed(2)}g, Total: ₹${record.grandTotal}`);
    logAction('PACKAGE_DISPATCH', `Auto-dispatch: Package ${groupQrId} created for Bill ${record.id}.`);
    addNotification('Bill Generated', `Invoice created & Package ${groupQrId} dispatched.`, 'success');
  };

  const settleBillPayment = async (billId: string, mode: 'UPI' | 'RTGS' | 'CHEQUE' | 'CASH' | 'OTHER') => {
    const bill = billingRecords.find(b => b.id === billId);
    if (!bill) return;

    const updated = { 
      ...bill, 
      paymentReceived: true,
      paymentMode: mode
    };
    updated.status = updated.paymentReceived && updated.goldReceived ? 'COMPLETED' : 'PENDING';
    
    const itemIds = updated.items.map(i => i.productId);

    if (updated.status === 'COMPLETED') {
      await Promise.all([
        supabase.from('billing_records').update(updated).eq('id', billId),
        supabase.from('products').update({ status: ProductStatus.COMPLETED }).in('id', itemIds)
      ]);
      setProducts(currentProds => currentProds.map(p => itemIds.includes(p.id) ? { ...p, status: ProductStatus.COMPLETED } : p));
      logAction('TRANSACTION_COMPLETE', `Bill ${billId} Fully Settled`);
      addNotification('Transaction Complete', `Bill ${billId} fully settled.`, 'success');
    } else {
      await supabase.from('billing_records').update(updated).eq('id', billId);
    }

    setBillingRecords(prev => prev.map(b => b.id === billId ? updated : b));
    logAction('PAYMENT_RECEIVED', `Payment received via ${mode} for Bill ${billId}`);
    addNotification('Payment Received', `Received payment via ${mode}`, 'info');
  };

  const toggleBillGold = async (billId: string) => {
    const bill = billingRecords.find(b => b.id === billId);
    if (!bill) return;

    const updated = { ...bill, goldReceived: !bill.goldReceived };
    updated.status = updated.paymentReceived && updated.goldReceived ? 'COMPLETED' : 'PENDING';
    
    const itemIds = updated.items.map(i => i.productId);

    if (updated.status === 'COMPLETED') {
      await Promise.all([
        supabase.from('billing_records').update(updated).eq('id', billId),
        supabase.from('products').update({ status: ProductStatus.COMPLETED }).in('id', itemIds)
      ]);
      setProducts(currentProds => currentProds.map(p => itemIds.includes(p.id) ? { ...p, status: ProductStatus.COMPLETED } : p));
      logAction('TRANSACTION_COMPLETE', `Bill ${billId} Fully Settled`);
      addNotification('Transaction Complete', `Bill ${billId} fully settled.`, 'success');
    } else {
      await supabase.from('billing_records').update(updated).eq('id', billId);
    }

    setBillingRecords(prev => prev.map(b => b.id === billId ? updated : b));
  };

  const updateGoldRate = async (rate: number) => {
    let newSettings: GlobalSettings;
    if (selectedMaterial === 'SILVER') {
        newSettings = { ...settings, silverRatePer10Gm: rate };
        logAction('RATE_UPDATE', `Silver rate updated to ${rate}`);
        addNotification('Silver Rate Updated', `New rate: ₹${rate}`, 'info');
    } else {
        newSettings = { ...settings, goldRatePer10Gm: rate };
        logAction('RATE_UPDATE', `Gold rate updated to ${rate}`);
        addNotification('Gold Rate Updated', `New rate: ₹${rate}`, 'info');
    }
    
    await supabase.from('settings').update(newSettings).eq('id', (settings as any).id || 1);
    setSettings(newSettings);
  };

  const updateCompanyDetails = async (name: string, logo: string, gst?: string, email?: string, phone?: string, address?: string) => {
    const newSettings = { 
      ...settings, 
      companyName: name, 
      companyLogo: logo,
      companyGst: gst,
      companyEmail: email,
      companyPhone: phone,
      companyAddress: address
    };
    
    await supabase.from('settings').update(newSettings).eq('id', (settings as any).id || 1);
    setSettings(newSettings);
    logAction('COMPANY_UPDATE', `Company details updated: ${name}`);
    addNotification('Settings Updated', 'Company details saved successfully.', 'success');
  };

  const bulkUpdateProductStatus = async (productIds: string[], status: ProductStatus) => {
    await supabase.from('products').update({ status }).in('id', productIds);
    setProducts(prev => prev.map(p => productIds.includes(p.id) ? { ...p, status } : p));
    logAction('BULK_STATUS_CHANGE', `Super Admin moved ${productIds.length} items to ${status}`);
    addNotification('Bulk Status Update', `${productIds.length} items updated to ${status}.`, 'info');
  };

  const injectProduct = (product: Product) => {
    setProducts(prev => [product, ...prev]);
    logAction('WORK_INJECTION', `Super Admin injected task: ${product.barcodeId}`);
    addNotification('Work Injected', `Task ${product.barcodeId} assigned.`, 'info');
  };

  const markPackageCollected = (packageQrId: string) => {
    const pkg = deliveryPackages.find(p => p.packageQrId === packageQrId);
    if (!pkg) return;
    if (pkg.collectedAt) return; // Already collected

    const now = new Date().toISOString();
    setDeliveryPackages(prev => prev.map(p => p.packageQrId === packageQrId ? { ...p, collectedAt: now } : p));
    
    logAction('PACKAGE_COLLECTED', `Package ${packageQrId} collected from company for delivery.`);
    addNotification('Package Collected', `Package ${packageQrId} is now out for delivery.`, 'success');
  };

  const deliverPackage = (packageQrId: string, verifiedBy: 'CUSTOMER' | 'ADMIN' = 'ADMIN') => {
    const pkg = deliveryPackages.find(p => p.packageQrId === packageQrId);
    if (!pkg) return { success: false, message: 'Invalid Package QR' };
    
    const now = new Date().toISOString();
    let updates: Partial<DeliveryPackage> = {};

    if (verifiedBy === 'ADMIN') {
       // Admin Verification
       if (pkg.adminVerifiedAt) return { success: false, message: 'Already verified by Admin' };
       
       updates = {
          status: 'DELIVERED',
          deliveredAt: pkg.deliveredAt || now,
          adminVerifiedAt: now,
          adminVerifiedBy: currentUser?.name || 'Admin',
          // If customer hasn't verified yet, set verifiedBy to ADMIN. If customer HAS verified, keep CUSTOMER.
          verifiedBy: pkg.customerVerifiedAt ? 'CUSTOMER' : 'ADMIN' 
       };
       
       logAction('PACKAGE_DELIVERED', `Package ${packageQrId} marked delivered by ADMIN (${currentUser?.name || 'Unknown'}).`);
       addNotification('Delivery Update', `Package ${packageQrId} marked as delivered by Admin.`, 'success');

    } else {
       // Customer Verification
       if (pkg.customerVerifiedAt) return { success: false, message: 'Already verified by Customer' };
       
       updates = {
          status: 'DELIVERED',
          deliveredAt: pkg.deliveredAt || now,
          customerVerifiedAt: now,
          verifiedBy: 'CUSTOMER' // Customer is always the main verification
       };

       logAction('PACKAGE_VERIFIED', `Package ${packageQrId} verified by CUSTOMER.`);
       addNotification('Delivery Verified', `Customer scanned Package ${packageQrId}. Verification complete.`, 'success');
    }

    setDeliveryPackages(prev => prev.map(p => p.packageQrId === packageQrId ? { ...p, ...updates } : p));
    
    // Update Products
    setProducts(prev => prev.map(p => pkg.productIds.includes(p.id) ? { ...p, status: ProductStatus.DELIVERED } : p));
    
    return { success: true };
  };

  // --- WORKFORCE OPS ---
  const toggleWorkingHours = async (isActive: boolean) => {
    const newSettings = { ...settings, isWorkingHoursActive: isActive };
    await supabase.from('settings').update(newSettings).eq('id', (settings as any).id || 1);
    setSettings(newSettings);
    logAction('SYSTEM_STATUS_CHANGE', `Operational Status changed to: ${isActive ? 'LIVE / OPEN' : 'OFFLINE / CLOSED'}`);
  };

  const toggleAccessControl = async (role: 'GOLD' | 'SILVER', enabled: boolean) => {
    const currentAccess = settings.accessControl || { goldAdminEnabled: true, silverAdminEnabled: true };
    const newSettings = {
      ...settings,
      accessControl: {
        ...currentAccess,
        goldAdminEnabled: role === 'GOLD' ? enabled : currentAccess.goldAdminEnabled,
        silverAdminEnabled: role === 'SILVER' ? enabled : currentAccess.silverAdminEnabled
      }
    };
    
    await supabase.from('settings').update(newSettings).eq('id', (settings as any).id || 1);
    setSettings(newSettings);
    logAction('ACCESS_CONTROL_CHANGE', `Emergency Access for ${role} Admin set to: ${enabled ? 'ENABLED' : 'DISABLED'}`);
    addNotification('Access Updated', `${role} Admin access is now ${enabled ? 'Active' : 'Revoked'}.`, enabled ? 'success' : 'warning');
    
    // Force logout if disabled
    if (!enabled) {
      const targetRole = role === 'GOLD' ? UserRole.ADMIN_GOLD : UserRole.ADMIN_SILVER;
      // If the current user is the one being disabled (unlikely as Super Admin does this, but for safety)
      if (currentUser?.role === targetRole) {
        logout();
      }
    }
  };

  const recordUnauthorizedAttempt = (email: string, deviceInfo: string) => {
    const userIndex = users.findIndex(u => u.email === email);
    if (userIndex > -1) {
       const user = users[userIndex];
       const newCount = (user.unauthorizedAttempts || 0) + 1;
       
       const updatedUser = { ...user, unauthorizedAttempts: newCount };
       const newUsers = [...users];
       newUsers[userIndex] = updatedUser;
       setUsers(newUsers);

       // Log the threat to Security Center
       logAction('SECURITY_ALERT', `UNAUTHORIZED ACCESS: ${user.name} (${user.role}) attempted login during closed hours. Attempt #${newCount}. Device: ${deviceInfo}`);
       addNotification('Security Alert', `Unauthorized access attempt by ${user.name}`, 'error');
    }
  };

  const createDraftTag = (tag: TagItem) => {
    setDraftTags(prev => [...prev, tag]);
    logAction('TAG_DRAFT_CREATED', `Draft Tag ${tag.id} created by ${tag.createdBy}`);
    addNotification('Draft Saved', `Tag ${tag.id} saved for finalization.`, 'info');
  };

  const finalizeTag = (id: string, totalWeight: number) => {
    setDraftTags(prev => {
      const tag = prev.find(t => t.id === id);
      if (tag) {
        const stoneWeight = totalWeight - tag.goldWeight;
        const finalizedTag: TagItem = {
          ...tag,
          totalWeight,
          stoneWeight,
          status: 'FINALIZED',
          finalizedBy: currentUser?.name || 'Unknown'
        };
        setTagBatch(currentBatch => [...currentBatch, finalizedTag]);
        logAction('TAG_FINALIZED', `Tag ${id} finalized. Gross Weight: ${totalWeight}g`);
        addNotification('Tag Finalized', `Tag ${id} ready for print.`, 'success');
        return prev.filter(t => t.id !== id);
      }
      return prev;
    });
  };

  const addToBatch = (tag: TagItem) => {
    setTagBatch(prev => [...prev, tag]);
    addNotification('Tag Added', `Added ${tag.type} to batch.`, 'success');
  };

  const removeFromBatch = (id: string) => {
    setTagBatch(prev => prev.filter(t => t.id !== id));
  };

  const clearBatch = () => {
    setTagBatch([]);
  };

  const saveBatchToHistory = () => {
    // Create Product records for each tag
    const newProducts: Product[] = tagBatch.map(tag => ({
      id: tag.id, // Use the Tag ID as the Product ID
      barcodeId: tag.id, // Same
      type: tag.type,
      purity: tag.purity,
      material: tag.material || selectedMaterial || 'GOLD', // Use tag material or session default
      taxMode: selectedTaxMode || 'GST', // Use session default
      goldWeight: tag.goldWeight,
      stoneWeight: tag.stoneWeight,
      totalWeight: tag.totalWeight,
      imageUrl: `https://picsum.photos/400/400?random=${Math.random()}`, // Placeholder
      status: ProductStatus.TAGGED, // Initial Status
      createdAt: tag.timestamp,
      createdBy: tag.createdBy,
      // batchId is not set yet, will be set during Stock Intake
    }));

    setProducts(prev => [...newProducts, ...prev]); // Add to main inventory as TAGGED
    setGeneratedTagsHistory(prev => [...prev, ...tagBatch]);
    logAction('TAG_GENERATION', `Generated ${tagBatch.length} new QR tags.`);
    clearBatch();
  };

  return (
    <AppContext.Provider value={{
      currentUser,
      selectedMaterial,
      selectedTaxMode,
      users,
      products,
      customers,
      auditLogs,
      billingRecords,
      deliveryPackages,
      settings,
      notifications,
      tagBatch,
      draftTags,
      generatedTagsHistory,
      passwordResetRequests, // Add to context value
      login,
      verifyCredentials,
      verifySupabaseOtp,
      signUp,
      logout,
      setSessionContext,
      setSelectedMaterial,
      setSelectedTaxMode,
      changePassword,
      updateUserCredentials,
      requestPasswordReset,
      submitPasswordReset,
      handleResetRequest,
      registerUser,
      addAdmin,
      addCustomer,
      verifyUser,
      deleteUser,
      transferAdminData,
      addProduct,
      updateProduct,
      allotProduct,
      bulkAllotProducts,
      verifyAllotment,
      customerConfirmProduct,
      createBill,
      settleBillPayment,
      toggleBillGold,
      updateGoldRate,
      updateCompanyDetails,
      updateMakingCostSettings,
      logAction,
      resolveIncident,
      bulkUpdateProductStatus,
      injectProduct,
      deliverPackage,
      markPackageCollected,
      toggleWorkingHours,
      toggleAccessControl,
      recordUnauthorizedAttempt,
      getPurityFactor,
      addNotification,
      removeNotification,
      createDraftTag,
      finalizeTag,
      addToBatch,
      removeFromBatch,
      clearBatch,
      saveBatchToHistory
    }}>
      {children}
    </AppContext.Provider>
  );
};