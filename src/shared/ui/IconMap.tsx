import type { LucideIcon } from 'lucide-react';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  Folder,
  Globe,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquare,
  Music,
  Newspaper,
  Play,
  Server,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Terminal,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';

/**
 * مجموعه محدود و بهینه‌شده آیکون‌ها برای حفظ Tree-Shaking و سرعت زیر ۱۰۰ میلی‌ثانیه
 */
export const ICON_MAP: Record<string, LucideIcon> = {
  LayoutGrid,
  Code2,
  Terminal,
  Globe,
  Briefcase,
  TrendingUp,
  Wallet,
  Sparkles,
  Server,
  Database,
  Cloud,
  Bookmark,
  Folder,
  Wrench,
  Shield,
  Mail,
  MessageSquare,
  Play,
  Music,
  BookOpen,
  Cpu,
  Layers,
  Compass,
  Star,
  Heart,
  Zap,
  Home,
  ShoppingBag,
  Newspaper,
  Settings,
};

export const AVAILABLE_ICON_NAMES = Object.keys(ICON_MAP);

export function getLucideIcon(name: string): LucideIcon {
  return ICON_MAP[name] ?? Globe;
}
