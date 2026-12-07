import { Capacitor, CapacitorHttp } from '@capacitor/core';

export interface CrousMealCategory {
  name: string;
  dishes: string[];
}

export interface CrousDayMenu {
  restaurantName: string;
  dateLabel: string;
  categories: CrousMealCategory[];
  note?: string;
}

const ANNECY_RESTAURANTS = [
  { id: 'r113', name: "Resto'U Annecy (Campus)" },
  { id: 'r114', name: 'Cafétéria IUT Annecy' },
];

export function getAnnecyRestaurants() {
  return ANNECY_RESTAURANTS;
}

async function fetchJson(url: string): Promise<unknown> {
  if (Capacitor.isNativePlatform()) {
    const res = await CapacitorHttp.get({ url, responseType: 'json' });
    if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
    return typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

export async function fetchAnnecyCrousMenu(restaurantName: string, date: Date): Promise<CrousDayMenu> {
  const dateLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);

  const day = date.getDay();
  if (day === 0 || day === 6) {
    return {
      restaurantName,
      dateLabel,
      categories: [],
      note: 'Le restaurant universitaire est fermé le week-end.',
    };
  }

  try {
    // Try Croustillant open CROUS API (region Grenoble-Alpes)
    const listData = (await fetchJson('https://api.croustillant.menu/v1/restaurants?region=Grenoble')) as {
      data?: Array<{ code: number; nom: string }>;
    };
    const match = listData?.data?.find((r) =>
      r.nom.toLowerCase().includes(restaurantName.toLowerCase().includes('iut') ? 'iut' : 'annecy'),
    );

    if (match) {
      const dateStr = date.toISOString().slice(0, 10);
      const menuRes = (await fetchJson(
        `https://api.croustillant.menu/v1/restaurants/${match.code}/menu/${dateStr}`,
      )) as {
        data?: {
          repas?: Array<{
            categories?: Array<{ libelle: string; plats?: Array<{ libelle: string }> }>;
          }>;
        };
      };

      const cats =
        menuRes?.data?.repas?.[0]?.categories
          ?.map((c) => ({
            name: c.libelle,
            dishes: (c.plats ?? []).map((p) => p.libelle).filter(Boolean),
          }))
          .filter((c) => c.dishes.length > 0) ?? [];

      if (cats.length > 0) {
        return { restaurantName: match.nom, dateLabel, categories: cats };
      }
    }

    return {
      restaurantName,
      dateLabel,
      categories: [],
      note: "Menu du jour non encore publié par le CROUS pour cette date.",
    };
  } catch {
    return {
      restaurantName,
      dateLabel,
      categories: [],
      note: "Impossible de joindre l'API CROUS pour le moment.",
    };
  }
}
