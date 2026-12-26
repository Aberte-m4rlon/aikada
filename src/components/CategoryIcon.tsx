import {
  Clapperboard,
  Clock,
  Film,
  Flame,
  Gamepad2,
  Ghost,
  GraduationCap,
  Heart,
  Laugh,
  PlaySquare,
  Search,
  Sparkles,
  Swords,
  Tv,
  Users,
  Zap,
} from 'lucide-react';

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
}: {
  name?: string;
  className?: string;
}) {
  switch ((name || '').toLowerCase()) {
    case 'search':
      return <Search className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'clapperboard':
      return <Clapperboard className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'swords':
      return <Swords className={className} aria-hidden="true" />;
    case 'ghost':
      return <Ghost className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'graduation-cap':
    case 'school':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'gamepad-2':
    case 'gamepad':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'film':
      return <Film className={className} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} aria-hidden="true" />;
    case 'play-square':
      return <PlaySquare className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'tv':
      return <Tv className={className} aria-hidden="true" />;
    case 'laugh':
      return <Laugh className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
