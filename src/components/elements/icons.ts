import {
  Award, Building, Calendar, Car, Check, Clock, Coffee, Facebook, Globe, Heart, Home, Instagram, Linkedin,
  Mail, MapPin, Phone, Shield, Sparkles, Star, Truck, Twitter, Users, Utensils, Wifi, Youtube,
  type LucideIcon,
} from "lucide-react";

// Icon names come from scraped data, so they are looked up in this fixed list
// and never used to import or construct anything dynamically.
const ICONS = new Map<string, LucideIcon>([
  ["phone", Phone],
  ["mail", Mail],
  ["map-pin", MapPin],
  ["clock", Clock],
  ["globe", Globe],
  ["calendar", Calendar],
  ["facebook", Facebook],
  ["instagram", Instagram],
  ["twitter", Twitter],
  ["youtube", Youtube],
  ["linkedin", Linkedin],
  ["check", Check],
  ["star", Star],
  ["heart", Heart],
  ["users", Users],
  ["award", Award],
  ["truck", Truck],
  ["shield", Shield],
  ["utensils", Utensils],
  ["coffee", Coffee],
  ["home", Home],
  ["building", Building],
  ["wifi", Wifi],
  ["car", Car],
  ["sparkles", Sparkles],
]);

/** Returns the matching icon, or undefined for an absent or unknown name. */
export function resolveIcon(name: unknown): LucideIcon | undefined {
  return typeof name === "string" ? ICONS.get(name.trim().toLowerCase()) : undefined;
}
