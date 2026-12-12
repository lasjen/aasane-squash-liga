CREATE TYPE "public"."round_format" AS ENUM('groups', 'american');--> statement-breakpoint
ALTER TABLE "matches" DROP CONSTRAINT "matches_games_check";--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "stage" smallint;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "started_by_id" integer;--> statement-breakpoint
ALTER TABLE "round_group_players" ADD COLUMN "withdrawn_stage" smallint;--> statement-breakpoint
ALTER TABLE "round_results" ADD COLUMN "points" smallint;--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "format" "round_format" DEFAULT 'groups' NOT NULL;--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "american_stages" smallint DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "american_last_start_minutes" smallint;--> statement-breakpoint
ALTER TABLE "rounds" ADD COLUMN "affects_ranking" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_started_by_id_players_id_fk" FOREIGN KEY ("started_by_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_stage_check" CHECK ("matches"."stage" >= 1);--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_games_check" CHECK (("matches"."player1_games" IS NULL) = ("matches"."player2_games" IS NULL)
        AND ("matches"."player1_games" IS NULL
          OR ("matches"."stage" IS NULL AND "matches"."player1_games" BETWEEN 0 AND 3
            AND "matches"."player2_games" BETWEEN 0 AND 3 AND "matches"."player1_games" <> "matches"."player2_games")
          OR ("matches"."stage" IS NOT NULL AND "matches"."player1_games" BETWEEN 0 AND 21
            AND "matches"."player2_games" BETWEEN 0 AND 21 AND "matches"."player1_games" + "matches"."player2_games" = 21)));--> statement-breakpoint
ALTER TABLE "round_group_players" ADD CONSTRAINT "round_group_players_withdrawn_stage_check" CHECK ("round_group_players"."withdrawn_stage" >= 1);--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_american_stages_check" CHECK ("rounds"."american_stages" BETWEEN 2 AND 8);--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_american_last_start_check" CHECK ("rounds"."american_last_start_minutes" BETWEEN 1 AND 60);--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_affects_ranking_check" CHECK ("rounds"."affects_ranking" OR "rounds"."format" = 'american');