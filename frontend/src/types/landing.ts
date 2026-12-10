export type LandingSectionType =
  | "about"
  | "schedule"
  | "speakers"
  | "sponsors"
  | "venue"
  | "faqs"
  | "contact";

export type LandingTemplateId = "classic" | "spotlight" | "editorial";
export type FontFamilyOption = "inter" | "serif" | "mono" | "poppins";
export type AppearanceOption = "light" | "soft" | "dark";

export interface ThemeConfig {
  primary_color: string;
  accent_color: string;
  background_color: string;
  font_family: FontFamilyOption;
  appearance: AppearanceOption;
  hero_banner_url?: string | null;
}

export interface ScheduleItem {
  time: string;
  title: string;
  description: string;
}

export interface SpeakerItem {
  name: string;
  role: string;
  bio: string;
  image_url?: string | null;
}

export interface SponsorItem {
  name: string;
  tier: string;
  logo_url?: string | null;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface LandingSection {
  id: string;
  type: LandingSectionType;
  title: string;
  enabled: boolean;
  content: Record<string, unknown>;
}

export interface LandingPageConfig {
  id?: number;
  event_id?: number;
  template_id: LandingTemplateId | string;
  headline: string;
  subheadline: string | null;
  highlights: string[];
  theme_config: ThemeConfig;
  sections: LandingSection[];
  updated_at?: string;
}
