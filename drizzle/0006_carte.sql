ALTER TABLE "communities" ADD COLUMN "latitude" double precision;--> statement-breakpoint
ALTER TABLE "communities" ADD COLUMN "longitude" double precision;--> statement-breakpoint
ALTER TABLE "communities" ADD CONSTRAINT "communities_position_complete" CHECK (("communities"."latitude" is null) = ("communities"."longitude" is null));