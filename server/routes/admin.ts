import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, videosDir } from '../db.ts';
import { AuthRequest, logAudit, requireAdmin } from '../auth.ts';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

// Helper to extract YouTube video ID safely
function parseYoutubeId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (
        parsed.pathname.startsWith('/embed/') ||
        parsed.pathname.startsWith('/shorts/') ||
        parsed.pathname.startsWith('/live/')
      ) {
        const id = parsed.pathname.split('/')[2];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      const id = parsed.searchParams.get('v') || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    return null;
  } catch {
    return null;
  }
}

// Helper to extract Google Drive file/folder ID safely
function parseGdriveInfo(url: string): { valid: boolean; fileId: string | null; kind: 'file' | 'folder' | null; embedUrl: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'drive.google.com' && host !== 'docs.google.com') {
      return { valid: false, fileId: null, kind: null, embedUrl: '' };
    }
    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch) {
      return {
        valid: true,
        fileId: fileMatch[1],
        kind: 'file',
        embedUrl: `https://drive.google.com/file/d/${fileMatch[1]}/preview`,
      };
    }
    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch) {
      return {
        valid: true,
        fileId: folderMatch[1],
        kind: 'folder',
        embedUrl: `https://drive.google.com/embeddedfolderview?id=${folderMatch[1]}#list`,
      };
    }
    const idParam = parsed.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) {
      return {
        valid: true,
        fileId: idParam,
        kind: 'file',
        embedUrl: `https://drive.google.com/file/d/${idParam}/preview`,
      };
    }
    return { valid: false, fileId: null, kind: null, embedUrl: '' };
  } catch {
    return { valid: false, fileId: null, kind: null, embedUrl: '' };
  }
}

// Dashboard Executive Overview + Billing Analytics
adminRouter.get('/overview', (req, res) => {
  const periodDays = Number(req.query.days) || 30;
  const studentsCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student'").get() as any).c;
  const activeMembers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND status = 'active'").get() as any
  ).c;
  const premiumMembers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND subscription_status = 'active'").get() as any
  ).c;
  const withoutSub = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND subscription_status = 'none'").get() as any
  ).c;
  const expiredSubs = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND subscription_status = 'expired'").get() as any
  ).c;
  const newRegistrations = (
    db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role = 'student' AND created_at >= datetime('now', ?)")
      .get(`-${periodDays} days`) as any
  ).c;

  const pendingRequests = (
    db
      .prepare("SELECT COUNT(*) as c FROM payment_submissions WHERE status IN ('pending_request', 'payment_review')")
      .get() as any
  ).c;
  const approvedPayments = (
    db.prepare("SELECT COUNT(*) as c FROM payment_submissions WHERE status = 'approved'").get() as any
  ).c;
  const approvedTotal = (
    db.prepare("SELECT COALESCE(SUM(amount_aoa), 0) as s FROM payment_submissions WHERE status = 'approved'").get() as any
  ).s;
  const pendingTotal = (
    db
      .prepare(
        "SELECT COALESCE(SUM(amount_aoa), 0) as s FROM payment_submissions WHERE status IN ('pending_request', 'payment_review')"
      )
      .get() as any
  ).s;
  const refundedTotal = (
    db.prepare("SELECT COALESCE(SUM(amount_aoa), 0) as s FROM payment_submissions WHERE status = 'refunded'").get() as any
  ).s;

  const coursesCount = (db.prepare('SELECT COUNT(*) as c FROM learning_phases').get() as any).c;
  const modulesCount = (db.prepare('SELECT COUNT(*) as c FROM modules').get() as any).c;
  const lessonsCount = (db.prepare('SELECT COUNT(*) as c FROM lessons').get() as any).c;
  const materialsCount = (db.prepare('SELECT COUNT(*) as c FROM additional_materials').get() as any).c;
  const certificatesCount = (db.prepare('SELECT COUNT(*) as c FROM certificates').get() as any).c;

  // Monthly revenue chart series (last 6 months from real DB rows)
  const monthlySeries = db
    .prepare(
      `SELECT strftime('%Y-%m', created_at) as month,
              COALESCE(SUM(CASE WHEN status = 'approved' THEN amount_aoa ELSE 0 END), 0) as approved_aoa,
              COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount_aoa ELSE 0 END), 0) as refunded_aoa,
              COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_count
       FROM payment_submissions
       GROUP BY strftime('%Y-%m', created_at)
       ORDER BY month ASC
       LIMIT 12`
    )
    .all();

  const planBreakdown = db
    .prepare(
      `SELECT sp.name, COUNT(ps.id) as sales_count,
              COALESCE(SUM(CASE WHEN ps.status = 'approved' THEN ps.amount_aoa ELSE 0 END), 0) as revenue_aoa
       FROM subscription_plans sp
       LEFT JOIN payment_submissions ps ON ps.plan_id = sp.id
       GROUP BY sp.id
       ORDER BY revenue_aoa DESC`
    )
    .all();

  res.json({
    students_count: studentsCount,
    active_members: activeMembers,
    active_subscriptions: premiumMembers,
    members_without_subscription: withoutSub,
    expired_subscriptions: expiredSubs,
    new_registrations: newRegistrations,
    pending_payments: pendingRequests,
    approved_payments_count: approvedPayments,
    gross_revenue_aoa: approvedTotal + refundedTotal,
    pending_revenue_aoa: pendingTotal,
    refunded_aoa: refundedTotal,
    net_revenue_aoa: approvedTotal,
    courses_count: coursesCount,
    modules_count: modulesCount,
    lessons_count: lessonsCount,
    materials_count: materialsCount,
    certificates_count: certificatesCount,
    monthly_series: monthlySeries,
    plan_breakdown: planBreakdown,
  });
});

// Members Management (search, profile, edit, delete, permissions)
adminRouter.get('/students', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const totalLessons = (db.prepare('SELECT COUNT(*) as c FROM lessons WHERE is_published = 1').get() as any).c;

  let sql = `
    SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.subscription_status,
           u.subscription_plan_id, u.subscription_starts_at, u.subscription_expires_at,
           u.last_activity_at, u.created_at,
           p.name as plan_name,
           up.business_name, up.city, up.instagram, up.whatsapp, up.bio
    FROM users u
    LEFT JOIN subscription_plans p ON p.id = u.subscription_plan_id
    LEFT JOIN user_profiles up ON up.user_id = u.id
  `;
  const params: any[] = [];
  if (q) {
    sql += ' WHERE lower(u.name) LIKE ? OR lower(u.email) LIKE ? OR lower(u.phone) LIKE ?';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY u.created_at DESC';

  const students = db.prepare(sql).all(...params) as any[];
  const enriched = students.map((s) => {
    const doneCount = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM lesson_progress lp
           JOIN lessons l ON l.id = lp.lesson_id
           WHERE lp.user_id = ? AND lp.completed = 1 AND l.is_published = 1`
        )
        .get(s.id) as any
    ).c;
    const cert = db.prepare('SELECT certificate_code, issued_at FROM certificates WHERE user_id = ?').get(s.id) as any;
    const paymentsCount = (db.prepare('SELECT COUNT(*) as c FROM payment_submissions WHERE user_id = ?').get(s.id) as any).c;
    const totalPaid = (
      db.prepare("SELECT COALESCE(SUM(amount_aoa), 0) as s FROM payment_submissions WHERE user_id = ? AND status = 'approved'").get(s.id) as any
    ).s;
    return {
      ...s,
      completed_lessons: doneCount,
      total_lessons: totalLessons,
      progress_percent: totalLessons > 0 ? Math.round((doneCount / totalLessons) * 100) : 0,
      certificate_code: cert?.certificate_code || null,
      payments_count: paymentsCount,
      total_paid_aoa: totalPaid,
    };
  });

  res.json(enriched);
});

adminRouter.patch('/students/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!user) return res.status(404).json({ error: 'Membro não encontrado.' });

  const b = req.body || {};
  const allowedSubStates = ['none', 'pending_request', 'payment_review', 'active', 'expired', 'suspended', 'rejected'];

  const nextName = b.name !== undefined ? String(b.name).trim() : user.name;
  const nextEmail = b.email !== undefined ? String(b.email).trim().toLowerCase() : user.email;
  const nextPhone = b.phone !== undefined ? String(b.phone).trim() : user.phone;
  const nextStatus = b.status && ['active', 'suspended'].includes(b.status) ? b.status : user.status;
  const nextSubStatus =
    b.subscription_status && allowedSubStates.includes(b.subscription_status)
      ? b.subscription_status
      : user.subscription_status;
  const nextPlanId = b.subscription_plan_id !== undefined ? b.subscription_plan_id : user.subscription_plan_id;
  const nextRole = b.role && ['student', 'admin'].includes(b.role) ? b.role : user.role;

  let startsAt = b.subscription_starts_at !== undefined ? b.subscription_starts_at : user.subscription_starts_at;
  let expiresAt = b.subscription_expires_at !== undefined ? b.subscription_expires_at : user.subscription_expires_at;

  if (nextSubStatus === 'active' && !expiresAt) {
    const plan = nextPlanId
      ? (db.prepare('SELECT duration_days FROM subscription_plans WHERE id = ?').get(nextPlanId) as any)
      : null;
    const days = plan?.duration_days || 365;
    startsAt = startsAt || new Date().toISOString();
    expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  db.prepare(
    `UPDATE users
     SET name = ?, email = ?, phone = ?, status = ?, subscription_status = ?,
         subscription_plan_id = ?, subscription_starts_at = ?, subscription_expires_at = ?, role = ?
     WHERE id = ?`
  ).run(nextName, nextEmail, nextPhone, nextStatus, nextSubStatus, nextPlanId, startsAt, expiresAt, nextRole, id);

  if (b.business_name !== undefined || b.city !== undefined) {
    db.prepare(
      `INSERT INTO user_profiles (user_id, business_name, city, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         business_name = COALESCE(excluded.business_name, business_name),
         city = COALESCE(excluded.city, city),
         updated_at = datetime('now')`
    ).run(id, String(b.business_name || ''), String(b.city || ''));
  }

  logAudit(req.user!.id, 'update_member', 'user', id, {
    status: nextStatus,
    subscription_status: nextSubStatus,
    role: nextRole,
  });
  res.json({ ok: true });
});

adminRouter.delete('/students/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) {
    return res.status(400).json({ error: 'Não podes eliminar a tua própria conta administrativa.' });
  }
  const user = db.prepare('SELECT email FROM users WHERE id = ?').get(id) as { email: string } | undefined;
  if (!user) return res.status(404).json({ error: 'Membro não encontrado.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_member', 'user', id, { email: user.email });
  res.json({ ok: true });
});

// Subscription Plans CRUD
adminRouter.get('/plans', (_req, res) => {
  const plans = db.prepare('SELECT * FROM subscription_plans ORDER BY sort_order ASC, id ASC').all() as any[];
  res.json(plans.map((p) => ({ ...p, features: JSON.parse(p.features_json || '[]') })));
});

adminRouter.post('/plans', (req: AuthRequest, res) => {
  const { name, description, duration_days, price_aoa, features, access_conditions, is_active } = req.body || {};
  if (!name || !price_aoa) return res.status(400).json({ error: 'Nome e preço do plano são obrigatórios.' });
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM subscription_plans').get() as any).m;
  const info = db
    .prepare(
      `INSERT INTO subscription_plans
       (name, description, duration_days, price_aoa, features_json, access_conditions, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      String(description || '').trim(),
      Math.max(1, Number(duration_days) || 365),
      Math.max(0, Number(price_aoa)),
      JSON.stringify(Array.isArray(features) ? features : []),
      String(access_conditions || '').trim(),
      is_active === false ? 0 : 1,
      maxOrder + 1
    );
  logAudit(req.user!.id, 'create_plan', 'subscription_plan', Number(info.lastInsertRowid), { name, price_aoa });
  const created = db.prepare('SELECT * FROM subscription_plans WHERE id = ?').get(info.lastInsertRowid) as any;
  res.status(201).json({ ...created, features: JSON.parse(created.features_json) });
});

adminRouter.put('/plans/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { name, description, duration_days, price_aoa, features, access_conditions, is_active } = req.body || {};
  db.prepare(
    `UPDATE subscription_plans
     SET name = ?, description = ?, duration_days = ?, price_aoa = ?,
         features_json = ?, access_conditions = ?, is_active = ?
     WHERE id = ?`
  ).run(
    String(name || '').trim(),
    String(description || '').trim(),
    Math.max(1, Number(duration_days) || 365),
    Math.max(0, Number(price_aoa) || 0),
    JSON.stringify(Array.isArray(features) ? features : []),
    String(access_conditions || '').trim(),
    is_active ? 1 : 0,
    id
  );
  logAudit(req.user!.id, 'update_plan', 'subscription_plan', id, { name, price_aoa, is_active });
  res.json({ ok: true });
});

adminRouter.delete('/plans/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const used = (db.prepare('SELECT COUNT(*) as c FROM payment_submissions WHERE plan_id = ?').get(id) as any).c;
  if (used > 0) {
    db.prepare('UPDATE subscription_plans SET is_active = 0 WHERE id = ?').run(id);
    logAudit(req.user!.id, 'archive_plan', 'subscription_plan', id, {});
    return res.json({ ok: true, archived: true });
  }
  db.prepare('DELETE FROM subscription_plans WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_plan', 'subscription_plan', id, {});
  res.json({ ok: true });
});

// Subscription Requests, Payments & Full Lifecycle Controls
adminRouter.get('/payments', (req, res) => {
  const month = typeof req.query.month === 'string' ? req.query.month : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  let sql = `
    SELECT ps.*, u.name as user_name, u.email as user_email, u.phone as user_phone,
           u.subscription_status as user_subscription_status,
           u.subscription_expires_at as user_expires_at,
           sp.name as plan_name, sp.duration_days
    FROM payment_submissions ps
    JOIN users u ON u.id = ps.user_id
    JOIN subscription_plans sp ON sp.id = ps.plan_id
    WHERE 1 = 1
  `;
  const params: any[] = [];
  if (/^\d{4}-\d{2}$/.test(month)) {
    sql += " AND strftime('%Y-%m', ps.created_at) = ?";
    params.push(month);
  }
  if (statusFilter && statusFilter !== 'all') {
    sql += ' AND ps.status = ?';
    params.push(statusFilter);
  }
  sql += ' ORDER BY ps.created_at DESC, ps.id DESC';
  res.json(db.prepare(sql).all(...params));
});

adminRouter.post('/payments/:id/approve', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const payment = db
    .prepare(
      `SELECT ps.*, sp.duration_days, sp.name as plan_name
       FROM payment_submissions ps
       JOIN subscription_plans sp ON sp.id = ps.plan_id
       WHERE ps.id = ?`
    )
    .get(id) as any;

  if (!payment) return res.status(404).json({ error: 'Pedido de assinatura não encontrado.' });

  const startsAt = req.body?.starts_at
    ? new Date(req.body.starts_at).toISOString()
    : new Date().toISOString();
  const endsAt = req.body?.ends_at
    ? new Date(req.body.ends_at).toISOString()
    : new Date(new Date(startsAt).getTime() + (payment.duration_days || 365) * 24 * 60 * 60 * 1000).toISOString();
  const adminNotes = String(req.body?.admin_notes || payment.admin_notes || '').trim();

  db.prepare(
    `UPDATE payment_submissions
     SET status = 'approved', starts_at = ?, ends_at = ?, admin_notes = ?,
         reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`
  ).run(startsAt, endsAt, adminNotes, req.user!.id, id);

  db.prepare(
    `UPDATE users
     SET subscription_status = 'active', subscription_plan_id = ?,
         subscription_starts_at = ?, subscription_expires_at = ?
     WHERE id = ?`
  ).run(payment.plan_id, startsAt, endsAt, payment.user_id);

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    payment.user_id,
    'Assinatura Aprovada e Activa',
    `O teu pedido (${payment.plan_name}) foi aprovado! O teu acesso completo está válido até ${endsAt.slice(0, 10)}.`
  );

  logAudit(req.user!.id, 'approve_subscription', 'payment', id, {
    user_id: payment.user_id,
    starts_at: startsAt,
    ends_at: endsAt,
  });
  res.json({ ok: true, starts_at: startsAt, ends_at: endsAt });
});

adminRouter.post('/payments/:id/extend', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const days = Math.max(1, Number(req.body?.days) || 30);
  const payment = db.prepare('SELECT * FROM payment_submissions WHERE id = ?').get(id) as any;
  if (!payment) return res.status(404).json({ error: 'Registo não encontrado.' });

  const user = db.prepare('SELECT subscription_expires_at FROM users WHERE id = ?').get(payment.user_id) as any;
  const baseDate =
    user?.subscription_expires_at && new Date(user.subscription_expires_at).getTime() > Date.now()
      ? new Date(user.subscription_expires_at)
      : new Date();
  const newEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  db.prepare("UPDATE users SET subscription_status = 'active', subscription_expires_at = ? WHERE id = ?").run(
    newEnd,
    payment.user_id
  );
  db.prepare('UPDATE payment_submissions SET ends_at = ?, admin_notes = ? WHERE id = ?').run(
    newEnd,
    String(req.body?.admin_notes || `Prolongado +${days} dias`),
    id
  );

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    payment.user_id,
    'Assinatura Prolongada',
    `A validade da tua assinatura foi prolongada até ${newEnd.slice(0, 10)}.`
  );

  logAudit(req.user!.id, 'extend_subscription', 'payment', id, { days, new_end: newEnd });
  res.json({ ok: true, ends_at: newEnd });
});

adminRouter.post('/payments/:id/suspend', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const payment = db.prepare('SELECT * FROM payment_submissions WHERE id = ?').get(id) as any;
  if (!payment) return res.status(404).json({ error: 'Registo não encontrado.' });

  const reason = String(req.body?.reason || 'Suspenso pela administração').trim();
  db.prepare("UPDATE payment_submissions SET status = 'suspended', admin_notes = ? WHERE id = ?").run(reason, id);
  db.prepare("UPDATE users SET subscription_status = 'suspended' WHERE id = ?").run(payment.user_id);

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    payment.user_id,
    'Acesso Suspenso',
    `A tua assinatura foi suspensa pela administração (${reason}).`
  );

  logAudit(req.user!.id, 'suspend_subscription', 'payment', id, { reason });
  res.json({ ok: true });
});

adminRouter.post('/payments/:id/reject', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const payment = db.prepare('SELECT * FROM payment_submissions WHERE id = ?').get(id) as any;
  if (!payment) return res.status(404).json({ error: 'Pagamento não encontrado.' });

  const reason = String(req.body?.reason || 'Comprovativo não validado.').trim();
  db.prepare(
    "UPDATE payment_submissions SET status = 'rejected', admin_notes = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?"
  ).run(reason, req.user!.id, id);

  db.prepare("UPDATE users SET subscription_status = 'rejected' WHERE id = ?").run(payment.user_id);

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    payment.user_id,
    'Pedido de Assinatura Recusado',
    `Não foi possível aprovar o teu pedido: ${reason}. Podes submeter um novo pedido com comprovativo válido.`
  );

  logAudit(req.user!.id, 'reject_subscription', 'payment', id, { reason });
  res.json({ ok: true });
});

adminRouter.post('/payments/:id/refund', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const payment = db.prepare('SELECT * FROM payment_submissions WHERE id = ?').get(id) as any;
  if (!payment) return res.status(404).json({ error: 'Pagamento não encontrado.' });

  const reason = String(req.body?.reason || 'Reembolso solicitado pela aluna').trim();

  db.prepare(
    `UPDATE payment_submissions
     SET status = 'refunded', refund_reason = ?, refunded_at = datetime('now'),
         reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`
  ).run(reason, req.user!.id, id);

  db.prepare(
    "UPDATE users SET subscription_status = 'rejected', subscription_expires_at = NULL WHERE id = ?"
  ).run(payment.user_id);

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    payment.user_id,
    'Reembolso Processado',
    `O reembolso referente ao pedido #${id} foi processado (${reason}) e o acesso encerrado.`
  );

  logAudit(req.user!.id, 'refund_payment', 'payment', id, { reason, amount_aoa: payment.amount_aoa });
  res.json({ ok: true });
});

// Monthly Financial Export (CSV UTF-8 with BOM)
adminRouter.get('/financial-export', (req: AuthRequest, res) => {
  const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : '';

  let sql = `
    SELECT ps.id, ps.created_at, u.name as aluna, u.email, u.phone, sp.name as plano,
           ps.payment_method, ps.reference_code, ps.amount_aoa, ps.status,
           ps.starts_at, ps.ends_at, ps.refund_reason, ps.refunded_at
    FROM payment_submissions ps
    JOIN users u ON u.id = ps.user_id
    JOIN subscription_plans sp ON sp.id = ps.plan_id
  `;
  const params: any[] = [];
  if (month) {
    sql += " WHERE strftime('%Y-%m', ps.created_at) = ?";
    params.push(month);
  }
  sql += ' ORDER BY ps.created_at DESC';

  const rows = db.prepare(sql).all(...params) as any[];
  const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const headers = [
    'ID',
    'Data Pedido',
    'Membro',
    'Email',
    'Telefone',
    'Plano',
    'Metodo',
    'Referencia',
    'Valor (Kz)',
    'Estado',
    'Inicio',
    'Validade',
    'Motivo Reembolso',
    'Data Reembolso',
  ];

  const lines = [headers.map(csvEscape).join(';')];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.created_at,
        r.aluna,
        r.email,
        r.phone,
        r.plano,
        r.payment_method === 'express' ? 'Transferencia Express' : 'IBAN BAI',
        r.reference_code,
        r.amount_aoa,
        r.status,
        r.starts_at,
        r.ends_at,
        r.refund_reason,
        r.refunded_at,
      ]
        .map(csvEscape)
        .join(';')
    );
  }

  logAudit(req.user!.id, 'export_financial_csv', 'report', month || 'all', { rows: rows.length });
  const csvContent = '\uFEFF' + lines.join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="faturamento-${month || 'completo'}.csv"`);
  res.send(csvContent);
});

// Validate YouTube or Google Drive URL safely (SSRF-safe allowlist)
adminRouter.post('/validate-media-link', async (req: AuthRequest, res) => {
  const { type, url } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ valid: false, message: 'Insere um link válido.' });
  }

  if (type === 'youtube') {
    const ytId = parseYoutubeId(url.trim());
    if (!ytId) {
      return res.status(400).json({
        valid: false,
        message: 'Link do YouTube inválido. Usa um endereço youtube.com/watch?v=... ou youtu.be/...',
      });
    }
    return res.json({
      valid: true,
      videoId: ytId,
      embedUrl: `https://www.youtube.com/embed/${ytId}`,
      message: 'Vídeo do YouTube identificado e pronto para incorporação.',
    });
  }

  if (type === 'gdrive') {
    const info = parseGdriveInfo(url.trim());
    if (!info.valid || !info.fileId) {
      return res.status(400).json({
        valid: false,
        embeddable: false,
        message: 'Endereço do Google Drive inválido. Exemplo: https://drive.google.com/file/d/ID/view',
      });
    }

    // Safe check strictly against drive.google.com / docs.google.com only
    let accessible = false;
    let statusMessage =
      'Link válido. Atenção: confirma no Google Drive que a partilha está definida como "Qualquer pessoa com o link pode ver" para permitir incorporação.';
    try {
      const checkUrl =
        info.kind === 'folder'
          ? `https://drive.google.com/drive/folders/${info.fileId}`
          : `https://drive.google.com/file/d/${info.fileId}/view`;
      const resp = await fetch(checkUrl, { method: 'GET', redirect: 'manual' });
      if (resp.status === 200) {
        accessible = true;
        statusMessage = 'Ficheiro acessível publicamente via link e pronto para incorporação.';
      } else if (resp.status === 302 || resp.status === 401 || resp.status === 403) {
        accessible = false;
        statusMessage =
          'Este ficheiro no Google Drive parece estar restrito ou privado. Altera as permissões de partilha para "Qualquer pessoa com o link" antes de publicar para os membros.';
      }
    } catch {
      accessible = false;
    }

    return res.json({
      valid: true,
      fileId: info.fileId,
      kind: info.kind,
      embedUrl: info.embedUrl,
      accessible,
      message: statusMessage,
    });
  }

  return res.status(400).json({ valid: false, message: 'Tipo de validação não suportado.' });
});

// Curriculum Management (Courses/Phases, Modules, Lessons, Recipes, Additional Materials)
adminRouter.get('/curriculum', (_req, res) => {
  const phases = db.prepare('SELECT * FROM learning_phases ORDER BY sort_order ASC, id ASC').all() as any[];
  const modules = db.prepare('SELECT * FROM modules ORDER BY sort_order ASC, id ASC').all() as any[];
  const lessons = db.prepare('SELECT * FROM lessons ORDER BY sort_order ASC, id ASC').all() as any[];
  const recipes = db.prepare('SELECT * FROM recipes ORDER BY id DESC').all() as any[];
  const materials = db.prepare('SELECT * FROM additional_materials ORDER BY sort_order ASC, id DESC').all() as any[];
  const certificates = db.prepare('SELECT * FROM certificates ORDER BY issued_at DESC').all() as any[];
  res.json({ phases, modules, lessons, recipes, materials, certificates });
});

adminRouter.post('/phases', (req: AuthRequest, res) => {
  const { code, title, subtitle, description, cover_image, is_published } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Título da formação/fase obrigatório.' });
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM learning_phases').get() as any).m;
  const slug = `fase-${Date.now()}`;
  const info = db
    .prepare(
      `INSERT INTO learning_phases (slug, code, title, subtitle, description, cover_image, sort_order, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      String(code || `CURSO ${maxOrder + 1}`),
      String(title).trim(),
      String(subtitle || '').trim(),
      String(description || '').trim(),
      String(cover_image || '/src/assets/images/module_bolos_decoracao_1796656276841.jpg'),
      maxOrder + 1,
      is_published === false ? 0 : 1
    );
  logAudit(req.user!.id, 'create_course', 'learning_phase', Number(info.lastInsertRowid), { title });
  res.status(201).json(db.prepare('SELECT * FROM learning_phases WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.put('/phases/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { code, title, subtitle, description, cover_image, is_published } = req.body || {};
  db.prepare(
    'UPDATE learning_phases SET code = ?, title = ?, subtitle = ?, description = ?, cover_image = ?, is_published = ? WHERE id = ?'
  ).run(
    String(code || ''),
    String(title || ''),
    String(subtitle || ''),
    String(description || ''),
    String(cover_image || ''),
    is_published ? 1 : 0,
    id
  );
  logAudit(req.user!.id, 'update_course', 'learning_phase', id, { title, is_published });
  res.json({ ok: true });
});

adminRouter.delete('/phases/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM learning_phases WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_course', 'learning_phase', id, {});
  res.json({ ok: true });
});

adminRouter.post('/modules', (req: AuthRequest, res) => {
  const { phase_id, title, description, cover_image, carousel_group, is_published } = req.body || {};
  if (!phase_id || !title) return res.status(400).json({ error: 'Formação e título do módulo obrigatórios.' });
  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM modules WHERE phase_id = ?').get(Number(phase_id)) as any
  ).m;
  const slug = `modulo-${Date.now()}`;
  const info = db
    .prepare(
      `INSERT INTO modules (phase_id, slug, title, description, cover_image, carousel_group, sort_order, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(phase_id),
      slug,
      String(title).trim(),
      String(description || '').trim(),
      String(cover_image || '/src/assets/images/module_bolos_decoracao_1796656276841.jpg'),
      String(carousel_group || 'Aprende a produzir'),
      maxOrder + 1,
      is_published === false ? 0 : 1
    );
  logAudit(req.user!.id, 'create_module', 'module', Number(info.lastInsertRowid), { title });
  res.status(201).json(db.prepare('SELECT * FROM modules WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.put('/modules/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const { phase_id, title, description, cover_image, carousel_group, is_published } = req.body || {};
  db.prepare(
    `UPDATE modules SET phase_id = ?, title = ?, description = ?, cover_image = ?, carousel_group = ?, is_published = ?
     WHERE id = ?`
  ).run(
    Number(phase_id),
    String(title || ''),
    String(description || ''),
    String(cover_image || ''),
    String(carousel_group || 'Aprende a produzir'),
    is_published ? 1 : 0,
    id
  );
  logAudit(req.user!.id, 'update_module', 'module', id, { title, is_published });
  res.json({ ok: true });
});

adminRouter.delete('/modules/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM modules WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_module', 'module', id, {});
  res.json({ ok: true });
});

adminRouter.post('/lessons', (req: AuthRequest, res) => {
  const b = req.body || {};
  if (!b.module_id || !b.title) return res.status(400).json({ error: 'Módulo e título da aula obrigatórios.' });

  let videoSource = ['none', 'upload', 'youtube', 'gdrive'].includes(b.video_source) ? b.video_source : 'none';
  let resolvedVideoUrl = String(b.video_url || '').trim();
  const videoFileUrl = String(b.video_file_url || '').trim();

  if (videoSource === 'youtube') {
    const ytId = parseYoutubeId(resolvedVideoUrl);
    if (!ytId) return res.status(400).json({ error: 'Link do YouTube inválido.' });
    resolvedVideoUrl = `https://www.youtube.com/embed/${ytId}`;
  } else if (videoSource === 'none' && resolvedVideoUrl) {
    const autoYt = parseYoutubeId(resolvedVideoUrl);
    if (autoYt) {
      videoSource = 'youtube';
      resolvedVideoUrl = `https://www.youtube.com/embed/${autoYt}`;
    }
  } else if (videoSource === 'gdrive') {
    const gd = parseGdriveInfo(resolvedVideoUrl);
    if (!gd.valid) return res.status(400).json({ error: 'Link do Google Drive inválido.' });
    resolvedVideoUrl = gd.embedUrl;
  } else if (videoSource === 'upload' && !videoFileUrl) {
    return res.status(400).json({ error: 'Carrega o ficheiro de vídeo MP4 ou WebM antes de guardar.' });
  }

  const maxOrder = (
    db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM lessons WHERE module_id = ?').get(Number(b.module_id)) as any
  ).m;

  const info = db
    .prepare(
      `INSERT INTO lessons (
         module_id, title, description, objectives_json, explanation, demonstration,
         steps_json, materials_json, examples_json, practical_exercise,
         video_url, video_source, video_file_url, video_mime, video_size_bytes, gdrive_embed_verified,
         duration_minutes, lesson_type, is_free_preview, sort_order, is_published
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    )
    .run(
      Number(b.module_id),
      String(b.title).trim(),
      String(b.description || '').trim(),
      JSON.stringify(Array.isArray(b.objectives) ? b.objectives : []),
      String(b.explanation || '').trim(),
      String(b.demonstration || '').trim(),
      JSON.stringify(Array.isArray(b.steps) ? b.steps : []),
      JSON.stringify(Array.isArray(b.materials) ? b.materials : []),
      String(b.practical_exercise || '').trim(),
      resolvedVideoUrl,
      videoSource,
      videoFileUrl,
      String(b.video_mime || ''),
      Number(b.video_size_bytes) || 0,
      b.gdrive_embed_verified ? 1 : 0,
      Math.max(1, Number(b.duration_minutes) || 12),
      ['production', 'commercial', 'strategy', 'finance'].includes(b.lesson_type) ? b.lesson_type : 'production',
      maxOrder + 1,
      b.is_published === false ? 0 : 1
    );
  logAudit(req.user!.id, 'create_lesson', 'lesson', Number(info.lastInsertRowid), { title: b.title, videoSource });
  res.status(201).json(db.prepare('SELECT * FROM lessons WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.put('/lessons/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM lessons WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Aula não encontrada.' });
  const b = req.body || {};

  let videoSource = b.video_source ?? existing.video_source;
  let videoUrl = b.video_url ?? existing.video_url;
  let videoFileUrl = b.video_file_url ?? existing.video_file_url;

  if (videoSource === 'youtube' && b.video_url) {
    const ytId = parseYoutubeId(String(b.video_url));
    if (!ytId) return res.status(400).json({ error: 'Link do YouTube inválido.' });
    videoUrl = `https://www.youtube.com/embed/${ytId}`;
  } else if (videoSource === 'none' && b.video_url) {
    const autoYt = parseYoutubeId(String(b.video_url));
    if (autoYt) {
      videoSource = 'youtube';
      videoUrl = `https://www.youtube.com/embed/${autoYt}`;
    }
  } else if (videoSource === 'gdrive' && b.video_url) {
    const gd = parseGdriveInfo(String(b.video_url));
    if (!gd.valid) return res.status(400).json({ error: 'Link do Google Drive inválido.' });
    videoUrl = gd.embedUrl;
  }

  db.prepare(
    `UPDATE lessons SET
       module_id = ?, title = ?, description = ?, explanation = ?, demonstration = ?,
       practical_exercise = ?, video_url = ?, video_source = ?, video_file_url = ?,
       video_mime = ?, video_size_bytes = ?, gdrive_embed_verified = ?,
       duration_minutes = ?, lesson_type = ?, is_published = ?
     WHERE id = ?`
  ).run(
    Number(b.module_id ?? existing.module_id),
    b.title ?? existing.title,
    b.description ?? existing.description,
    b.explanation ?? existing.explanation,
    b.demonstration ?? existing.demonstration,
    b.practical_exercise ?? existing.practical_exercise,
    videoUrl,
    videoSource,
    videoFileUrl,
    b.video_mime ?? existing.video_mime,
    Number(b.video_size_bytes ?? existing.video_size_bytes),
    b.gdrive_embed_verified !== undefined ? (b.gdrive_embed_verified ? 1 : 0) : existing.gdrive_embed_verified,
    Number(b.duration_minutes ?? existing.duration_minutes),
    b.lesson_type ?? existing.lesson_type,
    b.is_published !== undefined ? (b.is_published ? 1 : 0) : existing.is_published,
    id
  );
  logAudit(req.user!.id, 'update_lesson', 'lesson', id, { title: b.title ?? existing.title });
  res.json({ ok: true });
});

adminRouter.delete('/lessons/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT video_file_url FROM lessons WHERE id = ?').get(id) as any;
  if (existing?.video_file_url && existing.video_file_url.startsWith('/api/media/video/')) {
    const filename = path.basename(existing.video_file_url);
    const resolved = path.resolve(videosDir, filename);
    if (resolved.startsWith(videosDir + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
  db.prepare('DELETE FROM lessons WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_lesson', 'lesson', id, {});
  res.json({ ok: true });
});

// Reorder phases / modules / lessons / additional_materials
adminRouter.patch('/reorder', (req: AuthRequest, res) => {
  const { entity, ordered_ids } = req.body || {};
  if (!Array.isArray(ordered_ids)) return res.status(400).json({ error: 'Lista inválida.' });
  const table =
    entity === 'phases'
      ? 'learning_phases'
      : entity === 'modules'
      ? 'modules'
      : entity === 'lessons'
      ? 'lessons'
      : entity === 'materials'
      ? 'additional_materials'
      : null;
  if (!table) return res.status(400).json({ error: 'Entidade inválida.' });

  const stmt = db.prepare(`UPDATE ${table} SET sort_order = ? WHERE id = ?`);
  ordered_ids.forEach((itemId, idx) => {
    stmt.run(idx + 1, Number(itemId));
  });
  logAudit(req.user!.id, 'reorder', table, 'batch', { ordered_ids });
  res.json({ ok: true });
});

// --- DEDICATED ADDITIONAL MATERIALS (Google Drive) ---
adminRouter.get('/materials', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT am.*, p.code as phase_code, p.title as phase_title,
              m.title as module_title, l.title as lesson_title
       FROM additional_materials am
       LEFT JOIN learning_phases p ON p.id = am.phase_id
       LEFT JOIN modules m ON m.id = am.module_id
       LEFT JOIN lessons l ON l.id = am.lesson_id
       ORDER BY am.sort_order ASC, am.id DESC`
    )
    .all();
  res.json(rows);
});

adminRouter.post('/materials', (req: AuthRequest, res) => {
  const b = req.body || {};
  if (!b.title || !b.gdrive_url) {
    return res.status(400).json({ error: 'Nome do material e link do Google Drive são obrigatórios.' });
  }
  const gd = parseGdriveInfo(String(b.gdrive_url).trim());
  if (!gd.valid) {
    return res.status(400).json({ error: 'Link do Google Drive inválido.' });
  }
  const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM additional_materials').get() as any).m;
  const info = db
    .prepare(
      `INSERT INTO additional_materials (
         title, description, category, phase_id, module_id, lesson_id,
         gdrive_url, cover_image, is_published, sort_order
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(b.title).trim(),
      String(b.description || '').trim(),
      String(b.category || 'PDFs').trim(),
      b.phase_id ? Number(b.phase_id) : null,
      b.module_id ? Number(b.module_id) : null,
      b.lesson_id ? Number(b.lesson_id) : null,
      String(b.gdrive_url).trim(),
      String(b.cover_image || '').trim(),
      b.is_published === false ? 0 : 1,
      maxOrder + 1
    );
  logAudit(req.user!.id, 'create_material', 'additional_material', Number(info.lastInsertRowid), { title: b.title });
  res.status(201).json(db.prepare('SELECT * FROM additional_materials WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.put('/materials/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM additional_materials WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'Material não encontrado.' });
  const b = req.body || {};
  const nextUrl = String(b.gdrive_url ?? existing.gdrive_url).trim();
  const gd = parseGdriveInfo(nextUrl);
  if (!gd.valid) {
    return res.status(400).json({ error: 'Link do Google Drive inválido.' });
  }

  db.prepare(
    `UPDATE additional_materials SET
       title = ?, description = ?, category = ?, phase_id = ?, module_id = ?, lesson_id = ?,
       gdrive_url = ?, cover_image = ?, is_published = ?
     WHERE id = ?`
  ).run(
    String(b.title ?? existing.title).trim(),
    String(b.description ?? existing.description).trim(),
    String(b.category ?? existing.category).trim(),
    b.phase_id !== undefined ? (b.phase_id ? Number(b.phase_id) : null) : existing.phase_id,
    b.module_id !== undefined ? (b.module_id ? Number(b.module_id) : null) : existing.module_id,
    b.lesson_id !== undefined ? (b.lesson_id ? Number(b.lesson_id) : null) : existing.lesson_id,
    nextUrl,
    String(b.cover_image ?? existing.cover_image).trim(),
    b.is_published !== undefined ? (b.is_published ? 1 : 0) : existing.is_published,
    id
  );
  logAudit(req.user!.id, 'update_material', 'additional_material', id, { title: b.title ?? existing.title });
  res.json({ ok: true });
});

adminRouter.delete('/materials/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM additional_materials WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_material', 'additional_material', id, {});
  res.json({ ok: true });
});

// Recipes CRUD
adminRouter.post('/recipes', (req: AuthRequest, res) => {
  const b = req.body || {};
  if (!b.title) return res.status(400).json({ error: 'Título da receita obrigatório.' });
  const info = db
    .prepare(
      `INSERT INTO recipes (
         module_id, title, category, description, cover_image, prep_time, yield_qty,
         ingredients_json, steps_json, tips, conservation, presentation, commercial_suggestion, suggested_price_aoa
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      b.module_id ? Number(b.module_id) : null,
      String(b.title).trim(),
      String(b.category || 'Bolos e Pastelaria'),
      String(b.description || '').trim(),
      String(b.cover_image || '/src/assets/images/module_bolos_decoracao_1796656276841.jpg'),
      String(b.prep_time || '45 min'),
      String(b.yield_qty || '12 unidades'),
      JSON.stringify(Array.isArray(b.ingredients) ? b.ingredients : []),
      JSON.stringify(Array.isArray(b.steps) ? b.steps : []),
      String(b.tips || ''),
      String(b.conservation || ''),
      String(b.presentation || ''),
      String(b.commercial_suggestion || ''),
      Math.max(0, Number(b.suggested_price_aoa) || 0)
    );
  logAudit(req.user!.id, 'create_recipe', 'recipe', Number(info.lastInsertRowid), { title: b.title });
  res.status(201).json(db.prepare('SELECT * FROM recipes WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.delete('/recipes/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
  logAudit(req.user!.id, 'delete_recipe', 'recipe', id, {});
  res.json({ ok: true });
});

// Certificates manual issue / revoke
adminRouter.post('/certificates', (req: AuthRequest, res) => {
  const userId = Number(req.body?.user_id);
  const user = db.prepare('SELECT id, name FROM users WHERE id = ?').get(userId) as any;
  if (!user) return res.status(404).json({ error: 'Membro não encontrado.' });

  const existing = db.prepare('SELECT * FROM certificates WHERE user_id = ?').get(userId);
  if (existing) return res.status(409).json({ error: 'Este membro já possui certificado emitido.' });

  const instRow = db.prepare("SELECT value FROM platform_settings WHERE key = 'instructor_name'").get() as any;
  const code = `CM-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const info = db
    .prepare(
      `INSERT INTO certificates (user_id, certificate_code, student_name, course_title, instructor_name)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      code,
      user.name,
      String(req.body?.course_title || 'Formação Completa Confeiteira Milionária'),
      instRow?.value || 'Amélia Ngueve Jaime'
    );
  logAudit(req.user!.id, 'issue_certificate', 'certificate', Number(info.lastInsertRowid), { user_id: userId, code });
  res.status(201).json(db.prepare('SELECT * FROM certificates WHERE id = ?').get(info.lastInsertRowid));
});

adminRouter.delete('/certificates/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM certificates WHERE id = ?').run(id);
  logAudit(req.user!.id, 'revoke_certificate', 'certificate', id, {});
  res.json({ ok: true });
});

// Admin Notifications (send broadcast or individual + read own alerts)
adminRouter.get('/notifications', (req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT n.*, u.name as user_name, u.email as user_email
       FROM notifications n
       JOIN users u ON u.id = n.user_id
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT 60`
    )
    .all();
  res.json(rows);
});

adminRouter.post('/notifications', (req: AuthRequest, res) => {
  const { user_id, title, message } = req.body || {};
  if (!title || !message) return res.status(400).json({ error: 'Título e mensagem obrigatórios.' });

  if (user_id === 'all') {
    const members = db.prepare("SELECT id FROM users WHERE role = 'student'").all() as Array<{ id: number }>;
    const stmt = db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)');
    for (const m of members) {
      stmt.run(m.id, String(title).trim(), String(message).trim());
    }
    logAudit(req.user!.id, 'broadcast_notification', 'notification', 'all', { count: members.length });
    return res.status(201).json({ ok: true, sent: members.length });
  }

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    Number(user_id),
    String(title).trim(),
    String(message).trim()
  );
  logAudit(req.user!.id, 'send_notification', 'notification', String(user_id), { title });
  res.status(201).json({ ok: true, sent: 1 });
});

// Platform Settings & Audit Logs
adminRouter.put('/settings', (req: AuthRequest, res) => {
  const entries = req.body || {};
  const allowedKeys = [
    'academy_name',
    'academy_slogan',
    'academy_tagline',
    'instructor_name',
    'payment_express_number',
    'payment_iban_bai',
    'payment_account_holder',
    'payment_currency',
    'certificate_min_percent',
  ];
  const stmt = db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );
  for (const k of allowedKeys) {
    if (entries[k] !== undefined) {
      stmt.run(k, String(entries[k]));
    }
  }
  logAudit(req.user!.id, 'update_settings', 'platform_settings', 'global', entries);
  res.json({ ok: true });
});

adminRouter.get('/audit-logs', (_req, res) => {
  const logs = db
    .prepare(
      `SELECT al.*, u.name as actor_name, u.email as actor_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 150`
    )
    .all();
  res.json(logs);
});
