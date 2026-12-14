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

export interface InterestsPickerProps {
  interests: Interest[];
  onToggleInterest: (interest: Interest) => void;
}

export function InterestsPicker({ interests, onToggleInterest }: InterestsPickerProps) {
  return (
    <div className="text-left">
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
  );
}

export interface CityPickerProps {
  city: NepalCity | null;
  onChangeCity: (city: NepalCity | null) => void;
}

export function CityPicker({ city, onChangeCity }: CityPickerProps) {
  return (
    <div className="text-left">
      <select
        id="match-city"
        value={city ?? ""}
        onChange={(event) =>
          onChangeCity(event.target.value === "" ? null : (event.target.value as NepalCity))
        }
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
      >
        <option value="">Anywhere in Nepal</option>
        {ALL_CITIES.map((cityOption) => (
          <option key={cityOption} value={cityOption}>
            {CITY_LABELS[cityOption]}
          </option>
        ))}
      </select>
    </div>
  );
}
