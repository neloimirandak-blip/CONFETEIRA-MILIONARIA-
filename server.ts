import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { db, fontsDir, initDatabase, proofsDir, uploadsDir, videosDir } from './server/db.ts';
import { seedInitialData } from './server/seed.ts';
import {
  attachAuth,
  AuthRequest,
  clearSessionCookie,
  createSession,
  hashPassword,
  hashToken,
  hasValidPremiumAccess,
  logAudit,
  rateLimitAuth,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './server/auth.ts';
import { academyRouter } from './server/routes/academy.ts';
import { businessRouter } from './server/routes/business.ts';
import { adminRouter } from './server/routes/admin.ts';

initDatabase();
seedInitialData();

const INITIAL_ADMIN_EMAIL = 'ameliajaime@gmail.com';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// General image/PDF upload (catalog photos, module covers, etc.)
const generalStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.bin';
    cb(null, `${crypto.randomBytes(16).toString('hex')}${safeExt}`);
  },
});

const generalUpload = multer({
  storage: generalStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Formato não suportado. Envia JPG, PNG, WebP ou PDF.'));
  },
});

// Payment proofs stored privately (served only to owner or admin)
const proofStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, proofsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext) ? ext : '.bin';
    cb(null, `proof_${crypto.randomBytes(16).toString('hex')}${safeExt}`);
  },
});

const proofUpload = multer({
  storage: proofStorage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Comprovativo inválido. Envia JPG, PNG, WebP ou PDF.'));
  },
});

// Lesson Videos (MP4 / WebM up to 200MB)
const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, videosDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ext === '.webm' ? '.webm' : '.mp4';
    cb(null, `lesson_${crypto.randomBytes(16).toString('hex')}${safeExt}`);
  },
});

const videoUpload = multer({
  storage: videoStorage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['video/mp4', 'video/webm'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Apenas vídeos MP4 ou WebM são permitidos.'));
  },
});

// Custom Typography Upload (SWIS721 BLKCN BT)
const fontStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, fontsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.woff2', '.woff', '.ttf', '.otf'].includes(ext) ? ext : '.ttf';
    cb(null, `swis721_blkcn_bt${safeExt}`);
  },
});

const fontUpload = multer({
  storage: fontStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// Public uploads (non-sensitive cover images)
app.get('/uploads/:filename', (req, res) => {
  const filename = path.basename(req.params.filename);
  const resolved = path.resolve(uploadsDir, filename);
  if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).send('Ficheiro não encontrado.');
  }
  res.sendFile(resolved);
});

// Public custom font endpoint if uploaded
app.get('/api/public/custom-font', (_req, res) => {
  const row = db.prepare("SELECT value FROM platform_settings WHERE key = 'custom_font_url'").get() as
    | { value: string }
    | undefined;
  if (!row?.value) return res.status(404).send('Fonte personalizada não carregada.');
  const filename = path.basename(row.value);
  const resolved = path.resolve(fontsDir, filename);
  if (!resolved.startsWith(fontsDir + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).send('Ficheiro de fonte não encontrado.');
  }
  res.sendFile(resolved);
});

app.use(attachAuth);

// Protected payment proofs route (only payment owner or admin)
app.get('/api/proofs/:filename', requireAuth, (req: AuthRequest, res) => {
  const filename = path.basename(req.params.filename);
  const resolved = path.resolve(proofsDir, filename);
  if (!resolved.startsWith(proofsDir + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).send('Comprovativo não encontrado.');
  }
  if (req.user!.role !== 'admin') {
    const owns = db
      .prepare('SELECT id FROM payment_submissions WHERE user_id = ? AND proof_url LIKE ?')
      .get(req.user!.id, `%${filename}`);
    if (!owns) {
      return res.status(403).send('Sem permissão para visualizar este comprovativo.');
    }
  }
  res.sendFile(resolved);
});

// Protected lesson video streaming (ONLY active premium members or admin)
app.get('/api/media/video/:filename', (req: AuthRequest, res) => {
  if (!hasValidPremiumAccess(req.user)) {
    return res.status(403).json({ error: 'Acesso restrito a membros com assinatura activa.' });
  }
  const filename = path.basename(req.params.filename);
  const resolved = path.resolve(videosDir, filename);
  if (!resolved.startsWith(videosDir + path.sep) || !fs.existsSync(resolved)) {
    return res.status(404).send('Vídeo não encontrado.');
  }

  const stat = fs.statSync(resolved);
  const fileSize = stat.size;
  const range = req.headers.range;
  const contentType = filename.endsWith('.webm') ? 'video/webm' : 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(resolved, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });
    stream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
    });
    fs.createReadStream(resolved).pipe(res);
  }
});

// --- AUTH ROUTES ---
app.get('/api/auth/admin-status', (_req, res) => {
  const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  res.json({
    hasAdmin: adminCount > 0,
    hasEnvPasscode,
    initialAdminEmail: INITIAL_ADMIN_EMAIL,
  });
});

// First-run atomic admin setup for ameliajaime@gmail.com (locks immediately once claimed)
app.post('/api/auth/claim-admin', rateLimitAuth, (req, res) => {
  const adminCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin'").get() as { c: number }).c;
  if (adminCount > 0) {
    return res.status(409).json({ error: 'A administração principal já foi configurada.' });
  }
  const { name, email, password } = req.body || {};
  const cleanEmail = String(email || INITIAL_ADMIN_EMAIL).trim().toLowerCase();
  if (cleanEmail !== INITIAL_ADMIN_EMAIL) {
    return res.status(400).json({ error: `O e-mail administrativo inicial deve ser ${INITIAL_ADMIN_EMAIL}.` });
  }
  if (!password || String(password).length < 8) {
    return res.status(400).json({ error: 'Define uma palavra-passe com pelo menos 8 caracteres.' });
  }

  const info = db
    .prepare(
      `INSERT INTO users (name, email, phone, password_hash, role, status, subscription_status, must_change_password)
       VALUES (?, ?, '', ?, 'admin', 'active', 'active', 0)`
    )
    .run(String(name || 'Amélia Ngueve Jaime').trim(), cleanEmail, hashPassword(String(password)));

  const userId = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO user_profiles (user_id, business_name) VALUES (?, ?)').run(
    userId,
    'Confeiteira Milionária'
  );
  const rawToken = createSession(userId);
  setSessionCookie(req, res, rawToken);
  logAudit(userId, 'claim_initial_admin', 'user', userId, { email: cleanEmail });

  const user = db
    .prepare(
      'SELECT id, name, email, phone, role, status, subscription_status, subscription_plan_id, subscription_starts_at, subscription_expires_at, must_change_password FROM users WHERE id = ?'
    )
    .get(userId);
  res.status(201).json({ token: rawToken, user });
});

// Member Registration (ALWAYS starts with subscription_status = 'none')
app.post('/api/auth/register', rateLimitAuth, (req, res) => {
  const { name, email, phone, password, confirm_password, accept_terms, accept_privacy, website_hp } = req.body || {};

  // Honeypot anti-bot check
  if (website_hp && String(website_hp).trim().length > 0) {
    return res.status(400).json({ error: 'Submissão rejeitada.' });
  }

  if (!name || String(name).trim().length < 3) {
    return res.status(400).json({ error: 'Indica o teu nome completo.' });
  }
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Indica um endereço de e-mail válido.' });
  }
  if (!phone || String(phone).trim().length < 6) {
    return res.status(400).json({ error: 'Indica um número de telefone válido.' });
  }
  if (!password || String(password).length < 8) {
    return res.status(400).json({ error: 'A palavra-passe deve ter pelo menos 8 caracteres.' });
  }
  if (password !== confirm_password) {
    return res.status(400).json({ error: 'As palavras-passe não coincidem.' });
  }
  if (!accept_terms || !accept_privacy) {
    return res.status(400).json({ error: 'Deves aceitar os Termos e Condições e a Política de Privacidade.' });
  }

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (exists) {
    return res.status(409).json({ error: 'Já existe uma conta registada com este e-mail.' });
  }

  const info = db
    .prepare(
      `INSERT INTO users (
         name, email, phone, password_hash, role, status, subscription_status,
         accepted_terms_at, accepted_privacy_at
       ) VALUES (?, ?, ?, ?, 'student', 'active', 'none', datetime('now'), datetime('now'))`
    )
    .run(String(name).trim(), cleanEmail, String(phone).trim(), hashPassword(String(password)));

  const userId = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO user_profiles (user_id, whatsapp) VALUES (?, ?)').run(userId, String(phone).trim());
  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    userId,
    'Conta Criada com Sucesso',
    'Bem-vinda à Confeiteira Milionária. Solicita a tua assinatura para desbloquear as aulas e os materiais exclusivos.'
  );

  const rawToken = createSession(userId);
  setSessionCookie(req, res, rawToken);
  const user = db
    .prepare(
      'SELECT id, name, email, phone, role, status, subscription_status, subscription_plan_id, subscription_starts_at, subscription_expires_at, must_change_password FROM users WHERE id = ?'
    )
    .get(userId);
  res.status(201).json({ token: rawToken, user });
});

// Login (auto-provisions initial admin on first login if ADMIN_PASSCODE env var is configured for ameliajaime@gmail.com)
app.post('/api/auth/login', rateLimitAuth, (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Indica o teu e-mail e palavra-passe.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as any;

  const envAdminPass = process.env.ADMIN_PASSCODE?.trim();

  // Secure initial admin login via ADMIN_PASSCODE when no admin row exists yet
  if (
    !user &&
    cleanEmail === INITIAL_ADMIN_EMAIL &&
    envAdminPass &&
    envAdminPass.length > 0 &&
    String(password) === envAdminPass
  ) {
    const info = db
      .prepare(
        `INSERT INTO users (name, email, phone, password_hash, role, status, subscription_status, must_change_password)
         VALUES (?, ?, '', ?, 'admin', 'active', 'active', 1)`
      )
      .run('Amélia Ngueve Jaime', cleanEmail, hashPassword(String(password)));
    const newId = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO user_profiles (user_id, business_name) VALUES (?, ?)').run(
      newId,
      'Confeiteira Milionária'
    );
    logAudit(newId, 'bootstrap_admin_env', 'user', newId, { email: cleanEmail });
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
  }

  if (!user) {
    return res.status(401).json({ error: 'E-mail ou palavra-passe incorrectos.' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Esta conta está suspensa. Contacta a administração.' });
  }

  const isEnvAdminMatch =
    user.role === 'admin' &&
    user.must_change_password === 1 &&
    envAdminPass &&
    envAdminPass.length > 0 &&
    String(password) === envAdminPass;

  if (!isEnvAdminMatch && !verifyPassword(String(password), user.password_hash)) {
    return res.status(401).json({ error: 'E-mail ou palavra-passe incorrectos.' });
  }

  const rawToken = createSession(user.id);
  setSessionCookie(req, res, rawToken);

  res.json({
    token: rawToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      subscription_status: user.subscription_status,
      subscription_plan_id: user.subscription_plan_id,
      subscription_starts_at: user.subscription_starts_at,
      subscription_expires_at: user.subscription_expires_at,
      must_change_password: user.must_change_password,
    },
  });
});

// Change password (required on initial admin first entry, also available in profile)
app.post('/api/auth/change-password', requireAuth, (req: AuthRequest, res) => {
  const { current_password, new_password, confirm_password } = req.body || {};
  if (!new_password || String(new_password).length < 8) {
    return res.status(400).json({ error: 'A nova palavra-passe deve ter pelo menos 8 caracteres.' });
  }
  if (new_password !== confirm_password) {
    return res.status(400).json({ error: 'A confirmação da nova palavra-passe não coincide.' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as any;
  const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
  const bypassCurrentCheck =
    userRow.must_change_password === 1 &&
    envAdminPass &&
    String(current_password) === envAdminPass;

  if (!bypassCurrentCheck && !verifyPassword(String(current_password || ''), userRow.password_hash)) {
    return res.status(401).json({ error: 'Palavra-passe actual incorrecta.' });
  }

  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(
    hashPassword(String(new_password)),
    req.user!.id
  );
  logAudit(req.user!.id, 'change_password', 'user', req.user!.id, {});
  res.json({ ok: true });
});

// Password Recovery Request & Reset
app.post('/api/auth/forgot-password', rateLimitAuth, (req, res) => {
  const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(cleanEmail) as any;

  if (user) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    const tokenHash = hashToken(code);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare(
      'INSERT INTO password_resets (user_id, token_hash, recovery_hint, expires_at) VALUES (?, ?, ?, ?)'
    ).run(user.id, tokenHash, `${code.slice(0, 2)}******`, expiresAt);

    // Notify admins so recovery code can be provided securely upon identity verification
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: number }>;
    for (const adm of admins) {
      db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
        adm.id,
        'Pedido de Recuperação de Acesso',
        `O membro ${user.name} (${user.email}) solicitou recuperação de palavra-passe. Código temporário: ${code} (válido por 30 min).`
      );
    }
    logAudit(user.id, 'request_password_reset', 'user', user.id, { email: cleanEmail });
  }

  res.json({
    ok: true,
    message:
      'Se o e-mail existir na nossa base, o pedido de recuperação foi registado. Verifica o código junto do suporte ou administração para concluir a redefinição.',
  });
});

app.post('/api/auth/reset-password', rateLimitAuth, (req, res) => {
  const { email, code, new_password, confirm_password } = req.body || {};
  if (!email || !code || !new_password || String(new_password).length < 8) {
    return res.status(400).json({ error: 'Preenche e-mail, código de recuperação e nova palavra-passe (mín. 8 caracteres).' });
  }
  if (new_password !== confirm_password) {
    return res.status(400).json({ error: 'As palavras-passe não coincidem.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: number } | undefined;
  if (!user) return res.status(400).json({ error: 'Código inválido ou expirado.' });

  const tokenHash = hashToken(String(code).trim().toUpperCase());
  const resetRow = db
    .prepare(
      'SELECT * FROM password_resets WHERE user_id = ? AND token_hash = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1'
    )
    .get(user.id, tokenHash) as any;

  if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Código de recuperação inválido ou expirado.' });
  }

  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(
    hashPassword(String(new_password)),
    user.id
  );
  db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(resetRow.id);
  logAudit(user.id, 'reset_password', 'user', user.id, {});
  res.json({ ok: true, message: 'Palavra-passe redefinida com sucesso. Já podes iniciar sessão.' });
});

app.post('/api/auth/logout', (req: AuthRequest, res) => {
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionTokenHash);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: AuthRequest, res) => {
  if (!req.user) return res.json({ user: null, profile: null });
  const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(req.user.id);
  res.json({ user: req.user, profile });
});

// Profile update
app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
  const { name, phone, business_name, bio, city, instagram, whatsapp } = req.body || {};
  if (name) {
    db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(
      String(name).trim(),
      String(phone || '').trim(),
      req.user!.id
    );
  }
  db.prepare(
    `INSERT INTO user_profiles (user_id, business_name, bio, city, instagram, whatsapp, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       business_name = excluded.business_name,
       bio = excluded.bio,
       city = excluded.city,
       instagram = excluded.instagram,
       whatsapp = excluded.whatsapp,
       updated_at = datetime('now')`
  ).run(
    req.user!.id,
    String(business_name || '').trim(),
    String(bio || '').trim(),
    String(city || '').trim(),
    String(instagram || '').trim(),
    String(whatsapp || '').trim()
  );
  res.json({ ok: true });
});

// Upload endpoints
app.post('/api/upload', requireAuth, generalUpload.single('file'), (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum ficheiro recebido.' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

app.post('/api/admin/upload-video', requireAdmin, videoUpload.single('video'), (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum ficheiro de vídeo recebido.' });
  res.json({
    url: `/api/media/video/${req.file.filename}`,
    mime: req.file.mimetype,
    size: req.file.size,
  });
});

app.post('/api/admin/upload-font', requireAdmin, fontUpload.single('font'), (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum ficheiro de fonte recebido.' });
  const fontUrl = `/api/public/custom-font?v=${Date.now()}`;
  db.prepare(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ('custom_font_url', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(req.file.filename);
  logAudit(req.user!.id, 'upload_custom_font', 'platform_settings', 'custom_font_url', { filename: req.file.filename });
  res.json({ url: fontUrl, filename: req.file.filename });
});

// --- SUBSCRIPTION REQUEST & OFFLINE PAYMENT SUBMISSION (NO AUTO-ACTIVATION!) ---
app.get('/api/subscriptions/my-payments', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT ps.*, sp.name as plan_name, sp.duration_days
       FROM payment_submissions ps
       JOIN subscription_plans sp ON sp.id = ps.plan_id
       WHERE ps.user_id = ?
       ORDER BY ps.created_at DESC`
    )
    .all(req.user!.id);
  res.json(rows);
});

app.post('/api/subscriptions/submit-payment', requireAuth, proofUpload.single('proof'), (req: AuthRequest, res) => {
  const { plan_id, member_name, member_email, member_phone, payment_method, reference_code, request_date, notes } =
    req.body || {};

  const plan = db
    .prepare('SELECT * FROM subscription_plans WHERE id = ? AND is_active = 1')
    .get(Number(plan_id)) as any;

  if (!plan) {
    return res.status(400).json({ error: 'Plano de assinatura inválido ou indisponível.' });
  }
  if (!['express', 'iban_bai'].includes(payment_method)) {
    return res.status(400).json({ error: 'Selecciona o método de pagamento.' });
  }
  if (!reference_code || String(reference_code).trim().length < 3) {
    return res.status(400).json({ error: 'Indica a referência ou informação da transacção.' });
  }

  const proofUrl = req.file ? `/api/proofs/${req.file.filename}` : '';
  const nextStatus = proofUrl ? 'payment_review' : 'pending_request';

  const info = db
    .prepare(
      `INSERT INTO payment_submissions (
         user_id, plan_id, member_name, member_email, member_phone,
         amount_aoa, payment_method, reference_code, proof_url, request_date, notes, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      req.user!.id,
      plan.id,
      String(member_name || req.user!.name).trim(),
      String(member_email || req.user!.email).trim(),
      String(member_phone || req.user!.phone).trim(),
      plan.price_aoa,
      payment_method,
      String(reference_code).trim(),
      proofUrl,
      String(request_date || new Date().toISOString().slice(0, 10)),
      String(notes || '').trim(),
      nextStatus
    );

  // NEVER auto-activate! Always requires administrator verification and approval.
  if (req.user!.subscription_status !== 'active') {
    db.prepare('UPDATE users SET subscription_status = ?, subscription_plan_id = ? WHERE id = ?').run(
      nextStatus,
      plan.id,
      req.user!.id
    );
  }

  db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
    req.user!.id,
    proofUrl ? 'Pagamento em Análise' : 'Pedido de Assinatura Registado',
    `Recebemos o teu pedido para o plano ${plan.name}. O acesso será liberado após validação pela administração.`
  );

  // Notify admins
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all() as Array<{ id: number }>;
  for (const adm of admins) {
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      adm.id,
      'Novo Pedido de Assinatura',
      `${req.user!.name} submeteu pedido para ${plan.name} (${plan.price_aoa} Kz) — estado: ${
        proofUrl ? 'Pagamento em análise' : 'Pedido pendente'
      }.`
    );
  }

  logAudit(req.user!.id, 'submit_subscription_request', 'payment', Number(info.lastInsertRowid), {
    plan_id: plan.id,
    status: nextStatus,
  });

  const updatedUser = db
    .prepare(
      'SELECT id, name, email, phone, role, status, subscription_status, subscription_plan_id, subscription_starts_at, subscription_expires_at, must_change_password FROM users WHERE id = ?'
    )
    .get(req.user!.id);

  res.status(201).json({
    payment_id: Number(info.lastInsertRowid),
    status: nextStatus,
    user: updatedUser,
  });
});

// Mount Domain Routers
app.use('/api', academyRouter);
app.use('/api/business', businessRouter);
app.use('/api/admin', adminRouter);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Confeiteira Milionária server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
