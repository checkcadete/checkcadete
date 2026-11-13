"use client";

import React from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Award,
  Ban,
  BarChart,
  BarChart2,
  BarChart3,
  Bell,
  Book,
  BookOpen,
  BookX,
  Brain,
  BrainCircuit,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Camera,
  CameraOff,
  Check,
  CheckCircle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Coffee,
  Copy,
  Crosshair,
  Database,
  Disc,
  Download,
  Edit,
  Eye,
  FileCode,
  FileDown,
  FileSpreadsheet,
  FileText,
  FileUp,
  Filter,
  Flag,
  Flame,
  FlaskConical,
  Flashlight,
  FlashlightOff,
  Gamepad,
  Gamepad2,
  Gauge,
  Gavel,
  Globe,
  GraduationCap,
  Handshake,
  Hash,
  HelpCircle,
  History,
  Home,
  ImageOff,
  Inbox,
  Info,
  Key,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Link2,
  List,
  Loader,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Menu,
  MessageSquare,
  Monitor,
  Mic,
  MicOff,
  Minus,
  Moon,
  Pause,
  Pencil,
  PieChart,
  Play,
  Plus,
  Power,
  PowerOff,
  Printer,
  QrCode,
  Quote,
  RefreshCw,
  RotateCcw,
  Save,
  Scan,
  ScanLine,
  Search,
  SearchX,
  Settings,
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Table,
  Tag,
  Tags,
  Trash2,
  TrendingDown,
  TrendingUp,
  Unlock,
  Upload,
  User,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  Utensils,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
  CodeXml,
  ExternalLink,
  Heart,
  Terminal,
  type LucideProps,
} from "lucide-react";

/**
 * Registo explícito dos ícones usados no projecto.
 *
 * Antes isto era `import * as LucideIcons from "lucide-react"` com procura
 * dinâmica por `[name]`. Custava caro em dois sítios: o `optimizePackageImports`
 * do Next — que já traz o `lucide-react` na lista por omissão — não consegue
 * reescrever um import de namespace, e o acesso dinâmico impede qualquer
 * tree-shaking. Resultado: os ~2000 módulos de ícone entravam no grafo de
 * todas as páginas, o dev demorava minutos a compilar e o bundle inicial
 * levava mais de 1 MB só de ícones não usados.
 *
 * Com imports nomeados o Next reescreve cada um para o seu módulo próprio e
 * só entra o que está aqui listado. Ao acrescentar um `<Icon name="..." />`
 * novo, é preciso acrescentar o nome também aqui — em desenvolvimento, um
 * nome que falte avisa na consola em vez de trocar o ícone em silêncio.
 */
const ICONS = {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Award,
  Ban,
  BarChart,
  BarChart2,
  BarChart3,
  Bell,
  Book,
  BookOpen,
  BookX,
  Brain,
  BrainCircuit,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  Camera,
  CameraOff,
  Check,
  CheckCircle,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  Coffee,
  Copy,
  Crosshair,
  Database,
  Disc,
  Download,
  Edit,
  Eye,
  FileCode,
  FileDown,
  FileSpreadsheet,
  FileText,
  FileUp,
  Filter,
  Flag,
  Flame,
  FlaskConical,
  Flashlight,
  FlashlightOff,
  Gamepad,
  Gamepad2,
  Gauge,
  Gavel,
  Globe,
  GraduationCap,
  Handshake,
  Hash,
  HelpCircle,
  History,
  Home,
  ImageOff,
  Inbox,
  Info,
  Key,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  Link2,
  List,
  Loader,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Map: MapIcon,
  MapPin,
  Maximize2,
  Menu,
  MessageSquare,
  Monitor,
  Mic,
  MicOff,
  Minus,
  Moon,
  Pause,
  Pencil,
  PieChart,
  Play,
  Plus,
  Power,
  PowerOff,
  Printer,
  QrCode,
  Quote,
  RefreshCw,
  RotateCcw,
  Save,
  Scan,
  ScanLine,
  Search,
  SearchX,
  Settings,
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Table,
  Tag,
  Tags,
  Trash2,
  TrendingDown,
  TrendingUp,
  Unlock,
  Upload,
  User,
  UserCheck,
  UserMinus,
  UserX,
  Users,
  Utensils,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
  XCircle,
  CodeXml,
  ExternalLink,
  Heart,
  Terminal,
} as const;

export type IconName = keyof typeof ICONS;

export type IconSize = "xs" | "sm" | "md" | "lg" | "xl";

export const ICON_SIZES: Record<IconSize, number> = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  name: string;
  size?: IconSize | number;
  strokeWidth?: number;
  className?: string;
  ariaLabel?: string;
}

// Um aviso por nome em falta, para não inundar a consola num ecrã que repita
// o mesmo ícone em cada linha de uma tabela.
const jaAvisados = new Set<string>();

function resolverIcone(name: string): React.ComponentType<LucideProps> {
  const icone = (ICONS as Record<string, React.ComponentType<LucideProps>>)[name];
  if (icone) return icone;

  if (process.env.NODE_ENV !== "production" && !jaAvisados.has(name)) {
    jaAvisados.add(name);
    console.warn(
      `[Icon] "${name}" não está no registo de ícones (src/components/ui/Icon.tsx). ` +
        `A mostrar HelpCircle. Acrescenta o nome ao import e a ICONS.`,
    );
  }
  return HelpCircle;
}

/**
 * ISSUE-011: Sistema de Icones Base Component
 * Standardized icon rendering with accessibility support and size scale.
 */
export const Icon = React.forwardRef<SVGSVGElement, IconProps>(
  ({ name, size = "md", strokeWidth = 2, className = "", ariaLabel, ...props }, ref) => {
    // Resolve size in pixels
    const pixelSize = typeof size === "number" ? size : ICON_SIZES[size] || 20;

    const IconComponent = resolverIcone(name);

    const isDecorative = !ariaLabel;

    return (
      <IconComponent
        ref={ref}
        size={pixelSize}
        strokeWidth={strokeWidth}
        className={`inline-block shrink-0 align-middle ${className}`}
        aria-hidden={isDecorative ? "true" : undefined}
        aria-label={ariaLabel}
        role={ariaLabel ? "img" : undefined}
        {...(props as LucideProps)}
      />
    );
  },
);

Icon.displayName = "Icon";
