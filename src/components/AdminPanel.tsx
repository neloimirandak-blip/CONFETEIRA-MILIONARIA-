import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  CreditCard,
  Layers,
  ShieldCheck,
  GraduationCap,
  FolderKanban,
  Video,
  FolderOpen,
  BookOpen,
  Type,
  Award,
  Bell,
  BarChart3,
  Settings,
  ShieldAlert,
  Download,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  FileText,
  Upload,
  Search,
  Edit3,
  Clock,
  PauseCircle,
  ExternalLink,
  AlertTriangle,
  Menu,
} from 'lucide-react';
import { apiFetch, getAuthToken } from '../api';
import { formatKz, SUBSCRIPTION_STATE_LABELS, type SubscriptionState, type User } from '../types';

interface AdminPanelProps {
  user: User | null;
  onContentChanged: () => void;
}

type AdminSection =
  | 'dashboard'
  | 'members'
  | 'requests'
  | 'payments'
  | 'plans'
  | 'permissions'
  | 'courses'
  | 'modules'
  | 'lessons'
  | 'materials'
  | 'recipes'
  | 'content'
  | 'certificates'
  | 'notifications'
  | 'reports'
  | 'settings'
  | 'security';

const ADMIN_MENU: Array<{ id: AdminSection; label: string; icon: React.ElementType }> = [
  { id: 'dashboard', label: '1. Dashboard', icon: LayoutDashboard },
  { id: 'members', label: '2. Gestão de Membros', icon: Users },
  { id: 'requests', label: '3. Pedidos de Assinatura', icon: ClipboardList },
  { id: 'payments', label: '4. Pagamentos', icon: CreditCard },
  { id: 'plans', label: '5. Planos e Preços', icon: Layers },
  { id: 'permissions', label: '6. Permissões e Acessos', icon: ShieldCheck },
  { id: 'courses', label: '7. Formações e Cursos', icon: GraduationCap },
  { id: 'modules', label: '8. Módulos', icon: FolderKanban },
  { id: 'lessons', label: '9. Aulas', icon: Video },
  { id: 'materials', label: '10. Materiais Adicionais', icon: FolderOpen },
  { id: 'recipes', label: '11. Livro de Receitas', icon: BookOpen },
  { id: 'content', label: '12. Gestão de Conteúdos', icon: Type },
  { id: 'certificates', label: '13. Certificados', icon: Award },
  { id: 'notifications', label: '14. Notificações', icon: Bell },
  { id: 'reports', label: '15. Relatórios', icon: BarChart3 },
  { id: 'settings', label: '16. Configurações', icon: Settings },
  { id: 'security', label: '17. Segurança e Actividades', icon: ShieldAlert },
];

const MATERIAL_CATEGORIES = [
  'PDFs',
  'E-books',
  'Fichas técnicas',
  'Receitas',
  'Manuais',
  'Tabelas de custos',
  'Guias de vendas',
  'Exercícios',
  'Modelos de publicações',
  'Catálogos',
  'Documentos complementares',
];

const ALL_SUB_STATES: SubscriptionState[] = [
  'none',
  'pending_request',
  'payment_review',
  'active',
  'expired',
  'suspended',
  'rejected',
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ user, onContentChanged }) => {
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);

  const [overview, setOverview] = useState<any>(null);
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [payments, setPayments] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [curriculum, setCurriculum] = useState<any>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [notifications, setNotifications] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ label: string; onConfirm: () => Promise<void> } | null>(null);

  // Member edit modal
  const [editingMember, setEditingMember] = useState<any | null>(null);

  // Payment review/approval/refund states
  const [approveModal, setApproveModal] = useState<{
    id: number;
    name: string;
    starts_at: string;
    ends_at: string;
    admin_notes: string;
  } | null>(null);
  const [refundModal, setRefundModal] = useState<{ id: number; name: string } | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Plan form
  const [planForm, setPlanForm] = useState({
    id: 0,
    name: '',
    description: '',
    duration_days: 365,
    price_aoa: 35000,
    featuresText: '',
    access_conditions: '',
    is_active: true,
  });

  // Course / Phase form
  const [phaseForm, setPhaseForm] = useState({
    id: 0,
    code: '',
    title: '',
    subtitle: '',
    description: '',
    cover_image: '/src/assets/images/module_bolos_decoracao_1796656276841.jpg',
    is_published: true,
  });

  // Module form
  const [moduleForm, setModuleForm] = useState({
    id: 0,
    phase_id: 0,
    title: '',
    description: '',
    carousel_group: 'Aprende a produzir',
    cover_image: '/src/assets/images/module_bolos_decoracao_1796656276841.jpg',
    is_published: true,
  });

  // Lesson form with 3 video modes
  const [lessonForm, setLessonForm] = useState({
    id: 0,
    module_id: 0,
    title: '',
    description: '',
    explanation: '',
    demonstration: '',
    practical_exercise: '',
    duration_minutes: 15,
    lesson_type: 'production',
    video_source: 'none' as 'none' | 'upload' | 'youtube' | 'gdrive',
    video_url: '',
    video_file_url: '',
    video_mime: '',
    video_size_bytes: 0,
    gdrive_embed_verified: false,
    is_published: true,
  });
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [mediaValidation, setMediaValidation] = useState<{
    valid: boolean;
    accessible?: boolean;
    embedUrl?: string;
    message: string;
  } | null>(null);

  // Additional Materials form
  const [materialForm, setMaterialForm] = useState({
    id: 0,
    title: '',
    description: '',
    category: 'PDFs',
    phase_id: '' as string,
    module_id: '' as string,
    lesson_id: '' as string,
    gdrive_url: '',
    cover_image: '',
    is_published: true,
  });
  const [materialValidation, setMaterialValidation] = useState<{
    valid: boolean;
    accessible?: boolean;
    message: string;
  } | null>(null);

  // Recipe form
  const [recipeForm, setRecipeForm] = useState({
    title: '',
    category: 'Bolos e Pastelaria',
    description: '',
    prep_time: '45 min',
    yield_qty: '12 unidades',
    ingredientsText: '',
    stepsText: '',
    tips: '',
    conservation: '',
    presentation: '',
    commercial_suggestion: '',
    suggested_price_aoa: 5000,
  });

  // Certificate & Notification forms
  const [certUserId, setCertUserId] = useState('');
  const [notifForm, setNotifForm] = useState({ user_id: 'all', title: '', message: '' });

  // Font upload status
  const [fontUploading, setFontUploading] = useState(false);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadAdminData = async () => {
    try {
      const [ov, pay, pl, st, cur, pub, notifs, logs] = await Promise.all([
        apiFetch(`/api/admin/overview?days=${periodDays}`),
        apiFetch(`/api/admin/payments?month=${encodeURIComponent(selectedMonth)}`),
        apiFetch('/api/admin/plans'),
        apiFetch(`/api/admin/students?q=${encodeURIComponent(memberSearch)}`),
        apiFetch('/api/admin/curriculum'),
        apiFetch('/api/public/overview'),
        apiFetch('/api/admin/notifications'),
        apiFetch('/api/admin/audit-logs'),
      ]);
      setOverview(ov);
      setPayments(pay);
      setPlans(pl);
      setStudents(st);
      setCurriculum(cur);
      setSettings(pub.settings || {});
      setNotifications(notifs);
      setAuditLogs(logs);
      if (cur.phases?.length && !moduleForm.phase_id) {
        setModuleForm((f) => ({ ...f, phase_id: cur.phases[0].id }));
      }
      if (cur.modules?.length && !lessonForm.module_id) {
        setLessonForm((f) => ({ ...f, module_id: cur.modules[0].id }));
      }
    } catch (err: any) {
      showToast(err.message || 'Erro ao carregar dados administrativos.', 'err');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user?.role, selectedMonth, periodDays]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-[clamp(1.2rem,3.6vw,1.75rem)] text-[#873B5C]">ÁREA RESTRITA</h1>
        <p className="text-xs sm:text-[13px] text-[#493A3D]/80">
          Apenas contas com perfil administrativo podem aceder a este painel.
        </p>
      </div>
    );
  }

  const handleExportCsv = async () => {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      const token = getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(
        `/api/admin/financial-export?month=${encodeURIComponent(selectedMonth)}`,
        { headers, credentials: 'include' }
      );
      if (!resp.ok) throw new Error('Falha ao exportar relatório CSV.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `faturamento-${selectedMonth || 'completo'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Relatório financeiro CSV exportado com sucesso.');
    } catch (err: any) {
      showToast(err.message || 'Erro ao exportar CSV.', 'err');
    }
  };

  const handleViewProtectedProof = async (proofUrl: string) => {
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      const token = getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(proofUrl, { headers, credentials: 'include' });
      if (!resp.ok) throw new Error('Não foi possível abrir o comprovativo.');
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (err: any) {
      showToast(err.message || 'Erro ao abrir comprovativo.', 'err');
    }
  };

  // XHR Upload with real percentage progress bar for MP4/WebM up to 200MB
  const handleVideoFileUpload = (file: File) => {
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      showToast('Apenas ficheiros MP4 ou WebM são permitidos.', 'err');
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      showToast('O vídeo excede o limite máximo de 200 MB.', 'err');
      return;
    }

    const fd = new FormData();
    fd.append('video', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/upload-video');
    xhr.withCredentials = true;
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    const token = getAuthToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    setUploadProgress(0);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      setUploadProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText);
        setLessonForm((prev) => ({
          ...prev,
          video_source: 'upload',
          video_file_url: res.url,
          video_mime: res.mime,
          video_size_bytes: res.size,
        }));
        showToast('Vídeo carregado com sucesso.');
      } else {
        const err = JSON.parse(xhr.responseText || '{}');
        showToast(err.error || 'Erro ao carregar vídeo.', 'err');
      }
    };
    xhr.onerror = () => {
      setUploadProgress(null);
      showToast('Falha de rede durante o envio do vídeo.', 'err');
    };
    xhr.send(fd);
  };

  const handleValidateMediaLink = async (type: 'youtube' | 'gdrive', url: string, isMaterial = false) => {
    try {
      const res = await apiFetch('/api/admin/validate-media-link', {
        method: 'POST',
        body: JSON.stringify({ type, url }),
      });
      if (isMaterial) {
        setMaterialValidation(res);
      } else {
        setMediaValidation(res);
        setLessonForm((prev) => ({
          ...prev,
          gdrive_embed_verified: Boolean(res.accessible),
        }));
      }
      showToast(res.message);
    } catch (err: any) {
      const msg = err.message || 'Ligação inválida.';
      if (isMaterial) setMaterialValidation({ valid: false, message: msg });
      else setMediaValidation({ valid: false, message: msg });
      showToast(msg, 'err');
    }
  };

  const handleFontUpload = async (file: File) => {
    setFontUploading(true);
    try {
      const fd = new FormData();
      fd.append('font', file);
      await apiFetch('/api/admin/upload-font', { method: 'POST', body: fd });
      showToast('Ficheiro de fonte SWIS721 BLKCN BT carregado com sucesso. Recarrega para aplicar globalmente.');
      await loadAdminData();
    } catch (err: any) {
      showToast(err.message || 'Erro ao carregar fonte.', 'err');
    } finally {
      setFontUploading(false);
    }
  };

  const moveOrder = async (entity: 'phases' | 'modules' | 'lessons' | 'materials', list: any[], idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    const copy = [...list];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    await apiFetch('/api/admin/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ entity, ordered_ids: copy.map((i) => i.id) }),
    });
    await loadAdminData();
    onContentChanged();
    showToast('Ordem actualizada.');
  };

  const activeSectionLabel = ADMIN_MENU.find((m) => m.id === section)?.label || 'Administração';
  const maxChartRevenue = Math.max(
    1,
    ...(overview?.monthly_series || []).map((m: any) => Math.max(m.approved_aoa || 0, m.refunded_aoa || 0))
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-6">
      {/* Admin Top Header */}
      <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpenMobile((v) => !v)}
            className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl border border-[#E8B7C5] flex items-center justify-center text-[#873B5C] cursor-pointer"
            aria-label="Menu administrativo"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="border-l-[3px] border-[#D96B91] pl-3">
            <p className="text-[10px] sm:text-[11px] font-semibold text-[#D96B91]">CONSOLA EXECUTIVA · {user.email}</p>
            <h1 className="font-display text-[clamp(1.15rem,3.4vw,1.6rem)] text-[#873B5C] leading-tight">
              PAINEL ADMINISTRATIVO COMPLETO
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-[#FFF9F4] text-[#5B403A]"
          >
            <option value={7}>Últimos 7 dias</option>
            <option value={30}>Últimos 30 dias</option>
            <option value={90}>Últimos 90 dias</option>
            <option value={365}>Últimos 12 meses</option>
          </select>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-xs font-mono rounded-xl border border-[#E8B7C5] bg-[#FFFFFF]"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[40px] px-4 py-2 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Visual Confirmation Toast */}
      {toast && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-4 shadow-sm ${
            toast.type === 'ok'
              ? 'bg-[#FFFFFF] border-[#D6B77A] text-[#873B5C]'
              : 'bg-red-50 border-red-300 text-red-700'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="underline cursor-pointer">
            Fechar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 17-Section Sidebar */}
        <aside
          className={`lg:col-span-3 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-3 space-y-1 shadow-xs ${
            sidebarOpenMobile ? 'block' : 'hidden lg:block'
          }`}
        >
          <p className="px-3 py-2 text-[11px] font-semibold text-[#D96B91] tracking-wider uppercase">
            17 ÁREAS DE GESTÃO
          </p>
          {ADMIN_MENU.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpenMobile(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white shadow-xs'
                    : 'text-[#493A3D] hover:bg-[#F6DCE4]/40 hover:text-[#873B5C]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6 min-w-0">
          <div className="lg:hidden bg-[#FFF9F4] border border-[#E8B7C5] rounded-xl px-4 py-2.5 text-xs font-semibold text-[#873B5C]">
            Secção activa: {activeSectionLabel}
          </div>

          {/* 1. DASHBOARD + PAINEL DE TODO O FATURAMENTO */}
          {section === 'dashboard' && overview && (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-[#873B5C] via-[#9E466C] to-[#D96B91] text-white rounded-2xl p-6 sm:p-8 shadow-sm">
                <p className="text-[10px] sm:text-[11px] font-semibold text-[#F6DCE4] tracking-wider">PAINEL DE TODO O FATURAMENTO</p>
                <h2 className="font-display text-[clamp(1.1rem,3.2vw,1.5rem)] mt-1 leading-tight">
                  RECEITA E DESEMPENHO FINANCEIRO
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
                  <div className="bg-white/10 backdrop-blur-xs rounded-xl p-4">
                    <p className="text-xs text-[#F6DCE4]">Receita Bruta</p>
                    <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                      {formatKz(overview.gross_revenue_aoa)}
                    </p>
                  </div>
                  <div className="bg-white/15 backdrop-blur-xs rounded-xl p-4 border border-[#D6B77A]/50">
                    <p className="text-xs text-[#F6DCE4]">Receita Líquida Aprovada</p>
                    <p className="font-mono text-xl font-bold mt-1 text-[#D6B77A] tabular-nums">
                      {formatKz(overview.net_revenue_aoa)}
                    </p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-xs rounded-xl p-4">
                    <p className="text-xs text-[#F6DCE4]">Pagamentos Pendentes</p>
                    <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                      {formatKz(overview.pending_revenue_aoa)}
                    </p>
                    <p className="text-[11px] text-[#F6DCE4]/80 mt-0.5 tabular-nums">
                      {overview.pending_payments} pedidos em fila
                    </p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-xs rounded-xl p-4">
                    <p className="text-xs text-[#F6DCE4]">Reembolsos</p>
                    <p className="font-mono text-xl font-bold mt-1 tabular-nums">
                      {formatKz(overview.refunded_aoa)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Member & Content KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-4">
                  <p className="text-xs text-[#493A3D]/70">Total de Membros</p>
                  <p className="font-mono text-2xl font-bold text-[#873B5C] mt-1 tabular-nums">
                    {overview.students_count}
                  </p>
                  <p className="text-[11px] text-[#D96B91] mt-0.5">+{overview.new_registrations} no período</p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-4">
                  <p className="text-xs text-[#493A3D]/70">Assinaturas Activas</p>
                  <p className="font-mono text-2xl font-bold text-[#873B5C] mt-1 tabular-nums">
                    {overview.active_subscriptions}
                  </p>
                  <p className="text-[11px] text-[#493A3D]/60 mt-0.5">
                    {overview.expired_subscriptions} expiradas · {overview.members_without_subscription} sem plano
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-4">
                  <p className="text-xs text-[#493A3D]/70">Formações e Aulas</p>
                  <p className="font-mono text-2xl font-bold text-[#873B5C] mt-1 tabular-nums">
                    {overview.lessons_count}
                  </p>
                  <p className="text-[11px] text-[#493A3D]/60 mt-0.5">
                    {overview.courses_count} fases · {overview.modules_count} módulos
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-4">
                  <p className="text-xs text-[#493A3D]/70">Materiais e Certificados</p>
                  <p className="font-mono text-2xl font-bold text-[#873B5C] mt-1 tabular-nums">
                    {overview.materials_count}
                  </p>
                  <p className="text-[11px] text-[#D96B91] mt-0.5">
                    {overview.certificates_count} certificados emitidos
                  </p>
                </div>
              </div>

              {/* Monthly Billing SVG Chart + Breakdown by Plan */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-xl text-[#873B5C]">EVOLUÇÃO MENSAL DO FATURAMENTO</h3>
                  {overview.monthly_series?.length === 0 ? (
                    <p className="text-xs text-[#493A3D]/70 py-10 text-center">
                      Ainda sem movimentos financeiros registados por mês.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      <svg viewBox="0 0 560 180" className="w-full h-44">
                        {overview.monthly_series.map((m: any, idx: number) => {
                          const slotW = 560 / Math.max(1, overview.monthly_series.length);
                          const barW = Math.min(44, slotW * 0.55);
                          const x = idx * slotW + (slotW - barW) / 2;
                          const h = Math.max(6, Math.round(((m.approved_aoa || 0) / maxChartRevenue) * 130));
                          const y = 148 - h;
                          return (
                            <g key={m.month}>
                              <rect x={x} y={y} width={barW} height={h} rx={6} fill="#873B5C" />
                              <text x={x + barW / 2} y={168} textAnchor="middle" fontSize="11" fill="#5B403A">
                                {m.month}
                              </text>
                              <text x={x + barW / 2} y={Math.max(12, y - 4)} textAnchor="middle" fontSize="10" fill="#873B5C">
                                {Math.round((m.approved_aoa || 0) / 1000)}k
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-xl text-[#873B5C]">RECEITA POR PLANO</h3>
                  <div className="space-y-3">
                    {overview.plan_breakdown?.map((pb: any) => (
                      <div key={pb.name} className="p-3.5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/60">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#5B403A]">
                          <span>{pb.name}</span>
                          <span className="font-mono text-[#873B5C] tabular-nums">{formatKz(pb.revenue_aoa)}</span>
                        </div>
                        <p className="text-[11px] text-[#493A3D]/70 mt-1 tabular-nums">
                          {pb.sales_count} pedidos associados
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. GESTÃO DE MEMBROS & 6. PERMISSÕES E ACESSOS */}
          {(section === 'members' || section === 'permissions') && (
            <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">
                    {section === 'members' ? 'GESTÃO COMPLETA DE MEMBROS' : 'PERMISSÕES E CONTROLO DE ACESSOS'}
                  </h2>
                  <p className="text-xs text-[#493A3D]/75">
                    Pesquisa, edita dados, define datas de assinatura, suspende ou elimina contas.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#873B5C]/60 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadAdminData()}
                      placeholder="Nome, email ou telefone..."
                      className="pl-8 pr-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={loadAdminData}
                    className="px-3.5 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Filtrar
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E8B7C5]/50 text-[#493A3D]/70">
                    <tr>
                      <th className="py-2.5 pr-3">Membro</th>
                      <th className="py-2.5 pr-3">Papel</th>
                      <th className="py-2.5 pr-3">Estado Assinatura</th>
                      <th className="py-2.5 pr-3">Validade</th>
                      <th className="py-2.5 pr-3">Progresso</th>
                      <th className="py-2.5 text-right">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8B7C5]/30">
                    {students.map((st) => (
                      <tr key={st.id}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#5B403A]">{st.name}</p>
                          <p className="text-[#493A3D]/70">
                            {st.email} {st.phone ? `· ${st.phone}` : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={st.role}
                            onChange={async (e) => {
                              await apiFetch(`/api/admin/students/${st.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ role: e.target.value }),
                              });
                              loadAdminData();
                              showToast('Papel de acesso actualizado.');
                            }}
                            className="px-2 py-1 rounded-lg border border-[#E8B7C5] bg-[#FFF9F4]"
                          >
                            <option value="student">Membro</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            value={st.subscription_status}
                            onChange={async (e) => {
                              await apiFetch(`/api/admin/students/${st.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ subscription_status: e.target.value }),
                              });
                              loadAdminData();
                              showToast('Estado da assinatura actualizado.');
                            }}
                            className="px-2 py-1 rounded-lg border border-[#E8B7C5] bg-[#FFF9F4]"
                          >
                            {ALL_SUB_STATES.map((s) => (
                              <option key={s} value={s}>
                                {SUBSCRIPTION_STATE_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 pr-3 font-mono tabular-nums">
                          {st.subscription_expires_at ? st.subscription_expires_at.slice(0, 10) : '—'}
                        </td>
                        <td className="py-3 pr-3 font-mono tabular-nums">
                          {st.progress_percent}% ({st.completed_lessons}/{st.total_lessons})
                        </td>
                        <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingMember({ ...st })}
                            className="px-2.5 py-1 border border-[#E8B7C5] text-[#873B5C] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/students/${st.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: st.status === 'active' ? 'suspended' : 'active' }),
                              });
                              loadAdminData();
                              showToast(st.status === 'active' ? 'Conta suspensa.' : 'Conta reactivada.');
                            }}
                            className="px-2.5 py-1 border border-[#E8B7C5] rounded-lg cursor-pointer"
                          >
                            {st.status === 'active' ? 'Suspender' : 'Reactivar'}
                          </button>
                          {st.id !== user.id && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  label: `Eliminar permanentemente a conta de ${st.name}?`,
                                  onConfirm: async () => {
                                    await apiFetch(`/api/admin/students/${st.id}`, { method: 'DELETE' });
                                    await loadAdminData();
                                    showToast('Membro eliminado.');
                                  },
                                })
                              }
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                              aria-label="Eliminar membro"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Member Edit Drawer */}
              {editingMember && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await apiFetch(`/api/admin/students/${editingMember.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: editingMember.name,
                        email: editingMember.email,
                        phone: editingMember.phone,
                        business_name: editingMember.business_name,
                        city: editingMember.city,
                        subscription_status: editingMember.subscription_status,
                        subscription_starts_at: editingMember.subscription_starts_at
                          ? new Date(editingMember.subscription_starts_at).toISOString()
                          : null,
                        subscription_expires_at: editingMember.subscription_expires_at
                          ? new Date(editingMember.subscription_expires_at).toISOString()
                          : null,
                      }),
                    });
                    setEditingMember(null);
                    await loadAdminData();
                    showToast('Dados do membro actualizados.');
                  }}
                  className="p-5 rounded-2xl bg-[#FFF9F4] border border-[#D96B91] space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg text-[#873B5C]">Editar Membro: {editingMember.name}</h3>
                    <button
                      type="button"
                      onClick={() => setEditingMember(null)}
                      className="text-xs underline text-[#873B5C] cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <input
                      type="text"
                      value={editingMember.name}
                      onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                      placeholder="Nome"
                      className="px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                    />
                    <input
                      type="email"
                      value={editingMember.email}
                      onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                      placeholder="Email"
                      className="px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                    />
                    <input
                      type="text"
                      value={editingMember.phone || ''}
                      onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                      placeholder="Telefone"
                      className="px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                    />
                    <div>
                      <label className="block text-[11px] mb-1 text-[#5B403A]">Data de início</label>
                      <input
                        type="date"
                        value={editingMember.subscription_starts_at?.slice(0, 10) || ''}
                        onChange={(e) =>
                          setEditingMember({ ...editingMember, subscription_starts_at: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1 text-[#5B403A]">Data de expiração</label>
                      <input
                        type="date"
                        value={editingMember.subscription_expires_at?.slice(0, 10) || ''}
                        onChange={(e) =>
                          setEditingMember({ ...editingMember, subscription_expires_at: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1 text-[#5B403A]">Estado assinatura</label>
                      <select
                        value={editingMember.subscription_status}
                        onChange={(e) =>
                          setEditingMember({ ...editingMember, subscription_status: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      >
                        {ALL_SUB_STATES.map((s) => (
                          <option key={s} value={s}>
                            {SUBSCRIPTION_STATE_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Guardar Alterações do Membro
                  </button>
                </form>
              )}
            </div>
          )}

          {/* 3. PEDIDOS DE ASSINATURA & 4. PAGAMENTOS */}
          {(section === 'requests' || section === 'payments') && (
            <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">
                    {section === 'requests'
                      ? 'PEDIDOS DE ASSINATURA E APROVAÇÕES'
                      : 'REGISTO COMPLETO DE PAGAMENTOS'}
                  </h2>
                  <p className="text-xs text-[#493A3D]/75">
                    Aprova com datas personalizadas, prolonga validade, suspende, recusa ou reembolsa.
                  </p>
                </div>
                {selectedMonth && (
                  <button
                    type="button"
                    onClick={() => setSelectedMonth('')}
                    className="text-xs text-[#D96B91] underline cursor-pointer"
                  >
                    Mostrar todos os meses
                  </button>
                )}
              </div>

              {payments.length === 0 ? (
                <p className="text-xs text-[#493A3D]/70 py-10 text-center">
                  Nenhum pedido ou pagamento encontrado para este filtro.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E8B7C5]/50 text-[#493A3D]/70">
                      <tr>
                        <th className="py-2.5 pr-3">Data</th>
                        <th className="py-2.5 pr-3">Membro</th>
                        <th className="py-2.5 pr-3">Plano</th>
                        <th className="py-2.5 pr-3">Método / Ref.</th>
                        <th className="py-2.5 pr-3 text-right">Valor</th>
                        <th className="py-2.5 pr-3">Comprovativo</th>
                        <th className="py-2.5 pr-3">Estado</th>
                        <th className="py-2.5 text-right">Acções</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8B7C5]/30">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-3 font-mono tabular-nums whitespace-nowrap">
                            {p.created_at.slice(0, 10)}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-[#5B403A]">{p.member_name || p.user_name}</p>
                            <p className="text-[#493A3D]/70">{p.member_email || p.user_email}</p>
                          </td>
                          <td className="py-3 pr-3">{p.plan_name}</td>
                          <td className="py-3 pr-3">
                            <p>{p.payment_method === 'express' ? 'Express' : 'IBAN BAI'}</p>
                            <p className="font-mono text-[#493A3D]/70">{p.reference_code}</p>
                          </td>
                          <td className="py-3 pr-3 text-right font-mono font-semibold tabular-nums">
                            {formatKz(p.amount_aoa)}
                          </td>
                          <td className="py-3 pr-3">
                            {p.proof_url ? (
                              <button
                                type="button"
                                onClick={() => handleViewProtectedProof(p.proof_url)}
                                className="text-[#873B5C] underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" /> Abrir
                              </button>
                            ) : (
                              'Sem anexo'
                            )}
                          </td>
                          <td className="py-3 pr-3 font-semibold text-[#873B5C]">
                            {p.status === 'approved'
                              ? 'Activa'
                              : p.status === 'payment_review'
                              ? 'Em análise'
                              : p.status === 'pending_request'
                              ? 'Pendente'
                              : p.status === 'suspended'
                              ? 'Suspenso'
                              : p.status === 'refunded'
                              ? 'Reembolsado'
                              : 'Recusado'}
                          </td>
                          <td className="py-3 text-right space-x-1 whitespace-nowrap">
                            {p.status !== 'approved' && p.status !== 'refunded' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const now = new Date();
                                  const end = new Date(
                                    now.getTime() + (p.duration_days || 365) * 24 * 60 * 60 * 1000
                                  );
                                  setApproveModal({
                                    id: p.id,
                                    name: p.member_name || p.user_name,
                                    starts_at: now.toISOString().slice(0, 10),
                                    ends_at: end.toISOString().slice(0, 10),
                                    admin_notes: 'Pagamento confirmado',
                                  });
                                }}
                                className="px-2.5 py-1 bg-[#873B5C] text-white rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Aprovar
                              </button>
                            )}
                            {p.status === 'approved' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/payments/${p.id}/extend`, {
                                      method: 'POST',
                                      body: JSON.stringify({ days: 30 }),
                                    });
                                    loadAdminData();
                                    showToast('Assinatura prolongada em +30 dias.');
                                  }}
                                  className="px-2 py-1 border border-[#E8B7C5] text-[#873B5C] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Clock className="w-3 h-3" /> +30d
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await apiFetch(`/api/admin/payments/${p.id}/suspend`, {
                                      method: 'POST',
                                      body: JSON.stringify({ reason: 'Suspenso pela administração' }),
                                    });
                                    loadAdminData();
                                    showToast('Acesso suspenso.');
                                  }}
                                  className="px-2 py-1 border border-[#E8B7C5] text-[#5B403A] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <PauseCircle className="w-3 h-3" /> Suspender
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRefundModal({ id: p.id, name: p.member_name || p.user_name });
                                    setRefundReason('');
                                  }}
                                  className="px-2 py-1 border border-red-200 text-red-700 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Reembolsar
                                </button>
                              </>
                            )}
                            {(p.status === 'pending_request' || p.status === 'payment_review') && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/payments/${p.id}/reject`, {
                                    method: 'POST',
                                    body: JSON.stringify({ reason: 'Comprovativo não validado' }),
                                  });
                                  loadAdminData();
                                  showToast('Pedido recusado.');
                                }}
                                className="px-2.5 py-1 border border-[#E8B7C5] text-[#493A3D] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" /> Recusar
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {approveModal && (
                <div className="p-5 rounded-2xl bg-[#FFF9F4] border border-[#D6B77A] space-y-3">
                  <p className="text-xs font-semibold text-[#873B5C]">
                    Aprovar e Definir Datas de Assinatura para {approveModal.name}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block mb-1">Data de início</label>
                      <input
                        type="date"
                        value={approveModal.starts_at}
                        onChange={(e) => setApproveModal({ ...approveModal, starts_at: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block mb-1">Data de expiração</label>
                      <input
                        type="date"
                        value={approveModal.ends_at}
                        onChange={(e) => setApproveModal({ ...approveModal, ends_at: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      />
                    </div>
                    <div>
                      <label className="block mb-1">Observação</label>
                      <input
                        type="text"
                        value={approveModal.admin_notes}
                        onChange={(e) => setApproveModal({ ...approveModal, admin_notes: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E8B7C5] bg-white"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/payments/${approveModal.id}/approve`, {
                          method: 'POST',
                          body: JSON.stringify({
                            starts_at: approveModal.starts_at,
                            ends_at: approveModal.ends_at,
                            admin_notes: approveModal.admin_notes,
                          }),
                        });
                        setApproveModal(null);
                        await loadAdminData();
                        showToast('Assinatura aprovada e acesso activado!');
                      }}
                      className="px-4 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      Confirmar Aprovação
                    </button>
                    <button
                      type="button"
                      onClick={() => setApproveModal(null)}
                      className="px-4 py-2 border border-[#E8B7C5] text-xs rounded-xl cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {refundModal && (
                <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
                  <p className="text-xs font-semibold text-red-800">
                    Processar Reembolso para {refundModal.name} (revoga imediatamente o acesso)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Motivo do reembolso"
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/payments/${refundModal.id}/refund`, {
                          method: 'POST',
                          body: JSON.stringify({ reason: refundReason || 'Solicitação do membro' }),
                        });
                        setRefundModal(null);
                        loadAdminData();
                        showToast('Reembolso registado.');
                      }}
                      className="px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      Confirmar Reembolso
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefundModal(null)}
                      className="px-4 py-2 border border-[#E8B7C5] text-xs rounded-xl bg-white cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. PLANOS E PREÇOS */}
          {section === 'plans' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const payload = {
                    name: planForm.name,
                    description: planForm.description,
                    duration_days: Number(planForm.duration_days),
                    price_aoa: Number(planForm.price_aoa),
                    features: planForm.featuresText
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    access_conditions: planForm.access_conditions,
                    is_active: planForm.is_active,
                  };
                  if (planForm.id) {
                    await apiFetch(`/api/admin/plans/${planForm.id}`, {
                      method: 'PUT',
                      body: JSON.stringify(payload),
                    });
                    showToast('Plano actualizado.');
                  } else {
                    await apiFetch('/api/admin/plans', {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    showToast('Plano criado.');
                  }
                  setPlanForm({
                    id: 0,
                    name: '',
                    description: '',
                    duration_days: 365,
                    price_aoa: 35000,
                    featuresText: '',
                    access_conditions: '',
                    is_active: true,
                  });
                  loadAdminData();
                  onContentChanged();
                }}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4 h-fit"
              >
                <h2 className="font-display text-xl text-[#873B5C]">
                  {planForm.id ? 'EDITAR PLANO' : 'CRIAR NOVO PLANO'}
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Nome do plano"
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
                />
                <textarea
                  rows={2}
                  placeholder="Descrição"
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs mb-1">Preço (Kz)</label>
                    <input
                      type="number"
                      required
                      value={planForm.price_aoa}
                      onChange={(e) => setPlanForm({ ...planForm, price_aoa: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Duração (dias)</label>
                    <input
                      type="number"
                      required
                      value={planForm.duration_days}
                      onChange={(e) => setPlanForm({ ...planForm, duration_days: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#E8B7C5] tabular-nums"
                    />
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder="Benefícios (1 por linha)"
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={planForm.is_active}
                    onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
                  />
                  <span>Plano activo e visível para pedidos</span>
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {planForm.id ? 'Guardar Alterações' : 'Criar Plano'}
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {plans.map((pl) => (
                  <div
                    key={pl.id}
                    className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[#D96B91] font-semibold">
                        {pl.is_active ? 'Activo' : 'Oculto'} · {pl.duration_days} dias
                      </p>
                      <h3 className="font-display text-lg text-[#5B403A]">{pl.name}</h3>
                      <p className="font-mono text-base font-bold text-[#873B5C] tabular-nums">
                        {formatKz(pl.price_aoa)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPlanForm({
                            id: pl.id,
                            name: pl.name,
                            description: pl.description,
                            duration_days: pl.duration_days,
                            price_aoa: pl.price_aoa,
                            featuresText: (pl.features || []).join('\n'),
                            access_conditions: pl.access_conditions || '',
                            is_active: Boolean(pl.is_active),
                          })
                        }
                        className="px-3 py-1.5 border border-[#E8B7C5] rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `Eliminar ou arquivar o plano "${pl.name}"?`,
                            onConfirm: async () => {
                              await apiFetch(`/api/admin/plans/${pl.id}`, { method: 'DELETE' });
                              loadAdminData();
                              onContentChanged();
                              showToast('Plano removido.');
                            },
                          })
                        }
                        className="p-2 text-red-600 hover:bg-red-50 rounded-xl cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. FORMAÇÕES E CURSOS */}
          {section === 'courses' && curriculum && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h2 className="font-display text-xl text-[#873B5C]">FORMAÇÕES E CURSOS (FASES)</h2>
                {curriculum.phases.map((ph: any, idx: number) => (
                  <div
                    key={ph.id}
                    className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#D96B91]">
                        {ph.code} · {ph.is_published ? 'Publicado' : 'Rascunho'}
                      </p>
                      <p className="text-sm font-semibold text-[#5B403A] truncate">{ph.title}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveOrder('phases', curriculum.phases, idx, -1)}
                        className="p-1.5 rounded-lg border border-[#E8B7C5] bg-white cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrder('phases', curriculum.phases, idx, 1)}
                        className="p-1.5 rounded-lg border border-[#E8B7C5] bg-white cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPhaseForm({
                            id: ph.id,
                            code: ph.code,
                            title: ph.title,
                            subtitle: ph.subtitle || '',
                            description: ph.description || '',
                            cover_image: ph.cover_image || '',
                            is_published: Boolean(ph.is_published),
                          })
                        }
                        className="p-1.5 rounded-lg border border-[#E8B7C5] bg-white cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/phases/${ph.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ ...ph, is_published: !ph.is_published }),
                          });
                          loadAdminData();
                          onContentChanged();
                        }}
                        className="p-1.5 rounded-lg border border-[#E8B7C5] bg-white cursor-pointer"
                      >
                        {ph.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `Eliminar a formação "${ph.title}" e todos os seus módulos?`,
                            onConfirm: async () => {
                              await apiFetch(`/api/admin/phases/${ph.id}`, { method: 'DELETE' });
                              loadAdminData();
                              onContentChanged();
                              showToast('Formação eliminada.');
                            },
                          })
                        }
                        className="p-1.5 rounded-lg border border-[#E8B7C5] bg-white text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (phaseForm.id) {
                    await apiFetch(`/api/admin/phases/${phaseForm.id}`, {
                      method: 'PUT',
                      body: JSON.stringify(phaseForm),
                    });
                    showToast('Formação actualizada.');
                  } else {
                    await apiFetch('/api/admin/phases', { method: 'POST', body: JSON.stringify(phaseForm) });
                    showToast('Formação criada.');
                  }
                  setPhaseForm({
                    id: 0,
                    code: '',
                    title: '',
                    subtitle: '',
                    description: '',
                    cover_image: '/src/assets/images/module_bolos_decoracao_1796656276841.jpg',
                    is_published: true,
                  });
                  loadAdminData();
                  onContentChanged();
                }}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3 h-fit"
              >
                <h3 className="font-display text-lg text-[#873B5C]">
                  {phaseForm.id ? 'EDITAR FORMAÇÃO' : 'NOVA FORMAÇÃO / CURSO'}
                </h3>
                <input
                  type="text"
                  placeholder="Código (ex: FASE 08)"
                  value={phaseForm.code}
                  onChange={(e) => setPhaseForm({ ...phaseForm, code: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  required
                  placeholder="Título da formação *"
                  value={phaseForm.title}
                  onChange={(e) => setPhaseForm({ ...phaseForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  placeholder="Subtítulo"
                  value={phaseForm.subtitle}
                  onChange={(e) => setPhaseForm({ ...phaseForm, subtitle: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <textarea
                  rows={3}
                  placeholder="Descrição"
                  value={phaseForm.description}
                  onChange={(e) => setPhaseForm({ ...phaseForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={phaseForm.is_published}
                    onChange={(e) => setPhaseForm({ ...phaseForm, is_published: e.target.checked })}
                  />
                  <span>Publicado para assinantes</span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {phaseForm.id ? 'Guardar Alterações' : 'Criar Formação'}
                </button>
              </form>
            </div>
          )}

          {/* 8. MÓDULOS */}
          {section === 'modules' && curriculum && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h2 className="font-display text-xl text-[#873B5C]">MÓDULOS DA ACADEMIA</h2>
                {curriculum.modules.map((m: any, idx: number) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#5B403A] truncate">{m.title}</p>
                      <p className="text-[#493A3D]/60">
                        {m.carousel_group} · {m.is_published ? 'Publicado' : 'Oculto'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveOrder('modules', curriculum.modules, idx, -1)}
                        className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrder('modules', curriculum.modules, idx, 1)}
                        className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModuleForm({
                            id: m.id,
                            phase_id: m.phase_id,
                            title: m.title,
                            description: m.description || '',
                            carousel_group: m.carousel_group || 'Aprende a produzir',
                            cover_image: m.cover_image || '',
                            is_published: Boolean(m.is_published),
                          })
                        }
                        className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/modules/${m.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ ...m, is_published: !m.is_published }),
                          });
                          loadAdminData();
                          onContentChanged();
                        }}
                        className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                      >
                        {m.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `Eliminar o módulo "${m.title}"?`,
                            onConfirm: async () => {
                              await apiFetch(`/api/admin/modules/${m.id}`, { method: 'DELETE' });
                              loadAdminData();
                              onContentChanged();
                              showToast('Módulo eliminado.');
                            },
                          })
                        }
                        className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (moduleForm.id) {
                    await apiFetch(`/api/admin/modules/${moduleForm.id}`, {
                      method: 'PUT',
                      body: JSON.stringify(moduleForm),
                    });
                    showToast('Módulo actualizado.');
                  } else {
                    await apiFetch('/api/admin/modules', { method: 'POST', body: JSON.stringify(moduleForm) });
                    showToast('Módulo criado.');
                  }
                  setModuleForm({
                    id: 0,
                    phase_id: curriculum.phases[0]?.id || 0,
                    title: '',
                    description: '',
                    carousel_group: 'Aprende a produzir',
                    cover_image: '/src/assets/images/module_bolos_decoracao_1796656276841.jpg',
                    is_published: true,
                  });
                  loadAdminData();
                  onContentChanged();
                }}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3 h-fit"
              >
                <h3 className="font-display text-lg text-[#873B5C]">
                  {moduleForm.id ? 'EDITAR MÓDULO' : 'CRIAR MÓDULO'}
                </h3>
                <select
                  value={moduleForm.phase_id}
                  onChange={(e) => setModuleForm({ ...moduleForm, phase_id: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  {curriculum.phases.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Título do módulo *"
                  value={moduleForm.title}
                  onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  placeholder="Carrossel (ex: Aprende a produzir)"
                  value={moduleForm.carousel_group}
                  onChange={(e) => setModuleForm({ ...moduleForm, carousel_group: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <textarea
                  rows={2}
                  placeholder="Descrição"
                  value={moduleForm.description}
                  onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {moduleForm.id ? 'Guardar Módulo' : 'Criar Módulo'}
                </button>
              </form>
            </div>
          )}

          {/* 9. AULAS (WITH 3 VIDEO INSERTION MODES) */}
          {section === 'lessons' && curriculum && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    if (lessonForm.id) {
                      await apiFetch(`/api/admin/lessons/${lessonForm.id}`, {
                        method: 'PUT',
                        body: JSON.stringify(lessonForm),
                      });
                      showToast('Aula actualizada com sucesso.');
                    } else {
                      await apiFetch('/api/admin/lessons', {
                        method: 'POST',
                        body: JSON.stringify(lessonForm),
                      });
                      showToast('Aula publicada com sucesso.');
                    }
                    setLessonForm({
                      id: 0,
                      module_id: curriculum.modules[0]?.id || 0,
                      title: '',
                      description: '',
                      explanation: '',
                      demonstration: '',
                      practical_exercise: '',
                      duration_minutes: 15,
                      lesson_type: 'production',
                      video_source: 'none',
                      video_url: '',
                      video_file_url: '',
                      video_mime: '',
                      video_size_bytes: 0,
                      gdrive_embed_verified: false,
                      is_published: true,
                    });
                    setMediaValidation(null);
                    await loadAdminData();
                    onContentChanged();
                  } catch (err: any) {
                    showToast(err.message || 'Erro ao guardar aula.', 'err');
                  }
                }}
                className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">
                    {lessonForm.id ? 'EDITAR AULA E VÍDEO' : 'CRIAR NOVA AULA (3 MODOS DE VÍDEO)'}
                  </h2>
                  {lessonForm.id > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setLessonForm({
                          ...lessonForm,
                          id: 0,
                          title: '',
                          description: '',
                          video_source: 'none',
                          video_url: '',
                          video_file_url: '',
                        })
                      }
                      className="text-xs text-[#D96B91] underline cursor-pointer"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={lessonForm.module_id}
                    onChange={(e) => setLessonForm({ ...lessonForm, module_id: Number(e.target.value) })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  >
                    {curriculum.modules.map((m: any) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={lessonForm.lesson_type}
                    onChange={(e) => setLessonForm({ ...lessonForm, lesson_type: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  >
                    <option value="production">Produção</option>
                    <option value="commercial">Comercial / Vendas</option>
                    <option value="strategy">Estratégia</option>
                    <option value="finance">Finanças</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={lessonForm.duration_minutes}
                    onChange={(e) => setLessonForm({ ...lessonForm, duration_minutes: Number(e.target.value) })}
                    placeholder="Duração (min)"
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                </div>

                <input
                  type="text"
                  required
                  placeholder="Título da aula *"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E8B7C5]"
                />
                <input
                  type="text"
                  placeholder="Resumo curto da aula"
                  value={lessonForm.description}
                  onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />

                {/* 3 VIDEO INSERTION MODES SELECTOR */}
                <div className="p-4 rounded-2xl bg-[#FFF9F4] border border-[#E8B7C5] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#873B5C]">ORIGEM DO VÍDEO DA AULA</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'none', label: 'Guia Interactivo' },
                        { id: 'upload', label: 'A. Upload MP4/WebM' },
                        { id: 'youtube', label: 'B. Link YouTube' },
                        { id: 'gdrive', label: 'C. Google Drive' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setLessonForm({ ...lessonForm, video_source: m.id as any });
                            setMediaValidation(null);
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                            lessonForm.video_source === m.id
                              ? 'bg-[#873B5C] text-white'
                              : 'bg-white border border-[#E8B7C5] text-[#5B403A]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mode A: Video Upload */}
                  {lessonForm.video_source === 'upload' && (
                    <div className="space-y-3">
                      <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-[#D96B91] rounded-xl text-xs font-semibold text-[#873B5C] cursor-pointer hover:bg-white">
                        <Upload className="w-4 h-4" />
                        <span>
                          {lessonForm.video_file_url
                            ? 'Substituir ficheiro de vídeo (MP4 / WebM até 200 MB)'
                            : 'Carregar vídeo MP4 ou WebM (máx. 200 MB)'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleVideoFileUpload(f);
                          }}
                          className="hidden"
                        />
                      </label>
                      {uploadProgress !== null && (
                        <div className="space-y-1">
                          <div className="w-full h-2 bg-[#F6DCE4] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#873B5C] transition-all"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                          <p className="text-[11px] font-mono text-[#873B5C]">A enviar vídeo: {uploadProgress}%</p>
                        </div>
                      )}
                      {lessonForm.video_file_url && (
                        <div className="space-y-2">
                          <video
                            src={lessonForm.video_file_url}
                            controls
                            className="w-full max-h-60 rounded-xl bg-black"
                          />
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#5B403A] font-mono truncate">{lessonForm.video_file_url}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setLessonForm({
                                  ...lessonForm,
                                  video_file_url: '',
                                  video_source: 'none',
                                })
                              }
                              className="text-red-600 underline cursor-pointer"
                            >
                              Remover vídeo
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode B: YouTube Link */}
                  {lessonForm.video_source === 'youtube' && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..."
                          value={lessonForm.video_url}
                          onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                          className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleValidateMediaLink('youtube', lessonForm.video_url)}
                          className="px-4 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          Validar YouTube
                        </button>
                      </div>
                      {mediaValidation && (
                        <p className={`text-xs ${mediaValidation.valid ? 'text-[#873B5C]' : 'text-red-600'}`}>
                          {mediaValidation.message}
                        </p>
                      )}
                      {mediaValidation?.embedUrl && (
                        <div className="aspect-video rounded-xl overflow-hidden bg-black">
                          <iframe src={mediaValidation.embedUrl} title="Preview YouTube" className="w-full h-full border-0" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode C: Google Drive Video Link */}
                  {lessonForm.video_source === 'gdrive' && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          placeholder="https://drive.google.com/file/d/ID_DO_VIDEO/view"
                          value={lessonForm.video_url}
                          onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                          className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#E8B7C5] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleValidateMediaLink('gdrive', lessonForm.video_url)}
                          className="px-4 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                        >
                          Validar Drive
                        </button>
                      </div>
                      {mediaValidation && (
                        <div
                          className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                            mediaValidation.accessible
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{mediaValidation.message}</span>
                        </div>
                      )}
                      {mediaValidation?.embedUrl && (
                        <div className="aspect-video rounded-xl overflow-hidden bg-black">
                          <iframe src={mediaValidation.embedUrl} title="Preview Drive" className="w-full h-full border-0" />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <textarea
                  rows={2}
                  placeholder="Explicação técnica e comercial da aula"
                  value={lessonForm.explanation}
                  onChange={(e) => setLessonForm({ ...lessonForm, explanation: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={lessonForm.is_published}
                      onChange={(e) => setLessonForm({ ...lessonForm, is_published: e.target.checked })}
                    />
                    <span>Publicar aula imediatamente para assinantes</span>
                  </label>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    {lessonForm.id ? 'Guardar Alterações' : 'Publicar Aula'}
                  </button>
                </div>
              </form>

              {/* Lessons list */}
              <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-lg text-[#873B5C]">AULAS REGISTADAS ({curriculum.lessons.length})</h3>
                <div className="divide-y divide-[#E8B7C5]/30 max-h-[420px] overflow-y-auto">
                  {curriculum.lessons.map((l: any) => (
                    <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#5B403A] truncate">{l.title}</p>
                        <p className="text-[#493A3D]/65">
                          Vídeo: <strong>{l.video_source || 'none'}</strong> ·{' '}
                          {l.is_published ? 'Publicada' : 'Rascunho'} · {l.duration_minutes} min
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setLessonForm({
                              id: l.id,
                              module_id: l.module_id,
                              title: l.title,
                              description: l.description || '',
                              explanation: l.explanation || '',
                              demonstration: l.demonstration || '',
                              practical_exercise: l.practical_exercise || '',
                              duration_minutes: l.duration_minutes || 15,
                              lesson_type: l.lesson_type || 'production',
                              video_source: l.video_source || 'none',
                              video_url: l.video_url || '',
                              video_file_url: l.video_file_url || '',
                              video_mime: l.video_mime || '',
                              video_size_bytes: l.video_size_bytes || 0,
                              gdrive_embed_verified: Boolean(l.gdrive_embed_verified),
                              is_published: Boolean(l.is_published),
                            })
                          }
                          className="p-1.5 rounded-lg border border-[#E8B7C5] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              label: `Eliminar a aula "${l.title}"?`,
                              onConfirm: async () => {
                                await apiFetch(`/api/admin/lessons/${l.id}`, { method: 'DELETE' });
                                loadAdminData();
                                onContentChanged();
                                showToast('Aula eliminada.');
                              },
                            })
                          }
                          className="p-1.5 rounded-lg border border-[#E8B7C5] text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 10. MATERIAIS ADICIONAIS (DEDICATED GOOGLE DRIVE CRUD) */}
          {section === 'materials' && curriculum && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const payload = {
                      ...materialForm,
                      phase_id: materialForm.phase_id ? Number(materialForm.phase_id) : null,
                      module_id: materialForm.module_id ? Number(materialForm.module_id) : null,
                      lesson_id: materialForm.lesson_id ? Number(materialForm.lesson_id) : null,
                    };
                    if (materialForm.id) {
                      await apiFetch(`/api/admin/materials/${materialForm.id}`, {
                        method: 'PUT',
                        body: JSON.stringify(payload),
                      });
                      showToast('Material adicional actualizado.');
                    } else {
                      await apiFetch('/api/admin/materials', {
                        method: 'POST',
                        body: JSON.stringify(payload),
                      });
                      showToast('Material adicional publicado.');
                    }
                    setMaterialForm({
                      id: 0,
                      title: '',
                      description: '',
                      category: 'PDFs',
                      phase_id: '',
                      module_id: '',
                      lesson_id: '',
                      gdrive_url: '',
                      cover_image: '',
                      is_published: true,
                    });
                    setMaterialValidation(null);
                    await loadAdminData();
                  } catch (err: any) {
                    showToast(err.message || 'Erro ao guardar material.', 'err');
                  }
                }}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3 h-fit"
              >
                <h2 className="font-display text-xl text-[#873B5C]">
                  {materialForm.id ? 'EDITAR MATERIAL ADICIONAL' : 'ADICIONAR MATERIAL (GOOGLE DRIVE)'}
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Nome do material *"
                  value={materialForm.title}
                  onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <textarea
                  rows={2}
                  placeholder="Descrição / objectivo do material"
                  value={materialForm.description}
                  onChange={(e) => setMaterialForm({ ...materialForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <select
                  value={materialForm.category}
                  onChange={(e) => setMaterialForm({ ...materialForm, category: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  {MATERIAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={materialForm.phase_id}
                  onChange={(e) => setMaterialForm({ ...materialForm, phase_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  <option value="">Associar a Formação/Fase (opcional)</option>
                  {curriculum.phases.map((p: any) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.code} — {p.title}
                    </option>
                  ))}
                </select>
                <select
                  value={materialForm.module_id}
                  onChange={(e) => setMaterialForm({ ...materialForm, module_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  <option value="">Associar a Módulo (opcional)</option>
                  {curriculum.modules.map((m: any) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.title}
                    </option>
                  ))}
                </select>
                <select
                  value={materialForm.lesson_id}
                  onChange={(e) => setMaterialForm({ ...materialForm, lesson_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  <option value="">Associar a Aula específica (opcional)</option>
                  {curriculum.lessons.map((l: any) => (
                    <option key={l.id} value={String(l.id)}>
                      {l.title}
                    </option>
                  ))}
                </select>

                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      required
                      placeholder="Link do Google Drive (ficheiro ou pasta) *"
                      value={materialForm.gdrive_url}
                      onChange={(e) => setMaterialForm({ ...materialForm, gdrive_url: e.target.value })}
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                    />
                    <button
                      type="button"
                      onClick={() => handleValidateMediaLink('gdrive', materialForm.gdrive_url, true)}
                      className="px-3 py-2 bg-[#5B403A] text-white text-xs font-semibold rounded-xl cursor-pointer"
                    >
                      Testar
                    </button>
                  </div>
                  {materialValidation && (
                    <p className={`text-[11px] ${materialValidation.valid ? 'text-[#873B5C]' : 'text-red-600'}`}>
                      {materialValidation.message}
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={materialForm.is_published}
                    onChange={(e) => setMaterialForm({ ...materialForm, is_published: e.target.checked })}
                  />
                  <span>Visível para membros autorizados</span>
                </label>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {materialForm.id ? 'Guardar Material' : 'Publicar Material Adicional'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-xl text-[#873B5C]">
                  BIBLIOTECA DE MATERIAIS ADICIONAIS ({curriculum.materials?.length || 0})
                </h3>
                {curriculum.materials?.length === 0 ? (
                  <p className="text-xs text-[#493A3D]/70 py-8 text-center">
                    Ainda não há materiais adicionados. Usa o formulário ao lado para publicar PDFs, e-books ou tabelas no Google Drive.
                  </p>
                ) : (
                  curriculum.materials.map((mat: any, idx: number) => (
                    <div
                      key={mat.id}
                      className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/70 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[11px] font-semibold text-[#D96B91]">
                          {mat.category} · {mat.is_published ? 'Publicado' : 'Oculto'}
                        </p>
                        <p className="font-semibold text-[#5B403A] truncate">{mat.title}</p>
                        <a
                          href={mat.gdrive_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-[#873B5C] underline inline-flex items-center gap-1"
                        >
                          <span>Abrir ligação Drive</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveOrder('materials', curriculum.materials, idx, -1)}
                          className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveOrder('materials', curriculum.materials, idx, 1)}
                          className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMaterialForm({
                              id: mat.id,
                              title: mat.title,
                              description: mat.description || '',
                              category: mat.category || 'PDFs',
                              phase_id: mat.phase_id ? String(mat.phase_id) : '',
                              module_id: mat.module_id ? String(mat.module_id) : '',
                              lesson_id: mat.lesson_id ? String(mat.lesson_id) : '',
                              gdrive_url: mat.gdrive_url,
                              cover_image: mat.cover_image || '',
                              is_published: Boolean(mat.is_published),
                            })
                          }
                          className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/materials/${mat.id}`, {
                              method: 'PUT',
                              body: JSON.stringify({ ...mat, is_published: !mat.is_published }),
                            });
                            loadAdminData();
                          }}
                          className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] cursor-pointer"
                        >
                          {mat.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              label: `Eliminar o material "${mat.title}"?`,
                              onConfirm: async () => {
                                await apiFetch(`/api/admin/materials/${mat.id}`, { method: 'DELETE' });
                                loadAdminData();
                                showToast('Material removido.');
                              },
                            })
                          }
                          className="p-1.5 rounded-lg bg-white border border-[#E8B7C5] text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 11. LIVRO DE RECEITAS */}
          {section === 'recipes' && curriculum && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/recipes', {
                    method: 'POST',
                    body: JSON.stringify({
                      ...recipeForm,
                      ingredients: recipeForm.ingredientsText.split('\n').filter(Boolean),
                      steps: recipeForm.stepsText.split('\n').filter(Boolean),
                    }),
                  });
                  setRecipeForm({
                    title: '',
                    category: 'Bolos e Pastelaria',
                    description: '',
                    prep_time: '45 min',
                    yield_qty: '12 unidades',
                    ingredientsText: '',
                    stepsText: '',
                    tips: '',
                    conservation: '',
                    presentation: '',
                    commercial_suggestion: '',
                    suggested_price_aoa: 5000,
                  });
                  loadAdminData();
                  showToast('Receita adicionada ao Livro Digital.');
                }}
                className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4"
              >
                <h2 className="font-display text-xl text-[#873B5C]">ADICIONAR RECEITA AO LIVRO DIGITAL</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Nome da receita *"
                    value={recipeForm.title}
                    onChange={(e) => setRecipeForm({ ...recipeForm, title: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                  <input
                    type="text"
                    placeholder="Categoria"
                    value={recipeForm.category}
                    onChange={(e) => setRecipeForm({ ...recipeForm, category: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                  <input
                    type="text"
                    placeholder="Rendimento (ex: 12 unidades)"
                    value={recipeForm.yield_qty}
                    onChange={(e) => setRecipeForm({ ...recipeForm, yield_qty: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={3}
                    placeholder="Ingredientes (1 por linha)"
                    value={recipeForm.ingredientsText}
                    onChange={(e) => setRecipeForm({ ...recipeForm, ingredientsText: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                  <textarea
                    rows={3}
                    placeholder="Passo a passo (1 por linha)"
                    value={recipeForm.stepsText}
                    onChange={(e) => setRecipeForm({ ...recipeForm, stepsText: e.target.value })}
                    className="px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Adicionar Receita
                </button>
              </form>

              <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-lg text-[#873B5C]">RECEITAS PUBLICADAS ({curriculum.recipes.length})</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {curriculum.recipes.map((r: any) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/70 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#5B403A] truncate">{r.title}</p>
                        <p className="text-[#D96B91]">{r.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            label: `Eliminar a receita "${r.title}"?`,
                            onConfirm: async () => {
                              await apiFetch(`/api/admin/recipes/${r.id}`, { method: 'DELETE' });
                              loadAdminData();
                              showToast('Receita eliminada.');
                            },
                          })
                        }
                        className="p-1.5 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 12. GESTÃO DE CONTEÚDOS (INCLUINDO UPLOAD DA FONTE SWIS721 BLKCN BT) */}
          {section === 'content' && (
            <div className="space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl text-[#873B5C]">TIPOGRAFIA OFICIAL: SWIS721 BLKCN BT</h2>
                <p className="text-xs text-[#493A3D]/80 leading-relaxed">
                  Todos os títulos, cabeçalhos e nomes de módulos estão configurados para utilizar a fonte{' '}
                  <strong>SWIS721 BLKCN BT</strong>. Caso o dispositivo não possua a fonte instalada localmente,
                  carrega aqui o ficheiro oficial (.ttf, .woff2, .woff ou .otf) para distribuição automática.
                </p>
                <label className="inline-flex items-center gap-2 px-5 py-3 border-2 border-dashed border-[#D96B91] rounded-xl text-xs font-semibold text-[#873B5C] cursor-pointer hover:bg-[#FFF9F4]">
                  <Upload className="w-4 h-4" />
                  <span>
                    {fontUploading
                      ? 'A carregar fonte...'
                      : settings.custom_font_url
                      ? `Fonte carregada (${settings.custom_font_url}) — Substituir`
                      : 'Carregar Ficheiro SWIS721 BLKCN BT (.ttf / .woff2 / .otf)'}
                  </span>
                  <input
                    type="file"
                    accept=".ttf,.woff2,.woff,.otf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFontUpload(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
                  onContentChanged();
                  showToast('Conteúdos da marca guardados.');
                }}
                className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4"
              >
                <h3 className="font-display text-xl text-[#873B5C]">IDENTIDADE DA MARCA E FORMADORA</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block mb-1 font-semibold">Nome da Academia</label>
                    <input
                      type="text"
                      value={settings.academy_name || ''}
                      onChange={(e) => setSettings({ ...settings, academy_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5]"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-semibold">Nome da Formadora</label>
                    <input
                      type="text"
                      value={settings.instructor_name || ''}
                      onChange={(e) => setSettings({ ...settings, instructor_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Guardar Conteúdos
                </button>
              </form>
            </div>
          )}

          {/* 13. CERTIFICADOS */}
          {section === 'certificates' && curriculum && (
            <div className="space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl text-[#873B5C]">EMISSÃO E GESTÃO DE CERTIFICADOS</h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={certUserId}
                    onChange={(e) => setCertUserId(e.target.value)}
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                  >
                    <option value="">Seleccionar membro para emissão manual...</option>
                    {students.map((st) => (
                      <option key={st.id} value={String(st.id)}>
                        {st.name} ({st.email}) — {st.progress_percent}%
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!certUserId) return;
                      try {
                        await apiFetch('/api/admin/certificates', {
                          method: 'POST',
                          body: JSON.stringify({ user_id: Number(certUserId) }),
                        });
                        setCertUserId('');
                        loadAdminData();
                        showToast('Certificado emitido.');
                      } catch (err: any) {
                        showToast(err.message || 'Erro ao emitir certificado.', 'err');
                      }
                    }}
                    className="px-5 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Emitir Certificado
                  </button>
                </div>

                <div className="divide-y divide-[#E8B7C5]/30">
                  {curriculum.certificates?.length === 0 ? (
                    <p className="text-xs text-[#493A3D]/70 py-6 text-center">Nenhum certificado emitido.</p>
                  ) : (
                    curriculum.certificates.map((c: any) => (
                      <div key={c.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold text-[#5B403A]">{c.student_name}</p>
                          <p className="font-mono text-[#D96B91]">
                            {c.certificate_code} · Emitido em {c.issued_at.slice(0, 10)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              label: `Revogar o certificado ${c.certificate_code} de ${c.student_name}?`,
                              onConfirm: async () => {
                                await apiFetch(`/api/admin/certificates/${c.id}`, { method: 'DELETE' });
                                loadAdminData();
                                showToast('Certificado revogado.');
                              },
                            })
                          }
                          className="px-3 py-1 border border-red-200 text-red-700 rounded-lg cursor-pointer"
                        >
                          Revogar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 14. NOTIFICAÇÕES */}
          {section === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/api/admin/notifications', {
                    method: 'POST',
                    body: JSON.stringify(notifForm),
                  });
                  setNotifForm({ user_id: 'all', title: '', message: '' });
                  loadAdminData();
                  showToast('Notificação enviada.');
                }}
                className="lg:col-span-5 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3 h-fit"
              >
                <h2 className="font-display text-xl text-[#873B5C]">ENVIAR COMUNICADO</h2>
                <select
                  value={notifForm.user_id}
                  onChange={(e) => setNotifForm({ ...notifForm, user_id: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                >
                  <option value="all">Todos os membros registados</option>
                  {students.map((st) => (
                    <option key={st.id} value={String(st.id)}>
                      {st.name} ({st.email})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Título da notificação *"
                  value={notifForm.title}
                  onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Mensagem *"
                  value={notifForm.message}
                  onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#E8B7C5]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Enviar Notificação
                </button>
              </form>

              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-3">
                <h3 className="font-display text-xl text-[#873B5C]">NOTIFICAÇÕES E CÓDIGOS DE RECUPERAÇÃO</h3>
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-3.5 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]/60 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-[#D96B91] font-semibold">
                        <span>{n.user_name} ({n.user_email})</span>
                        <span className="font-mono">{n.created_at.slice(0, 16)}</span>
                      </div>
                      <p className="font-semibold text-[#5B403A] mt-0.5">{n.title}</p>
                      <p className="text-[#493A3D]/85 mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 15. RELATÓRIOS */}
          {section === 'reports' && overview && (
            <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">RELATÓRIOS FINANCEIROS E ACADÉMICOS</h2>
                  <p className="text-xs text-[#493A3D]/75">
                    Desempenho global de receitas, assinaturas activas e conclusão da formação.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2 bg-[#873B5C] text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Exportar CSV Financeiro
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]">
                  <p className="text-[#493A3D]/70">Pagamentos Aprovados</p>
                  <p className="font-mono text-lg font-bold text-[#873B5C] mt-1">
                    {overview.approved_payments_count} ({formatKz(overview.net_revenue_aoa)})
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]">
                  <p className="text-[#493A3D]/70">Pedidos em Análise / Pendentes</p>
                  <p className="font-mono text-lg font-bold text-[#873B5C] mt-1">
                    {overview.pending_payments} ({formatKz(overview.pending_revenue_aoa)})
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FFF9F4] border border-[#E8B7C5]">
                  <p className="text-[#493A3D]/70">Taxa de Certificação</p>
                  <p className="font-mono text-lg font-bold text-[#873B5C] mt-1">
                    {overview.certificates_count} certificados / {overview.students_count} membros
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 16. CONFIGURAÇÕES */}
          {section === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
                onContentChanged();
                showToast('Configurações de pagamento e plataforma guardadas.');
              }}
              className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">CONFIGURAÇÕES DE PAGAMENTO E CERTIFICAÇÃO</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block mb-1 font-semibold">Número Express</label>
                  <input
                    type="text"
                    value={settings.payment_express_number || ''}
                    onChange={(e) => setSettings({ ...settings, payment_express_number: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5] font-mono"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold">IBAN BAI</label>
                  <input
                    type="text"
                    value={settings.payment_iban_bai || ''}
                    onChange={(e) => setSettings({ ...settings, payment_iban_bai: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5] font-mono"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold">Titular da Conta</label>
                  <input
                    type="text"
                    value={settings.payment_account_holder || ''}
                    onChange={(e) => setSettings({ ...settings, payment_account_holder: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5]"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold">Progresso Mínimo para Certificado (%)</label>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={settings.certificate_min_percent || '80'}
                    onChange={(e) => setSettings({ ...settings, certificate_min_percent: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E8B7C5] font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 bg-gradient-to-r from-[#873B5C] to-[#D96B91] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Guardar Configurações
              </button>
            </form>
          )}

          {/* 17. SEGURANÇA E HISTÓRICO DE ACTIVIDADES */}
          {section === 'security' && (
            <div className="bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-[clamp(1rem,3vw,1.3rem)] text-[#873B5C]">HISTÓRICO DE AUDITORIA E SEGURANÇA</h2>
              <p className="text-xs text-[#493A3D]/75">
                Todas as aprovações, alterações de membros, suspensões, exportações CSV e modificações de conteúdos ficam registadas aqui.
              </p>
              <div className="divide-y divide-[#E8B7C5]/30 max-h-[520px] overflow-y-auto text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#873B5C]">{log.action}</span>{' '}
                      <span className="text-[#493A3D]/70">
                        · {log.target_type} #{log.target_id} · por {log.actor_name || 'Sistema'} ({log.actor_email || '—'})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#493A3D]/60 shrink-0">{log.created_at}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Delete Actions */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3D1B2B]/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-[#FFFFFF] border border-[#E8B7C5] rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl text-[#873B5C]">CONFIRMAR ELIMINAÇÃO</h3>
            <p className="text-xs text-[#493A3D]/85 leading-relaxed">{confirmDelete.label}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 border border-[#E8B7C5] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await confirmDelete.onConfirm();
                  setConfirmDelete(null);
                }}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Sim, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
