/**
 * Icon — one icon system for the whole app.
 *
 * The app used to load the full Material Symbols variable font (a 4 MB woff2
 * on every first visit) to draw ~120 icons by ligature name, alongside
 * lucide-react, which was already used in 68 files. This component keeps the
 * existing `name="check_circle"` call sites working but renders the matching
 * lucide SVG instead: tree-shaken, ~0.5 KB per icon, no font flash, and the
 * same 1.5px stroke language everywhere.
 *
 * Sizing follows the old font behaviour: the icon is 1em square, so the
 * existing `text-[20px]` style classes keep working unchanged.
 */
import type { CSSProperties } from "react";
import {
  AlarmClock, AlertCircle, AlertTriangle, ArrowLeft, ArrowRight, Award, BadgeCheck, Ban, BarChart3, Bell,
  BookMarked, BookOpen, BookmarkMinus, BookmarkPlus, Bookmark, Boxes, Building2, CalendarCheck, CalendarX,
  CalendarDays, Check, ChevronDown, CheckCircle2, ChevronRight, CircleHelp, CircleUserRound, Clock, CloudOff, Contact, Download, Droplet,
  ExternalLink, FileCheck2, FileClock, FileSearch, FileText, Files, Filter, Flag, FlaskConical, GitBranch,
  Hand, HandHeart, Heart, HeartHandshake, HeartPulse, History, Hourglass, Inbox, Info, KeyRound, LayoutDashboard,
  LayoutGrid, Library, Link2Off, List, ListChecks, LockKeyhole, LogIn, LogOut, Map, MapPin, Megaphone, Minus, Network,
  Package, Package2, PenLine, Plus, PlusCircle, PlusSquare, Radar, Radio, RadioTower, Route, ScanLine,
  ScrollText, Search, Settings, Settings2, Shield, ShieldAlert, ShieldCheck, ShieldPlus, ShieldX, SlidersHorizontal,
  Siren, Stethoscope, Timer, TimerReset, ToggleLeft, Truck, Undo2, Upload, User, UserCog, UserMinus, UserPlus,
  UserRoundCheck, UserRoundX, UserSearch, Users, UsersRound, Activity, Waypoints, WifiOff, X, XCircle, Zap,
  Hospital, Type, Coins, Eye, LockOpen, ClipboardCheck, ClipboardList, ClipboardX, Gauge, Lock, Sparkles,
  type LucideIcon,
} from "lucide-react";

/** Material Symbols name → lucide icon. Unknown names fall back to a neutral dot. */
export const ICONS: Record<string, LucideIcon> = {
  account_circle: CircleUserRound, add: Plus, add_box: PlusSquare, add_circle: PlusCircle,
  admin_panel_settings: UserCog, alarm: AlarmClock, alt_route: Route, analytics: BarChart3,
  arrow_back: ArrowLeft, arrow_forward: ArrowRight, assignment: ClipboardList, assignment_late: ClipboardX,
  assignment_turned_in: ClipboardCheck, badge: Contact, block: Ban, bloodtype: Droplet, bolt: Zap,
  bookmark_added: BookmarkPlus, bookmark_remove: BookmarkMinus, bookmark_border: Bookmark,
  broadcast_on_personal: RadioTower, campaign: Megaphone, cancel: XCircle, cardiology: HeartPulse,
  check: Check, check_circle: CheckCircle2, expand_more: ChevronDown, chevron_right: ChevronRight, close: X, cloud_off: CloudOff,
  conveyor_belt: Package2, crisis_alert: Siren, dashboard: LayoutDashboard, delete_history: TimerReset,
  description: FileText, distance: MapPin, download: Download, e911_emergency: Siren, ecg_heart: HeartPulse,
  emergency: Siren, emergency_home: Siren, error: AlertCircle, event: CalendarDays, event_available: CalendarCheck,
  event_busy: CalendarX, fact_check: ListChecks, favorite: Heart, files: Files, filter_list: Filter, flag: Flag,
  gpp_bad: ShieldX, grid_view: LayoutGrid, group: Users, group_add: UserPlus, groups: UsersRound,
  health_and_safety: ShieldPlus, history: History, history_edu: ScrollText, hourglass_empty: Hourglass,
  hourglass_top: Hourglass, how_to_reg: UserRoundCheck, hub: Network, inbox: Inbox, info: Info,
  insights: Sparkles, inventory: Boxes, inventory_2: Package, key: KeyRound, library_books: Library,
  link_off: Link2Off, list: List, local_hospital: Hospital, local_shipping: Truck, location_on: MapPin,
  lock: Lock, lock_clock: LockKeyhole, lock_open: LockOpen, lock_reset: KeyRound, login: LogIn, logout: LogOut,
  manage_accounts: UserCog, map: Map, medical_services: Stethoscope, menu_book: BookOpen,
  notifications: Bell, open_in_new: ExternalLink, overview: Eye, password: KeyRound, person: User,
  person_add: UserPlus, person_off: UserRoundX, person_remove: UserMinus, person_search: UserSearch,
  policy: FileSearch, post_add: PenLine, priority_high: AlertTriangle, privacy: Shield, query_stats: Gauge,
  radar: Radar, radio: Radio, radiology: ScanLine, remove: Minus, report: Flag, rule: ListChecks,
  schedule: Clock, science: FlaskConical, search: Search, sensors: Activity, settings: Settings,
  shield: Shield, shield_with_heart: HeartHandshake, sos: Siren, switch: ToggleLeft, task_alt: BadgeCheck,
  timeline: GitBranch, title: Type, token: Coins, tune: SlidersHorizontal, undo: Undo2, upload: Upload,
  upload_file: FileCheck2, verified: BadgeCheck, verified_user: ShieldCheck, vital_signs: Activity,
  volunteer_activism: HandHeart, warning: AlertTriangle, water_drop: Droplet, wifi_off: WifiOff,
  workspace_premium: Award, help_outline: CircleHelp, gpp_maybe: ShieldAlert, pending: FileClock,
  route: Waypoints, building: Building2, tune_alt: Settings2, hand: Hand, book: BookMarked, timer: Timer,
};

type Props = {
  name: string;
  className?: string;
  style?: CSSProperties;
  /** Filled variant (the old `'FILL' 1` font setting). */
  filled?: boolean;
  title?: string;
  "aria-hidden"?: boolean | "true" | "false";
  "aria-label"?: string;
  "data-icon"?: string;
};

export function Icon({ name, className = "", style, filled, title, ...rest }: Props) {
  const Glyph = ICONS[name];
  if (!Glyph) {
    if (import.meta.env.DEV) console.warn(`[Icon] no mapping for "${name}"`);
    return <span aria-hidden="true" className={`ll-icon inline-block h-[0.4em] w-[0.4em] rounded-full bg-current ${className}`} style={style} />;
  }
  const labelled = Boolean(rest["aria-label"] || title);
  return (
    <Glyph
      size="1em"
      strokeWidth={1.75}
      absoluteStrokeWidth={false}
      className={`ll-icon ${filled ? "ll-icon-filled" : ""} ${className}`}
      style={style}
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      data-icon={rest["data-icon"] ?? name}
      aria-label={rest["aria-label"] ?? title}
    />
  );
}

export default Icon;
