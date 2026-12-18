import { Router } from 'express';
import { asyncHandler, getSupabase } from '../supabase.js';
import { requireStoreOwner } from '../auth.js';

const router = Router();
router.use(requireStoreOwner);

function serializeOrder(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone || '',
    customerNote: row.customer_note || '',
    items: Array.isArray(row.items) ? row.items : [],
    status: row.status === 'completed' ? 'completed' : 'new',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const supabase = getSupabase();

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      throw new Error(`Failed to load orders: ${error.message}`);
    }

    const orders = (data || []).map(serializeOrder);
    const newCount = orders.filter((o) => o.status === 'new').length;

    res.json({ orders, newCount });
  })
);

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const nextStatus = req.body?.status === 'completed' ? 'completed' : 'new';
    const supabase = getSupabase();

    const { data: updated, error } = await supabase
      .from('orders')
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('store_id', storeId)
      .select()
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to update order status: ${error.message}`);
    }
    if (!updated) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    res.json({ order: serializeOrder(updated) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const supabase = getSupabase();
    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', id)
      .eq('store_id', storeId);

    if (error) {
      throw new Error(`Failed to delete order: ${error.message}`);
    }

    res.json({ ok: true });
  })
);

export default router;
