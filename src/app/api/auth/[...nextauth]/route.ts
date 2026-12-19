// Public: this is how people sign in and out. authorize() rate limits attempts.
import { handlers } from "@/auth";

export const { GET, POST } = handlers;
