"use client";

import { Interest, NepalCity } from "@nepchat/types";
import { cn } from "@nepchat/design-system";

const MAX_INTERESTS = 5;

export const INTEREST_LABELS: Record<Interest, string> = {
  [Interest.Music]: "Music",
  [Interest.Movies]: "Movies",
  [Interest.Gaming]: "Gaming",
  [Interest.Sports]: "Sports",
  [Interest.Travel]: "Travel",
  [Interest.Food]: "Food",
  [Interest.Books]: "Books",
  [Interest.Technology]: "Technology",
  [Interest.Art]: "Art",
  [Interest.Fashion]: "Fashion",
  [Interest.Trekking]: "Trekking",
  [Interest.Fitness]: "Fitness",
};

export const CITY_LABELS: Record<NepalCity, string> = {
  [NepalCity.Kathmandu]: "Kathmandu",
  [NepalCity.Pokhara]: "Pokhara",
  [NepalCity.Lalitpur]: "Lalitpur",
  [NepalCity.Bhaktapur]: "Bhaktapur",
  [NepalCity.Biratnagar]: "Biratnagar",
  [NepalCity.Birgunj]: "Birgunj",
  [NepalCity.Dharan]: "Dharan",
  [NepalCity.Butwal]: "Butwal",
  [NepalCity.Nepalgunj]: "Nepalgunj",
  [NepalCity.Hetauda]: "Hetauda",
  [NepalCity.Dhangadhi]: "Dhangadhi",
  [NepalCity.Itahari]: "Itahari",
  [NepalCity.Janakpur]: "Janakpur",
  [NepalCity.Bharatpur]: "Bharatpur",
  [NepalCity.Ghorahi]: "Ghorahi",
  [NepalCity.Tulsipur]: "Tulsipur",
  [NepalCity.Bhairahawa]: "Bhairahawa",
  [NepalCity.Surkhet]: "Surkhet",
  [NepalCity.Ilam]: "Ilam",
  [NepalCity.Damak]: "Damak",
};

const ALL_INTERESTS = Object.values(Interest);
const ALL_CITIES = Object.values(NepalCity);

export interface MatchPreferencesPickerProps {
  interests: Interest[];
  city: NepalCity | null;
  onToggleInterest: (interest: Interest) => void;
  onChangeCity: (city: NepalCity | null) => void;
}

export function MatchPreferencesPicker({
  interests,
  city,
  onToggleInterest,
  onChangeCity,
}: MatchPreferencesPickerProps) {
  return (
    <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-left">
      <div>
        <p className="text-sm font-semibold text-foreground">Your interests</p>
        <p className="text-xs text-muted-foreground">
          Optional — pick up to {MAX_INTERESTS} to match with people who share them.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ALL_INTERESTS.map((interest) => {
            const isSelected = interests.includes(interest);
            const isDisabled = !isSelected && interests.length >= MAX_INTERESTS;
            return (
              <button
                key={interest}
                type="button"
                aria-pressed={isSelected}
                disabled={isDisabled}
                onClick={() => onToggleInterest(interest)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-transparent text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
                )}
              >
                {INTEREST_LABELS[interest]}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label htmlFor="match-city" className="text-sm font-semibold text-foreground">
          Your city
        </label>
        <select
          id="match-city"
          value={city ?? ""}
          onChange={(event) =>
            onChangeCity(event.target.value === "" ? null : (event.target.value as NepalCity))
          }
          className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        >
          <option value="">Anywhere in Nepal</option>
          {ALL_CITIES.map((cityOption) => (
            <option key={cityOption} value={cityOption}>
              {CITY_LABELS[cityOption]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
