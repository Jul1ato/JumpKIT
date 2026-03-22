export interface AthleteProfile {
  gender: "male" | "female" | "other";
  age: number;
  height_inches: number;
  weight_lbs: number;
  current_vertical_inches: number | null;
  vertical_goal_inches: number | null;
  experience_level: "beginner" | "intermediate" | "advanced";
  training_days_per_week: number;
  training_days?: number[];
  equipment: string[];
  workout_duration_minutes?: number;
  injury_notes: string;
  sport: string;
}
