import { Router } from 'express';
import crypto from 'node:crypto';
import { db } from '../db.ts';
import { AuthRequest, hasValidPremiumAccess, requireActiveSubscription, requireAuth } from '../auth.ts';

export const academyRouter = Router();

function getSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM platform_settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

// Public catalog overview (metadata only — never leaks protected lesson bodies, video URLs, or materials)
academyRouter.get('/public/overview', (req: AuthRequest, res) => {
  const settings = getSettingsMap();
  const plans = db
    .prepare('SELECT * FROM subscription_plans WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((p: any) => ({ ...p, features: JSON.parse(p.features_json || '[]') }));

  const phases = db
    .prepare('SELECT * FROM learning_phases WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as any[];

  const modules = db
    .prepare('SELECT * FROM modules WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as any[];

  const lessons = db
    .prepare(
      `SELECT id, module_id, title, description, duration_minutes, lesson_type, sort_order
       FROM lessons WHERE is_published = 1 ORDER BY sort_order ASC`
    )
    .all() as any[];

  let completedIds: number[] = [];
  let favoriteLessonIds: number[] = [];
  if (req.user) {
    completedIds = (
      db.prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1').all(req.user.id) as any[]
    ).map((r) => r.lesson_id);
    favoriteLessonIds = (
      db
        .prepare("SELECT item_id FROM favorites WHERE user_id = ? AND item_type = 'lesson'")
        .all(req.user.id) as any[]
    ).map((r) => r.item_id);
  }

  const completedSet = new Set(completedIds);
  const favSet = new Set(favoriteLessonIds);

  const enrichedModules = modules.map((m) => {
    const modLessons = lessons
      .filter((l) => l.module_id === m.id)
      .map((l) => ({
        ...l,
        completed: completedSet.has(l.id),
        is_favorite: favSet.has(l.id),
      }));
    const doneCount = modLessons.filter((l) => l.completed).length;
    return {
      ...m,
      lesson_count: modLessons.length,
      completed_count: doneCount,
      progress_percent: modLessons.length > 0 ? Math.round((doneCount / modLessons.length) * 100) : 0,
      lessons: modLessons,
    };
  });

  const enrichedPhases = phases.map((ph) => {
    const phaseMods = enrichedModules.filter((m) => m.phase_id === ph.id);
    const totalLessons = phaseMods.reduce((acc, m) => acc + m.lesson_count, 0);
    const doneLessons = phaseMods.reduce((acc, m) => acc + m.completed_count, 0);
    return {
      ...ph,
      modules: phaseMods,
      lesson_count: totalLessons,
      completed_count: doneLessons,
      progress_percent: totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0,
    };
  });

  res.json({
    settings,
    plans,
    phases: enrichedPhases,
    total_lessons: lessons.length,
    completed_lessons: completedIds.length,
    has_premium_access: hasValidPremiumAccess(req.user),
  });
});

// Protected Single Lesson View — STRICTLY requires active premium subscription or admin
academyRouter.get('/lessons/:id', requireActiveSubscription, (req: AuthRequest, res) => {
  const lessonId = Number(req.params.id);
  if (!Number.isInteger(lessonId) || lessonId <= 0) {
    return res.status(400).json({ error: 'Aula inválida.' });
  }

  const lesson = db
    .prepare(
      `SELECT l.*, m.title as module_title, m.phase_id, p.code as phase_code, p.title as phase_title
       FROM lessons l
       JOIN modules m ON m.id = l.module_id
       JOIN learning_phases p ON p.id = m.phase_id
       WHERE l.id = ? AND l.is_published = 1 AND m.is_published = 1 AND p.is_published = 1`
    )
    .get(lessonId) as any;

  if (!lesson) {
    return res.status(404).json({ error: 'Aula não encontrada ou indisponível.' });
  }

  const resources = db.prepare('SELECT * FROM lesson_resources WHERE lesson_id = ?').all(lessonId);

  // Associated Additional Materials (linked to lesson, module, or phase)
  const additionalMaterials = db
    .prepare(
      `SELECT * FROM additional_materials
       WHERE is_published = 1
         AND (lesson_id = ? OR module_id = ? OR phase_id = ?)
       ORDER BY sort_order ASC, id DESC`
    )
    .all(lessonId, lesson.module_id, lesson.phase_id);

  const moduleLessonsRaw = db
    .prepare('SELECT id, title, duration_minutes, sort_order FROM lessons WHERE module_id = ? AND is_published = 1 ORDER BY sort_order ASC, id ASC')
    .all(lesson.module_id) as Array<{ id: number; title: string; duration_minutes: number; sort_order: number }>;

  const allOrderedLessons = db
    .prepare(
      `SELECT l.id, l.title, l.module_id, m.title as module_title, p.code as phase_code
       FROM lessons l
       JOIN modules m ON m.id = l.module_id
       JOIN learning_phases p ON p.id = m.phase_id
       WHERE l.is_published = 1 AND m.is_published = 1 AND p.is_published = 1
       ORDER BY p.sort_order ASC, m.sort_order ASC, l.sort_order ASC, l.id ASC`
    )
    .all() as Array<{
      id: number;
      title: string;
      module_id: number;
      module_title: string;
      phase_code: string;
    }>;

  const globalIdx = allOrderedLessons.findIndex((x) => x.id === lessonId);
  const prevLesson = globalIdx > 0 ? allOrderedLessons[globalIdx - 1] : null;
  const nextLesson =
    globalIdx >= 0 && globalIdx < allOrderedLessons.length - 1 ? allOrderedLessons[globalIdx + 1] : null;

  const userCompletedRows = db
    .prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1')
    .all(req.user!.id) as Array<{ lesson_id: number }>;
  const completedSet = new Set(userCompletedRows.map((r) => r.lesson_id));

  const pRow = db
    .prepare('SELECT completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?')
    .get(req.user!.id, lessonId) as { completed: number } | undefined;
  const fRow = db
    .prepare("SELECT id FROM favorites WHERE user_id = ? AND item_type = 'lesson' AND item_id = ?")
    .get(req.user!.id, lessonId);

  res.json({
    ...lesson,
    objectives: JSON.parse(lesson.objectives_json || '[]'),
    steps: JSON.parse(lesson.steps_json || '[]'),
    materials: JSON.parse(lesson.materials_json || '[]'),
    examples: JSON.parse(lesson.examples_json || '[]'),
    resources,
    additional_materials: additionalMaterials,
    module_lessons: moduleLessonsRaw.map((ml) => ({
      ...ml,
      completed: completedSet.has(ml.id),
    })),
    prev_lesson: prevLesson,
    next_lesson: nextLesson,
    completed: pRow?.completed === 1,
    is_favorite: Boolean(fRow),
  });
});

// Protected Additional Materials for Active Premium Members
academyRouter.get('/materials', requireActiveSubscription, (_req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT am.*, p.code as phase_code, p.title as phase_title,
              m.title as module_title, l.title as lesson_title
       FROM additional_materials am
       LEFT JOIN learning_phases p ON p.id = am.phase_id
       LEFT JOIN modules m ON m.id = am.module_id
       LEFT JOIN lessons l ON l.id = am.lesson_id
       WHERE am.is_published = 1
       ORDER BY am.sort_order ASC, am.id DESC`
    )
    .all();
  res.json(rows);
});

// Downloadable HTML/Printable Guide for any lesson
academyRouter.get('/resources/guide/:lessonId', requireActiveSubscription, (req: AuthRequest, res) => {
  const lessonId = Number(req.params.lessonId);
  const lesson = db
    .prepare(
      `SELECT l.*, m.title as module_title, p.code as phase_code, p.title as phase_title
       FROM lessons l
       JOIN modules m ON m.id = l.module_id
       JOIN learning_phases p ON p.id = m.phase_id
       WHERE l.id = ?`
    )
    .get(lessonId) as any;

  if (!lesson) return res.status(404).send('Guia não encontrado.');

  const steps: string[] = JSON.parse(lesson.steps_json || '[]');
  const materials: string[] = JSON.parse(lesson.materials_json || '[]');
  const objectives: string[] = JSON.parse(lesson.objectives_json || '[]');

  const escapeHtml = (s: string) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="pt-PT">
<head>
<meta charset="utf-8" />
<title>Guia Prático — ${escapeHtml(lesson.title)}</title>
<style>
  body { font-family: Georgia, serif; color: #493A3D; max-width: 780px; margin: 40px auto; padding: 32px; background: #FFF9F4; }
  .brand { color: #873B5C; letter-spacing: 0.12em; font-size: 12px; font-weight: bold; }
  h1 { color: #5B403A; margin-top: 8px; }
  .meta { color: #7C686C; font-size: 14px; border-bottom: 1px solid #E8B7C5; padding-bottom: 16px; margin-bottom: 24px; }
  h2 { color: #873B5C; font-size: 18px; margin-top: 24px; }
  p, li { font-family: Arial, sans-serif; line-height: 1.65; font-size: 14px; }
  .box { background: #FFFFFF; border: 1px solid #F6DCE4; padding: 18px; border-radius: 8px; margin-top: 16px; }
  @media print { body { background: #fff; margin: 0; } }
</style>
</head>
<body>
  <div class="brand">CONFEITEIRA MILIONÁRIA · FICHA DE APOIO</div>
  <h1>${escapeHtml(lesson.title)}</h1>
  <div class="meta">${escapeHtml(lesson.phase_code)} — ${escapeHtml(lesson.phase_title)} · ${escapeHtml(lesson.module_title)}</div>
  <p>${escapeHtml(lesson.description)}</p>
  <div class="box">
    <h2>Objectivos da Aula</h2>
    <ul>${objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul>
  </div>
  <div class="box">
    <h2>Explicação Técnica e Comercial</h2>
    <p>${escapeHtml(lesson.explanation)}</p>
  </div>
  <div class="box">
    <h2>Passo a Passo</h2>
    <ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
  </div>
  <div class="box">
    <h2>Materiais Necessários</h2>
    <ul>${materials.map((m) => `<li>${escapeHtml(m)}</li>`).join('')}</ul>
  </div>
  <div class="box">
    <h2>Exercício Prático</h2>
    <p>${escapeHtml(lesson.practical_exercise)}</p>
  </div>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="guia-aula-${lessonId}.html"`);
  res.send(html);
});

academyRouter.post('/lessons/:id/complete', requireActiveSubscription, (req: AuthRequest, res) => {
  const lessonId = Number(req.params.id);
  const userId = req.user!.id;
  const completed = req.body?.completed !== false ? 1 : 0;

  if (completed) {
    db.prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed, completed_at)
       VALUES (?, ?, 1, datetime('now'))
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed = 1, completed_at = datetime('now')`
    ).run(userId, lessonId);
  } else {
    db.prepare('DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?').run(userId, lessonId);
  }

  const stats = checkAndIssueCertificate(userId);
  res.json({ completed: Boolean(completed), ...stats });
});

export function checkAndIssueCertificate(userId: number) {
  const totalRow = db
    .prepare('SELECT COUNT(*) as total FROM lessons WHERE is_published = 1')
    .get() as { total: number };
  const doneRow = db
    .prepare(
      `SELECT COUNT(*) as done FROM lesson_progress lp
       JOIN lessons l ON l.id = lp.lesson_id
       WHERE lp.user_id = ? AND lp.completed = 1 AND l.is_published = 1`
    )
    .get(userId) as { done: number };

  const percent = totalRow.total > 0 ? Math.round((doneRow.done / totalRow.total) * 100) : 0;
  const settings = getSettingsMap();
  const minPct = Number(settings.certificate_min_percent || 80);

  let certificate = db.prepare('SELECT * FROM certificates WHERE user_id = ?').get(userId) as any;

  if (!certificate && percent >= minPct && totalRow.total > 0) {
    const user = db.prepare('SELECT name FROM users WHERE id = ?').get(userId) as { name: string };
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
        'Formação Completa Confeiteira Milionária — Produção, Marketing, Vendas e Gestão',
        settings.instructor_name || 'Amélia Ngueve Jaime'
      );
    certificate = db.prepare('SELECT * FROM certificates WHERE id = ?').get(info.lastInsertRowid);
    db.prepare('INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)').run(
      userId,
      'Certificado Emitido',
      `Parabéns! Atingiste ${percent}% da formação e o teu certificado ${code} já está disponível.`
    );
  }

  return { progress_percent: percent, completed_lessons: doneRow.done, total_lessons: totalRow.total, certificate };
}

academyRouter.post('/favorites/toggle', requireAuth, (req: AuthRequest, res) => {
  const { item_type, item_id } = req.body || {};
  if (!['lesson', 'recipe'].includes(item_type) || !Number.isInteger(Number(item_id))) {
    return res.status(400).json({ error: 'Item inválido.' });
  }
  const existing = db
    .prepare('SELECT id FROM favorites WHERE user_id = ? AND item_type = ? AND item_id = ?')
    .get(req.user!.id, item_type, Number(item_id));
  if (existing) {
    db.prepare('DELETE FROM favorites WHERE id = ?').run((existing as any).id);
    return res.json({ is_favorite: false });
  }
  db.prepare('INSERT INTO favorites (user_id, item_type, item_id) VALUES (?, ?, ?)').run(
    req.user!.id,
    item_type,
    Number(item_id)
  );
  res.json({ is_favorite: true });
});

academyRouter.get('/recipes', requireActiveSubscription, (req: AuthRequest, res) => {
  const recipes = db.prepare('SELECT * FROM recipes ORDER BY id ASC').all() as any[];
  const favIds = new Set(
    (
      db
        .prepare("SELECT item_id FROM favorites WHERE user_id = ? AND item_type = 'recipe'")
        .all(req.user!.id) as any[]
    ).map((r) => r.item_id)
  );

  res.json(
    recipes.map((r) => ({
      ...r,
      ingredients: JSON.parse(r.ingredients_json || '[]'),
      steps: JSON.parse(r.steps_json || '[]'),
      is_favorite: favIds.has(r.id),
    }))
  );
});

academyRouter.get('/student/progress', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const stats = checkAndIssueCertificate(userId);

  const phases = db
    .prepare('SELECT id, code, title, sort_order FROM learning_phases WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as any[];

  const modules = db
    .prepare('SELECT id, phase_id, title FROM modules WHERE is_published = 1')
    .all() as any[];

  const lessons = db
    .prepare('SELECT id, module_id, title, sort_order FROM lessons WHERE is_published = 1 ORDER BY sort_order ASC')
    .all() as any[];

  const doneRows = db
    .prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1')
    .all(userId) as Array<{ lesson_id: number }>;
  const doneSet = new Set(doneRows.map((d) => d.lesson_id));

  let completedModules = 0;
  for (const m of modules) {
    const mLessons = lessons.filter((l) => l.module_id === m.id);
    if (mLessons.length > 0 && mLessons.every((l) => doneSet.has(l.id))) {
      completedModules += 1;
    }
  }

  let currentPhase = phases[0] || null;
  for (const ph of phases) {
    const phMods = modules.filter((m) => m.phase_id === ph.id).map((m) => m.id);
    const phLessons = lessons.filter((l) => phMods.includes(l.module_id));
    if (phLessons.some((l) => !doneSet.has(l.id))) {
      currentPhase = ph;
      break;
    }
  }

  const nextLesson = lessons.find((l) => !doneSet.has(l.id)) || lessons[0] || null;

  const calcsCount = (db.prepare('SELECT COUNT(*) as c FROM profit_calculations WHERE user_id = ?').get(userId) as any).c;
  const catalogCount = (db.prepare('SELECT COUNT(*) as c FROM business_catalog WHERE user_id = ?').get(userId) as any).c;
  const marketingCount = (db.prepare('SELECT COUNT(*) as c FROM marketing_plans WHERE user_id = ?').get(userId) as any).c;
  const salesCount = (db.prepare('SELECT COUNT(*) as c FROM business_sales WHERE user_id = ?').get(userId) as any).c;
  const ordersCount = (db.prepare('SELECT COUNT(*) as c FROM business_orders WHERE user_id = ?').get(userId) as any).c;
  const goalsCount = (db.prepare('SELECT COUNT(*) as c FROM business_goals WHERE user_id = ?').get(userId) as any).c;

  const achievements = [
    { key: 'first_recipe', title: 'Primeira aula concluída', achieved: doneSet.size >= 1 },
    { key: 'first_module', title: 'Primeiro módulo concluído', achieved: completedModules >= 1 },
    { key: 'first_calc', title: 'Primeiro produto calculado para venda', achieved: calcsCount >= 1 },
    { key: 'first_catalog', title: 'Primeiro catálogo criado', achieved: catalogCount >= 1 },
    { key: 'first_campaign', title: 'Primeira campanha de divulgação planeada', achieved: marketingCount >= 1 },
    { key: 'first_sale', title: 'Primeira venda registada', achieved: salesCount >= 1 },
    { key: 'course_complete', title: 'Percurso de formação concluído', achieved: stats.progress_percent >= 80 },
  ];

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
    .all(userId);

  res.json({
    ...stats,
    current_phase: currentPhase,
    completed_modules: completedModules,
    total_modules: modules.length,
    next_lesson: nextLesson,
    tools_used: {
      calculations: calcsCount,
      catalog: catalogCount,
      marketing: marketingCount,
      sales: salesCount,
      orders: ordersCount,
      goals: goalsCount,
    },
    achievements,
    notifications,
  });
});

academyRouter.post('/notifications/read', requireAuth, (req: AuthRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});
