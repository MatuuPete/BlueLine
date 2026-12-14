CREATE TABLE "bankrolls" (
	"user_id" text NOT NULL,
	"currency" char(3) NOT NULL,
	"deposit" numeric(14, 2) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bankrolls_user_id_currency_pk" PRIMARY KEY("user_id","currency"),
	CONSTRAINT "bankrolls_currency_fmt" CHECK ("bankrolls"."currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "bankrolls" ADD CONSTRAINT "bankrolls_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;