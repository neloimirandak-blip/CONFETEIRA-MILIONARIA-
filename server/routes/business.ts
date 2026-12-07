import { Router } from 'express';
import { db } from '../db.ts';
import { AuthRequest, requireActiveSubscription } from '../auth.ts';

export const businessRouter = Router();

businessRouter.use(requireActiveSubscription);

// Summary KPIs for Entrepreneur Central
businessRouter.get('/summary', (req: AuthRequest, res) => {
  const uid = req.user!.id;
  const salesTotal = (
    db.prepare('SELECT COALESCE(SUM(total_amount), 0) as total, COUNT(*) as count FROM business_sales WHERE user_id = ?').get(uid) as any
  );
  const expensesTotal = (
    db.prepare('SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count FROM business_expenses WHERE user_id = ?').get(uid) as any
  );
  const pendingOrders = (
    db.prepare("SELECT COUNT(*) as count FROM business_orders WHERE user_id = ? AND status IN ('pendente', 'em_producao', 'pronta')").get(uid) as any
  );
  const catalogCount = (
    db.prepare('SELECT COUNT(*) as count FROM business_catalog WHERE user_id = ?').get(uid) as any
  );

  res.json({
    total_sales_amount: Number(salesTotal.total || 0),
    sales_count: Number(salesTotal.count || 0),
    total_expenses_amount: Number(expensesTotal.total || 0),
    expenses_count: Number(expensesTotal.count || 0),
    estimated_net_balance: Number(salesTotal.total || 0) - Number(expensesTotal.total || 0),
    active_orders_count: Number(pendingOrders.count || 0),
    catalog_count: Number(catalogCount.count || 0),
  });
});

// 1. Profit Calculator
businessRouter.get('/calculations', (req: AuthRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM profit_calculations WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(req.user!.id) as any[];
  res.json(rows.map((r) => ({ ...r, ingredients: JSON.parse(r.ingredients_json || '[]') })));
});

businessRouter.post('/calculations', (req: AuthRequest, res) => {
  const { product_name, ingredients, packaging_cost, other_costs, quantity_produced, selling_price } = req.body || {};
  if (!product_name || !String(product_name).trim()) {
    return res.status(400).json({ error: 'Indica o nome do produto.' });
  }
  const qty = Math.max(1, Number(quantity_produced) || 1);
  const info = db
    .prepare(
      `INSERT INTO profit_calculations
       (user_id, product_name, ingredients_json, packaging_cost, other_costs, quantity_produced, selling_price)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(product_name).trim(),
      JSON.stringify(Array.isArray(ingredients) ? ingredients : []),
      Math.max(0, Number(packaging_cost) || 0),
      Math.max(0, Number(other_costs) || 0),
      qty,
      Math.max(0, Number(selling_price) || 0)
    );
  const saved = db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(info.lastInsertRowid) as any;
  res.status(201).json({ ...saved, ingredients: JSON.parse(saved.ingredients_json) });
});

businessRouter.put('/calculations/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { product_name, ingredients, packaging_cost, other_costs, quantity_produced, selling_price } = req.body || {};
  const existing = db
    .prepare('SELECT id FROM profit_calculations WHERE id = ? AND user_id = ?')
    .get(id, req.user!.id);
  if (!existing) return res.status(404).json({ error: 'Cálculo não encontrado.' });

  db.prepare(
    `UPDATE profit_calculations
     SET product_name = ?, ingredients_json = ?, packaging_cost = ?, other_costs = ?,
         quantity_produced = ?, selling_price = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(
    String(product_name || '').trim(),
    JSON.stringify(Array.isArray(ingredients) ? ingredients : []),
    Math.max(0, Number(packaging_cost) || 0),
    Math.max(0, Number(other_costs) || 0),
    Math.max(1, Number(quantity_produced) || 1),
    Math.max(0, Number(selling_price) || 0),
    id,
    req.user!.id
  );
  const saved = db.prepare('SELECT * FROM profit_calculations WHERE id = ?').get(id) as any;
  res.json({ ...saved, ingredients: JSON.parse(saved.ingredients_json) });
});

businessRouter.delete('/calculations/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM profit_calculations WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 2. Orders Manager
businessRouter.get('/orders', (req: AuthRequest, res) => {
  res.json(
    db.prepare('SELECT * FROM business_orders WHERE user_id = ? ORDER BY delivery_date ASC, id DESC').all(req.user!.id)
  );
});

businessRouter.post('/orders', (req: AuthRequest, res) => {
  const { customer_name, customer_contact, product_name, quantity, delivery_date, total_amount, status, notes } =
    req.body || {};
  if (!customer_name || !product_name || !delivery_date) {
    return res.status(400).json({ error: 'Preenche cliente, produto e data de entrega.' });
  }
  const info = db
    .prepare(
      `INSERT INTO business_orders
       (user_id, customer_name, customer_contact, product_name, quantity, delivery_date, total_amount, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(customer_name).trim(),
      String(customer_contact || '').trim(),
      String(product_name).trim(),
      Math.max(1, Number(quantity) || 1),
      String(delivery_date),
      Math.max(0, Number(total_amount) || 0),
      String(status || 'pendente'),
      String(notes || '').trim()
    );
  res.status(201).json(db.prepare('SELECT * FROM business_orders WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.patch('/orders/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM business_orders WHERE id = ? AND user_id = ?').get(id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Encomenda não encontrada.' });

  const status = String(req.body?.status || existing.status);
  db.prepare('UPDATE business_orders SET status = ? WHERE id = ? AND user_id = ?').run(status, id, req.user!.id);
  res.json(db.prepare('SELECT * FROM business_orders WHERE id = ?').get(id));
});

businessRouter.delete('/orders/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM business_orders WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 3. Sales Manager
businessRouter.get('/sales', (req: AuthRequest, res) => {
  res.json(
    db.prepare('SELECT * FROM business_sales WHERE user_id = ? ORDER BY sale_date DESC, id DESC').all(req.user!.id)
  );
});

businessRouter.post('/sales', (req: AuthRequest, res) => {
  const { product_name, quantity, unit_price, payment_channel, sale_date } = req.body || {};
  if (!product_name) return res.status(400).json({ error: 'Indica o produto vendido.' });
  const qty = Math.max(1, Number(quantity) || 1);
  const price = Math.max(0, Number(unit_price) || 0);
  const total = qty * price;
  const info = db
    .prepare(
      `INSERT INTO business_sales (user_id, product_name, quantity, unit_price, total_amount, payment_channel, sale_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(product_name).trim(),
      qty,
      price,
      total,
      String(payment_channel || 'WhatsApp'),
      String(sale_date || new Date().toISOString().slice(0, 10))
    );
  res.status(201).json(db.prepare('SELECT * FROM business_sales WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.delete('/sales/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM business_sales WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 4. Expenses Manager
businessRouter.get('/expenses', (req: AuthRequest, res) => {
  res.json(
    db.prepare('SELECT * FROM business_expenses WHERE user_id = ? ORDER BY expense_date DESC, id DESC').all(req.user!.id)
  );
});

businessRouter.post('/expenses', (req: AuthRequest, res) => {
  const { category, description, amount, expense_date } = req.body || {};
  if (!description) return res.status(400).json({ error: 'Indica a descrição da despesa.' });
  const info = db
    .prepare(
      `INSERT INTO business_expenses (user_id, category, description, amount, expense_date)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(category || 'Ingredientes'),
      String(description).trim(),
      Math.max(0, Number(amount) || 0),
      String(expense_date || new Date().toISOString().slice(0, 10))
    );
  res.status(201).json(db.prepare('SELECT * FROM business_expenses WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.delete('/expenses/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM business_expenses WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 5. Personal Product Catalog
businessRouter.get('/catalog', (req: AuthRequest, res) => {
  res.json(db.prepare('SELECT * FROM business_catalog WHERE user_id = ? ORDER BY id DESC').all(req.user!.id));
});

businessRouter.post('/catalog', (req: AuthRequest, res) => {
  const { name, description, price, image_url } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Indica o nome do produto no catálogo.' });
  const safeImageUrl =
    typeof image_url === 'string' && (image_url.startsWith('/') || image_url.startsWith('https://') || image_url === '')
      ? image_url
      : '';
  const info = db
    .prepare(
      `INSERT INTO business_catalog (user_id, name, description, price, image_url, is_available)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .run(req.user!.id, String(name).trim(), String(description || '').trim(), Math.max(0, Number(price) || 0), safeImageUrl);
  res.status(201).json(db.prepare('SELECT * FROM business_catalog WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.patch('/catalog/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM business_catalog WHERE id = ? AND user_id = ?').get(id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Produto não encontrado.' });
  const isAvailable = req.body?.is_available !== undefined ? (req.body.is_available ? 1 : 0) : existing.is_available;
  db.prepare('UPDATE business_catalog SET is_available = ? WHERE id = ? AND user_id = ?').run(isAvailable, id, req.user!.id);
  res.json(db.prepare('SELECT * FROM business_catalog WHERE id = ?').get(id));
});

businessRouter.delete('/catalog/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM business_catalog WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 6. Marketing / Content Planner
businessRouter.get('/marketing', (req: AuthRequest, res) => {
  res.json(
    db.prepare('SELECT * FROM marketing_plans WHERE user_id = ? ORDER BY scheduled_date ASC, id DESC').all(req.user!.id)
  );
});

businessRouter.post('/marketing', (req: AuthRequest, res) => {
  const { platform, title, caption_template, scheduled_date, status } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Indica o título da publicação.' });
  const info = db
    .prepare(
      `INSERT INTO marketing_plans (user_id, platform, title, caption_template, scheduled_date, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(platform || 'WhatsApp'),
      String(title).trim(),
      String(caption_template || '').trim(),
      String(scheduled_date || new Date().toISOString().slice(0, 10)),
      String(status || 'ideia')
    );
  res.status(201).json(db.prepare('SELECT * FROM marketing_plans WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.patch('/marketing/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM marketing_plans WHERE id = ? AND user_id = ?').get(id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Plano não encontrado.' });
  db.prepare('UPDATE marketing_plans SET status = ? WHERE id = ? AND user_id = ?').run(
    String(req.body?.status || existing.status),
    id,
    req.user!.id
  );
  res.json(db.prepare('SELECT * FROM marketing_plans WHERE id = ?').get(id));
});

businessRouter.delete('/marketing/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM marketing_plans WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});

// 7. Business Goals
businessRouter.get('/goals', (req: AuthRequest, res) => {
  res.json(db.prepare('SELECT * FROM business_goals WHERE user_id = ? ORDER BY deadline ASC, id DESC').all(req.user!.id));
});

businessRouter.post('/goals', (req: AuthRequest, res) => {
  const { title, metric_type, target_value, current_value, deadline } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Indica o título do objectivo.' });
  const info = db
    .prepare(
      `INSERT INTO business_goals (user_id, title, metric_type, target_value, current_value, deadline)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      String(title).trim(),
      String(metric_type || 'Vendas (Kz)'),
      Math.max(1, Number(target_value) || 1),
      Math.max(0, Number(current_value) || 0),
      String(deadline || new Date().toISOString().slice(0, 10))
    );
  res.status(201).json(db.prepare('SELECT * FROM business_goals WHERE id = ?').get(info.lastInsertRowid));
});

businessRouter.patch('/goals/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM business_goals WHERE id = ? AND user_id = ?').get(id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Objectivo não encontrado.' });
  const current = req.body?.current_value !== undefined ? Math.max(0, Number(req.body.current_value)) : existing.current_value;
  db.prepare('UPDATE business_goals SET current_value = ? WHERE id = ? AND user_id = ?').run(current, id, req.user!.id);
  res.json(db.prepare('SELECT * FROM business_goals WHERE id = ?').get(id));
});

businessRouter.delete('/goals/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM business_goals WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
  res.json({ ok: true });
});
