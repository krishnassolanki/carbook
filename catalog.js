// Static catalog used in demo mode and for form options. The real app reads cities and brands from the database.
export const CITIES = [
  'Ahmedabad', 'Surat', 'Vadodara', 'Jaipur', 'Jodhpur', 'Udaipur', 'Delhi', 'Noida',
  'Gurugram', 'Mumbai', 'Pune', 'Bengaluru', 'Hyderabad', 'Indore', 'Bhopal'
].map((name, i) => ({ id: i + 1, name, live: i === 0, sort: i + 1 }));

const RAW = [
  ['Mahindra', ['XUV700', 'XUV 3XO', 'Scorpio', 'Thar']],
  ['Hyundai', ['Creta', 'Venue', 'Verna']],
  ['Maruti Suzuki', ['Brezza', 'Grand Vitara', 'Fronx']],
  ['Tata', ['Nexon', 'Harrier', 'Punch']]
];
let modelId = 0;
export const BRANDS = RAW.map(([name, models], i) => ({
  id: i + 1,
  name,
  models: models.map((m) => ({ id: ++modelId, name: m }))
}));

export const BUDGETS = ['Under ₹10 lakh', '₹10–14 lakh', '₹14–18 lakh', '₹18–22 lakh', 'Above ₹22 lakh'];
export const TIMELINES = ['Within 15 days', 'Within 1 month', 'In 2–3 months'];
export const PAYMENTS = ['Cash', 'Loan'];
export const TARGET = 10;
