CREATE TABLE "audiobookshelf_libraries" (
    "id" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "abs_library_id" TEXT NOT NULL,
    "destination_path" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "trigger_scan_after_import" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "audiobookshelf_libraries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "audiobookshelf_libraries_abs_library_id_key" ON "audiobookshelf_libraries"("abs_library_id");
CREATE INDEX "audiobookshelf_libraries_enabled_idx" ON "audiobookshelf_libraries"("enabled");
CREATE INDEX "audiobookshelf_libraries_is_default_idx" ON "audiobookshelf_libraries"("is_default");

ALTER TABLE "users" ADD COLUMN "default_audiobookshelf_library_id" TEXT;
ALTER TABLE "requests" ADD COLUMN "audiobookshelf_library_id" TEXT;
CREATE INDEX "requests_audiobookshelf_library_id_idx" ON "requests"("audiobookshelf_library_id");

CREATE TABLE "user_audiobookshelf_libraries" (
    "user_id" TEXT NOT NULL,
    "library_id" TEXT NOT NULL,
    CONSTRAINT "user_audiobookshelf_libraries_pkey" PRIMARY KEY ("user_id", "library_id")
);
CREATE INDEX "user_audiobookshelf_libraries_library_id_idx" ON "user_audiobookshelf_libraries"("library_id");

ALTER TABLE "users" ADD CONSTRAINT "users_default_audiobookshelf_library_id_fkey" FOREIGN KEY ("default_audiobookshelf_library_id") REFERENCES "audiobookshelf_libraries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "requests" ADD CONSTRAINT "requests_audiobookshelf_library_id_fkey" FOREIGN KEY ("audiobookshelf_library_id") REFERENCES "audiobookshelf_libraries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "user_audiobookshelf_libraries" ADD CONSTRAINT "user_audiobookshelf_libraries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_audiobookshelf_libraries" ADD CONSTRAINT "user_audiobookshelf_libraries_library_id_fkey" FOREIGN KEY ("library_id") REFERENCES "audiobookshelf_libraries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
