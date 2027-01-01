// Demo backend: the same functions as the real one, with sample data saved in this browser.
// Demo OTP is always 123456. Phone 9000000001 logs in as a dealer, 9000000002 as admin, anything else as a buyer.
import { CITIES, BRANDS, TARGET } from './catalog';

const KEY = 'carbook-demo-v1';

const BASE = [
  { id: 1, cityId: 1, brandId: 1, seed: { XUV700: 3, 'XUV 3XO': 2, Scorpio: 2 } },
  { id: 2, cityId: 1, brandId: 2, seed: { Creta: 4, Venue: 3, Verna: 3 } },
  { id: 3, cityId: 1, brandId: 3, seed: { Brezza: 2, 'Grand Vitara': 1, Fronx: 1 } },
  { id: 4, cityId: 1, brandId: 4, seed: { Nexon: 2, Punch: 1 } },
  { id: 5, cityId: 4, brandId: 1, seed: { XUV700: 3, Scorpio: 2 } },
  { id: 6, cityId: 2, brandId: 2, seed: { Creta: 2, Venue: 1 } },
  { id: 7, cityId: 12, brandId: 4, seed: { Nexon: 4, Harrier: 3, Punch: 2 } }
];

function fresh() {
  return { users: {}, uid: null, member: null, status: {}, deal: {}, extra: [], quotes: [], seq: { g: 100, q: 1 } };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch (e) { /* storage unavailable */ }
  return fresh();
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}

const city = (id) => CITIES.find((c) => c.id === id);
const brand = (id) => BRANDS.find((b) => b.id === id);
const allModels = BRANDS.flatMap((b) => b.models.map((m) => ({ ...m, brandId: b.id })));
const allGroups = (s) => [...BASE, ...s.extra];

function stat(s, g) {
  const seedCount = Object.values(g.seed || {}).reduce((a, b) => a + b, 0);
  const count = seedCount + (s.member && s.member.groupId === g.id ? 1 : 0);
  return {
    id: g.id, cityId: g.cityId, city: city(g.cityId).name, brandId: g.brandId, brand: brand(g.brandId).name,
    count, target: TARGET, live: city(g.cityId).live,
    status: s.status[g.id] || (count >= TARGET ? 'full' : 'open')
  };
}

function profileOf(s) {
  const u = s.uid && s.users[s.uid];
  if (!u) return null;
  return u;
}

export const demo = {
  async sendOtp() { return true; },
  async verifyOtp(phone, code) {
    if (code !== '123456') throw new Error('Wrong code. In demo mode the code is 123456.');
    const s = load();
    const id = 'demo-' + phone;
    if (!s.users[id]) {
      const last = phone.slice(-10);
      const dealer = last === '9000000001';
      s.users[id] = {
        id, phone, name: dealer ? 'Shree Hyundai' : '', cityId: dealer ? 1 : null,
        role: last === '9000000002' ? 'admin' : dealer ? 'dealer' : 'buyer',
        dealerName: dealer ? 'Shree Hyundai' : null, brandId: dealer ? 2 : null, approved: dealer
      };
    }
    s.uid = id;
    save(s);
  },
  async signOut() { const s = load(); s.uid = null; save(s); },
  async getMe() { return profileOf(load()); },
  async updateProfile({ name, cityId }) {
    const s = load(); const u = profileOf(s);
    if (u) { if (name) u.name = name; if (cityId) u.cityId = cityId; save(s); }
  },

  async getCities() { return CITIES; },
  async getBrands() { return BRANDS; },
  async getGroupStats() { const s = load(); return allGroups(s).map((g) => stat(s, g)); },
  async getGroupDetail(id) {
    const s = load();
    const g = allGroups(s).find((x) => x.id === Number(id));
    if (!g) return null;
    const mix = brand(g.brandId).models.map((m) => ({
      modelId: m.id, model: m.name,
      count: (g.seed[m.name] || 0) + (s.member && s.member.groupId === g.id && s.member.modelId === m.id ? 1 : 0)
    }));
    return { ...stat(s, g), mix };
  },
  async joinGroup({ cityId, brandId, modelId, budget, timeline, payment }) {
    const s = load();
    if (!s.uid) throw new Error('Please log in first.');
    if (s.member) throw new Error('You are already in a group. Leave it before joining another.');
    let g = allGroups(s).find((x) => x.cityId === cityId && x.brandId === brandId);
    if (!g) { g = { id: s.seq.g++, cityId, brandId, seed: {} }; s.extra.push(g); }
    const st = stat(s, g);
    if (st.status !== 'open') throw new Error('This group is full.');
    const model = allModels.find((m) => m.id === modelId);
    s.member = { groupId: g.id, modelId, model: model.name, budget, timeline, payment };
    const u = profileOf(s); if (u) u.cityId = cityId;
    save(s);
    return g.id;
  },
  async leaveGroup() { const s = load(); s.member = null; save(s); },
  async getMyMembership() { return load().member; },

  async getDeal(groupId) {
    const s = load();
    const q = s.quotes.find((x) => x.groupId === Number(groupId) && x.status === 'selected');
    if (!q) return null;
    return { reference: s.deal[groupId], quote: q, others: s.quotes.filter((x) => x.groupId === Number(groupId) && x.id !== q.id) };
  },

  async getQuotes(groupId) { return load().quotes.filter((q) => q.groupId === Number(groupId)); },
  async startQuoting(groupId) {
    const s = load(); const id = Number(groupId);
    if (!s.quotes.some((q) => q.groupId === id)) {
      const mk = (dealer, discount, freebies, days) => ({ id: s.seq.q++, groupId: id, dealer, discount, freebies, days, status: 'submitted' });
      s.quotes.push(mk('Sunrise Motors', 38000, 'First-year insurance', 10), mk('City Auto', 32000, 'Accessories kit', 7));
    }
    s.status[id] = 'quoting'; save(s);
  },
  async selectQuote(quoteId) {
    const s = load();
    const q = s.quotes.find((x) => x.id === Number(quoteId));
    s.quotes.filter((x) => x.groupId === q.groupId).forEach((x) => { x.status = x.id === q.id ? 'selected' : 'rejected'; });
    const g = allGroups(s).find((x) => x.id === q.groupId);
    const ref = 'CB-' + city(g.cityId).name.slice(0, 3).toUpperCase() + '-' + brand(g.brandId).name.slice(0, 3).toUpperCase() + '-' + String(g.id).padStart(4, '0');
    s.status[g.id] = 'deal'; s.deal[g.id] = ref; save(s);
    return ref;
  },

  async getDealerContext() {
    const s = load(); const u = profileOf(s);
    if (!u) return null;
    const g = allGroups(s).find((x) => x.cityId === u.cityId && x.brandId === u.brandId);
    if (!g) return { profile: u, group: null };
    const mix = brand(g.brandId).models.map((m) => ({ modelId: m.id, model: m.name, count: g.seed[m.name] || 0 }));
    return { profile: u, group: { ...stat(s, g), mix }, myQuote: s.quotes.find((q) => q.groupId === g.id && q.dealer === u.dealerName) || null };
  },
  async submitQuote({ groupId, discount, freebies, days }) {
    const s = load(); const u = profileOf(s);
    s.quotes = s.quotes.filter((q) => !(q.groupId === Number(groupId) && q.dealer === u.dealerName));
    s.quotes.push({ id: s.seq.q++, groupId: Number(groupId), dealer: u.dealerName, discount: Number(discount), freebies, days: Number(days) || null, status: 'submitted' });
    save(s);
  },
  async resetDemo() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
};
