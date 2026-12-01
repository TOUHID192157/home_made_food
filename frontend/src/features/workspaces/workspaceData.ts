export type WorkOrderStatus = 'New' | 'Accepted' | 'Preparing' | 'Ready for pickup' | 'Heading to pickup' | 'Picked up' | 'Out for delivery' | 'Delivered' | 'Cancelled'

export type WorkspaceOrder = {
  id: string
  customer: string
  partner: string
  item: string
  quantity: number
  total: number
  time: string
  status: WorkOrderStatus
  items?: Array<{ name: string; quantity: number; unitPrice: number; total: number; customization?: Record<string, unknown> }>
  deliveryAddress?: string
  paymentMethod?: string
  paymentStatus?: string
}

export type WorkspaceProduct = {
  id: string
  name: string
  category: string
  price: number
  quantity: number
  unit: string
  status: 'Published' | 'Draft' | 'Unavailable' | 'Disabled'
}

export type WorkspaceMeal = {
  id: string
  name: string
  category: string
  price: number
  status: 'Published' | 'Draft' | 'Paused'
  description?: string
  allergens?: string
  ingredients?: string[]
}

export type WorkspaceRequest = {
  id: string
  title: string
  customer: string
  date: string
  status: 'Pending' | 'Accepted' | 'Alternative proposed' | 'Declined' | 'Under review' | 'Changes requested' | 'Approved'
  note?: string
}

export type WorkspaceAccount = {
  id: string
  name: string
  role: string
  email: string
  status: 'Active' | 'Suspended' | 'Pending'
}

export type CustomerCartItem = {
  id: string
  kind: 'meal' | 'grocery'
  name: string
  price: number
  unit: string
  quantity: number
  chef?: string
  customization?: { spice?: string; oil?: string; substitution?: boolean; instructions?: string }
}

export type CustomerOrder = {
  id: string
  item: string
  details: string
  total: number
  date: string
  status: string
  kind: 'meal' | 'grocery'
}

export type WorkspaceData = {
  chefOrders: WorkspaceOrder[]
  chefMeals: WorkspaceMeal[]
  customRequests: WorkspaceRequest[]
  chefInventory: Array<{ id: string; name: string; quantity: number; unit: string; threshold: number }>
  reviews: Array<{ id: string; name: string; rating: number; body: string; response: string }>
  categoryRequests: WorkspaceRequest[]
  supplierProducts: WorkspaceProduct[]
  supplierOrders: WorkspaceOrder[]
  deliveryOrders: WorkspaceOrder[]
  deliveryHistory: WorkspaceOrder[]
  accounts: WorkspaceAccount[]
  chefApplications: WorkspaceRequest[]
  categories: Array<{ name: string; listings: number; status: 'Active' | 'Pending' | 'Hidden' }>
  adminGroceries: WorkspaceProduct[]
  complaints: Array<{ id: string; order: string; issue: string; priority: 'High' | 'Medium' | 'Low'; status: 'Open' | 'Investigating' | 'Resolved' }>
  partners: Array<{ id: string; name: string; type: string; area: string; status: 'Active' | 'Suspended' | 'Pending' }>
  auditEvents: Array<{ id: string; title: string; actor: string; time: string }>
  settings: { chefApproval: boolean; complaintAlerts: boolean; maintenance: boolean }
  supplierProfile: { name: string; email: string; phone: string; area: string; description: string }
  deliveryProfile: { name: string; phone: string; vehicle: 'Bicycle' | 'Motorbike' | 'Car'; area: string; from: string; until: string; days: number[]; available: boolean }
  customerCart: CustomerCartItem[]
  customerOrders: CustomerOrder[]
  customerFavorites: string[]
  customerProfile: { name: string; email: string; phone: string; address: string }
  dietPreferences: { preference: string; allergies: string; excluded: string; budget: number; servings: number }
  dietPlanSaved: boolean
  subscriptions: Array<{ id: string; title: string; days: string; status: 'Active' | 'Paused'; price: number }>
}

export const initialWorkspaceData: WorkspaceData = {
  chefOrders: [
    { id: 'HMF-2054', customer: 'Alex Morgan', partner: "Asha's Home Kitchen", item: 'Chicken curry', quantity: 2, total: 28, time: '12:40 PM', status: 'New' },
    { id: 'HMF-2051', customer: 'Priya Shah', partner: 'Asha’s Home Kitchen', item: 'Vegetable thali', quantity: 1, total: 10, time: '1:10 PM', status: 'Accepted' },
    { id: 'HMF-2048', customer: 'Jordan Kim', partner: 'Asha’s Home Kitchen', item: 'Rice & dhal', quantity: 3, total: 26.25, time: '1:30 PM', status: 'Preparing' },
  ],
  chefMeals: [
    { id: 'chicken-curry', name: 'Slow-cooked chicken curry', category: 'Curries', price: 12.5, status: 'Published' },
    { id: 'vegetable-thali', name: 'Garden vegetable thali', category: 'Vegetarian', price: 10, status: 'Published' },
    { id: 'rice-dhal', name: 'Homestyle rice & dhal', category: 'Comfort food', price: 8.75, status: 'Draft' },
  ],
  customRequests: [
    { id: 'CR-1048', title: 'Mild chicken curry with extra vegetables', customer: 'Alex Morgan', date: '20 May · Serves 3', status: 'Pending', note: 'Avoid peanuts · Budget ৳35–৳42' },
    { id: 'CR-1046', title: 'Low-spice vegetarian celebration platter', customer: 'Samira Khan', date: '22 May · Serves 6', status: 'Pending', note: 'Extra vegetables · Budget ৳35–৳42' },
  ],
  chefInventory: [
    { id: 'chicken-curry', name: 'Chicken curry', quantity: 12, unit: 'servings available', threshold: 5 },
    { id: 'vegetable-thali', name: 'Vegetable thali', quantity: 8, unit: 'servings available', threshold: 5 },
    { id: 'rice-dhal', name: 'Rice & dhal', quantity: 4, unit: 'servings available', threshold: 5 },
    { id: 'coconut-milk', name: 'Coconut milk', quantity: 3, unit: 'units on hand', threshold: 5 },
  ],
  reviews: [
    { id: 'RV-842', name: 'Alex Morgan', rating: 5, body: 'The curry tasted homemade and the ingredient details were very helpful.', response: '' },
    { id: 'RV-837', name: 'Priya Shah', rating: 4, body: 'Lovely thali. Delivery packaging could be a little stronger.', response: '' },
  ],
  categoryRequests: [
    { id: 'CMP-142', title: 'Regional Breads', customer: 'Asha’s Home Kitchen', date: 'Submitted', status: 'Changes requested' },
    { id: 'CMP-138', title: 'Festival Platters', customer: 'Asha’s Home Kitchen', date: 'Submitted', status: 'Under review' },
  ],
  supplierProducts: [
    { id: 'organic-rice', name: 'Organic basmati rice', category: 'Rice & grains', price: 8.5, quantity: 124, unit: '5 kg', status: 'Published' },
    { id: 'mustard-oil', name: 'Cold-pressed mustard oil', category: 'Cooking oils', price: 6.25, quantity: 18, unit: 'litre', status: 'Published' },
    { id: 'red-lentils', name: 'Red lentils', category: 'Pulses', price: 3.8, quantity: 86, unit: 'kg', status: 'Published' },
    { id: 'coriander', name: 'Fresh coriander', category: 'Fresh produce', price: 1.2, quantity: 0, unit: 'bunch', status: 'Unavailable' },
  ],
  supplierOrders: [
    { id: 'HMF-G1042', customer: "Asha's Home Kitchen", partner: 'Greenfield Supply', item: 'Rice, mustard oil, spices', quantity: 8, total: 84.2, time: '11:45 AM', status: 'New' },
    { id: 'HMF-G1039', customer: 'Cozy Ladle', partner: 'Greenfield Supply', item: 'Pantry essentials', quantity: 4, total: 42.8, time: '12:10 PM', status: 'Accepted' },
    { id: 'HMF-G1031', customer: "Meera's Meals", partner: 'Greenfield Supply', item: 'Vegetables and grains', quantity: 12, total: 126.4, time: '12:30 PM', status: 'Preparing' },
  ],
  deliveryOrders: [
    { id: 'HMF-2054', customer: 'Alex Morgan · 22 Garden Lane', partner: "Asha's Home Kitchen", item: 'Chicken curry · sealed package', quantity: 1, total: 4.5, time: '12:25 PM', status: 'New' },
    { id: 'HMF-2051', customer: 'Priya Shah · 8 River Street', partner: 'Meera Patel', item: 'Vegetable thali · sealed package', quantity: 1, total: 5.2, time: '1:10 PM', status: 'Heading to pickup' },
    { id: 'HMF-2048', customer: 'Jordan Kim · North Campus Hall', partner: 'The Cozy Ladle', item: 'Rice & dhal · sealed package', quantity: 1, total: 4.8, time: '1:40 PM', status: 'Picked up' },
  ],
  deliveryHistory: [
    { id: 'HMF-2039', customer: 'Samira Khan · 14 May', partner: "Asha's Home Kitchen", item: 'Meal delivery', quantity: 1, total: 4.5, time: '12:52 PM', status: 'Delivered' },
    { id: 'HMF-2028', customer: 'Alex Morgan · 13 May', partner: 'Meera Patel', item: 'Meal delivery', quantity: 1, total: 5.2, time: '6:24 PM', status: 'Delivered' },
    { id: 'HMF-2017', customer: 'Priya Shah · 12 May', partner: 'The Cozy Ladle', item: 'Cancelled delivery', quantity: 1, total: 0, time: '1:14 PM', status: 'Cancelled' },
  ],
  accounts: [
    { id: 'USR-2418', name: 'Alex Morgan', role: 'Customer', email: 'alex@example.test', status: 'Active' },
    { id: 'CHF-0184', name: 'Asha Kapoor', role: 'Chef', email: 'asha@example.test', status: 'Active' },
    { id: 'SUP-0048', name: 'Greenfield Supply', role: 'Supplier', email: 'orders@greenfields.test', status: 'Active' },
    { id: 'DLP-0128', name: 'Jordan Lee', role: 'Delivery', email: 'jordan@example.test', status: 'Active' },
  ],
  chefApplications: [
    { id: 'APP-318', title: "Nadia's Family Kitchen", customer: 'Regional Bengali · River District', date: 'Identity and kitchen documents received', status: 'Pending' },
    { id: 'APP-315', title: 'Omar Home Table', customer: 'Middle Eastern · North Campus', date: 'Identity and kitchen documents received', status: 'Pending' },
    { id: 'APP-309', title: "Mina's Vegan Kitchen", customer: 'Plant-based · Garden Quarter', date: 'More info requested', status: 'Changes requested' },
  ],
  categories: [
    { name: 'Curries', listings: 24, status: 'Active' },
    { name: 'Comfort food', listings: 31, status: 'Active' },
    { name: 'Regional Breads', listings: 0, status: 'Pending' },
    { name: 'Festival Platters', listings: 4, status: 'Pending' },
  ],
  adminGroceries: [
    { id: 'brown-rice', name: 'Brown rice', category: 'Grains', price: 5.9, quantity: 40, unit: 'kg', status: 'Published' },
    { id: 'coconut-milk', name: 'Coconut milk', category: 'Pantry', price: 2.4, quantity: 20, unit: 'can', status: 'Published' },
    { id: 'fresh-coriander', name: 'Fresh coriander', category: 'Produce', price: 1.2, quantity: 0, unit: 'bunch', status: 'Unavailable' },
  ],
  complaints: [
    { id: 'CMP-142', order: 'HMF-2048', issue: 'Late delivery', priority: 'High', status: 'Open' },
    { id: 'CMP-138', order: 'HMF-2031', issue: 'Missing item', priority: 'Medium', status: 'Investigating' },
    { id: 'CMP-129', order: 'HMF-1998', issue: 'Packaging issue', priority: 'Low', status: 'Open' },
  ],
  partners: [
    { id: 'SUP-0048', name: 'Greenfield Supply', type: 'Supplier', area: 'River District', status: 'Active' },
    { id: 'DLP-0128', name: 'Jordan Lee', type: 'Delivery', area: 'River District', status: 'Active' },
    { id: 'DLP-0131', name: 'Swift Cycle Collective', type: 'Delivery', area: 'North Campus', status: 'Pending' },
  ],
  auditEvents: [
    { id: 'AUD-1', title: 'Chef APP-302 approved', actor: 'Sam Admin', time: '10:42 AM · Today' },
    { id: 'AUD-2', title: 'Category Regional Breads reviewed', actor: 'Sam Admin', time: '9:18 AM · Today' },
    { id: 'AUD-3', title: 'Complaint CMP-121 resolved', actor: 'Operations Team', time: 'Yesterday' },
  ],
  settings: { chefApproval: true, complaintAlerts: true, maintenance: false },
  supplierProfile: { name: 'Greenfield Supply', email: 'orders@greenfields.test', phone: '+1 555 0188', area: 'River District · 12 km radius', description: 'Fresh staples, grains, oils, and produce for local kitchens.' },
  deliveryProfile: { name: 'Jordan Lee', phone: '+1 555 0194', vehicle: 'Bicycle', area: 'River District · 8 km radius', from: '10:00', until: '20:00', days: [1, 2, 3, 4, 5], available: true },
  customerCart: [],
  customerOrders: [{ id: 'HMF-2048', item: 'Slow-cooked chicken curry', details: 'Medium spice · Brown rice', total: 17.3, date: 'Today · 12:40 PM', status: 'Preparing', kind: 'meal' }],
  customerFavorites: [],
  customerProfile: { name: 'Alex Morgan', email: 'alex@example.test', phone: '+1 555 0142', address: '22 Garden Lane, River District' },
  dietPreferences: { preference: 'Balanced', allergies: 'Peanuts', excluded: '', budget: 42, servings: 1 },
  dietPlanSaved: false,
  subscriptions: [{ id: 'SUB-2041', title: 'Weekly lunch plan', days: 'Mon–Fri · Lunch', status: 'Active', price: 54 }],
}

export function readWorkspaceData(storageKey: string): WorkspaceData {
  try {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return structuredClone(initialWorkspaceData)
    const parsed: unknown = JSON.parse(saved)
    if (typeof parsed !== 'object' || parsed === null) return structuredClone(initialWorkspaceData)
    return { ...structuredClone(initialWorkspaceData), ...(parsed as Partial<WorkspaceData>) }
  } catch {
    return structuredClone(initialWorkspaceData)
  }
}
