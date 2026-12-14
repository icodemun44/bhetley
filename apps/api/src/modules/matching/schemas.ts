import { z } from "zod";
import { ChatMode, Interest, NepalCity } from "@bhetly/types";

const MAX_INTERESTS_PER_JOIN = 5;

const interestSchema = z.enum([
  Interest.Music,
  Interest.Movies,
  Interest.Gaming,
  Interest.Sports,
  Interest.Travel,
  Interest.Food,
  Interest.Books,
  Interest.Technology,
  Interest.Art,
  Interest.Fashion,
  Interest.Trekking,
  Interest.Fitness,
]);

export const citySchema = z.enum([
  NepalCity.Kathmandu,
  NepalCity.Pokhara,
  NepalCity.Lalitpur,
  NepalCity.Bhaktapur,
  NepalCity.Biratnagar,
  NepalCity.Birgunj,
  NepalCity.Dharan,
  NepalCity.Butwal,
  NepalCity.Nepalgunj,
  NepalCity.Hetauda,
  NepalCity.Dhangadhi,
  NepalCity.Itahari,
  NepalCity.Janakpur,
  NepalCity.Bharatpur,
  NepalCity.Ghorahi,
  NepalCity.Tulsipur,
  NepalCity.Bhairahawa,
  NepalCity.Surkhet,
  NepalCity.Ilam,
  NepalCity.Damak,
]);

export const joinQueueSchema = z.object({
  mode: z.enum([ChatMode.Video, ChatMode.Text]),
  interests: z.array(interestSchema).max(MAX_INTERESTS_PER_JOIN).optional(),
  city: citySchema.optional(),
});

export const skipSchema = z.object({
  sessionId: z.string().min(1),
});

export type JoinQueueInput = z.infer<typeof joinQueueSchema>;
export type SkipInput = z.infer<typeof skipSchema>;
