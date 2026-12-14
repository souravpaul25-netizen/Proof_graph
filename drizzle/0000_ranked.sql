CREATE TABLE ranked_attempts (
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  deadline INTEGER NOT NULL,
  step INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  challenge TEXT,
  token TEXT,
  PRIMARY KEY (day, visitor)
);
