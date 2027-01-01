// One API for the whole app. In demo mode it uses lib/demo.js, otherwise Supabase.
import { supabase, isDemo } from './supabase';
import { demo } from './demo';
import { toE164 } from './format';

const MESSAGES = {
  already_member: 'You are already in a group. Leave it before joining another.',
  group_full: 'This group is full.',
  not_signed_in: 'Please log in first.',
  admin_only: 'Only admins can do this.',
  model_not_in_brand: 'That model does not belong to this brand.'
};

function unwrap(res) {
  if (res.error) {
    const key = Object.keys(MESSAGES).find((k) => (res.error.message || '').includes(k));
    throw new Error(key ? MESSAGES[key] : res.error.message);
  }
  return res.data;
}

const normStat = (r) => ({
  id: r.group_id, cityId: r.city_id, city: r.city, brandId: r.brand_id, brand: r.brand,
  count: Number(r.member_count), target: r.target_size, status: r.status, live: r.live
});
const normQuote = (q) => ({
  id: q.id, groupId: q.group_id, dealer: q.dealer_name, discount: Number(q.discount_amount),
  freebies: q.freebies, days: q.delivery_days, status: q.status
});
const normProfile = (p) => p && ({
  id: p.id, phone: p.phone, name: p.name || '', cityId: p.city_id, role: p.role,
  dealerName: p.dealer_name, brandId: p.brand_id, approved: p.approved
});

async function uid() {
  const { data } = await supabase.auth.getSession();
  return data.session ? data.session.user.id : null;
}

const real = {
  async sendOtp(phone) { unwrap(await supabase.auth.signInWithOtp({ phone: toE164(phone) })); },
  async verifyOtp(phone, code) {
    unwrap(await supabase.auth.verifyOtp({ phone: toE164(phone), token: code, type: 'sms' }));
  },
  async signOut() { await supabase.auth.signOut(); },
  async getMe() {
    const id = await uid();
    if (!id) return null;
    const data = unwrap(await supabase.from('profiles').select('*').eq('id', id).maybeSingle());
    return normProfile(data) || { id, phone: '', name: '', cityId: null, role: 'buyer', approved: false };
  },
  async updateProfile({ name, cityId }) {
    const id = await uid();
    const patch = {};
    if (name) patch.name = name;
    if (cityId) patch.city_id = cityId;
    if (id && Object.keys(patch).length) unwrap(await supabase.from('profiles').update(patch).eq('id', id));
  },

  async getCities() { return unwrap(await supabase.from('cities').select('*').order('sort')); },
  async getBrands() {
    const data = unwrap(await supabase.from('brands').select('id, name, models(id, name)').order('name'));
    return data.map((b) => ({ ...b, models: [...b.models].sort((a, c) => a.id - c.id) }));
  },
  async getGroupStats() { return unwrap(await supabase.rpc('group_stats')).map(normStat); },
  async getGroupDetail(id) {
    const stats = await real.getGroupStats();
    const g = stats.find((x) => x.id === Number(id));
    if (!g) return null;
    const mix = unwrap(await supabase.rpc('group_mix', { p_group_id: g.id }))
      .map((m) => ({ modelId: m.model_id, model: m.model, count: Number(m.member_count) }));
    return { ...g, mix };
  },
  async joinGroup({ cityId, brandId, modelId, budget, timeline, payment }) {
    return unwrap(await supabase.rpc('join_group', {
      p_city_id: cityId, p_brand_id: brandId, p_model_id: modelId,
      p_budget: budget, p_timeline: timeline, p_payment: payment
    }));
  },
  async leaveGroup() { unwrap(await supabase.rpc('leave_group')); },
  async getMyMembership() {
    const id = await uid();
    if (!id) return null;
    const m = unwrap(await supabase.from('group_members')
      .select('group_id, budget, timeline, payment_mode, models(id, name)').eq('user_id', id).maybeSingle());
    return m && { groupId: m.group_id, modelId: m.models.id, model: m.models.name, budget: m.budget, timeline: m.timeline, payment: m.payment_mode };
  },

  async getDeal(groupId) {
    const g = unwrap(await supabase.from('groups').select('deal_reference, winning_quote_id').eq('id', groupId).maybeSingle());
    if (!g || !g.winning_quote_id) return null;
    const q = unwrap(await supabase.from('quotes').select('*').eq('id', g.winning_quote_id).maybeSingle());
    return q && { reference: g.deal_reference, quote: normQuote(q), others: [] };
  },
  async getQuotes(groupId) {
    return unwrap(await supabase.from('quotes').select('*').eq('group_id', groupId).order('discount_amount', { ascending: false })).map(normQuote);
  },
  async startQuoting(groupId) { unwrap(await supabase.rpc('start_quoting', { p_group_id: groupId })); },
  async selectQuote(quoteId) { return unwrap(await supabase.rpc('select_quote', { p_quote_id: quoteId })); },

  async getDealerContext() {
    const profile = await real.getMe();
    if (!profile) return null;
    const stats = await real.getGroupStats();
    const s = stats.find((x) => x.cityId === profile.cityId && x.brandId === profile.brandId);
    if (!s) return { profile, group: null };
    const group = await real.getGroupDetail(s.id);
    const q = unwrap(await supabase.from('quotes').select('*').eq('group_id', s.id).eq('dealer_id', profile.id).maybeSingle());
    return { profile, group, myQuote: q ? normQuote(q) : null };
  },
  async submitQuote({ groupId, discount, freebies, days }) {
    const me = await real.getMe();
    unwrap(await supabase.from('quotes').upsert({
      group_id: groupId, dealer_id: me.id, dealer_name: me.dealerName || me.name || 'Dealer',
      discount_amount: Number(discount), freebies, delivery_days: Number(days) || null
    }, { onConflict: 'group_id,dealer_id' }));
  },
  async resetDemo() { /* nothing to reset outside demo mode */ }
};

export const api = new Proxy({}, {
  get: (_, name) => (...args) => (isDemo ? demo : real)[name](...args)
});
