export type SubscriptionState =
  | 'none'
  | 'pending_request'
  | 'payment_review'
  | 'active'
  | 'expired'
  | 'suspended'
  | 'rejected';

export const SUBSCRIPTION_STATE_LABELS: Record<SubscriptionState, string> = {
  none: 'Sem assinatura',
  pending_request: 'Pedido de assinatura pendente',
  payment_review: 'Pagamento em análise',
  active: 'Assinatura activa',
  expired: 'Assinatura expirada',
  suspended: 'Acesso suspenso',
  rejected: 'Acesso recusado',
};

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'student' | 'admin';
  status: 'active' | 'suspended';
  subscription_status: SubscriptionState;
  subscription_plan_id: number | null;
  subscription_starts_at?: string | null;
  subscription_expires_at: string | null;
  must_change_password?: number;
}

export interface UserProfile {
  user_id: number;
  business_name: string;
  bio: string;
  city: string;
  instagram: string;
  whatsapp: string;
  avatar_url: string;
}

export interface SubscriptionPlan {
  id: number;
  name: string;
  description: string;
  duration_days: number;
  price_aoa: number;
  features: string[];
  access_conditions?: string;
  is_active: number;
  sort_order: number;
}

export interface LessonSummary {
  id: number;
  module_id: number;
  title: string;
  description: string;
  duration_minutes: number;
  lesson_type: 'production' | 'commercial' | 'strategy' | 'finance';
  sort_order: number;
  completed?: boolean;
  is_favorite?: boolean;
}

export interface ModuleItem {
  id: number;
  phase_id: number;
  slug: string;
  title: string;
  description: string;
  cover_image: string;
  carousel_group: string;
  sort_order: number;
  is_published: number;
  lesson_count: number;
  completed_count: number;
  progress_percent: number;
  lessons: LessonSummary[];
}

export interface PhaseItem {
  id: number;
  slug: string;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  cover_image?: string;
  sort_order: number;
  is_published: number;
  modules: ModuleItem[];
  lesson_count: number;
  completed_count: number;
  progress_percent: number;
}

export interface AdditionalMaterial {
  id: number;
  title: string;
  description: string;
  category: string;
  phase_id: number | null;
  module_id: number | null;
  lesson_id: number | null;
  phase_code?: string;
  phase_title?: string;
  module_title?: string;
  lesson_title?: string;
  gdrive_url: string;
  cover_image: string;
  is_published: number;
  sort_order: number;
}

export interface LessonDetail extends LessonSummary {
  module_title: string;
  phase_id: number;
  phase_code: string;
  phase_title: string;
  explanation: string;
  demonstration: string;
  practical_exercise: string;
  video_url: string;
  video_source: 'none' | 'upload' | 'youtube' | 'gdrive';
  video_file_url: string;
  gdrive_embed_verified: number;
  objectives: string[];
  steps: string[];
  materials: string[];
  examples: Array<{ label: string; content: string }>;
  resources: Array<{ id: number; title: string; file_type: string; file_url: string }>;
  additional_materials: AdditionalMaterial[];
  module_lessons?: Array<{
    id: number;
    title: string;
    duration_minutes: number;
    sort_order: number;
    completed: boolean;
  }>;
  prev_lesson: {
    id: number;
    title: string;
    module_id: number;
    module_title: string;
    phase_code: string;
  } | null;
  next_lesson: {
    id: number;
    title: string;
    module_id: number;
    module_title: string;
    phase_code: string;
  } | null;
}

export interface RecipeItem {
  id: number;
  module_id: number | null;
  title: string;
  category: string;
  description: string;
  cover_image: string;
  prep_time: string;
  yield_qty: string;
  ingredients: string[];
  steps: string[];
  tips: string;
  conservation: string;
  presentation: string;
  commercial_suggestion: string;
  suggested_price_aoa: number;
  is_favorite?: boolean;
}

export type AppView =
  | 'home'
  | 'curriculum'
  | 'materials'
  | 'lesson'
  | 'business'
  | 'recipes'
  | 'progress'
  | 'profile'
  | 'checkout'
  | 'admin';

export function formatKz(value: number): string {
  return `${Math.round(value).toLocaleString('pt-PT')} Kz`;
}
