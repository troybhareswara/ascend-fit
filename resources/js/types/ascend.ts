export interface AuthUser {
    id: number;
    name: string;
    email: string;
    avatar: string | null;
    google_connected: boolean;
    onboarded: boolean;
    is_admin?: boolean;
}

export interface UserProfile {
    sex: 'male' | 'female';
    age: number;
    height_cm: number;
    starting_weight_kg?: number | null;
    current_weight_kg: number;
    target_weight_kg: number | null;
    body_fat_pct: number | null;
    activity_level: 'sedentary' | 'light' | 'moderate' | 'very_active';
    weekly_gym_days: number;
    gym_days: number[] | null;
    gym_schedule?: Record<string, number | 'quick' | null> | null;
    goal_mode: 'cut' | 'bulk' | 'recomp' | 'maintain';
    weekly_rate_kg: number;
    bmr: number;
    tdee: number;
    target_calories: number;
    target_protein_g: number;
    target_carbs_g: number;
    target_fat_g: number;
    target_water_ml: number;
    muscle_volume_targets: Record<string, number> | null;
}

export interface UserIntegrations {
    gemini_connected: boolean;
    gemini_key_masked: string | null;
    gemini_vision_model: string | null;
    gemini_chat_model: string | null;
    gemini_available_models: { id: string; display_name: string }[];
    gemini_tokens_month: number;
}

export interface AiContext {
    goal: string;
    weight_kg: number | null;
    target_weight_kg: number | null;
    kcal_left: number;
    protein_left_g: number;
    lowest_muscle: string;
    recent_workouts: string[];
}

export interface SharedProps {
    [key: string]: unknown;
    auth: { user: AuthUser | null };
    profile: UserProfile | null;
    integrations: UserIntegrations | null;
    aiContext: AiContext | null;
    appMeta: {
        name: string;
        domain: string;
        isLocal: boolean;
        googleConfigured: boolean;
    };
    flash: {
        success: string | null;
        error: string | null;
    };
}
