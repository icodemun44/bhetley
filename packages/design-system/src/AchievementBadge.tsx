import {
  Award,
  BadgeCheck,
  BookOpen,
  Calendar,
  Camera,
  Clock,
  Coffee,
  Compass,
  Crown,
  Feather,
  Flame,
  Gem,
  Gift,
  Globe,
  Heart,
  type LucideIcon,
  Leaf,
  MapPin,
  MessageCircle,
  Moon,
  Mountain,
  Music,
  Palette,
  Phone,
  Rocket,
  Shield,
  ShieldCheck,
  Snowflake,
  Sparkle,
  Sparkles,
  Star,
  Sun,
  Target,
  ThumbsUp,
  Trophy,
  Umbrella,
  UserCheck,
  Users,
  Video,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { cn } from "./lib/cn.js";

const BADGE_ICON_COMPONENTS: Record<string, LucideIcon> = {
  trophy: Trophy,
  flame: Flame,
  star: Star,
  crown: Crown,
  shield: Shield,
  "shield-check": ShieldCheck,
  sparkle: Sparkle,
  sparkles: Sparkles,
  award: Award,
  zap: Zap,
  target: Target,
  rocket: Rocket,
  gem: Gem,
  heart: Heart,
  "thumbs-up": ThumbsUp,
  "badge-check": BadgeCheck,
  sun: Sun,
  moon: Moon,
  mountain: Mountain,
  compass: Compass,
  "map-pin": MapPin,
  gift: Gift,
  "check-circle-2": CheckCircle2,
  users: Users,
  "user-check": UserCheck,
  "message-circle": MessageCircle,
  video: Video,
  phone: Phone,
  globe: Globe,
  calendar: Calendar,
  clock: Clock,
  "book-open": BookOpen,
  palette: Palette,
  music: Music,
  camera: Camera,
  coffee: Coffee,
  umbrella: Umbrella,
  snowflake: Snowflake,
  leaf: Leaf,
  feather: Feather,
};

const SHAPE_CLIP_PATH: Record<string, string> = {
  HEXAGON: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  STAR: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
  SHIELD: "polygon(50% 0%, 100% 20%, 100% 60%, 50% 100%, 0% 60%, 0% 20%)",
};

const SIZE_PX: Record<"sm" | "lg", { container: number; icon: number }> = {
  sm: { container: 32, icon: 16 },
  lg: { container: 56, icon: 26 },
};

export interface AchievementBadgeProps {
  shape?: string | null;
  backgroundColor?: string | null;
  borderColor?: string | null;
  iconName?: string | null;
  imageUrl?: string | null;
  label: string;
  size?: "sm" | "lg";
  className?: string;
}

export function AchievementBadge({
  shape,
  backgroundColor,
  borderColor,
  iconName,
  imageUrl,
  label,
  size = "sm",
  className,
}: AchievementBadgeProps) {
  const isDesigned = Boolean(imageUrl) || Boolean(shape);

  if (!isDesigned) {
    return <>{label}</>;
  }

  const { container, icon } = SIZE_PX[size];

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={label}
        width={container}
        height={container}
        className={cn("inline-block shrink-0 object-contain", className)}
        style={{ width: container, height: container }}
      />
    );
  }

  const Icon = iconName ? BADGE_ICON_COMPONENTS[iconName] : undefined;
  const clipPath = shape ? SHAPE_CLIP_PATH[shape] : undefined;

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("inline-flex shrink-0 items-center justify-center", className)}
      style={{
        width: container,
        height: container,
        backgroundColor: backgroundColor ?? "var(--muted)",
        border: borderColor ? `2px solid ${borderColor}` : undefined,
        borderRadius: shape === "CIRCLE" ? "50%" : shape === "ROUNDED_SQUARE" ? "20%" : undefined,
        clipPath,
      }}
    >
      {Icon ? (
        <Icon size={icon} strokeWidth={2} color="white" aria-hidden="true" />
      ) : (
        <span className="text-[10px] font-bold text-white">{label.slice(0, 1)}</span>
      )}
    </span>
  );
}
