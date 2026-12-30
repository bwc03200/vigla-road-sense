/** Un seul jeu d'icônes (Lucide) pour la carte, les fiches et le bandeau : jamais d'emoji. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AlertOctagon, Ban, Camera, CircleDot, CloudRain, Coffee, Construction, Droplet, Drumstick, Fuel,
  Hamburger, Hand, HardHat, MapPinOff, MessageCircle, PawPrint, Radar, Sandwich, Siren, TrafficCone,
  TriangleAlert, Turtle, UserPlus, Utensils, UtensilsCrossed, type LucideIcon,
} from "lucide-react";
import type { FastfoodBrand } from "@/types/fastfoods";
import type { ConvoyReactionKind, HazardType } from "@/types/vigla";

export const HAZARD_ICONS: Record<HazardType, LucideIcon> = {
  radar_fixe: Camera,
  radar_mobile: Radar,
  accident: Siren,
  travaux: Construction,
  obstacle: TriangleAlert,
  ralentissement: Turtle,
  gravillons: CircleDot,
  chute_huile: Droplet,
  animal_sauvage: PawPrint,
  chaussee_deformee: AlertOctagon,
  route_fermee: Ban,
  patrouilleur: HardHat,
  meteo: CloudRain,
  erreur_carte: MapPinOff,
};

export const BRAND_LUCIDE: Record<FastfoodBrand, LucideIcon> = {
  mcdonalds: Hamburger,
  kfc: Drumstick,
  burger_king: Hamburger,
  subway: Sandwich,
  quick: UtensilsCrossed,
  other: Utensils,
};

export const REACTION_ICONS: Record<ConvoyReactionKind, LucideIcon> = {
  wait: Hand,
  join: UserPlus,
  break: Coffee,
  fuel: Fuel,
  message: MessageCircle,
};

export { TrafficCone };

/** SVG en texte, pour les marqueurs Leaflet construits en HTML. */
export function iconSvg(Icon: LucideIcon, size: number, color: string): string {
  return renderToStaticMarkup(createElement(Icon, { size, color, strokeWidth: 2.25, "aria-hidden": true }));
}

export function BrandGlyph({ brand, className }: { brand?: FastfoodBrand; className?: string }) {
  const Icon = BRAND_LUCIDE[brand ?? "other"] ?? Utensils;
  return <Icon className={className} aria-hidden="true" />;
}
