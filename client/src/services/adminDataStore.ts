// Unified Data Store for Vivtron Admin Panel & User Forms
// Persists submitted details in localStorage and dispatches reactive events to update all related management views in real time.

export interface PurchaseRequestRecord {
  id: string;
  orderNumber: string;
  user: string;
  product: string;
  quantity: number;
  totalPrice: number;
  status: 'Pending' | 'Approved' | 'Dispatched';
  orderDate: string;
}

export interface BankRecord {
  id: string;
  user: string;
  employee_id?: string;
  accountHolder: string;
  bank: string;
  accountNo: string;
  ifsc: string;
  status: 'approved' | 'pending' | 'rejected';
  submittedAt?: string;
}

export interface KYCRecord {
  id: string;
  name: string;
  email: string;
  employee_id?: string;
  aadhaar: string;
  pan: string;
  aadhaar_front?: string;
  aadhaar_back?: string;
  pan_image?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  submittedDate: string;
}

export interface WithdrawalRecord {
  id: string;
  user: string;
  amount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
  bankDetails?: string;
}

export interface SaleItem {
  id: string;
  user: string;
  product: string;
  saleValue: number;
  status: 'Completed' | 'Pending' | 'Processing';
  date: string;
}

export interface IncomeRecord {
  id: string;
  userId: string;
  amount: number;
  type: string;
  description: string;
  date: string;
}

export interface RankTier {
  id: string;
  rankName: string;
  requiredSales: number;
  incentivePct: number;
  status: 'Active' | 'Inactive';
}

export interface RewardRule {
  id: string;
  rank: string;
  requiredSales: number;
  rewardAmount: number;
  status: 'Active' | 'Inactive';
}

export interface RoyaltyRule {
  id: string;
  title: string;
  requiredSales: number;
  percentage: number;
  status: 'Active' | 'Inactive';
}

export interface LevelIncomeRule {
  id: string;
  levelNumber: number;
  percentage: number;
}

// Purge legacy dummy mock data from localStorage once for clean client handover
const ADMIN_DATA_PURGE_KEY = 'vivtron_admin_purged_handover_v6_central_db';
if (typeof window !== 'undefined') {
  try {
    if (!localStorage.getItem(ADMIN_DATA_PURGE_KEY)) {
      localStorage.removeItem('vivtron_bank_records');
      localStorage.removeItem('vivtron_kyc_records');
      localStorage.removeItem('vivtron_withdrawal_records');
      localStorage.removeItem('vivtron_sales_records');
      localStorage.removeItem('vivtron_income_records');
      localStorage.removeItem('vivtron_purchase_requests');
      localStorage.removeItem('vivtron_rank_records');
      localStorage.removeItem('vivtron_reward_records');
      localStorage.removeItem('vivtron_royalty_records');
      localStorage.removeItem('vivtron_level_records');
      localStorage.removeItem('vivtron_station_locations_single');
      localStorage.removeItem('vivtron_station_locations');
      localStorage.removeItem('vivtron_station_applications');
      localStorage.setItem(ADMIN_DATA_PURGE_KEY, 'true');
    }
  } catch (e) {
    // ignore
  }
}

// Initial Clean Seed Data (Empty arrays for handover, ready for real entries)
const initialBanks: BankRecord[] = [];
const initialKYC: KYCRecord[] = [];
const initialWithdrawals: WithdrawalRecord[] = [];
const initialSales: SaleItem[] = [];
const initialIncome: IncomeRecord[] = [];
const initialPurchaseRequests: PurchaseRequestRecord[] = [];
const initialRanks: RankTier[] = [];
const initialRewards: RewardRule[] = [];
const initialRoyalty: RoyaltyRule[] = [];
const initialLevels: LevelIncomeRule[] = [];

// Helper to safely load and save JSON from localStorage
function loadData<T>(key: string, defaultData: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultData));
      return defaultData;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error loading key ${key} from storage:`, err);
    return defaultData;
  }
}

function saveData<T>(key: string, data: T, eventType: string) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: eventType } }));
  } catch (err) {
    console.error(`Error saving key ${key} to storage:`, err);
  }
}

// ----------------------------------------------------
// 1. BANK RECORDS (Bank Details Form -> Banks Approval Table)
// ----------------------------------------------------
export function getBankRecords(): BankRecord[] {
  return loadData<BankRecord[]>('vivtron_bank_records', initialBanks);
}

export function addBankRecord(data: {
  accountHolder: string;
  bank: string;
  accountNo: string;
  ifsc: string;
  user?: string;
}): BankRecord {
  const current = getBankRecords();
  const nextNum = (current.length + 1).toString().padStart(2, '0');
  const newRecord: BankRecord = {
    id: `BNK-${nextNum}`,
    user: data.user || 'Member',
    accountHolder: data.accountHolder.trim(),
    bank: data.bank.trim(),
    accountNo: data.accountNo.trim(),
    ifsc: data.ifsc.trim().toUpperCase(),
    status: 'pending',
    submittedAt: new Date().toISOString(),
  };

  const updated = [newRecord, ...current];
  saveData('vivtron_bank_records', updated, 'banks');
  return newRecord;
}

export function updateBankStatus(id: string, status: 'approved' | 'rejected') {
  const current = getBankRecords();
  const updated = current.map((item) => (item.id === id ? { ...item, status } : item));
  saveData('vivtron_bank_records', updated, 'banks');
}

// ----------------------------------------------------
// 2. KYC RECORDS (KYC Verification Form -> KYC Management Table)
// ----------------------------------------------------
export function getKYCRecords(): KYCRecord[] {
  return loadData<KYCRecord[]>('vivtron_kyc_records', initialKYC);
}

export function addKYCRecord(data: {
  name?: string;
  email?: string;
  aadhaar: string;
  pan: string;
  aadhaar_front?: string;
  aadhaar_back?: string;
  pan_image?: string;
}): KYCRecord {
  const current = getKYCRecords();
  const nextNum = (current.length + 1).toString().padStart(3, '0');
  const newRecord: KYCRecord = {
    id: `KYC-${nextNum}`,
    name: data.name || 'Member',
    email: data.email || 'member@vivtron.in',
    aadhaar: data.aadhaar.replace(/\s/g, ''),
    pan: data.pan.trim().toUpperCase(),
    aadhaar_front: data.aadhaar_front,
    aadhaar_back: data.aadhaar_back,
    pan_image: data.pan_image,
    status: 'Pending',
    submittedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  const updated = [newRecord, ...current];
  saveData('vivtron_kyc_records', updated, 'kyc');
  return newRecord;
}

export function updateKYCStatus(id: string, status: 'Approved' | 'Rejected') {
  const current = getKYCRecords();
  const updated = current.map((item) => (item.id === id ? { ...item, status } : item));
  saveData('vivtron_kyc_records', updated, 'kyc');
}

// ----------------------------------------------------
// 3. WITHDRAWAL RECORDS (Withdrawals View -> Withdrawals Management Table)
// ----------------------------------------------------
export function getWithdrawalRecords(): WithdrawalRecord[] {
  return loadData<WithdrawalRecord[]>('vivtron_withdrawal_records', initialWithdrawals);
}

export function addWithdrawalRecord(data: {
  user?: string;
  amount: number;
  bankDetails?: string;
}): WithdrawalRecord {
  const current = getWithdrawalRecords();
  const newRecord: WithdrawalRecord = {
    id: `WTH-${Math.floor(8800 + Math.random() * 200)}`,
    user: data.user || 'Member',
    amount: data.amount,
    status: 'Pending',
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    bankDetails: data.bankDetails || 'Bank Transfer on File',
  };

  const updated = [newRecord, ...current];
  saveData('vivtron_withdrawal_records', updated, 'withdrawals');
  return newRecord;
}

export function updateWithdrawalStatus(id: string, status: 'Approved' | 'Rejected') {
  const current = getWithdrawalRecords();
  const updated = current.map((item) => (item.id === id ? { ...item, status } : item));
  saveData('vivtron_withdrawal_records', updated, 'withdrawals');
}

// ----------------------------------------------------
// 4. SALES RECORDS (Add New Sale Form -> Sales List Table)
// ----------------------------------------------------
export function getSalesRecords(): SaleItem[] {
  return loadData<SaleItem[]>('vivtron_sales_records', initialSales);
}

export function addSaleRecord(data: {
  user: string;
  product: string;
  saleValue: number;
}): SaleItem {
  const current = getSalesRecords();
  const newRecord: SaleItem = {
    id: `SL-${Math.floor(1000 + Math.random() * 9000)}`,
    user: data.user.trim(),
    product: data.product.trim(),
    saleValue: data.saleValue,
    status: 'Completed',
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  const updated = [newRecord, ...current];
  saveData('vivtron_sales_records', updated, 'sales');
  return newRecord;
}

export function deleteSaleRecord(id: string) {
  const current = getSalesRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_sales_records', updated, 'sales');
}

// ----------------------------------------------------
// 4B. PURCHASE REQUESTS (Product Purchase -> Purchase Requests Queue)
// ----------------------------------------------------
export function getPurchaseRequests(): PurchaseRequestRecord[] {
  return loadData<PurchaseRequestRecord[]>('vivtron_purchase_requests', initialPurchaseRequests);
}

export function addPurchaseRequest(data: {
  user: string;
  product: string;
  quantity?: number;
  totalPrice?: number;
}): PurchaseRequestRecord {
  const current = getPurchaseRequests();
  const nextNum = (current.length + 1).toString().padStart(3, '0');
  const newReq: PurchaseRequestRecord = {
    id: `ORD-${500 + current.length + 1}`,
    orderNumber: `VIV-ORD-${new Date().getFullYear()}-${nextNum}`,
    user: data.user,
    product: data.product,
    quantity: data.quantity || 1,
    totalPrice: data.totalPrice || 25000,
    status: 'Pending',
    orderDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  };
  const updated = [newReq, ...current];
  saveData('vivtron_purchase_requests', updated, 'purchase_requests');
  return newReq;
}

export function updatePurchaseRequestStatus(id: string, status: 'Approved' | 'Dispatched') {
  const current = getPurchaseRequests();
  const updated = current.map((item) => (item.id === id ? { ...item, status } : item));
  saveData('vivtron_purchase_requests', updated, 'purchase_requests');
}

// ----------------------------------------------------
// 5. INCOME RECORDS (Manual Adjustment Form -> Income History Table)
// ----------------------------------------------------
export function getIncomeRecords(): IncomeRecord[] {
  const purgeKey = 'vivtron_income_purged_v2';
  if (typeof window !== 'undefined' && !localStorage.getItem(purgeKey)) {
    localStorage.removeItem('vivtron_income_records');
    localStorage.setItem(purgeKey, 'true');
    saveData('vivtron_income_records', [], 'income');
    return [];
  }
  return loadData<IncomeRecord[]>('vivtron_income_records', initialIncome);
}

export function addIncomeRecord(data: {
  userId: string;
  amount: number;
  type?: string;
  description: string;
}): IncomeRecord {
  const current = getIncomeRecords();
  const newRecord: IncomeRecord = {
    id: `INC-${Date.now().toString().slice(-6)}`,
    userId: data.userId.trim(),
    amount: data.amount,
    type: data.type || 'Manual Credit',
    description: data.description.trim(),
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  const updated = [newRecord, ...current];
  saveData('vivtron_income_records', updated, 'income');
  return newRecord;
}

export function deleteIncomeRecord(id: string) {
  const current = getIncomeRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_income_records', updated, 'income');
}

// ----------------------------------------------------
// 6. RANK SETTINGS (Add Rank Form -> Rank List Table)
// ----------------------------------------------------
export function getRankRecords(): RankTier[] {
  return loadData<RankTier[]>('vivtron_rank_records', initialRanks);
}

export function addRankRecord(data: {
  rankName: string;
  requiredSales: number;
  incentivePct: number;
}): RankTier {
  const current = getRankRecords();
  const newRecord: RankTier = {
    id: `RNK-0${current.length + 1}`,
    rankName: data.rankName.trim(),
    requiredSales: data.requiredSales,
    incentivePct: data.incentivePct,
    status: 'Active',
  };

  const updated = [...current, newRecord];
  saveData('vivtron_rank_records', updated, 'ranks');
  return newRecord;
}

export function deleteRankRecord(id: string) {
  const current = getRankRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_rank_records', updated, 'ranks');
}

// ----------------------------------------------------
// 7. REWARD SETTINGS (Add Reward Form -> Reward List Table)
// ----------------------------------------------------
export function getRewardRecords(): RewardRule[] {
  return loadData<RewardRule[]>('vivtron_reward_records', initialRewards);
}

export function addRewardRecord(data: {
  rank: string;
  requiredSales: number;
  rewardAmount: number;
}): RewardRule {
  const current = getRewardRecords();
  const newRecord: RewardRule = {
    id: `RWD-0${current.length + 1}`,
    rank: data.rank.trim(),
    requiredSales: data.requiredSales,
    rewardAmount: data.rewardAmount,
    status: 'Active',
  };

  const updated = [...current, newRecord];
  saveData('vivtron_reward_records', updated, 'rewards');
  return newRecord;
}

export function deleteRewardRecord(id: string) {
  const current = getRewardRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_reward_records', updated, 'rewards');
}

// ----------------------------------------------------
// 8. ROYALTY SETTINGS (Add Royalty Form -> Royalty List Table)
// ----------------------------------------------------
export function getRoyaltyRecords(): RoyaltyRule[] {
  return loadData<RoyaltyRule[]>('vivtron_royalty_records', initialRoyalty);
}

export function addRoyaltyRecord(data: {
  title: string;
  requiredSales: number;
  percentage: number;
}): RoyaltyRule {
  const current = getRoyaltyRecords();
  const newRecord: RoyaltyRule = {
    id: `RYL-0${current.length + 1}`,
    title: data.title.trim(),
    requiredSales: data.requiredSales,
    percentage: data.percentage,
    status: 'Active',
  };

  const updated = [...current, newRecord];
  saveData('vivtron_royalty_records', updated, 'royalty');
  return newRecord;
}

export function deleteRoyaltyRecord(id: string) {
  const current = getRoyaltyRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_royalty_records', updated, 'royalty');
}

// ----------------------------------------------------
// 9. LEVEL SETTINGS (Add Level Form -> Levels Table)
// ----------------------------------------------------
export function getLevelRecords(): LevelIncomeRule[] {
  return loadData<LevelIncomeRule[]>('vivtron_level_records', initialLevels);
}

export function addLevelRecord(data: {
  levelNumber: number;
  percentage: number;
}): LevelIncomeRule {
  const current = getLevelRecords();
  const newRecord: LevelIncomeRule = {
    id: `LVL-${data.levelNumber}`,
    levelNumber: data.levelNumber,
    percentage: data.percentage,
  };

  const filtered = current.filter((l) => l.levelNumber !== data.levelNumber);
  const updated = [...filtered, newRecord].sort((a, b) => a.levelNumber - b.levelNumber);
  saveData('vivtron_level_records', updated, 'levels');
  return newRecord;
}

export function deleteLevelRecord(id: string) {
  const current = getLevelRecords();
  const updated = current.filter((item) => item.id !== id);
  saveData('vivtron_level_records', updated, 'levels');
}

// ----------------------------------------------------
// 10. RECHARGE STATION LOCATIONS (Super Admin Control)
// ----------------------------------------------------
export interface StationLocationRecord {
  id: string;
  name: string;
  address: string;
  userName: string;
  userEmail: string;
  contact: string;
  lat: number;
  lng: number;
  status: 'Active' | 'Inactive';
  connectors?: string;
  power?: string;
  city?: string;
  assigned_to?: number;
  assigned_member_id?: string;
  assigned_member_name?: string;
  allocation_status?: 'Available' | 'Pending' | 'Allocated';
  updatedAt?: string;
}

export interface StationApplicationRecord {
  id: string;
  station_id: number | string;
  station_name: string;
  station_location?: string;
  station_lat?: number;
  station_lng?: number;
  user_id?: number;
  applicant_name: string;
  applicant_email: string;
  applicant_phone?: string;
  employee_id: string;
  proposal_details?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_remarks?: string;
  created_at?: string;
}

const initialStationApplications: StationApplicationRecord[] = [];

export function getStationApplicationsStore(): StationApplicationRecord[] {
  return loadData<StationApplicationRecord[]>('vivtron_station_applications', initialStationApplications);
}

export function addStationApplicationStore(data: Omit<StationApplicationRecord, 'id' | 'created_at' | 'status'> & { status?: 'Pending' | 'Approved' | 'Rejected' }): StationApplicationRecord {
  const current = getStationApplicationsStore();
  const newApp: StationApplicationRecord = {
    ...data,
    id: `APP-${Date.now().toString().slice(-5)}`,
    status: data.status || 'Pending',
    created_at: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  };
  const updated = [newApp, ...current];
  saveData('vivtron_station_applications', updated, 'station_applications');
  return newApp;
}

export function updateStationApplicationStoreStatus(id: string, status: 'Approved' | 'Rejected', admin_remarks?: string) {
  const current = getStationApplicationsStore();
  const updated = current.map((app) => (app.id === id ? { ...app, status, admin_remarks } : app));
  saveData('vivtron_station_applications', updated, 'station_applications');
}

const initialStationLocations: StationLocationRecord[] = [];

export function getStationLocations(): StationLocationRecord[] {
  try {
    const raw = localStorage.getItem('vivtron_station_locations_single');
    if (!raw) {
      return initialStationLocations;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return initialStationLocations;
    }
    return parsed;
  } catch {
    return initialStationLocations;
  }
}

export function resetToSingleStation(): StationLocationRecord[] {
  saveData('vivtron_station_locations_single', initialStationLocations, 'stations');
  return initialStationLocations;
}

export function addStationLocation(data: Omit<StationLocationRecord, 'id' | 'updatedAt'>): StationLocationRecord {
  const current = getStationLocations();
  const newStation: StationLocationRecord = {
    ...data,
    id: `ST-${(current.length + 1).toString().padStart(3, '0')}`,
    updatedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  };
  const updated = [newStation, ...current];
  saveData('vivtron_station_locations_single', updated, 'stations');
  return newStation;
}

export function updateStationLocation(id: string, updates: Partial<StationLocationRecord>) {
  const current = getStationLocations();
  const updated = current.map((st) => (st.id === id ? { ...st, ...updates, updatedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) } : st));
  saveData('vivtron_station_locations_single', updated, 'stations');
}

export function toggleStationStatus(id: string) {
  const current = getStationLocations();
  const updated = current.map((st) => (st.id === id ? { ...st, status: st.status === 'Active' ? ('Inactive' as const) : ('Active' as const) } : st));
  saveData('vivtron_station_locations_single', updated, 'stations');
}

export function deleteStationLocation(id: string) {
  const current = getStationLocations();
  const updated = current.filter((st) => st.id !== id);
  saveData('vivtron_station_locations_single', updated, 'stations');
}


export function getMapplsToken(): string {
  try {
    return localStorage.getItem('vivtron_mappls_token') || 'd3a8e932bfa034e9185a9bc0423981ac';
  } catch {
    return 'd3a8e932bfa034e9185a9bc0423981ac';
  }
}

export function saveMapplsToken(token: string) {
  try {
    localStorage.setItem('vivtron_mappls_token', token.trim());
    window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'mappls_token' } }));
  } catch (e) {
    console.error('Failed to save Mappls token', e);
  }
}

export function removeMapplsToken() {
  try {
    localStorage.removeItem('vivtron_mappls_token');
    window.dispatchEvent(new CustomEvent('vivtron_data_change', { detail: { type: 'mappls_token' } }));
  } catch (e) {
    console.error('Failed to remove Mappls token', e);
  }
}

