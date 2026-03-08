export interface AthleteProfile {
  age: number;
  height_inches: number;
  weight_lbs: number;
  current_vertical_inches: number | null;
  vertical_goal_inches: number;
  experience_level: "beginner" | "intermediate" | "advanced";
  training_days_per_week: number;
  equipment: string[];
  injury_notes: string;
  sport: string;
}
